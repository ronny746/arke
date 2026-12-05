#!/usr/bin/env node
// Imports Indian states and cities from the public dataset into MongoDB
// (collection indiastates), so GET /api/v1/public/locations can serve them.
//
//   node server/scripts/import-india-locations.js --dry-run
//   node server/scripts/import-india-locations.js
//   node server/scripts/import-india-locations.js --url=https://.../file.json
//
// Safe to re-run: states are upserted by name and states no longer in the
// dataset are removed. A download that doesn't look right changes nothing.
require('dotenv').config();
const mongoose = require('mongoose');
const IndiaState = require('../modules/locations/location.model');
const { SOURCE_URL, normalizeLocations } = require('../modules/locations/locations.data');

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');

const main = async () => {
  const dryRun = process.argv.includes('--dry-run');
  const url = arg('url') || SOURCE_URL;

  const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
  const states = normalizeLocations(await res.json());
  const cityCount = states.reduce((n, s) => n + s.cities.length, 0);
  console.log(`Fetched ${states.length} states/UTs, ${cityCount} cities from ${url}`);

  if (dryRun) {
    states.forEach((s) => console.log(`  ${s.name} (${s.cities.length}): ${s.cities.slice(0, 6).join(', ')}${s.cities.length > 6 ? ', …' : ''}`));
    console.log('Dry run: nothing saved.');
    return;
  }

  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!uri) throw new Error('MONGODB_URI is not set');
  await mongoose.connect(uri);
  try {
    await IndiaState.bulkWrite(states.map((s) => ({
      updateOne: {
        filter: { name: s.name },
        update: { $set: { cities: s.cities, source: url } },
        upsert: true,
      },
    })));
    const removed = await IndiaState.collection.deleteMany({ name: { $nin: states.map((s) => s.name) } });
    console.log(`Saved ${states.length} states/UTs (${removed.deletedCount} old removed).`);
  } finally {
    await mongoose.disconnect();
  }
};

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
