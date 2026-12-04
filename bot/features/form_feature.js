/**
 * Nexus — form_feature.js
 *
 * Forms with up to 5 questions, submitted via modal. Responses go to a
 * reviewer channel with Approve/Reject buttons.
 *
 * Form CRUD via slash commands (STEP 07) + dashboard (STEP 16).
 */

import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder,
  TextInputBuilder, TextInputStyle,
} from 'discord.js';
import { Form, FormSubmission } from '../../data/schemas/index.js';
import { getGuildConfig } from '../global_addons/config_manager.js';
import { renderMessage, buildDiscordPayload } from '../global_addons/embed_renderer.js';
import { logger } from '../global_addons/error_logger.js';

const MAX_QUESTIONS = 5;

export async function createForm({ guildId, name, reviewChannelId, questions, allowedRoles = [], submitLabel, maxSubmissionsPerUser = 1 }) {
  if (!name) throw new Error('Form name is required');
  if (!reviewChannelId) throw new Error('Review channel is required');
  if (!Array.isArray(questions) || questions.length === 0) throw new Error('At least one question is required');
  if (questions.length > MAX_QUESTIONS) throw new Error(`Maximum ${MAX_QUESTIONS} questions per form`);
  return Form.create({ guildId, name, reviewChannelId, questions, allowedRoles, submitLabel, maxSubmissionsPerUser });
}

// ────────────────────────────────────────────────────────────
// Open modal
// ────────────────────────────────────────────────────────────

async function openFormModal(interaction, form) {
  if (interaction.member && form.allowedRoles?.length) {
    const hasAny = form.allowedRoles.some((id) => interaction.member.roles.cache.has(id));
    if (!hasAny) {
      await interaction.reply({ content: 'You do not have permission to open this form.', ephemeral: true });
      return;
    }
  }

  const modal = new ModalBuilder().setCustomId(`form:submit:${form._id}`).setTitle(form.name.slice(0, 45));

  for (let i = 0; i < Math.min(form.questions.length, MAX_QUESTIONS); i++) {
    const q = form.questions[i];
    const input = new TextInputBuilder()
      .setCustomId(`q${i}`)
      .setLabel(q.label.slice(0, 45))
      .setStyle(q.style === 'paragraph' ? TextInputStyle.Paragraph : TextInputStyle.Short)
      .setRequired(q.required !== false)
      .setMaxLength(Math.min(q.maxLength ?? 1000, 4000));
    if (q.placeholder) input.setPlaceholder(q.placeholder.slice(0, 100));
    modal.addComponents(new ActionRowBuilder().addComponents(input));
  }

  await interaction.showModal(modal);
}

// ────────────────────────────────────────────────────────────
// Submit
// ────────────────────────────────────────────────────────────

async function submitForm(interaction, formId) {
  const form = await Form.findById(formId).catch(() => null);
  if (!form || !form.enabled) {
    await interaction.reply({ content: 'Form is unavailable.', ephemeral: true });
    return;
  }

  const prior = await FormSubmission.countDocuments({
    guildId: interaction.guild.id, formId: form._id, userId: interaction.user.id, status: { $in: ['pending', 'approved'] },
  });
  if (prior >= (form.maxSubmissionsPerUser ?? 1)) {
    await interaction.reply({ content: 'You have already submitted this form.', ephemeral: true });
    return;
  }

  const answers = form.questions.map((_, i) => interaction.fields.getTextInputValue(`q${i}`) ?? '');

  const submission = await FormSubmission.create({
    guildId: interaction.guild.id,
    formId: form._id,
    userId: interaction.user.id,
    userTag: interaction.user.tag,
    answers,
    reviewerChannelId: form.reviewChannelId,
    status: 'pending',
  });

  // Post to review channel
  const reviewChannel = interaction.guild.channels.cache.get(form.reviewChannelId);
  if (reviewChannel?.isTextBased?.()) {
    const fields = form.questions.slice(0, MAX_QUESTIONS).map((q, i) => ({
      name: q.label,
      value: (answers[i] ?? '').slice(0, 1024) || '_(empty)_',
      inline: false,
    }));

    const body = buildDiscordPayload({
      content: '',
      embeds: [{
        title: `📝 ${form.name}`,
        description: `Submission from <@${interaction.user.id}> (${interaction.user.tag})`,
        color: '#8B5CF6',
        fields,
        author: { name: '', url: '', icon_url: '' },
        footer: { text: `ID: ${submission._id}`, icon_url: '' },
        thumbnail: { url: '' },
        image: { url: '' },
        timestamp: false,
      }],
    });
    body.components = [
      new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`form:approve:${submission._id}`).setLabel('Approve').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`form:reject:${submission._id}`).setLabel('Reject').setStyle(ButtonStyle.Danger),
      ),
    ];
    const sent = await reviewChannel.send(body).catch(() => null);
    if (sent) {
      submission.reviewerMessageId = sent.id;
      await submission.save();
    }
  }

  await interaction.reply({ content: 'Your form has been submitted for review.', ephemeral: true });
}

// ────────────────────────────────────────────────────────────
// Approve / reject
// ────────────────────────────────────────────────────────────

async function review(interaction, submissionId, approve) {
  const submission = await FormSubmission.findById(submissionId).catch(() => null);
  if (!submission || submission.status !== 'pending') {
    await interaction.reply({ content: 'Submission already reviewed or missing.', ephemeral: true });
    return;
  }

  submission.status = approve ? 'approved' : 'rejected';
  submission.reviewedBy = interaction.user.id;
  submission.reviewedAt = new Date();
  await submission.save();

  await interaction.reply({ content: `Submission ${submission.status} by ${interaction.user}.`, ephemeral: true });
  if (submission.reviewerMessageId && interaction.channel) {
    const msg = await interaction.channel.messages.fetch(submission.reviewerMessageId).catch(() => null);
    if (msg) await msg.edit({ components: [] }).catch(() => {});
  }
}

// ────────────────────────────────────────────────────────────
// Dispatch
// ────────────────────────────────────────────────────────────

export async function handleButton(interaction, parts) {
  const [action, formOrSubId] = parts;
  if (action === 'open' && formOrSubId) {
    const form = await Form.findById(formOrSubId).catch(() => null);
    if (!form) { await interaction.reply({ content: 'Form not found.', ephemeral: true }); return true; }
    await openFormModal(interaction, form);
    return true;
  }
  if (action === 'approve' && formOrSubId) { await review(interaction, formOrSubId, true); return true; }
  if (action === 'reject' && formOrSubId) { await review(interaction, formOrSubId, false); return true; }
  return false;
}

export async function handleModal(interaction, parts) {
  const [action, formId] = parts;
  if (action === 'submit' && formId) {
    await submitForm(interaction, formId);
    return true;
  }
  return false;
}