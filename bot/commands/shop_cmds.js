/**
 * Nexus — shop_cmds.js
 */

import { SlashCommandBuilder, EmbedBuilder, MessageFlags } from 'discord.js';
import { defineCommand } from '../global_addons/command_manager.js';
import {
  buildShopPanel, purchaseItem, getInventory, useItem, listItems,
} from '../features/shop_feature.js';
import { getEconomyConfig } from '../features/economy_feature.js';

// ────────────────────────────────────────────────────────────
// /shop
// ────────────────────────────────────────────────────────────

const shop = defineCommand({
  data: new SlashCommandBuilder().setName('shop').setDescription('Browse the Nexus shop'),
  category: 'Economy',
  featureKey: 'shop',
  async execute(interaction) {
    const panel = await buildShopPanel(interaction.guild).catch(() => null);
    if (!panel) return interaction.reply({ content: 'The shop is empty.', flags: MessageFlags.Ephemeral });
    return interaction.reply(panel);
  },
});

// ────────────────────────────────────────────────────────────
// /buy
// ────────────────────────────────────────────────────────────

const buy = defineCommand({
  data: new SlashCommandBuilder()
    .setName('buy')
    .setDescription('Buy an item from the shop')
    .addStringOption((o) => o.setName('item').setDescription('Item name').setRequired(true).setAutocomplete(true)),
  category: 'Economy',
  featureKey: 'shop',
  async execute(interaction) {
    const name = interaction.options.getString('item', true);
    const items = await listItems(interaction.guildId, { enabledOnly: true });
    const item = items.find((i) => i.name.toLowerCase() === name.toLowerCase());
    if (!item) return interaction.reply({ content: `No item named **${name}** in the shop.`, flags: MessageFlags.Ephemeral });

    const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
    try {
      const res = await purchaseItem({ guild: interaction.guild, member, itemId: item._id.toString() });
      return interaction.reply({ content: `✅ Purchased **${res.item.name}**! Wallet: **${res.walletAfter}**.`, flags: MessageFlags.Ephemeral });
    } catch (err) {
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
  async autocomplete(interaction) {
    const focused = interaction.options.getFocused(true);
    if (focused.name !== 'item') return interaction.respond([]);
    const q = String(focused.value ?? '').toLowerCase();
    const items = await listItems(interaction.guildId, { enabledOnly: true }).catch(() => []);
    const cfg = await getEconomyConfig(interaction.guildId).catch(() => ({ currencySymbol: '🪙' }));
    await interaction.respond(
      items
        .filter((i) => i.name.toLowerCase().includes(q))
        .slice(0, 25)
        .map((i) => ({ name: `${i.name} — ${cfg.currencySymbol} ${i.price}`, value: i.name })),
    );
  },
});

// ────────────────────────────────────────────────────────────
// /inventory
// ────────────────────────────────────────────────────────────

const inventory = defineCommand({
  data: new SlashCommandBuilder().setName('inventory').setDescription('View your inventory'),
  category: 'Economy',
  featureKey: 'shop',
  defer: 'ephemeral',
  async execute(interaction) {
    const items = await getInventory(interaction.guildId, interaction.user.id);
    if (items.length === 0) return interaction.editReply({ content: 'Your inventory is empty.' });

    const embed = new EmbedBuilder()
      .setTitle(`${interaction.user.username}'s inventory`)
      .setColor('#8B5CF6')
      .setDescription(
        items.map((i) => `• **${i.name}** ×${i.quantity}${i.active ? ' _(active)_' : ''}${i.expiresAt ? ` — expires <t:${Math.floor(new Date(i.expiresAt).getTime() / 1000)}:R>` : ''}`)
          .join('\n')
          .slice(0, 4000),
      );
    return interaction.editReply({ embeds: [embed] });
  },
});

// ────────────────────────────────────────────────────────────
// /use
// ────────────────────────────────────────────────────────────

const use = defineCommand({
  data: new SlashCommandBuilder()
    .setName('use')
    .setDescription('Use an item from your inventory')
    .addStringOption((o) => o.setName('item').setDescription('Item name').setRequired(true).setAutocomplete(true)),
  category: 'Economy',
  featureKey: 'shop',
  async execute(interaction) {
    const name = interaction.options.getString('item', true);
    try {
      const entry = await useItem({ guildId: interaction.guildId, userId: interaction.user.id, itemName: name });
      return interaction.reply({ content: `✅ Activated **${entry.name}**.`, flags: MessageFlags.Ephemeral });
    } catch (err) {
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
  async autocomplete(interaction) {
    const focused = interaction.options.getFocused(true);
    if (focused.name !== 'item') return interaction.respond([]);
    const q = String(focused.value ?? '').toLowerCase();
    const items = await getInventory(interaction.guildId, interaction.user.id).catch(() => []);
    await interaction.respond(
      items.filter((i) => i.name.toLowerCase().includes(q)).slice(0, 25).map((i) => ({ name: `${i.name} ×${i.quantity}`, value: i.name })),
    );
  },
});

export default [shop, buy, inventory, use];