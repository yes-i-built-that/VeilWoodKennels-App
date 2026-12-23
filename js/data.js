/* Pure data rules: cleaning, backups and merging. No page or storage code here. */
(() => {
  const FORMAT = 1;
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

  VWK.defaultSettings = () => ({ kennel: '', handler: '', category: 'SSD', customShort: '', customLong: '', lastBackup: 0 });
  VWK.cleanSettings = raw => {
    const s = VWK.defaultSettings();
    if (!raw || typeof raw !== 'object') return s;
    for (const k of ['kennel', 'handler', 'customShort', 'customLong']) s[k] = text(raw[k], 200).trim();
    if (raw.category === 'CUSTOM' || Object.hasOwn(VWK.categories, raw.category)) s.category = raw.category;
    s.lastBackup = stamp(raw.lastBackup);
    return s;
  };

  VWK.makeBackup = (dogs, settings) => JSON.stringify({ app: 'vwk-dogs', format: FORMAT, exportedAt: new Date().toISOString(), dogs, ...(settings ? { settings } : {}) }, null, 1);

  VWK.readBackup = json => {
    let d;
    try { d = JSON.parse(json); } catch { throw new Error('That file could not be read. Choose a .json file exported from this app.'); }
    if (!d || d.app !== 'vwk-dogs' || !Array.isArray(d.dogs)) throw new Error('That file is not a backup from this app.');
    if (!(d.format <= FORMAT)) throw new Error('That file came from a newer version of the app. Update this one first.');
    const dogs = d.dogs.map(VWK.cleanDog).filter(Boolean);
    return { dogs, skipped: d.dogs.length - dogs.length, settings: d.settings ? VWK.cleanSettings(d.settings) : null };
  };

  /* Same dog in both places: the most recently edited one wins. */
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
