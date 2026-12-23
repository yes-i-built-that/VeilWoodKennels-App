const test = require('node:test'), assert = require('node:assert');
require('../js/config.js'); require('../js/data.js');
const V = globalThis.VWK, dog = (id, name, updatedAt = 1) => V.cleanDog({ id, name, updatedAt });

test('backup round trip keeps every field', () => {
  const d = V.cleanDog({ id: 'a', name: 'Rex', photo: 'data:image/png;base64,AAAA', createdAt: 1, updatedAt: 2, ...Object.fromEntries(V.fields.filter(f => f.key !== 'name').map(f => [f.key, f.type === 'date' ? '2024-02-03' : 'x ' + f.key])) });
  const s = { ...V.defaultSettings(), kennel: 'K' };
  assert.deepEqual(V.readBackup(V.makeBackup([d], s)), { dogs: [d], skipped: 0, settings: s });
});
test('bad files are refused and bad records skipped', () => {
  assert.throws(() => V.readBackup('nope')); assert.throws(() => V.readBackup('{}'));
  assert.throws(() => V.readBackup('{"app":"vwk-dogs","format":99,"dogs":[]}'));
  const r = V.readBackup(JSON.stringify({ app: 'vwk-dogs', format: 1, dogs: [{ id: '"><x', name: 'a' }, null, { id: 'b', name: ' ' }, { id: 'c', name: 'ok', photo: 'x" onerror="1', birthday: 5 }] }));
  assert.equal(r.skipped, 3); assert.equal(r.dogs[0].photo, ''); assert.equal(r.dogs[0].birthday, '');
});
test('merge: newest edit wins, others are kept', () => {
  const p = V.planMerge([dog('a', 'A', 5), dog('b', 'B', 5)], [dog('a', 'A2', 9), dog('b', 'B0', 1), dog('c', 'C')]);
  assert.deepEqual([p.added, p.updated, p.kept].map(l => l.map(d => d.name)), [['C'], ['A2'], ['B0']]);
});
test('age and labels', () => {
  const now = new Date(2026, 11, 23);
  assert.equal(V.age('2025-12-24', now), '11 months'); assert.equal(V.age('2023-12-23', now), '3 years'); assert.equal(V.age('2027-01-01', now), '');
  assert.equal(V.breedLabel({ breed: V.CUSTOM, breedDetail: 'Silken' }), 'Silken');
  assert.equal(V.categoryFor(null, { category: 'CUSTOM', customShort: 'SD' }).short, 'SD');
});
