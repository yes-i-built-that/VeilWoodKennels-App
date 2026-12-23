/* Training logs: the list, one session, and the add/edit form. */
(() => {
  const T = VWK.training = {}, DRAFT = 'vwk-draft-session', MAX_VIDEO = 250 * 1048576;
  const UI = () => VWK.ui;
  let query = '', shown = 40, urls = [], n = 0;

  const readDraft = () => { try { return JSON.parse(localStorage.getItem(DRAFT)); } catch { return null; } };
  const clearDraft = () => { try { localStorage.removeItem(DRAFT); } catch { /* storage off */ } };
  T.draftMedia = () => (readDraft()?.values?.media || []).map(m => m.id);
  T.leave = () => { urls.forEach(u => URL.revokeObjectURL(u)); urls = []; };

  const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'); };
  const niceTime = t => { const [h, m] = t.split(':').map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); };
  const count = (x, w) => x ? `${x} ${w}${x === 1 ? '' : 's'}` : '';
  const dogOf = s => UI().dogs().find(d => d.id === s.dogId);
  const title = s => s.focus || s.skills.map(k => k.name).join(', ') || 'Training session';

  const row = T.row = (s, withDog) => {
    const { esc, niceDate, photoType } = UI(), pics = s.media.filter(photoType).length;
    const small = [s.sessionType, count(pics, 'photo'), count(s.media.length - pics, 'video')].filter(Boolean).join(' · ');
    return `<li><a href="#log-${s.id}"><p>${niceDate(s.date)}</p><h3>${withDog ? `${esc(dogOf(s)?.name)}: ` : ''}${esc(title(s))}</h3>${s.focus && s.skills.length ? `<p>${esc(s.skills.map(k => k.name).join(', '))}</p>` : ''}<p class="tags">${s.result ? `<span class="patch">${esc(s.result)}</span>` : ''}${small ? `<span>${esc(small)}</span>` : ''}</p></a></li>`;
  };

  /* The training part of a dog's profile. */
  T.forDog = d => {
    const { esc, of } = UI(), logs = of(d.id).sort(VWK.newestFirst), skills = VWK.skillProgress(logs);
    return `<section class="wrap train"><div class="title"><h2>Training</h2><a class="btn main" href="#lognew-${d.id}">Log a session</a></div>
      ${skills.length ? `<h3>Skills</h3><ul class="skills">${skills.map(k => { const i = VWK.stages.indexOf(k.stage); return `<li><span>${esc(k.name)}</span><span>${esc(k.stage || 'No stage yet')}</span><div class="steps" aria-hidden="true">${VWK.stages.map((_, j) => `<i${j <= i ? ' class="on"' : ''}></i>`).join('')}</div></li>`; }).join('')}</ul>` : ''}
      ${logs.length ? `<h3>Latest sessions</h3><ul class="logs">${logs.slice(0, 3).map(s => row(s)).join('')}</ul>${logs.length > 3 ? `<p><a class="btn" href="#training-${d.id}">See all ${logs.length} sessions</a></p>` : ''}` : '<p>No sessions logged yet. Skills you practice will show their progress here.</p>'}</section>`;
  };

  /* ---------- List ---------- */
  function listView(dogId) {
    const { $, main, esc, dogs, sessions, go } = UI();
    if (!dogs().length) { main.innerHTML = '<div class="wrap"><h1>Training</h1><p>Add a dog first, then you can log their training here.</p><p><a class="btn main" href="#new">Add a dog</a></p></div>'; return; }
    if (!sessions().length) { main.innerHTML = '<div class="wrap"><h1>Training</h1><p>Log a session to keep track of what you practiced and how it went. Only the dog and date are required.</p><p><a class="btn main" href="#lognew">Log a session</a></p></div>'; return; }
    main.innerHTML = `<div class="wrap"><div class="title"><h1>Training</h1><a class="btn main" href="#lognew${dogId ? '-' + dogId : ''}">Log a session</a></div>
      <div class="find"><label for="tsearch">Search<input id="tsearch" type="search" value="${esc(query)}" autocomplete="off"></label>
      <label for="tdog">Dog<select id="tdog"><option value="">All dogs</option>${[...dogs()].sort((a, b) => a.name.localeCompare(b.name)).map(d => `<option value="${d.id}"${d.id === dogId ? ' selected' : ''}>${esc(d.name)}</option>`).join('')}</select></label></div>
      <ul class="logs" id="logs"></ul><p><button id="more">Show more</button></p></div>`;
    const draw = () => {
      const q = query.trim().toLowerCase();
      const list = sessions().filter(s => (!dogId || s.dogId === dogId) && (!q || [dogOf(s)?.name, ...VWK.sessionFields.filter(f => f.key !== 'dogId').map(f => s[f.key]), ...s.skills.map(k => k.name), ...s.items.map(VWK.gear.nameOf), ...s.custom.flatMap(c => [c.label, c.value])].join(' ').toLowerCase().includes(q))).sort(VWK.newestFirst);
      $('logs').innerHTML = list.slice(0, shown).map(s => row(s, true)).join('') || '<li class="none">No sessions match.</li>';
      $('more').hidden = list.length <= shown;
    };
    $('tsearch').oninput = e => { query = e.target.value; shown = 40; draw(); };
    $('tdog').onchange = e => go(e.target.value ? 'training-' + e.target.value : 'training');
    $('more').onclick = () => { shown += 40; draw(); };
    draw();
  }

  /* ---------- Photos and videos ---------- */
  async function fill(box, m) {
    const { photoType } = UI();
    let blob; try { blob = await VWK.store.media(m.id); } catch { /* handled below */ }
    if (!box.isConnected) return;
    if (!blob) { box.textContent = 'This file is not on this device. It may have been left out of an export.'; return; }
    const u = URL.createObjectURL(blob), el = document.createElement(photoType(m) ? 'img' : 'video');
    urls.push(u);
    if (photoType(m)) el.alt = m.name || 'Training photo';
    else { el.controls = true; el.playsInline = true; el.preload = 'metadata'; el.setAttribute('aria-label', m.name || 'Training video'); }
    el.onerror = () => { box.textContent = 'This browser cannot show this file. It is still saved and will be in your exports.'; };
    el.src = photoType(m) ? u : u + '#t=0.1';
    box.replaceChildren(el);
  }

  /* ---------- One session ---------- */
  function sessionView(s) {
    const { $, main, esc, niceDate, ask, go, toast, failed, sessions, setSessions, route } = UI(), dog = dogOf(s);
    const show = f => f.key === 'date' ? '' : f.key === 'dogId' ? '' : f.key === 'time' && s.time ? niceTime(s.time) : f.key === 'minutes' && s.minutes ? count(+s.minutes, 'minute') : f.key === 'focus' ? '' : f.type === 'tags' ? [...s.items.filter(i => i.kind === f.kind).map(VWK.gear.nameOf), s[f.key]].filter(Boolean).join(', ') : s[f.key];
    const dl = rows => `<dl>${rows.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`;
    const parts = VWK.sessionSections.map(x => [x.title, x.fields.map(f => [f.label, show(f)]).filter(r => r[1])]);
    parts.splice(1, 0, ['Skills practiced', s.skills.map(k => [k.name, k.stage || 'Practiced'])]);
    parts.push(['Your own fields', s.custom.map(c => [c.label, c.value || 'Yes'])]);
    main.innerHTML = `<section class="band"><div class="wrap"><p>${niceDate(s.date)} with <a href="#dog-${s.dogId}">${esc(dog.name)}</a></p><h1>${esc(title(s))}</h1>
      <p class="row"><a class="btn light" href="#logedit-${s.id}">Edit</a><button class="ghost" id="remove">Remove</button></p></div></section>
      ${s.media.length ? `<div class="wrap media">${s.media.map(() => '<div class="shot">Loading…</div>').join('')}</div>` : ''}
      <div class="wrap facts">${parts.filter(p => p[1].length).map(([t, r]) => `<section><h2>${t}</h2>${dl(r)}</section>`).join('')}</div>`;
    main.querySelectorAll('.shot').forEach((b, i) => fill(b, s.media[i]));
    $('remove').onclick = async () => {
      if (await ask('Remove this session?', 'This takes the session and its photos and videos off this device.', [['', 'Keep'], ['yes', 'Remove', 'danger']]) !== 'yes') return;
      try { await VWK.store.removeSession(s.id); } catch (e) { return failed(e); }
      setSessions(sessions().filter(x => x.id !== s.id)); go('training');
      toast('The session was removed.', 'Undo', async () => { try { await VWK.store.saveSession(s); setSessions([...sessions(), s]); route(); } catch (e) { failed(e); } });
    };
  }

  /* ---------- Add and edit ---------- */
  function formView(s, dogId) {
    const { $, main, esc, input, ask, go, toast, failed, dogs, sessions, setSessions, settings, shrink, photoType } = UI();
    if (!dogs().length) return listView();
    const key = s ? s.id : 'new', saved = readDraft(), draft = saved?.key === key ? saved.values : null;
    const only = dogs().length === 1 ? dogs()[0].id : '';
    const v = { ...(s || { dogId: dogId || only, date: today(), handler: settings().handler }), ...draft };
    const media = [...(v.media || [])]; let dirty = !!draft, busy = 0;
    const known = [...new Map([...sessions().flatMap(x => x.skills.map(k => k.name)), ...VWK.skillIdeas].map(x => [x.toLowerCase(), x])).values()].sort((a, b) => a.localeCompare(b));
    const labels = [...new Set(sessions().flatMap(x => x.custom.map(c => c.label)))];
    const skillRow = (k = {}) => { const i = ++n; return `<div class="line skill"><div class="field"><label for="sk-${i}">Skill</label><input id="sk-${i}" list="skill-list" maxlength="200" autocomplete="off" value="${esc(k.name)}"></div><div class="field"><label for="st-${i}">Stage</label><select id="st-${i}"><option value="">Not set</option>${VWK.stages.map(x => `<option${x === k.stage ? ' selected' : ''}>${x}</option>`).join('')}</select></div><button type="button" class="drop" aria-label="Remove this skill">Remove</button></div>`; };
    const customRow = (c = {}) => { const i = ++n; return `<div class="line own"><div class="field"><label for="cl-${i}">Field name</label><input id="cl-${i}" list="label-list" maxlength="200" autocomplete="off" value="${esc(c.label)}"></div><div class="field"><label for="cv-${i}">Details</label><input id="cv-${i}" autocomplete="off" value="${esc(c.value)}"></div><button type="button" class="drop" aria-label="Remove this field">Remove</button></div>`; };
    const split = t => (t || '').split(',').map(x => x.trim()).filter(Boolean);
    const tags = f => {
      const on = new Set(split(v[f.key]).map(x => x.toLowerCase()));
      const all = [...new Map([...sessions().flatMap(x => split(x[f.key])), ...split(v[f.key]), ...f.options].map(x => [x.toLowerCase(), x])).entries()];
      const at = k => { const i = f.options.findIndex(o => o.toLowerCase() === k); return i < 0 ? 999 : i; };
      const any = UI().gear().some(g => g.kind === f.kind);
      return `<fieldset class="wide choose" data-tags="${f.key}"><legend>${f.label}</legend><div class="chips" data-items="${f.kind}"></div>
        <details${any && !on.size ? '' : ' open'}><summary>${any ? 'Not in your gear list' : 'General'}</summary><div class="chips">${all.sort((a, b) => at(a[0]) - at(b[0])).map(([k, x], i) => `<label for="t-${f.key}-${i}"><input type="checkbox" id="t-${f.key}-${i}" value="${esc(x)}"${on.has(k) ? ' checked' : ''}><span>${esc(x)}</span></label>`).join('')}</div><div class="field"><label for="o-${f.key}">Anything else (separate with commas)</label><input id="o-${f.key}" type="text" autocomplete="off"></div></details></fieldset>`;
    };
    const readTags = () => Object.fromEntries([...form.querySelectorAll('[data-tags]')].map(b => [b.dataset.tags, [...new Map([...[...b.querySelectorAll(':checked')].filter(c => !c.closest('[data-items]')).map(c => c.value), ...split(b.querySelector('[type=text]').value)].map(x => [x.toLowerCase(), x])).values()].join(', ')]));
    /* Your own gear, for the chosen dog. Redrawn when the dog changes, keeping what is ticked. */
    const chosen = new Map((v.items || []).map(i => [i.id, i]));
    const drawItems = () => form.querySelectorAll('[data-items]').forEach(box => {
      const list = VWK.gear.choices(box.dataset.items, $('f-dogId').value, chosen);
      box.hidden = !list.length;
      box.innerHTML = list.map(g => `<label for="i-${g.id}"><input type="checkbox" id="i-${g.id}" value="${g.id}"${chosen.has(g.id) ? ' checked' : ''}><span>${esc(g.name)}</span></label>`).join('');
    });
    const group = x => `<details${x.open || (s && x.fields.some(f => v[f.key])) ? ' open' : ''}><summary>${x.title}</summary><div class="grid">${x.fields.map(f => f.type === 'tags' ? tags(f) : input(f, v[f.key])).join('')}</div></details>`;
    const [first, ...rest] = VWK.sessionSections;
    main.innerHTML = `<form class="wrap edit" id="form"><h1>${s ? 'Edit session' : 'Log a session'}</h1>
      ${draft ? '<p class="note">Your unsaved changes were brought back. <button type="button" id="undraft">Discard them</button></p>' : ''}
      ${group(first)}
      <details open><summary>Skills practiced</summary><div id="skills">${(v.skills?.length ? v.skills : [{}]).map(skillRow).join('')}</div><p><button type="button" id="addskill">Add another skill</button></p></details>
      ${rest.map(group).join('')}
      <details open><summary>Photos and videos</summary><div class="media" id="media"></div><p><label class="btn" for="files">Add photos or videos</label><input class="vh" id="files" type="file" accept="image/*,video/*" multiple></p></details>
      <details${v.custom?.length ? ' open' : ''}><summary>Your own fields</summary><p>Add anything else you want to track. Names you have used before are suggested.</p><div id="custom">${(v.custom || []).map(customRow).join('')}</div><p><button type="button" id="addcustom">Add a field</button></p></details>
      <datalist id="skill-list">${known.map(x => `<option value="${esc(x)}">`).join('')}</datalist><datalist id="label-list">${labels.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <div class="bar"><button class="main" id="save">Save</button><button type="button" id="cancel">Cancel</button></div></form>`;
    const form = $('form');
    const lines = (sel, a, b) => [...form.querySelectorAll(sel)].map(l => { const [x, y] = l.querySelectorAll('input,select'); return { [a]: x.value, [b]: y.value }; }).filter(x => x[a].trim() || x[b].trim());
    const values = () => ({ ...Object.fromEntries(new FormData(form)), ...readTags(), items: [...chosen.values()], skills: lines('.skill', 'name', 'stage'), custom: lines('.own', 'label', 'value'), media });
    const keep = () => { dirty = true; try { localStorage.setItem(DRAFT, JSON.stringify({ key, values: values() })); } catch { /* draft is optional */ } };
    const addShot = m => {
      const box = document.createElement('div'); box.className = 'item'; box.innerHTML = '<div class="shot">Loading…</div><button type="button">Remove</button>';
      box.lastChild.setAttribute('aria-label', `Remove ${m.name || 'this file'}`);
      box.lastChild.onclick = () => { media.splice(media.indexOf(m), 1); box.remove(); keep(); };
      $('media').append(box); fill(box.firstChild, m);
    };
    media.forEach(addShot);
    drawItems();
    $('f-dogId').onchange = drawItems;
    form.oninput = e => {
      const box = e.target.closest('[data-items]'), g = box && UI().gear().find(x => x.id === e.target.value);
      if (g) { if (e.target.checked) chosen.set(g.id, { id: g.id, kind: g.kind, name: g.name }); else chosen.delete(g.id); }
      if (e.target.id !== 'files') keep();
    };
    form.addEventListener('click', e => { if (e.target.classList.contains('drop')) { e.target.closest('.line').remove(); keep(); } });
    const add = (box, html) => { $(box).insertAdjacentHTML('beforeend', html); $(box).lastElementChild.querySelector('input').focus(); };
    $('addskill').onclick = () => add('skills', skillRow());
    $('addcustom').onclick = () => add('custom', customRow());
    $('files').onchange = async e => {
      const files = [...e.target.files]; e.target.value = '';
      busy++;
      for (const f of files) {
        const video = f.type.startsWith('video/');
        if (video && f.size > MAX_VIDEO) { toast(`${f.name} is over 250 MB. Try trimming it first.`); continue; }
        let blob = f;
        if (!video) try { const c = await shrink(f, 1600); blob = await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(), 'image/jpeg', 0.85)); } catch { toast(`${f.name} could not be opened.`); continue; }
        const m = { id: VWK.newId(), type: blob.type, name: f.name, size: blob.size };
        try { await VWK.store.saveMedia(m.id, blob); } catch (err) { failed(err); break; }
        if (!form.isConnected) break;
        media.push(m); addShot(m); keep();
      }
      busy--;
    };
    if (draft) $('undraft').onclick = () => { clearDraft(); T.leave(); formView(s, dogId); };
    const back = () => go(s ? `log-${s.id}` : dogId ? `dog-${dogId}` : 'training');
    $('cancel').onclick = async () => {
      if (dirty && await ask('Discard your changes?', 'What you changed on this page has not been saved.', [['', 'Keep editing'], ['yes', 'Discard', 'danger']]) !== 'yes') return;
      clearDraft(); back();
    };
    form.onsubmit = async e => {
      e.preventDefault();
      if (busy) return toast('Your photos or videos are still loading. Try again in a moment.');
      const vals = values(), now = Date.now(), unnamed = [...form.querySelectorAll('.own')].find(l => { const [a, b] = l.querySelectorAll('input'); return !a.value.trim() && b.value.trim(); });
      if (unnamed) { unnamed.closest('details').open = true; unnamed.querySelector('input').focus(); return toast('Give your own field a name, or remove it.'); }
      const next = VWK.cleanSession({ ...vals, items: vals.items.map(i => ({ ...i, name: VWK.gear.nameOf(i) })), id: s?.id || VWK.newId(), createdAt: s?.createdAt || now, updatedAt: now });
      busy++;
      try { await VWK.store.saveSession(next); } catch (err) { busy--; return failed(err); }
      setSessions([...sessions().filter(x => x.id !== next.id), next]); clearDraft();
      navigator.storage?.persist?.().catch(() => {});
      go(`log-${next.id}`); toast('Session saved.');
    };
  }

  /* Returns true when the address belongs to a training page. */
  T.route = h => {
    const [, page, id] = /^(training|lognew|logedit|log)(?:-(.+))?$/.exec(h) || [];
    if (!page) return false;
    const s = UI().sessions().find(x => x.id === id), dog = UI().dogs().find(d => d.id === id);
    if (page === 'lognew') formView(null, dog?.id);
    else if (page === 'logedit' && s) formView(s);
    else if (page === 'log' && s) sessionView(s);
    else listView(dog?.id || '');
    return true;
  };
})();
