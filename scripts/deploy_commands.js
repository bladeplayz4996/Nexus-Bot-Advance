import 'dotenv/config';
import { Client, Collection, GatewayIntentBits } from 'discord.js';
import { loadCommands, registerCommands } from '../bot/loaders/command_loader.js';

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

client.commands = new Collection();

async function deploy() {
  try {
    if (!process.env.DISCORD_TOKEN) {
      throw new Error('DISCORD_TOKEN is missing from .env');
    }

    console.log('\n[Nexus] Loading commands...');
    await loadCommands(client);

    if (client.commands.size === 0) {
      throw new Error('No commands were loaded.');
    }

    console.log(`[Nexus] Validating ${client.commands.size} commands...`);

    const payloads = [...client.commands.values()].map((command) => {
      if (!command.data || typeof command.data.toJSON !== 'function') {
        throw new Error(`Invalid command: ${command.data?.name ?? 'unknown'}`);
      }
      return command.data.toJSON();
    });

    console.log(`[Nexus] ${payloads.length} commands passed serialization.`);
    console.log('[Nexus] Connecting to Discord...');

    await client.login(process.env.DISCORD_TOKEN);

    const success = await registerCommands(client);

    if (success !== true) {
      throw new Error('Discord command registration did not complete successfully.');
    }

    console.log('[Nexus] Deployment completed successfully!');
  } catch (error) {
    console.error('[Nexus] Deployment failed:', error.message);
    process.exitCode = 1;
  } finally {
    client.destroy();
  }
}

deploy();
