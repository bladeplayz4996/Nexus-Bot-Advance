/**
 * Nexus — interactionCreate.js
 */

import { Events, MessageFlags } from 'discord.js';
import { logger, logError } from '../global_addons/error_logger.js';
import * as ticketFeature from '../features/ticket_feature.js';
import * as giveawayFeature from '../features/giveaway_feature.js';
import * as formFeature from '../features/form_feature.js';
import * as reactionRoleFeature from '../features/reaction_role_feature.js';
import * as gamesFeature from '../features/games_feature.js';
import * as verificationFeature from '../features/verification_feature.js';
import * as shopFeature from '../features/shop_feature.js';

const FEATURE_ROUTES = {
  ticket: ticketFeature,
  giveaway: giveawayFeature,
  form: formFeature,
  rr: reactionRoleFeature,
  game: gamesFeature,
  verify: verificationFeature,
  shop: shopFeature,
};

async function routeComponent(interaction) {
  const customId = interaction.customId;
  if (!customId || !customId.includes(':')) return false;

  const [prefix, ...rest] = customId.split(':');
  const feature = FEATURE_ROUTES[prefix];
  if (!feature) return false;

  try {
    if (interaction.isButton() && typeof feature.handleButton === 'function') {
      return await feature.handleButton(interaction, rest);
    }
    if (interaction.isModalSubmit() && typeof feature.handleModal === 'function') {
      return await feature.handleModal(interaction, rest);
    }
    if (interaction.isAnySelectMenu?.() && typeof feature.handleSelect === 'function') {
      return await feature.handleSelect(interaction, rest);
    }
  } catch (error) {
    logError(error, {
      action: 'interactionCreate.routeComponent',
      prefix,
      guildId: interaction.guildId,
      userId: interaction.user?.id,
    });
    if (!interaction.replied && !interaction.deferred) {
      await interaction
        .reply({ content: 'Something went wrong handling that action.', flags: MessageFlags.Ephemeral })
        .catch(() => {});
    }
    return true;
  }
  return false;
}

export default {
  name: Events.InteractionCreate,
  async execute(interaction) {
    if (interaction.isAutocomplete?.()) {
      const command = interaction.client.commands.get(interaction.commandName);
      if (command?.autocomplete) {
        try {
          await command.autocomplete(interaction);
        } catch (error) {
          logError(error, { action: `autocomplete.${interaction.commandName}`, guildId: interaction.guildId });
          await interaction.respond([]).catch(() => {});
        }
      } else {
        await interaction.respond([]).catch(() => {});
      }
      return;
    }

    if (interaction.isChatInputCommand()) {
      const command = interaction.client.commands.get(interaction.commandName);
      if (!command) {
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: 'That command is not available.', flags: MessageFlags.Ephemeral }).catch(() => {});
        }
        return;
      }
      try {
        await command.execute(interaction);
      } catch (error) {
        logError(error, {
          action: `command.${interaction.commandName}`,
          guildId: interaction.guildId,
          userId: interaction.user?.id,
        });
        const response = { content: 'An unexpected error occurred.', flags: MessageFlags.Ephemeral };
        try {
          if (interaction.replied || interaction.deferred) await interaction.followUp(response);
          else await interaction.reply(response);
        } catch { /* ignore */ }
      }
      return;
    }

    if (interaction.isButton() || interaction.isModalSubmit() || interaction.isAnySelectMenu?.()) {
      const handled = await routeComponent(interaction);
      if (!handled) {
        logger.debug(`Unhandled component interaction: ${interaction.customId}`);
      }
    }
  },
};