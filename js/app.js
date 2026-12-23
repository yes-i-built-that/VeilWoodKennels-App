(() => {
  const $ = id => document.getElementById(id), main = $('main');
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  let dogs = [], settings = VWK.defaultSettings(), query = '', filter = '', toastTimer;
  const DRAFT = 'vwk-draft';

  const head = `<svg viewBox="0 0 120 120" aria-hidden="true"><path fill="#b9d9d6" d="M0 0h120v120H0z"/><path fill="#d9472b" d="M18 120c3-24 20-35 42-35s39 11 42 35z"/><path fill="#fff" d="M50 104h20v9H50z"/><path fill="#8a5a3c" d="M33 38c0-18 54-18 54 0l3 24c0 20-14 34-30 34S30 82 30 62z"/><path fill="#5b3826" d="M36 28C20 26 14 44 18 66c2 10 12 8 14-2zM84 28c16-2 22 16 18 38-2 10-12 8-14-2z"/><path fill="#f3e3d3" d="M55 26h10l3 30c12 3 14 14 11 22-4 11-34 11-38 0-3-8-1-19 11-22z"/><path fill="#251c18" d="M51 62c0-6 18-6 18 0 0 5-5 9-9 9s-9-4-9-9z"/><path fill="none" stroke="#251c18" stroke-width="2.5" stroke-linecap="round" d="M60 70v6m-9 2c3 4 9 3 9-2 0 5 6 6 9 2"/><circle cx="45" cy="50" r="4" fill="#251c18"/><circle cx="75" cy="50" r="4" fill="#251c18"/></svg>`;
  const pic = d => d.photo ? `<img src="${d.photo}" alt="${esc(d.name)}">` : head;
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
      main.innerHTML = `<section class="empty"><div class="art">${head}</div><div><h1>Add your first dog</h1><p>Start with a call name. Everything else is optional, and you can come back to it any time.</p><p class="row"><a class="btn main" href="#new">Add a dog</a><a class="btn" href="#options">Import a file</a></p></div></section>`;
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
      <div class="wrap facts">${VWK.sections.map(s => { const rows = s.fields.map(f => [f.label, show(f)]).filter(r => r[1]); return rows.length ? `<section><h2>${s.title}</h2><dl>${rows.map(r => `<div><dt>${r[0]}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl></section>` : ''; }).join('')}</div>`;
    $('share').onclick = () => saveFile(VWK.makeBackup([d]), `${d.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'dog'}.json`);
    $('remove').onclick = async () => {
      if (await ask(`Remove ${d.name}?`, `This takes ${d.name}'s profile off this device. Export it first if you may want it later.`, [['', 'Keep'], ['yes', 'Remove', 'danger']]) !== 'yes') return;
      try { await VWK.store.removeDog(d.id); } catch (e) { return failed(e); }
      dogs = dogs.filter(x => x.id !== d.id); go('dogs');
      toast(`${d.name} was removed.`, 'Undo', async () => { try { await VWK.store.saveDog(d); dogs.push(d); route(); } catch (e) { failed(e); } });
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
    else c = `<input ${a} type="${f.type}" value="${esc(v)}" autocomplete="off"${f.required ? ' required' : ''}>`;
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
      try { const p = await shrink(file); if (form.isConnected) { photo = p; paint(); keep(); } } catch { toast('That photo could not be opened. Try a JPEG or PNG.'); }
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
  async function shrink(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url; await img.decode();
      const k = Math.min(1, 1000 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.84);
    } finally { URL.revokeObjectURL(url); }
  }

  /* ---------- Options, export and import ---------- */
  async function saveFile(data, filename) {
    try {
      if (window.claude?.use) {
        const dl = await window.claude.use('downloads');
        if (!dl) { toast('Exporting is not available in this preview.'); return false; }
        await dl.save({ filename, data });
      } else {
        const file = new File([data], filename, { type: 'application/json' });
        if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
        else { const a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
      }
      return true;
    } catch (e) { if (e.name !== 'AbortError') toast('The file was not exported.'); return false; }
  }
  function optionsView() {
    const s = settings;
    main.innerHTML = `<div class="wrap opts"><h1>Options</h1>
      <form id="set"><h2>Terminology</h2><p>Used across the app. Any dog can have its own category.</p>
      <fieldset><legend>Category</legend>${[...Object.entries(VWK.categories).map(([k, c]) => [k, c.short, c.long]), ['CUSTOM', 'Custom', 'Use your own words']].map(([k, a, b]) => `<label class="pick" for="cat-${k}"><input type="radio" id="cat-${k}" name="category" value="${k}"${s.category === k ? ' checked' : ''}><span><b>${a}</b> ${b}</span></label>`).join('')}</fieldset>
      <div class="grid"><div class="field"><label for="customShort">Custom short name</label><input id="customShort" name="customShort" maxlength="20" value="${esc(s.customShort)}"></div><div class="field"><label for="customLong">Custom full name</label><input id="customLong" name="customLong" maxlength="80" value="${esc(s.customLong)}"></div>
      <div class="field"><label for="kennel">Kennel or team name</label><input id="kennel" name="kennel" maxlength="80" value="${esc(s.kennel)}"></div><div class="field"><label for="handler">Handler name for new dogs</label><input id="handler" name="handler" maxlength="80" value="${esc(s.handler)}"></div></div>
      <p><button class="main">Save options</button></p></form>
      <section><h2>Export and import</h2><p>Your dogs are saved only on this device, in this browser. An export is your backup and how you move to another device.</p>
      <p>Last export: <b>${s.lastBackup ? new Date(s.lastBackup).toLocaleString() : 'none yet'}</b></p>
      <p class="row"><button id="export"${dogs.length ? '' : ' disabled'}>Export everything</button><label class="btn" for="import">Import a file</label><input class="vh" id="import" type="file" accept=".json,application/json"></p></section></div>`;
    $('set').onsubmit = async e => {
      e.preventDefault();
      const next = VWK.cleanSettings({ ...settings, ...Object.fromEntries(new FormData(e.target)) });
      try { await VWK.store.saveSettings(next); settings = next; toast('Options saved.'); } catch (err) { failed(err); }
    };
    $('export').onclick = async () => {
      const n = new Date(), day = [n.getFullYear(), n.getMonth() + 1, n.getDate()].map(x => String(x).padStart(2, '0')).join('-');
      if (!await saveFile(VWK.makeBackup(dogs, settings), `vwk-dogs-${day}.json`)) return;
      settings = { ...settings, lastBackup: Date.now() };
      try { await VWK.store.saveSettings(settings); } catch (e) { return failed(e); }
      if (location.hash === '#options') optionsView();
    };
    $('import').onchange = async e => {
      const file = e.target.files[0]; e.target.value = ''; if (!file) return;
      let b; try { b = VWK.readBackup(await file.text()); } catch (err) { return toast(err.message); }
      if (!b.dogs.length) return toast('There are no dogs in that file.');
      const p = VWK.planMerge(dogs, b.dogs);
      const bits = [`${p.added.length} new`, `${p.updated.length} with newer changes`, `${p.kept.length} already up to date here`];
      const full = !!b.settings;
      const pick = await ask(`Import ${plural(b.dogs.length)}?`, `${bits.join(', ')}.${b.skipped ? ` ${b.skipped} could not be read and will be skipped.` : ''}${full && dogs.length ? ' Adding keeps your other dogs and options. Replacing removes everything here first and uses the file instead.' : ''}`,
        [['', 'Cancel'], ...(full && dogs.length ? [['replace', 'Replace everything', 'danger']] : []), ['merge', 'Add to my dogs', 'main']]);
      if (!pick) return;
      const replace = pick === 'replace', useSettings = full && (replace || !dogs.length) ? b.settings : null;
      try {
        await VWK.store.apply({ dogs: replace ? b.dogs : [...p.added, ...p.updated], settings: useSettings, replace });
        [dogs, settings] = await Promise.all([VWK.store.dogs(), VWK.store.settings()]);
      } catch (err) { return failed(err); }
      go('dogs'); toast('Import finished.');
    };
  }

  /* ---------- Pages ---------- */
  function route() {
    const h = location.hash.slice(1) || 'dogs', id = h.replace(/^(dog|edit)-/, ''), dog = dogs.find(d => d.id === id);
    if ($('dialog').open) $('dialog').close();
    if (h === 'new') formView(null);
    else if (h === 'options') optionsView();
    else if (h.startsWith('edit-') && dog) formView(dog);
    else if (h.startsWith('dog-') && dog) dogView(dog);
    else listView();
    document.querySelectorAll('[data-nav]').forEach(a => (a.dataset.nav === 'options') === (h === 'options') ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    scrollTo(0, 0); main.focus({ preventScroll: true });
  }
  (async () => {
    try { [dogs, settings] = await Promise.all([VWK.store.dogs(), VWK.store.settings()]); }
    catch (e) { console.error(e); main.innerHTML = '<div class="wrap"><h1>Storage is turned off</h1><p>This browser is not letting the app save on this device. Leave private browsing, then open the app again.</p></div>'; return; }
    addEventListener('hashchange', route); route();
  })();
})();
