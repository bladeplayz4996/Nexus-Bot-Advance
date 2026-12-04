/**
 * Nexus — sync.js
 *
 * Syncs MongoDB indexes for every registered model.
 * Run after schema changes:  npm run db:sync
 */

import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from './connection.js';
import * as Models from './index.js';

async function run() {
  console.log('Connecting to MongoDB...');
  await connectDatabase();

  const entries = Object.entries(Models);
  console.log(`Syncing indexes for ${entries.length} model(s)...`);

  let ok = 0;
  let failed = 0;

  for (const [name, Model] of entries) {
    try {
      await Model.syncIndexes();
      console.log(`  [ok]   ${name}`);
      ok++;
    } catch (error) {
      console.error(`  [fail] ${name}:`, error.message);
      failed++;
    }
  }

  console.log(`Done. ${ok} ok, ${failed} failed.`);

  await disconnectDatabase();
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((error) => {
  console.error('sync failed:', error);
  process.exit(1);
});