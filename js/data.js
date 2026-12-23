/* Pure data rules: cleaning, backups and merging. No page or storage code here. */
(() => {
  const FORMAT = 3; // 1: dogs only. 2: adds training sessions. 3: adds gear.
  const text = (v, max = 10000) => typeof v === 'string' ? v.slice(0, max) : '';
  const isDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const isPhoto = v => typeof v === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v);
  const isId = v => typeof v === 'string' && /^[A-Za-z0-9-]{1,64}$/.test(v);
  const stamp = v => typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0;

  VWK.newId = () => crypto.randomUUID ? crypto.randomUUID()
    : [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');

  VWK.cleanDog = raw => {
    if (!raw || typeof raw !== 'object' || !isId(raw.id) || !text(raw.name).trim()) return null;
    const dog = { id: raw.id, createdAt: stamp(raw.createdAt), updatedAt: stamp(raw.updatedAt), photo: isPhoto(raw.photo) ? raw.photo : '' };
    for (const f of VWK.fields) dog[f.key] = f.type === 'date' ? (isDate(raw[f.key]) ? raw[f.key] : '') : text(raw[f.key]).trim();
    return dog;
  };

  const pairs = (list, a, b) => (Array.isArray(list) ? list : []).slice(0, 200).map(x => ({ [a]: text(x?.[a], 200).trim(), [b]: text(x?.[b]).trim() })).filter(x => x[a]);
  VWK.cleanSession = raw => {
    if (!raw || typeof raw !== 'object' || !isId(raw.id) || !isId(raw.dogId) || !isDate(raw.date)) return null;
    const s = { id: raw.id, createdAt: stamp(raw.createdAt), updatedAt: stamp(raw.updatedAt) };
    for (const f of VWK.sessionFields) s[f.key] = text(raw[f.key]).trim();
    if (!/^\d{2}:\d{2}$/.test(s.time)) s.time = '';
    if (!/^\d{1,4}$/.test(s.minutes)) s.minutes = '';
    s.skills = pairs(raw.skills, 'name', 'stage');
    s.custom = pairs(raw.custom, 'label', 'value');
    /* Gear used, with its name kept in case the item is removed later. */
    s.items = (Array.isArray(raw.items) ? raw.items : []).filter(i => i && isId(i.id) && VWK.gearKinds.includes(i.kind)).map(i => ({ id: i.id, kind: i.kind, name: text(i.name, 200) }));
    s.media = (Array.isArray(raw.media) ? raw.media : []).filter(m => m && isId(m.id) && /^(image|video)\/[\w.+-]+$/.test(m.type)).map(m => ({ id: m.id, type: m.type, name: text(m.name, 200), size: stamp(m.size) }));
    return s;
  };
  VWK.cleanGear = raw => {
    if (!raw || typeof raw !== 'object' || !isId(raw.id) || !text(raw.name).trim()) return null;
    const g = { id: raw.id, createdAt: stamp(raw.createdAt), updatedAt: stamp(raw.updatedAt), photo: isPhoto(raw.photo) ? raw.photo : '' };
    for (const f of VWK.gearFields) g[f.key] = f.type === 'date' ? (isDate(raw[f.key]) ? raw[f.key] : '') : text(raw[f.key]).trim();
    if (!VWK.gearKinds.includes(g.kind)) g.kind = VWK.gearKinds[0];
    if (!isId(g.dogId)) g.dogId = '';
    return g;
  };
  VWK.newestFirst = (a, b) => (b.date + b.time).localeCompare(a.date + a.time) || b.createdAt - a.createdAt;
  /* A dog's current stage in each skill is the one from the newest session that set it. */
  VWK.skillProgress = sessions => {
    const found = new Map();
    for (const s of [...sessions].sort(VWK.newestFirst)) for (const k of s.skills) {
      const id = k.name.toLowerCase(), old = found.get(id);
      if (!old) found.set(id, { name: k.name, stage: k.stage, last: s.date });
      else if (!old.stage) old.stage = k.stage;
    }
    return [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
  };
  VWK.mediaFile = m => `media/${m.id}.${{ 'image/jpeg': 'jpg', 'video/quicktime': 'mov' }[m.type] || m.type.split('/')[1].replace(/\W/g, '')}`;

  VWK.defaultSettings = () => ({ kennel: '', handler: '', category: 'SSD', customShort: '', customLong: '', lastBackup: 0 });
  VWK.cleanSettings = raw => {
    const s = VWK.defaultSettings();
    if (!raw || typeof raw !== 'object') return s;
    for (const k of ['kennel', 'handler', 'customShort', 'customLong']) s[k] = text(raw[k], 200).trim();
    if (raw.category === 'CUSTOM' || Object.hasOwn(VWK.categories, raw.category)) s.category = raw.category;
    s.lastBackup = stamp(raw.lastBackup);
    return s;
  };

  VWK.makeBackup = (dogs, settings, sessions = [], gear = []) => JSON.stringify({ app: 'vwk-dogs', format: FORMAT, exportedAt: new Date().toISOString(), dogs, sessions, gear, ...(settings ? { settings } : {}) }, null, 1);

  VWK.readBackup = json => {
    let d;
    try { d = JSON.parse(json); } catch { throw new Error('That file could not be read. Choose a .json file exported from this app.'); }
    if (!d || d.app !== 'vwk-dogs' || !Array.isArray(d.dogs)) throw new Error('That file is not a backup from this app.');
    if (!(d.format <= FORMAT)) throw new Error('That file came from a newer version of the app. Update this one first.');
    const dogs = d.dogs.map(VWK.cleanDog).filter(Boolean);
    const has = new Set(dogs.map(x => x.id)), rawSessions = Array.isArray(d.sessions) ? d.sessions : [];
    const sessions = rawSessions.map(VWK.cleanSession).filter(s => s && has.has(s.dogId));
    const rawGear = Array.isArray(d.gear) ? d.gear : [], gear = rawGear.map(VWK.cleanGear).filter(Boolean);
    return { dogs, sessions, gear, skipped: d.dogs.length - dogs.length + rawSessions.length - sessions.length + rawGear.length - gear.length, settings: d.settings ? VWK.cleanSettings(d.settings) : null };
  };

  /* For dogs, sessions or gear. Same one in both places: the most recently edited one wins. */
  VWK.planMerge = (current, incoming) => {
    const mine = new Map(current.map(d => [d.id, d])), plan = { added: [], updated: [], kept: [] };
    for (const d of new Map(incoming.map(d => [d.id, d])).values()) {
      const old = mine.get(d.id);
      (!old ? plan.added : d.updatedAt > old.updatedAt ? plan.updated : plan.kept).push(d);
    }
    return plan;
  };

  VWK.categoryFor = (dog, s) => {
    const key = dog?.category || s.category;
    if (key === 'CUSTOM') return { short: s.customShort || 'Custom', long: s.customLong || s.customShort || 'Custom' };
    return VWK.categories[key] || { short: key, long: key };
  };
  VWK.breedLabel = d => d.breed === VWK.CUSTOM ? d.breedDetail || VWK.CUSTOM
    : d.breed === VWK.MIXED && d.breedDetail ? `${VWK.MIXED} (${d.breedDetail})` : d.breed;

  VWK.age = (iso, now = new Date()) => {
    if (!isDate(iso)) return '';
    const [y, m, d] = iso.split('-').map(Number);
    let months = (now.getFullYear() - y) * 12 + now.getMonth() + 1 - m;
    if (now.getDate() < d) months--;
    if (months < 0) return '';
    if (months < 1) return 'under a month';
    const n = months < 24 ? months : Math.floor(months / 12), unit = months < 24 ? 'month' : 'year';
    return `${n} ${unit}${n === 1 ? '' : 's'}`;
  };
})();
