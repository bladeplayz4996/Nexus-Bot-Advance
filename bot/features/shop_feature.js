/**
 * Nexus — shop_feature.js
 *
 * Shop item CRUD, purchases, inventory, and role granting.
 *
 * Role items  → immediately grants the role (temporary if roleDuration set).
 * Custom items → added to the user's inventory; may be /use'd.
 *
 * Purchase flow is atomic with compensating rollback:
 *   1. Debit wallet (balance-guarded)
 *   2. Decrement stock (if applicable) — refund wallet on failure
 *   3. Grant role OR push to inventory — refund wallet + stock on failure
 */

import {
  ActionRowBuilder,
  StringSelectMenuBuilder,
  EmbedBuilder,
  PermissionsBitField,
} from 'discord.js';
import { ShopItem } from '../../data/schemas/models/ShopItem.js';
import { Inventory } from '../../data/schemas/models/Inventory.js';
import { Economy } from '../../data/schemas/models/Economy.js';
import { Transaction } from '../../data/schemas/models/Transaction.js';
import { grantTempRole } from './temp_role_feature.js';
import { canManageRole } from '../global_addons/permission_guard.js';
import { getEconomyConfig } from './economy_feature.js';
import { logger } from '../global_addons/error_logger.js';

// ────────────────────────────────────────────────────────────
// CRUD
// ────────────────────────────────────────────────────────────

export async function createItem({ guildId, name, price, type = 'custom', description = '', imageUrl = null, stock = null, roleId = null, roleDuration = null, createdBy }) {
  if (!name) throw new Error('Item name required.');
  if (!Number.isFinite(price) || price < 0) throw new Error('Price must be a non-negative number.');
  if (type === 'role' && !roleId) throw new Error('Role items require roleId.');
  return ShopItem.create({
    guildId, name, price, type, description, imageUrl, stock, roleId, roleDuration,
    createdBy: createdBy ?? null,
  });
}

export async function updateItem(guildId, itemId, updates) {
  const allowed = ['name', 'price', 'description', 'imageUrl', 'stock', 'enabled', 'roleId', 'roleDuration', 'position'];
  const patch = {};
  for (const k of allowed) if (updates[k] !== undefined) patch[k] = updates[k];
  return ShopItem.findOneAndUpdate({ guildId, _id: itemId }, { $set: patch }, { new: true });
}

export async function deleteItem(guildId, itemId) {
  return ShopItem.deleteOne({ guildId, _id: itemId });
}

export async function listItems(guildId, { enabledOnly = false } = {}) {
  const query = { guildId };
  if (enabledOnly) query.enabled = true;
  return ShopItem.find(query).sort({ position: 1, createdAt: 1 }).lean();
}

// ────────────────────────────────────────────────────────────
// Purchase
// ────────────────────────────────────────────────────────────

export async function purchaseItem({ guild, member, itemId }) {
  const userId = member.id;
  const guildId = guild.id;

  const item = await ShopItem.findOne({ _id: itemId, guildId, enabled: true });
  if (!item) throw new Error('Item not found or disabled.');

  if (item.type === 'role' && item.roleId) {
    const role = guild.roles.cache.get(item.roleId);
    if (!role) throw new Error('The role no longer exists.');
    if (!canManageRole(guild, guild.members.me, role)) {
      throw new Error('Nexus cannot manage that role.');
    }
    if (member.roles.cache.has(role.id) && !item.roleDuration) {
      throw new Error('You already have that role.');
    }
  }

  const cfg = await getEconomyConfig(guildId);

  // Step 1: debit wallet
  const debited = await Economy.findOneAndUpdate(
    { guildId, userId, wallet: { $gte: item.price } },
    { $inc: { wallet: -item.price, 'stats.totalSpent': item.price } },
    { new: true },
  );
  if (!debited) throw new Error(`You need ${cfg.currencySymbol} ${item.price} to buy that.`);

  const refundWallet = async () => {
    await Economy.updateOne(
      { guildId, userId },
      { $inc: { wallet: item.price, 'stats.totalSpent': -item.price } },
    ).catch(() => {});
  };

  // Step 2: decrement stock
  let stockDecremented = false;
  if (item.stock !== null) {
    const decremented = await ShopItem.findOneAndUpdate(
      { _id: item._id, stock: { $gt: 0 } },
      { $inc: { stock: -1 } },
      { new: true },
    );
    if (!decremented) {
      await refundWallet();
      throw new Error('That item is out of stock.');
    }
    stockDecremented = true;
  }

  const refundAll = async () => {
    await refundWallet();
    if (stockDecremented) {
      await ShopItem.updateOne({ _id: item._id }, { $inc: { stock: 1 } }).catch(() => {});
    }
  };

  // Step 3: role or inventory
  try {
    if (item.type === 'role' && item.roleId) {
      const role = guild.roles.cache.get(item.roleId);
      if (item.roleDuration && item.roleDuration > 0) {
        await grantTempRole({ member, role, durationMs: item.roleDuration, grantedBy: userId });
      } else {
        await member.roles.add(role, `Purchased ${item.name}`);
      }
    } else {
      await Inventory.findOneAndUpdate(
        { guildId, userId },
        {
          $setOnInsert: { guildId, userId },
          $push: {
            items: {
              itemId: item._id,
              name: item.name,
              quantity: 1,
              acquiredAt: new Date(),
            },
          },
        },
        { upsert: true, setDefaultsOnInsert: true },
      );
    }
  } catch (err) {
    await refundAll();
    throw err;
  }

  // Step 4: ledger
  await Transaction.create({
    guildId,
    userId,
    type: 'purchase',
    amount: -item.price,
    itemId: item._id,
    reason: `Purchased ${item.name}`,
    balanceBefore: debited.wallet + item.price,
    balanceAfter: debited.wallet,
    metadata: { type: item.type, roleId: item.roleId ?? null, roleDuration: item.roleDuration ?? null },
  }).catch((err) => logger.warn({ err }, 'Purchase transaction log failed'));

  return { item, walletAfter: debited.wallet };
}

