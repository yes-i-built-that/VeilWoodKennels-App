(() => {
  const $ = id => document.getElementById(id), main = $('main');
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  let dogs = [], sessions = [], gear = [], settings = VWK.defaultSettings(), query = '', filter = '', toastTimer;
  const DRAFT = 'vwk-draft';

  const paw = '<img class="paw" src="icons/paw.png" alt="">';
  const pic = d => d.photo ? `<img src="${d.photo}" alt="${esc(d.name)}">` : paw;
  const niceDate = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }); };
  const plural = n => `${n} dog${n === 1 ? '' : 's'}`;
  const go = h => { if (location.hash === '#' + h) route(); else location.hash = h; };

  function toast(msg, label, fn) {
    clearTimeout(toastTimer);
    const t = $('toast'); t.textContent = msg;
    if (label) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { t.textContent = ''; fn(); }; t.append(b); }
    toastTimer = setTimeout(() => { t.textContent = ''; }, label ? 12000 : 5000);
  }
  /* Resolves to the chosen button's value, or '' when closed. */
  function ask(title, body, buttons) {
    const d = $('dialog');
    d.innerHTML = `<form method="dialog"><h2 id="dialog-title">${esc(title)}</h2><p>${esc(body)}</p><div class="row">${buttons.map(([v, l, c]) => `<button value="${v}" class="${c || ''}">${esc(l)}</button>`).join('')}</div></form>`;
    d.returnValue = ''; d.showModal();
    return new Promise(ok => { d.onclose = () => ok(d.returnValue); });
  }
  const failed = e => { console.error(e); toast('That could not be saved on this device. Storage may be full or turned off (private browsing).'); };

  const readDraft = () => { try { return JSON.parse(localStorage.getItem(DRAFT)); } catch { return null; } };
  const clearDraft = () => { try { localStorage.removeItem(DRAFT); } catch { /* storage off */ } };

  const of = id => sessions.filter(s => s.dogId === id);
  const photoType = m => m.type.startsWith('image/');

  /* ---------- Dogs list ---------- */
  function cards() {
    const q = query.trim().toLowerCase();
    const list = dogs.filter(d => (!filter || d.status === filter) && (!q || [d.name, d.fullName, VWK.breedLabel(d), d.handler, d.role].join(' ').toLowerCase().includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name));
    return list.length ? list.map(d => `<li><a href="#dog-${d.id}">${pic(d)}<div><h2>${esc(d.name)}</h2>${d.breed ? `<p>${esc(VWK.breedLabel(d))}</p>` : ''}<p class="tags"><span class="patch">${esc(VWK.categoryFor(d, settings).short)}</span>${d.status ? `<span>${esc(d.status)}</span>` : ''}</p></div></a></li>`).join('')
      : '<li class="none">No dogs match. Try a different search or status.</li>';
  }
  function listView() {
    if (!dogs.length) {
      main.innerHTML = `<section class="empty"><div class="art">${paw}</div><div><h1>Add your first dog</h1><p>Start with a call name. Everything else is optional, and you can come back to it any time.</p><p class="row"><a class="btn main" href="#new">Add a dog</a><a class="btn" href="#options">Import a file</a></p></div></section>`;
      return;
    }
    main.innerHTML = `<div class="wrap"><div class="title"><h1>${esc(settings.kennel || 'Your dogs')}</h1><a class="btn main" href="#new">Add a dog</a></div>
      <div class="find"><label for="search">Search<input id="search" type="search" value="${esc(query)}" autocomplete="off"></label>
      <label for="filter">Status<select id="filter"><option value="">All</option>${VWK.statuses.map(s => `<option${s === filter ? ' selected' : ''}>${s}</option>`).join('')}</select></label></div>
      <ul class="cards" id="cards">${cards()}</ul></div>`;
    $('search').oninput = e => { query = e.target.value; $('cards').innerHTML = cards(); };
    $('filter').onchange = e => { filter = e.target.value; $('cards').innerHTML = cards(); };
  }

  /* ---------- Profile ---------- */
  function dogView(d) {
    const show = f => {
      if (f.key === 'category') return VWK.categoryFor(d, settings).long;
      if (f.key === 'breed') return VWK.breedLabel(d);
      if (f.key === 'breedDetail' || f.key === 'name') return '';
      if (f.type === 'date' && d[f.key]) { const a = VWK.age(d[f.key]); return niceDate(d[f.key]) + (a ? ` (${a}${f.key === 'birthday' ? ' old' : ' ago'})` : ''); }
      return d[f.key];
    };
    main.innerHTML = `<section class="hero"><div class="photo">${pic(d)}</div><div><h1>${esc(d.name)}</h1>${d.breed ? `<p>${esc(VWK.breedLabel(d))}</p>` : ''}<p class="tags"><span class="patch">${esc(VWK.categoryFor(d, settings).short)}</span>${d.status ? `<span>${esc(d.status)}</span>` : ''}</p>
      <p class="row"><a class="btn light" href="#edit-${d.id}">Edit</a><button class="ghost" id="share">Export</button><button class="ghost" id="remove">Remove</button></p></div></section>
      <div class="wrap facts">${VWK.sections.map(s => { const rows = s.fields.map(f => [f.label, show(f)]).filter(r => r[1]); return rows.length ? `<section><h2>${s.title}</h2><dl>${rows.map(r => `<div><dt>${r[0]}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl></section>` : ''; }).join('')}</div>${VWK.training.forDog(d)}${VWK.gear.forDog(d)}`;
    $('share').onclick = async () => {
      const logs = of(d.id), name = d.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'dog';
      const pick = logs.length ? await ask(`Export ${d.name}`, 'Would you like to include the training logs, with their photos and videos?', [['profile', 'Profile only'], ['all', 'Include training logs', 'main']]) : 'profile';
      if (pick) exportData([d], pick === 'all' ? logs : [], gear.filter(g => g.dogId === d.id), null, name);
    };
    $('remove').onclick = async () => {
      if (await ask(`Remove ${d.name}?`, `This takes ${d.name}'s profile${of(d.id).length ? ' and training logs' : ''} off this device. Export it first if you may want it later.`, [['', 'Keep'], ['yes', 'Remove', 'danger']]) !== 'yes') return;
      const logs = of(d.id);
      try { await VWK.store.removeDog(d.id, logs.map(x => x.id)); } catch (e) { return failed(e); }
      dogs = dogs.filter(x => x.id !== d.id); sessions = sessions.filter(x => x.dogId !== d.id); go('dogs');
      toast(`${d.name} was removed.`, 'Undo', async () => { try { await VWK.store.restoreDog(d, logs); dogs.push(d); sessions.push(...logs); route(); } catch (e) { failed(e); } });
    };
  }

  /* ---------- Add and edit ---------- */
  const options = (list, val, blank = 'Not set') => `<option value="">${esc(blank)}</option>` + (val && !list.includes(val) ? [val, ...list] : list).map(o => `<option${o === val ? ' selected' : ''}>${esc(o)}</option>`).join('');
  function input(f, v) {
    const id = `f-${f.key}`, a = `id="${id}" name="${f.key}"`;
    let c;
    if (f.type === 'area') c = `<textarea ${a} rows="3">${esc(v)}</textarea>`;
    else if (f.type === 'select') c = `<select ${a}>${options(f.options, v)}</select>`;
    else if (f.type === 'breed') c = `<select ${a}>${options([VWK.MIXED, VWK.CUSTOM, ...VWK.breeds], v)}</select>`;
    else if (f.type === 'category') c = `<select ${a}><option value="">Same as app (${esc(VWK.categoryFor(null, settings).short)})</option>${[...Object.keys(VWK.categories), 'CUSTOM'].map(k => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(VWK.categoryFor({ category: k }, settings).short)}</option>`).join('')}</select>`;
    else if (f.type === 'choice') c = `<select ${a}>${f.options.map(o => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    else if (f.type === 'owner') c = `<select ${a}><option value="">Shared by all dogs</option>${[...dogs].sort((x, y) => x.name.localeCompare(y.name)).map(d => `<option value="${d.id}"${d.id === v ? ' selected' : ''}>${esc(d.name)}</option>`).join('')}</select>`;
    else if (f.type === 'dog') c = `<select ${a} required><option value="">Choose a dog</option>${[...dogs].sort((x, y) => x.name.localeCompare(y.name)).map(d => `<option value="${d.id}"${d.id === v ? ' selected' : ''}>${esc(d.name)}</option>`).join('')}</select>`;
    else c = `<input ${a} type="${f.type}" value="${esc(v)}" autocomplete="off"${f.type === 'number' ? ' min="0" max="9999" step="1" inputmode="numeric"' : ''}${f.required ? ' required' : ''}>`;
    return `<div class="field${f.type === 'area' ? ' wide' : ''}" id="w-${f.key}"><label for="${id}">${f.label}${f.required ? ' (required)' : ''}</label>${c}</div>`;
  }
  function formView(dog) {
    const key = dog ? dog.id : 'new', saved = readDraft(), draft = saved?.key === key ? saved.values : null;
    const v = { ...(dog || { handler: settings.handler }), ...draft };
    let photo = VWK.cleanDog({ id: 'x', name: 'x', photo: v.photo }).photo, dirty = !!draft, busy = false;
    main.innerHTML = `<form class="wrap edit" id="form"><h1>${dog ? `Edit ${esc(dog.name)}` : 'Add a dog'}</h1>
      ${draft ? '<p class="note">Your unsaved changes were brought back. <button type="button" id="undraft">Discard them</button></p>' : ''}
      <div class="photo-edit"><div class="photo" id="preview"></div><div class="row"><label class="btn" for="photo">Choose photo</label><input class="vh" id="photo" type="file" accept="image/*"><button type="button" id="nophoto">Remove photo</button></div></div>
      ${VWK.sections.map(s => `<details${s.open || (dog && s.fields.some(f => v[f.key])) ? ' open' : ''}><summary>${s.title}</summary><div class="grid">${s.fields.map(f => input(f, v[f.key])).join('')}</div></details>`).join('')}
      <div class="bar"><button class="main" id="save">Save</button><button type="button" id="cancel">Cancel</button></div></form>`;
    const form = $('form'), leave = () => go(dog ? `dog-${dog.id}` : 'dogs');
    const values = () => ({ ...Object.fromEntries(new FormData(form)), photo });
    const keep = () => { dirty = true; try { localStorage.setItem(DRAFT, JSON.stringify({ key, values: values() })); } catch { /* draft is optional */ } };
    const paint = () => { $('preview').innerHTML = pic({ photo, name: 'Chosen photo' }); $('nophoto').hidden = !photo; };
    const breed = () => { const b = $('f-breed').value; $('w-breedDetail').hidden = b !== VWK.MIXED && b !== VWK.CUSTOM; $('w-breedDetail').firstChild.textContent = b === VWK.MIXED ? 'Breeds in the mix' : 'Breed name'; };
    paint(); breed();
    form.oninput = e => { if (e.target.id !== 'photo') keep(); };
    $('f-breed').onchange = breed;
    $('photo').onchange = async e => {
      const file = e.target.files[0]; e.target.value = ''; if (!file) return;
      busy = true;
      try { const p = (await shrink(file, 1000)).toDataURL('image/jpeg', 0.84); if (form.isConnected) { photo = p; paint(); keep(); } } catch { toast('That photo could not be opened. Try a JPEG or PNG.'); }
      busy = false;
    };
    $('nophoto').onclick = () => { photo = ''; paint(); keep(); };
    if (draft) $('undraft').onclick = () => { clearDraft(); formView(dog); };
    $('cancel').onclick = async () => {
      if (dirty && await ask('Discard your changes?', 'What you changed on this page has not been saved.', [['', 'Keep editing'], ['yes', 'Discard', 'danger']]) !== 'yes') return;
      clearDraft(); leave();
    };
    form.onsubmit = async e => {
      e.preventDefault();
      if (busy) return toast('The photo is still loading. Try again in a moment.');
      const vals = values(), now = Date.now();
      if (!vals.name.trim()) { $('f-name').value = ''; $('f-name').reportValidity(); return; }
      if (vals.breed !== VWK.MIXED && vals.breed !== VWK.CUSTOM) vals.breedDetail = '';
      const next = VWK.cleanDog({ ...vals, id: dog?.id || VWK.newId(), createdAt: dog?.createdAt || now, updatedAt: now });
      busy = true;
      try { await VWK.store.saveDog(next); } catch (err) { busy = false; return failed(err); }
      dogs = [...dogs.filter(x => x.id !== next.id), next]; clearDraft();
      navigator.storage?.persist?.().catch(() => {});
      go(`dog-${next.id}`); toast(`${next.name} was saved.`);
    };
  }
  async function shrink(file, max) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url; await img.decode();
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      return c;
    } finally { URL.revokeObjectURL(url); }
  }

  /* ---------- Options, export and import ---------- */
  async function saveFile(data, filename, type = 'application/json') {
    try {
      const file = new File([data], filename, { type });
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else { const a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
      return true;
    } catch (e) { if (e.name !== 'AbortError') toast('The file was not exported.'); return false; }
  }
  const mb = n => n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(n < 10485760 ? 1 : 0)} MB`;
  /* With photos or videos this makes a .zip. Preparing it can take a while, and iPhones only allow saving straight after a tap, so it asks for a second one. */
  async function exportData(list, logs, items, opts, name) {
    const json = VWK.makeBackup(list, opts, logs, items), media = logs.flatMap(l => l.media);
    if (!media.length) return saveFile(json, `${name}.json`);
    toast('Preparing your photos and videos…');
    let zip, missing = 0;
    try {
      const files = [{ name: 'backup.json', blob: new Blob([json]) }];
      for (const m of media) { const blob = await VWK.store.media(m.id); if (blob) files.push({ name: VWK.mediaFile(m), blob }); else missing++; }
      zip = await VWK.makeZip(files);
    } catch (e) { console.error(e); toast(e.message || 'The export could not be prepared.'); return false; }
    $('toast').textContent = '';
    if (await ask('Your export is ready', `It is ${mb(zip.size)}, with photos and videos included.${missing ? ` ${missing} could not be found on this device and are left out.` : ''}`, [['', 'Cancel'], ['yes', 'Save file', 'main']]) !== 'yes') return false;
    return saveFile(zip, `${name}.zip`, 'application/zip');
  }
  async function openBackup(file) {
    const sig = new Uint8Array(await file.slice(0, 2).arrayBuffer());
    if (sig[0] !== 0x50 || sig[1] !== 0x4b) return { ...VWK.readBackup(await file.text()), files: new Map(), root: '' };
    const files = await VWK.readZip(file), main = [...files.keys()].find(k => /(^|\/)backup\.json$/.test(k) && !k.startsWith('__MACOSX'));
    if (!main) throw new Error('That file is not a backup from this app.');
    return { ...VWK.readBackup(await (await files.get(main)()).text()), files, root: main.slice(0, -11) };
  }
  function optionsView() {
    const s = settings;
    main.innerHTML = `<div class="wrap opts"><h1>Options</h1>
      <form id="set"><h2>Terminology</h2><p>Used across the app. Any dog can have its own category.</p>
      <fieldset><legend>Category</legend>${[...Object.entries(VWK.categories).map(([k, c]) => [k, c.short, c.long]), ['CUSTOM', 'Custom', 'Use your own words']].map(([k, a, b]) => `<label class="pick" for="cat-${k}"><input type="radio" id="cat-${k}" name="category" value="${k}"${s.category === k ? ' checked' : ''}><span><b>${a}</b> ${b}</span></label>`).join('')}</fieldset>
      <div class="grid"><div class="field"><label for="customShort">Custom short name</label><input id="customShort" name="customShort" maxlength="20" value="${esc(s.customShort)}"></div><div class="field"><label for="customLong">Custom full name</label><input id="customLong" name="customLong" maxlength="80" value="${esc(s.customLong)}"></div>
      <div class="field"><label for="kennel">Kennel or team name</label><input id="kennel" name="kennel" maxlength="80" value="${esc(s.kennel)}"></div><div class="field"><label for="handler">Handler name for new dogs</label><input id="handler" name="handler" maxlength="80" value="${esc(s.handler)}"></div></div>
      <p><button class="main">Save options</button></p></form>
      <section><h2>Export and import</h2><p>Your dogs, training logs and gear are saved only on this device, in this browser. An export is your backup and how you move to another device.</p>
      <p>Last export: <b>${s.lastBackup ? new Date(s.lastBackup).toLocaleString() : 'none yet'}</b></p>
      ${sessions.some(x => x.media.length) ? `<p>Photos and videos in training logs: <b>${mb(sessions.flatMap(x => x.media).reduce((n, m) => n + m.size, 0))}</b>. They are included in the export, which can make it a large file.</p>` : ''}
      <p class="row"><button id="export"${dogs.length || gear.length ? '' : ' disabled'}>Export everything</button><label class="btn" for="import">Import a file</label><input class="vh" id="import" type="file" accept=".json,.zip,application/json,application/zip"></p></section></div>`;
    $('set').onsubmit = async e => {
      e.preventDefault();
      const next = VWK.cleanSettings({ ...settings, ...Object.fromEntries(new FormData(e.target)) });
      try { await VWK.store.saveSettings(next); settings = next; toast('Options saved.'); } catch (err) { failed(err); }
    };
    $('export').onclick = async () => {
      const n = new Date(), day = [n.getFullYear(), n.getMonth() + 1, n.getDate()].map(x => String(x).padStart(2, '0')).join('-');
      if (!await exportData(dogs, sessions, gear, settings, `vwk-dogs-${day}`)) return;
      settings = { ...settings, lastBackup: Date.now() };
      try { await VWK.store.saveSettings(settings); } catch (e) { return failed(e); }
      if (location.hash === '#options') optionsView();
    };
    $('import').onchange = async e => {
      const file = e.target.files[0]; e.target.value = ''; if (!file) return;
      let b; try { b = await openBackup(file); } catch (err) { return toast(err.message); }
      if (!b.dogs.length && !b.gear.length) return toast('There is nothing to import in that file.');
      const p = VWK.planMerge(dogs, b.dogs), t = VWK.planMerge(sessions, b.sessions), w = VWK.planMerge(gear, b.gear), here = dogs.length || gear.length;
      const bits = [`${p.added.length} new`, `${p.updated.length} with newer changes`, `${p.kept.length} already up to date here`, ...(b.sessions.length ? [`${b.sessions.length} training session${b.sessions.length === 1 ? '' : 's'}`] : []), ...(b.gear.length ? [`${b.gear.length} gear or tool item${b.gear.length === 1 ? '' : 's'}`] : [])];
      const full = !!b.settings;
      const pick = await ask(`Import ${plural(b.dogs.length)}?`, `${bits.join(', ')}.${b.skipped ? ` ${b.skipped} could not be read and will be skipped.` : ''}${full && here ? ' Adding keeps your other dogs, gear and options. Replacing removes everything here first and uses the file instead.' : ''}`,
        [['', 'Cancel'], ...(full && here ? [['replace', 'Replace everything', 'danger']] : []), ['merge', 'Add to my dogs', 'main']]);
      if (!pick) return;
      const replace = pick === 'replace', useSettings = full && (replace || !dogs.length) ? b.settings : null;
      const logs = replace ? b.sessions : [...t.added, ...t.updated], media = [];
      try {
        for (const m of logs.flatMap(l => l.media)) { const f = b.files.get(b.root + VWK.mediaFile(m)); if (f) media.push([m.id, (await f()).slice(0, undefined, m.type)]); }
      } catch (err) { return toast(err.message); }
      try {
        await VWK.store.apply({ dogs: replace ? b.dogs : [...p.added, ...p.updated], sessions: logs, gear: replace ? b.gear : [...w.added, ...w.updated], media, settings: useSettings, replace });
        await load();
      } catch (err) { return failed(err); }
      go('dogs'); toast('Import finished.');
    };
  }

  const load = async () => { [dogs, sessions, gear, settings] = await Promise.all([VWK.store.dogs(), VWK.store.sessions(), VWK.store.gear(), VWK.store.settings()]); };

  /* What training.js uses from here. */
  VWK.ui = { $, main, esc, pic, niceDate, go, toast, ask, failed, input, shrink, route, photoType, of,
    dogs: () => dogs, sessions: () => sessions, settings: () => settings, setSessions: v => { sessions = v; }, gear: () => gear, setGear: v => { gear = v; } };

  /* ---------- Pages ---------- */
  function route() {
    const h = location.hash.slice(1) || 'dogs', id = h.replace(/^(dog|edit)-/, ''), dog = dogs.find(d => d.id === id);
    if ($('dialog').open) $('dialog').close();
    VWK.training.leave();
    if (h === 'new') formView(null);
    else if (h === 'options') optionsView();
    else if (VWK.training.route(h) || VWK.gear.route(h)) { /* drawn by training.js or gear.js */ }
    else if (h.startsWith('edit-') && dog) formView(dog);
    else if (h.startsWith('dog-') && dog) dogView(dog);
    else listView();
    document.querySelectorAll('[data-nav]').forEach(a => a.dataset.nav === (h === 'options' ? h : /^(training|log)/.test(h) ? 'training' : h.startsWith('gear') ? 'gear' : 'dogs') ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    scrollTo(0, 0); main.focus({ preventScroll: true });
  }
  (async () => {
    try { await load(); }
    catch (e) { console.error(e); main.innerHTML = '<div class="wrap"><h1>Storage is turned off</h1><p>This browser is not letting the app save on this device. Leave private browsing, then open the app again.</p></div>'; return; }
    addEventListener('hashchange', route); route();
    VWK.store.sweep(VWK.training.draftMedia()).catch(console.error);
  })();
})();
