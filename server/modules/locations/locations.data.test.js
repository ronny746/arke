const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeLocations, clean } = require('./locations.data');

const filler = Array.from({ length: 30 }, (_, i) => ({
  state: `State ${i}`,
  districts: Array.from({ length: 20 }, (_, j) => `District ${i}-${j}`),
}));

const dataset = (extra) => ({ states: [...filler, ...extra] });

const find = (states, name) => states.find((s) => s.name === name);

test('clean: drops brackets and extra spaces', () => {
  assert.equal(clean('Delhi (NCT)'), 'Delhi');
  assert.equal(clean('Ballari (Bellary)'), 'Ballari');
  assert.equal(clean('North East  Delhi'), 'North East Delhi');
  assert.equal(clean('Lakhimpur - Kheri'), 'Lakhimpur-Kheri');
});

test('normalizeLocations: cleans names, renames, adds big cities, sorts', () => {
  const states = normalizeLocations(dataset([
    { state: 'Haryana', districts: ['Rohtak', 'Gurgaon', 'Mewat'] },
    { state: 'Uttar Pradesh', districts: ['Allahabad', 'Lucknow', 'Lakhimpur - Kheri'] },
    { state: 'Delhi (NCT)', districts: ['New Delhi', 'South Delhi'] },
  ]));
  assert.deepEqual(find(states, 'Haryana').cities, ['Gurugram', 'Nuh', 'Rohtak']);
  const up = find(states, 'Uttar Pradesh').cities;
  for (const c of ['Prayagraj', 'Lucknow', 'Lakhimpur Kheri', 'Noida', 'Greater Noida', 'Kanpur']) assert.ok(up.includes(c), c);
  assert.ok(find(states, 'Delhi').cities.includes('Delhi'));
  const names = states.map((s) => s.name);
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b, 'en')));
});

test('normalizeLocations: Ladakh, Andaman and the merged Dadra/Daman UT', () => {
  const states = normalizeLocations(dataset([
    { state: 'Jammu and Kashmir', districts: ['Srinagar', 'Leh', 'Kargil', 'Jammu'] },
    { state: 'Dadra and Nagar Haveli (UT)', districts: ['Dadra & Nagar Haveli'] },
    { state: 'Daman and Diu (UT)', districts: ['Daman', 'Diu'] },
  ]));
  assert.deepEqual(find(states, 'Jammu and Kashmir').cities, ['Jammu', 'Srinagar']);
  assert.deepEqual(find(states, 'Ladakh').cities, ['Kargil', 'Leh']);
  assert.ok(find(states, 'Andaman and Nicobar Islands').cities.includes('Port Blair'));
  assert.deepEqual(find(states, 'Dadra and Nagar Haveli and Daman and Diu').cities, ['Dadra & Nagar Haveli', 'Daman', 'Diu']);
  assert.equal(find(states, 'Daman and Diu'), undefined);
});

test('normalizeLocations: a bad download is refused', () => {
  assert.throws(() => normalizeLocations(null));
  assert.throws(() => normalizeLocations({ states: [{ state: 'A', districts: ['x'] }] }));
  assert.throws(() => normalizeLocations({ states: Array.from({ length: 30 }, (_, i) => ({ state: `S${i}`, districts: ['x'] })) }));
});