// ────────────────────────────────────────────────────────────
// Inventory
// ────────────────────────────────────────────────────────────

export async function getInventory(guildId, userId) {
  const inv = await Inventory.findOne({ guildId, userId }).lean();
  return inv?.items ?? [];
}

export async function useItem({ guildId, userId, itemName }) {
  const inv = await Inventory.findOne({ guildId, userId });
  if (!inv) throw new Error('Your inventory is empty.');

  const idx = inv.items.findIndex((i) => i.name.toLowerCase() === itemName.toLowerCase() && i.quantity > 0);
  if (idx === -1) throw new Error('You do not own that item.');

  const entry = inv.items[idx];
  if (entry.active) throw new Error('That item is already active.');

  entry.active = true;
  entry.quantity -= 1;
  if (entry.quantity <= 0) inv.items.splice(idx, 1);
  await inv.save();

  return entry;
}

// ────────────────────────────────────────────────────────────
// Shop panel + select menu
// ────────────────────────────────────────────────────────────

export async function buildShopPanel(guild) {
  const items = await listItems(guild.id, { enabledOnly: true });
  if (items.length === 0) return null;

  const cfg = await getEconomyConfig(guild.id);
  const embed = new EmbedBuilder()
    .setTitle(`${cfg.currencySymbol} Nexus Shop`)
    .setColor('#8B5CF6')
    .setFooter({ text: `Purchases are final. Currency: ${cfg.currencyName}` });

  const selectable = items.slice(0, 25);
  embed.setDescription(
    selectable.map((it, i) => {
      const stock = it.stock === null ? '∞' : it.stock;
      const tag = it.type === 'role' ? '🏷️ Role' : '📦 Item';
      return `**${i + 1}. ${it.name}** — ${cfg.currencySymbol} ${it.price} — ${tag} — stock **${stock}**\n${it.description ? `> ${it.description}` : ''}`;
    }).join('\n\n').slice(0, 4000),
  );

  const menu = new StringSelectMenuBuilder()
    .setCustomId('shop:buy')
    .setPlaceholder('Select an item to purchase')
    .addOptions(
      selectable.map((it) => ({
        label: it.name.slice(0, 80),
        description: `${cfg.currencySymbol} ${it.price}${it.type === 'role' ? ' • role' : ''}`.slice(0, 100),
        value: String(it._id),
      })),
    );

  return {
    embeds: [embed],
    components: [new ActionRowBuilder().addComponents(menu)],
  };
}

export async function handleSelect(interaction, parts) {
  const [action] = parts;
  if (action !== 'buy') return false;
  const itemId = interaction.values[0];
  if (!itemId) return true;

  const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
  if (!member) {
    await interaction.reply({ content: 'Could not resolve your member object.', flags: 64 });
    return true;
  }

  try {
    const result = await purchaseItem({ guild: interaction.guild, member, itemId });
    await interaction.reply({
      content: `✅ Purchased **${result.item.name}**! Wallet: **${result.walletAfter}**.`,
      flags: 64,
    });
  } catch (err) {
    await interaction.reply({ content: err.message, flags: 64 });
  }
  return true;
}

void PermissionsBitField;