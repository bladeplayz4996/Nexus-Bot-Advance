/**
 * Nexus — calendar_feature.js
 *
 * Server events with scheduled announcements + reminders. A scheduler tick
 * (see feature_scheduler.js) drives announcements and reminders.
 */

import { CalendarEvent } from '../../data/schemas/models/CalendarEvent.js';
import { getGuildConfig } from '../global_addons/config_manager.js';
import { renderMessage, buildDiscordPayload } from '../global_addons/embed_renderer.js';
import { logger } from '../global_addons/error_logger.js';

export async function createEvent({ guildId, title, description, startsAt, channelId, reminders, payload, createdBy }) {
  if (!title) throw new Error('Event title is required');
  if (!startsAt || startsAt.getTime() <= Date.now()) throw new Error('Event start must be in the future');
  return CalendarEvent.create({
    guildId, title, description, startsAt, channelId, reminders: reminders ?? [60, 15], payload, createdBy,
  });
}

export async function cancelEvent(eventId, guildId) {
  const ev = await CalendarEvent.findOne({ _id: eventId, guildId });
  if (!ev) return null;
  ev.cancelled = true;
  await ev.save();
  return ev;
}

async function sendAnnouncement(client, event, payload, kind, minutesUntil) {
  const guild = client.guilds.cache.get(event.guildId);
  if (!guild) return false;
  const channel = guild.channels.cache.get(event.channelId);
  if (!channel?.isTextBased?.()) return false;

  const ctx = {
    guild,
    eventTitle: event.title,
    eventTimeFormatted: `<t:${Math.floor(event.startsAt.getTime() / 1000)}:F>`,
    endsAtFormatted: `<t:${Math.floor(event.startsAt.getTime() / 1000)}:F>`,
    botName: client.user?.username,
    count: minutesUntil,
  };

  const fallback = {
    content: kind === 'start'
      ? '📅 **{event.title}** is starting now — {event.time}'
      : `⏰ Reminder: **{event.title}** starts in ${minutesUntil} minutes — {event.time}`,
    embeds: [],
  };
  const { payload: resolved, validation } = renderMessage(payload ?? fallback, ctx, 'calendar');
  if (!validation.valid) return false;

  try {
    await channel.send(buildDiscordPayload(resolved));
    return true;
  } catch (error) {
    logger.warn({ err: error, guildId: event.guildId, eventId: event._id }, 'Calendar announcement failed');
    return false;
  }
}

/** Called by the scheduler every minute. */
export async function tick(client, now = new Date()) {
  const upcoming = await CalendarEvent.find({
    cancelled: false,
    startsAt: { $lte: new Date(now.getTime() + 25 * 3600_000) },
  }).lean();

  for (const event of upcoming) {
    if (!event.channelId) continue;

    const msUntil = event.startsAt.getTime() - now.getTime();

    // Start announcement
    if (msUntil <= 0 && msUntil > -60_000 && !event.announcedAt) {
      const ok = await sendAnnouncement(client, event, event.payload, 'start', 0);
      if (ok) {
        await CalendarEvent.updateOne({ _id: event._id }, { $set: { announcedAt: now } });
      }
      continue;
    }

    // Reminders
    for (const minutes of event.reminders ?? []) {
      if (event.sentReminders?.includes(minutes)) continue;
      const targetMs = minutes * 60_000;
      if (msUntil <= targetMs && msUntil > targetMs - 60_000) {
        const ok = await sendAnnouncement(client, event, event.payload, 'reminder', minutes);
        if (ok) {
          await CalendarEvent.updateOne({ _id: event._id }, { $push: { sentReminders: minutes } });
        }
      }
    }
  }
}