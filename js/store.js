/* On-device storage (IndexedDB). Nothing is sent anywhere. */
(() => {
  let opening;
  const open = () => opening ??= new Promise((ok, no) => {
    const r = indexedDB.open('vwk-dogs', 3);
    r.onupgradeneeded = e => {
      if (e.oldVersion < 1) { r.result.createObjectStore('dogs', { keyPath: 'id' }); r.result.createObjectStore('settings'); }
      if (e.oldVersion < 2) { r.result.createObjectStore('sessions', { keyPath: 'id' }); r.result.createObjectStore('media'); }
      if (e.oldVersion < 3) r.result.createObjectStore('gear', { keyPath: 'id' });
    };
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); };
    r.onerror = () => no(r.error);
  });
  const write = async fn => {
    const t = (await open()).transaction(['dogs', 'settings', 'sessions', 'media', 'gear'], 'readwrite');
    return new Promise((ok, no) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error); fn(...['dogs', 'settings', 'sessions', 'media', 'gear'].map(n => t.objectStore(n))); });
  };
  const get = async (store, fn) => {
    const r = fn((await open()).transaction(store).objectStore(store));
    return new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  };
  VWK.store = {
    dogs: () => get('dogs', s => s.getAll()),
    settings: async () => VWK.cleanSettings(await get('settings', s => s.get('main'))),
    saveDog: d => write(s => s.put(d)),
    /* Removing leaves photos and videos behind so Undo works. sweep() clears them the next time the app opens. */
    removeDog: (id, sessionIds) => write((d, _, s) => { d.delete(id); sessionIds.forEach(x => s.delete(x)); }),
    restoreDog: (dog, list) => write((d, _, s) => { d.put(dog); list.forEach(x => s.put(x)); }),
    gear: () => get('gear', s => s.getAll()),
    saveGear: v => write((d, o, s, m, g) => g.put(v)),
    removeGear: (id, changed) => write((d, o, s, m, g) => { g.delete(id); changed.forEach(x => s.put(x)); }),
    /* Sessions saved before a field existed get its empty value. */
    sessions: async () => (await get('sessions', s => s.getAll())).map(VWK.cleanSession).filter(Boolean),
    saveSession: v => write((d, o, s) => s.put(v)),
    removeSession: id => write((d, o, s) => s.delete(id)),
    media: id => get('media', s => s.get(id)),
    saveMedia: (id, blob) => write((d, o, s, m) => m.put(blob, id)),
    sweep: keep => write((d, o, s, m) => {
      const all = s.getAll();
      all.onsuccess = () => { const used = new Set([...keep, ...all.result.flatMap(x => x.media.map(y => y.id))]), keys = m.getAllKeys(); keys.onsuccess = () => keys.result.forEach(k => { if (!used.has(k)) m.delete(k); }); };
    }),
    saveSettings: v => write((_, s) => s.put(v, 'main')),
    /* All or nothing: a failed import leaves existing data alone. */
    apply: ({ dogs, sessions, gear, media, settings, replace }) => write((s, o, t, m, g) => { if (replace) { s.clear(); t.clear(); g.clear(); } gear.forEach(x => g.put(x)); dogs.forEach(d => s.put(d)); sessions.forEach(x => t.put(x)); media.forEach(([id, b]) => m.put(b, id)); if (settings) o.put(settings, 'main'); })
  };
})();
