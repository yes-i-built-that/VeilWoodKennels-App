/* Gear and training tools: the list, one item, and the add/edit form. */
(() => {
  const G = VWK.gear = {}, DRAFT = 'vwk-draft-gear', UI = () => VWK.ui;
  let query = '', kind = '', owner = '';
  const readDraft = () => { try { return JSON.parse(localStorage.getItem(DRAFT)); } catch { return null; } };
  const clearDraft = () => { try { localStorage.removeItem(DRAFT); } catch { /* storage off */ } };
  const ownerOf = g => UI().dogs().find(d => d.id === g.dogId);
  const usedIn = g => UI().sessions().filter(s => s.items.some(i => i.id === g.id)).sort(VWK.newestFirst);
  const byName = (a, b) => a.name.localeCompare(b.name);

  const card = g => {
    const { esc, pic } = UI();
    return `<li><a href="#gear-${g.id}">${pic(g)}<div><h2>${esc(g.name)}</h2><p>${esc([g.type || g.kind, g.color].filter(Boolean).join(', '))}</p><p class="tags"><span class="patch">${esc(ownerOf(g)?.name || 'Shared')}</span>${g.condition ? `<span>${esc(g.condition)}</span>` : ''}</p></div></a></li>`;
  };

  /* Items to offer for a session: this dog's and shared ones. Retired items only if already chosen. */
  G.choices = (itemKind, dogId, chosen) => UI().gear().filter(g => g.kind === itemKind && (chosen.has(g.id) || (g.condition !== 'Retired' && (!dogId || !ownerOf(g) || g.dogId === dogId)))).sort(byName);
  /* Uses the item's current name, or the saved one if it has been removed. */
  G.nameOf = i => UI().gear().find(g => g.id === i.id)?.name || i.name;

  G.forDog = d => {
    const list = UI().gear().filter(g => g.dogId === d.id).sort(byName);
    return `<section class="wrap train"><div class="title"><h2>Gear and tools</h2><a class="btn" href="#gearnew-${d.id}">Add an item</a></div>${list.length ? `<ul class="cards">${list.map(card).join('')}</ul>` : '<p>Nothing assigned yet. Shared items are in the Gear tab.</p>'}</section>`;
  };

  function listView() {
    const { $, main, esc, gear, dogs } = UI();
    if (!gear().length) { main.innerHTML = '<div class="wrap"><h1>Gear and tools</h1><p>Add your vests, leashes, clickers and anything else you use. You can then choose them when you log a training session.</p><p><a class="btn main" href="#gearnew">Add an item</a></p></div>'; return; }
    main.innerHTML = `<div class="wrap"><div class="title"><h1>Gear and tools</h1><a class="btn main" href="#gearnew">Add an item</a></div>
      <div class="find three"><label for="gsearch">Search<input id="gsearch" type="search" value="${esc(query)}" autocomplete="off"></label>
      <label for="gkind">Kind<select id="gkind"><option value="">All</option>${VWK.gearKinds.map(k => `<option${k === kind ? ' selected' : ''}>${k}</option>`).join('')}</select></label>
      <label for="gdog">Used by<select id="gdog"><option value="">Everyone</option><option value="shared"${owner === 'shared' ? ' selected' : ''}>Shared</option>${[...dogs()].sort(byName).map(d => `<option value="${d.id}"${d.id === owner ? ' selected' : ''}>${esc(d.name)}</option>`).join('')}</select></label></div>
      <ul class="cards" id="glist"></ul></div>`;
    const draw = () => {
      const q = query.trim().toLowerCase();
      $('glist').innerHTML = gear().filter(g => (!kind || g.kind === kind) && (!owner || (owner === 'shared' ? !ownerOf(g) : g.dogId === owner)) && (!q || [g.name, g.type, g.color, g.size, g.condition, g.notes, ownerOf(g)?.name].join(' ').toLowerCase().includes(q))).sort(byName).map(card).join('') || '<li class="none">No items match.</li>';
    };
    $('gsearch').oninput = e => { query = e.target.value; draw(); };
    $('gkind').onchange = e => { kind = e.target.value; draw(); };
    $('gdog').onchange = e => { owner = e.target.value; draw(); };
    draw();
  }

  function itemView(g) {
    const { $, main, esc, pic, niceDate, ask, go, toast, failed, gear, setGear, sessions, setSessions, route } = UI(), used = usedIn(g);
    const show = f => f.key === 'name' ? '' : f.type === 'owner' ? ownerOf(g)?.name || 'Shared by all dogs' : f.type === 'date' && g[f.key] ? niceDate(g[f.key]) : g[f.key];
    main.innerHTML = `<section class="hero"><div class="photo">${pic(g)}</div><div><h1>${esc(g.name)}</h1><p>${esc(g.type || g.kind)}</p><p class="tags"><span class="patch">${esc(ownerOf(g)?.name || 'Shared')}</span>${g.condition ? `<span>${esc(g.condition)}</span>` : ''}</p>
      <p class="row"><a class="btn light" href="#gearedit-${g.id}">Edit</a><button class="ghost" id="remove">Remove</button></p></div></section>
      <div class="wrap facts"><section><h2>Details</h2><dl>${VWK.gearFields.map(f => [f.label, show(f)]).filter(r => r[1]).map(r => `<div><dt>${r[0]}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl></section></div>
      <section class="wrap train"><h2>Training sessions</h2>${used.length ? `<p>Used in ${used.length} session${used.length === 1 ? '' : 's'}, most recently on ${niceDate(used[0].date)}.</p><ul class="logs">${used.slice(0, 5).map(s => VWK.training.row(s, true)).join('')}</ul>` : '<p>Not used in a logged session yet.</p>'}</section>`;
    $('remove').onclick = async () => {
      if (await ask(`Remove ${g.name}?`, 'Sessions that used it will still show its name. If it is just worn out, you can set its condition to Retired instead.', [['', 'Keep'], ['yes', 'Remove', 'danger']]) !== 'yes') return;
      /* Past sessions keep the item's latest name. */
      const kept = new Map(usedIn(g).map(s => [s.id, { ...s, items: s.items.map(i => i.id === g.id ? { ...i, name: g.name } : i) }]));
      try { await VWK.store.removeGear(g.id, [...kept.values()]); } catch (e) { return failed(e); }
      setSessions(sessions().map(s => kept.get(s.id) || s));
      setGear(gear().filter(x => x.id !== g.id)); go('gear');
      toast(`${g.name} was removed.`, 'Undo', async () => { try { await VWK.store.saveGear(g); setGear([...gear(), g]); route(); } catch (e) { failed(e); } });
    };
  }

  function formView(g, dogId) {
    const { $, main, esc, pic, input, ask, go, toast, failed, gear, setGear, shrink } = UI();
    const key = g ? g.id : 'new', saved = readDraft(), draft = saved?.key === key ? saved.values : null;
    const v = { ...(g || { kind: 'Gear', dogId: dogId || '' }), ...draft };
    let photo = VWK.cleanGear({ id: 'x', name: 'x', photo: v.photo }).photo, dirty = !!draft, busy = false;
    main.innerHTML = `<form class="wrap edit" id="form"><h1>${g ? `Edit ${esc(g.name)}` : 'Add gear or a tool'}</h1>
      ${draft ? '<p class="note">Your unsaved changes were brought back. <button type="button" id="undraft">Discard them</button></p>' : ''}
      <div class="photo-edit"><div class="photo" id="preview"></div><div class="row"><label class="btn" for="photo">Choose photo</label><input class="vh" id="photo" type="file" accept="image/*"><button type="button" id="nophoto">Remove photo</button></div></div>
      <div class="grid">${VWK.gearFields.map(f => input(f, v[f.key])).join('')}</div><datalist id="type-list"></datalist>
      <div class="bar"><button class="main" id="save">Save</button><button type="button" id="cancel">Cancel</button></div></form>`;
    const form = $('form'), values = () => ({ ...Object.fromEntries(new FormData(form)), photo });
    const keep = () => { dirty = true; try { localStorage.setItem(DRAFT, JSON.stringify({ key, values: values() })); } catch { /* draft is optional */ } };
    const paint = () => { $('preview').innerHTML = pic({ photo, name: 'Chosen photo' }); $('nophoto').hidden = !photo; };
    const types = () => { const k = $('f-kind').value; $('type-list').innerHTML = [...new Set([...VWK.gearTypes[k], ...gear().filter(x => x.kind === k && x.type).map(x => x.type)])].map(x => `<option value="${esc(x)}">`).join(''); };
    $('f-type').setAttribute('list', 'type-list'); paint(); types();
    $('f-kind').onchange = types;
    form.oninput = e => { if (e.target.id !== 'photo') keep(); };
    $('photo').onchange = async e => {
      const file = e.target.files[0]; e.target.value = ''; if (!file) return;
      busy = true;
      try { const p = (await shrink(file, 1000)).toDataURL('image/jpeg', 0.84); if (form.isConnected) { photo = p; paint(); keep(); } } catch { toast('That photo could not be opened. Try a JPEG or PNG.'); }
      busy = false;
    };
    $('nophoto').onclick = () => { photo = ''; paint(); keep(); };
    if (draft) $('undraft').onclick = () => { clearDraft(); formView(g, dogId); };
    $('cancel').onclick = async () => {
      if (dirty && await ask('Discard your changes?', 'What you changed on this page has not been saved.', [['', 'Keep editing'], ['yes', 'Discard', 'danger']]) !== 'yes') return;
      clearDraft(); go(g ? `gear-${g.id}` : dogId ? `dog-${dogId}` : 'gear');
    };
    form.onsubmit = async e => {
      e.preventDefault();
      if (busy) return toast('The photo is still loading. Try again in a moment.');
      const vals = values(), now = Date.now();
      if (!vals.name.trim()) { $('f-name').value = ''; $('f-name').reportValidity(); return; }
      const next = VWK.cleanGear({ ...vals, id: g?.id || VWK.newId(), createdAt: g?.createdAt || now, updatedAt: now });
      busy = true;
      try { await VWK.store.saveGear(next); } catch (err) { busy = false; return failed(err); }
      setGear([...gear().filter(x => x.id !== next.id), next]); clearDraft();
      go(`gear-${next.id}`); toast(`${next.name} was saved.`);
    };
  }

  G.route = h => {
    const [, page, id] = /^(gearnew|gearedit|gear)(?:-(.+))?$/.exec(h) || [];
    if (!page) return false;
    const g = UI().gear().find(x => x.id === id);
    if (page === 'gearnew') formView(null, UI().dogs().find(d => d.id === id)?.id);
    else if (page === 'gearedit' && g) formView(g);
    else if (page === 'gear' && g) itemView(g);
    else listView();
    return true;
  };
})();
