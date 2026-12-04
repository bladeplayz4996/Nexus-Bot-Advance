/**
 * Nexus — backup_cmds.js
 */

import {
  SlashCommandBuilder, PermissionsBitField, EmbedBuilder, MessageFlags,
} from 'discord.js';
import { defineCommand } from '../global_addons/command_manager.js';
import {
  createBackup, listBackups, deleteBackup, restoreBackup,
} from '../features/backup_feature.js';
import { getGuildConfig, updateGuildConfig } from '../global_addons/config_manager.js';

const ADMIN = [PermissionsBitField.Flags.Administrator];

const backup = defineCommand({
  data: new SlashCommandBuilder()
    .setName('backup')
    .setDescription('💾 Server backup and restore')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator)
    .addSubcommand((s) =>
      s.setName('create').setDescription('💿 Create a manual backup')
        .addStringOption((o) => o.setName('name').setDescription('Snapshot name').setMaxLength(80)),
    )
    .addSubcommand((s) => s.setName('list').setDescription('📔 List recent backups'))
    .addSubcommand((s) =>
      s.setName('restore')
        .setDescription('🔄 Restore a backup (destructive)')
        .addStringOption((o) => o.setName('backup_id').setDescription('Backup ID').setRequired(true).setAutocomplete(true))
        .addBooleanOption((o) => o.setName('confirm').setDescription('Confirm destructive restore').setRequired(true)),
    )
    .addSubcommand((s) =>
      s.setName('delete').setDescription('🗑️ Delete a backup')
        .addStringOption((o) => o.setName('backup_id').setDescription('Backup ID').setRequired(true).setAutocomplete(true)),
    )
    .addSubcommand((s) =>
      s.setName('schedule').setDescription('🖲️ Configure automatic snapshots')
        .addBooleanOption((o) =>
  o.setName('enabled')
    .setDescription('Enable or disable automatic backups')
    .setRequired(true)
)
        .addIntegerOption((o) => o.setName('interval_hours').setDescription('Every N hours').setMinValue(1).setMaxValue(168)),
    ),
  category: 'Administrator',
  permissions: ADMIN,
  defer: 'ephemeral',
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === 'create') {
      try {
        const doc = await createBackup(interaction.guild, {
          name: interaction.options.getString('name') ?? undefined,
          type: 'manual',
          createdBy: interaction.user.id,
        });
        return interaction.editReply({ content: `✅ Backup **${doc.name}** (\`${doc._id}\`) created — ${Math.round(doc.sizeBytes / 1024)} KB.` });
      } catch (err) {
        return interaction.editReply({ content: `Failed: ${err.message}` });
      }
    }

    if (sub === 'list') {
      const rows = await listBackups(interaction.guildId);
      if (!rows.length) return interaction.editReply({ content: 'No backups yet.' });
      const embed = new EmbedBuilder()
        .setTitle(`Backups (${rows.length})`)
        .setColor('#8B5CF6')
        .setDescription(
          rows.map((r) =>
            `\`${r._id}\` — **${r.name}** — ${r.type} — ${Math.round(r.sizeBytes / 1024)} KB — <t:${Math.floor(new Date(r.createdAt).getTime() / 1000)}:R>`,
          ).join('\n').slice(0, 4000),
        );
      return interaction.editReply({ embeds: [embed] });
    }

    if (sub === 'restore') {
      const id = interaction.options.getString('backup_id', true);
      const confirmed = interaction.options.getBoolean('confirm', true);
      if (!confirmed) return interaction.editReply({ content: 'Pass `confirm:true` to run restore.' });
      try {
        const result = await restoreBackup(interaction.guild, id, { createdBy: interaction.user.id });
        return interaction.editReply({
          content: `✅ Restore complete. Pre-restore backup ID: \`${result.preRestoreId}\`.`,
        });
      } catch (err) {
        return interaction.editReply({ content: `Restore failed: ${err.message}` });
      }
    }

    if (sub === 'delete') {
      const id = interaction.options.getString('backup_id', true);
      const res = await deleteBackup(interaction.guildId, id);
      return interaction.editReply({
        content: res.deletedCount ? 'Backup deleted.' : 'Backup not found.',
      });
    }

    if (sub === 'schedule') {
      const enabled = interaction.options.getBoolean('enabled', true);
      const intervalHours = interaction.options.getInteger('interval_hours') ?? 24;
      const doc = await getGuildConfig(interaction.guildId);
      const currentCfg = doc.features?.backups?.config ?? {};
      await updateGuildConfig(interaction.guildId, {
        'features.backups.enabled': true,
        'features.backups.config': {
          ...currentCfg,
          schedule: { enabled, intervalHours },
        },
      });
      return interaction.editReply({
        content: `Scheduled backups **${enabled ? `enabled every ${intervalHours}h` : 'disabled'}**.`,
      });
    }
  },
  async autocomplete(interaction) {
    const focused = interaction.options.getFocused(true);
    if (focused.name !== 'backup_id') return interaction.respond([]);
    const q = String(focused.value ?? '').toLowerCase();
    const rows = await listBackups(interaction.guildId).catch(() => []);
    await interaction.respond(
      rows.filter((r) => r.name.toLowerCase().includes(q) || String(r._id).includes(q))
        .slice(0, 25)
        .map((r) => ({ name: `${r.name} (${String(r._id).slice(-6)})`, value: String(r._id) })),
    );
  },
});

export default [backup];
