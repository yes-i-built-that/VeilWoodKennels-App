/* On-device storage (IndexedDB). Nothing is sent anywhere. */
(() => {
  let opening;
  const open = () => opening ??= new Promise((ok, no) => {
    const r = indexedDB.open('vwk-dogs', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('dogs', { keyPath: 'id' }); r.result.createObjectStore('settings'); };
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); };
    r.onerror = () => no(r.error);
  });
  const write = async fn => {
    const t = (await open()).transaction(['dogs', 'settings'], 'readwrite');
    return new Promise((ok, no) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error); fn(t.objectStore('dogs'), t.objectStore('settings')); });
  };
  const get = async (store, fn) => {
    const r = fn((await open()).transaction(store).objectStore(store));
    return new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  };
  VWK.store = {
    dogs: () => get('dogs', s => s.getAll()),
    settings: async () => VWK.cleanSettings(await get('settings', s => s.get('main'))),
    saveDog: d => write(s => s.put(d)),
    removeDog: id => write(s => s.delete(id)),
    saveSettings: v => write((_, s) => s.put(v, 'main')),
    /* All or nothing: a failed import leaves existing data alone. */
    apply: ({ dogs, settings, replace }) => write((s, o) => { if (replace) s.clear(); dogs.forEach(d => s.put(d)); if (settings) o.put(settings, 'main'); })
  };
})();
