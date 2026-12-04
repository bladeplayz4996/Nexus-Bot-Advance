/**
 * Nexus — seed.js
 *
 * Seeds system-wide templates from data/templates/*.json.
 * Templates are upserted (guildId: null, isSystem: true) so this is idempotent.
 *
 * Expected JSON file shape:
 *   { "name": "welcome-default", "category": "welcome", "description": "...", "payload": {...} }
 */

import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDatabase, disconnectDatabase } from './connection.js';
import { Template } from './index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const templatesDir = path.resolve(__dirname, '..', 'templates');

async function run() {
  console.log('Connecting to MongoDB...');
  await connectDatabase();

  if (!fs.existsSync(templatesDir)) {
    console.log('No data/templates/ directory — nothing to seed.');
    await disconnectDatabase();
    return;
  }

  const files = fs.readdirSync(templatesDir).filter((f) => f.endsWith('.json'));
  if (files.length === 0) {
    console.log('No template files found — nothing to seed.');
    await disconnectDatabase();
    return;
  }

  let upserted = 0;

  for (const file of files) {
    const raw = fs.readFileSync(path.join(templatesDir, file), 'utf8');
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      console.error(`  [skip] ${file}: invalid JSON (${err.message})`);
      continue;
    }

    if (!parsed.name || !parsed.payload) {
      console.error(`  [skip] ${file}: missing "name" or "payload"`);
      continue;
    }

    await Template.findOneAndUpdate(
      { name: parsed.name, isSystem: true, guildId: null },
      {
        $set: {
          name: parsed.name,
          category: parsed.category ?? 'general',
          description: parsed.description ?? '',
          payload: parsed.payload,
          isSystem: true,
          guildId: null,
        },
      },
      { upsert: true },
    );

    console.log(`  [ok]   ${file} -> "${parsed.name}"`);
    upserted++;
  }

  console.log(`Seeded ${upserted} system template(s).`);
  await disconnectDatabase();
}

run().catch((error) => {
  console.error('seed failed:', error);
  process.exit(1);
});