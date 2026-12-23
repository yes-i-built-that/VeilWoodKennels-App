const test = require('node:test'), assert = require('node:assert');
require('../js/config.js'); require('../js/data.js'); require('../js/zip.js');
const V = globalThis.VWK, dog = (id, name, updatedAt = 1) => V.cleanDog({ id, name, updatedAt });

test('backup round trip keeps every field', () => {
  const d = V.cleanDog({ id: 'a', name: 'Rex', photo: 'data:image/png;base64,AAAA', createdAt: 1, updatedAt: 2, ...Object.fromEntries(V.fields.filter(f => f.key !== 'name').map(f => [f.key, f.type === 'date' ? '2024-02-03' : 'x ' + f.key])) });
  const s = { ...V.defaultSettings(), kennel: 'K' };
  assert.deepEqual(V.readBackup(V.makeBackup([d], s)), { dogs: [d], sessions: [], gear: [], skipped: 0, settings: s });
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

const ses = (id, extra) => V.cleanSession({ id, dogId: 'a', date: '2026-01-02', updatedAt: 1, ...extra });
test('session round trip, and sessions without a dog are skipped', () => {
  const s = ses('s1', { time: '09:30', minutes: '15', notes: 'n', skills: [{ name: 'Sit', stage: 'Learning' }], custom: [{ label: 'L', value: 'v' }], media: [{ id: 'm', type: 'video/mp4', name: 'v.mp4', size: 3 }] });
  const r = V.readBackup(V.makeBackup([dog('a', 'A')], null, [s, ses('s2', { dogId: 'zz' })]));
  assert.deepEqual(r.sessions, [s]); assert.equal(r.skipped, 1);
  assert.deepEqual(ses('s3', { media: [{ id: 'm', type: 'text/html' }, { id: '../x', type: 'image/png' }] }).media, []);
});
test('format 1 backups still open', () => {
  const r = V.readBackup(JSON.stringify({ app: 'vwk-dogs', format: 1, dogs: [{ id: 'a', name: 'A' }] }));
  assert.equal(r.dogs.length, 1); assert.deepEqual(r.sessions, []);
});
test('skill progress uses the newest stage', () => {
  const p = V.skillProgress([ses('1', { date: '2026-01-01', skills: [{ name: 'sit', stage: 'Introduced' }] }), ses('2', { date: '2026-01-05', skills: [{ name: 'Sit', stage: 'Proofing' }] }), ses('3', { date: '2026-01-09', skills: [{ name: 'Sit' }] })]);
  assert.deepEqual(p, [{ name: 'Sit', stage: 'Proofing', last: '2026-01-09' }]);
});
test('zip files: ours, compressed ones, and damaged ones', async () => {
  const { execFileSync } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vwk-')), a = path.join(dir, 'a.zip'), b = path.join(dir, 'b.zip');
  const data = Buffer.alloc(5e6, 'dog'), zip = await V.makeZip([{ name: 'backup.json', blob: new Blob(['{}']) }, { name: 'media/x.mp4', blob: new Blob([data]) }]);
  fs.writeFileSync(a, Buffer.from(await zip.arrayBuffer()));
  execFileSync('python3', ['-c', 'import zipfile,sys\nz=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None\nw=zipfile.ZipFile(sys.argv[2],"w",zipfile.ZIP_DEFLATED)\n[w.writestr("f/"+n,z.read(n)) for n in z.namelist()];w.close()', a, b]);
  assert.ok(Buffer.from(await (await (await V.readZip(zip)).get('media/x.mp4')()).arrayBuffer()).equals(data));
  assert.ok(Buffer.from(await (await (await V.readZip(new Blob([fs.readFileSync(b)]))).get('f/media/x.mp4')()).arrayBuffer()).equals(data));
  await assert.rejects(V.readZip(zip.slice(0, 4e6)));
  fs.rmSync(dir, { recursive: true });
});

test('gear round trip, and sessions keep the gear used', () => {
  const g = V.cleanGear({ id: 'g1', name: 'Red vest', kind: 'Gear', dogId: 'a', condition: 'Good', acquired: '2026-01-01' });
  const s = ses('s1', { items: [{ id: 'g1', kind: 'Gear', name: 'Red vest' }, { id: 'g2', kind: 'nope' }] });
  const r = V.readBackup(V.makeBackup([dog('a', 'A')], null, [s], [g, { id: 'bad' }]));
  assert.deepEqual(r.gear, [g]); assert.equal(r.skipped, 1); assert.deepEqual(r.sessions[0].items, [{ id: 'g1', kind: 'Gear', name: 'Red vest' }]);
});
