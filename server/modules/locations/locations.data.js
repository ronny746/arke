// Turns the public "Indian states and districts" dataset into our list of
// states and cities (districts plus a few big cities students actually type).
//
// Source: https://github.com/sab99r/Indian-States-And-Districts
//   { states: [ { state: 'Rajasthan', districts: ['Ajmer', ...] }, ... ] }
// Imported into MongoDB by server/scripts/import-india-locations.js and served
// to the website and app by GET /api/v1/public/locations.

const SOURCE_URL = 'https://raw.githubusercontent.com/sab99r/Indian-States-And-Districts/master/states-and-districts.json';

const clean = (s) => String(s || '')
  .replace(/\s*\([^)]*\)\s*/g, ' ') // "Delhi (NCT)" -> "Delhi", "Ballari (Bellary)" -> "Ballari"
  .replace(/\s*-\s*/g, '-')
  .replace(/\s+/g, ' ')
  .trim();

// Current official names for renamed places.
const RENAMES = {
  Gurgaon: 'Gurugram',
  Allahabad: 'Prayagraj',
  Faizabad: 'Ayodhya',
  Mewat: 'Nuh',
  'Kanshiram Nagar': 'Kasganj',
  RaeBareli: 'Rae Bareli',
  'Lakhimpur-Kheri': 'Lakhimpur Kheri',
  Shamali: 'Shamli',
};

// Big cities that are not district names in the dataset.
const EXTRA_CITIES = {
  'Uttar Pradesh': ['Noida', 'Greater Noida', 'Kanpur'],
  Karnataka: ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi'],
  Maharashtra: ['Mumbai', 'Navi Mumbai'],
  Delhi: ['Delhi'],
  Telangana: ['Warangal'],
  Gujarat: ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot'],
  'Madhya Pradesh': ['Indore', 'Bhopal'],
  'Andhra Pradesh': ['Visakhapatnam', 'Vijayawada', 'Tirupati'],
  Rajasthan: ['Jaipur', 'Kota'],
  Bihar: ['Patna'],
};

// States / UTs the dataset lacks or splits differently (post-2019/2020).
const LADAKH = ['Leh', 'Kargil'];
const PATCH_STATES = {
  Ladakh: LADAKH,
  'Andaman and Nicobar Islands': ['Port Blair', 'North and Middle Andaman', 'Nicobar'],
};
const MERGE = {
  'Dadra and Nagar Haveli': 'Dadra and Nagar Haveli and Daman and Diu',
  'Daman and Diu': 'Dadra and Nagar Haveli and Daman and Diu',
};

const sortUnique = (list) => [...new Set(list.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en'));

/**
 * @param {object} raw dataset as published at SOURCE_URL
 * @returns {{ name: string, cities: string[] }[]} sorted states with sorted cities
 * @throws when the dataset does not look right (so a bad download never
 *         replaces good data)
 */
const normalizeLocations = (raw) => {
  const states = Array.isArray(raw?.states) ? raw.states : null;
  if (!states || states.length < 25) throw new Error('Locations dataset looks wrong: too few states');

  const byState = new Map();
  const add = (state, cities) => {
    const list = byState.get(state) || [];
    byState.set(state, list.concat(cities));
  };

  for (const entry of states) {
    let name = clean(entry?.state);
    if (!name) continue;
    name = MERGE[name] || name;
    let cities = (Array.isArray(entry?.districts) ? entry.districts : [])
      .map(clean)
      .map((c) => RENAMES[c] || c);
    // Leh and Kargil are in Ladakh since 2019.
    if (name === 'Jammu and Kashmir') cities = cities.filter((c) => !LADAKH.includes(c));
    add(name, cities);
  }
  for (const [name, cities] of Object.entries(PATCH_STATES)) add(name, cities);
  for (const [name, cities] of Object.entries(EXTRA_CITIES)) {
    if (byState.has(name)) add(name, cities);
  }

  const result = [...byState.entries()]
    .map(([name, cities]) => ({ name, cities: sortUnique(cities) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
  if (result.reduce((n, s) => n + s.cities.length, 0) < 500) {
    throw new Error('Locations dataset looks wrong: too few cities');
  }
  return result;
};

module.exports = { SOURCE_URL, normalizeLocations, clean };
