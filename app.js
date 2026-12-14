'use strict';
/* =========================================================
   Atril — letras en una hoja para anotar en el iPad
   Facundo Burgos · @facuuuburgos
   ========================================================= */
const APP_VERSION = (document.querySelector('meta[name=app-version]') || {}).content || '';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- sin zoom (que se sienta como una app) ---------- */
['gesturestart', 'gesturechange', 'gestureend'].forEach(ev => document.addEventListener(ev, e => e.preventDefault(), { passive: false }));

/* ---------- íconos ---------- */
const P = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>',
  dup: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M4 16V6a2 2 0 0 1 2-2h10M14 11v6M11 14h6"/>',
  cut: '<circle cx="6" cy="18" r="3"/><circle cx="18" cy="18" r="3"/><path d="M8.2 15.8 19 4M15.8 15.8 5 4"/>',
  paste: '<rect x="5" y="5" width="14" height="16" rx="2.5"/><path d="M9 3h6v4H9z"/>',
  grip: '<g class="fill"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></g>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  share: '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
  check: '<path d="m5 12 5 5 9-11"/>',
  more: '<g class="fill"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></g>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  sheet: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  move: '<path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4"/>',
  merge: '<path d="M7 4v5a5 5 0 0 0 5 5 5 5 0 0 0 5-5V4M12 14v6"/>',
  select: '<rect x="4" y="4" width="16" height="16" rx="5"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  split: '<path d="M4 12h16M12 3v5M9 6l3 3 3-3M12 21v-5M9 18l3-3 3 3"/>',
  line: '<path d="M4 8h12M4 13h12M17 13v6M14 16h6"/>',
  space: '<path d="M4 9v6h16V9"/>',
  tag: '<path d="M3 12V4h8l9 9-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
  up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  dl: '<path d="M12 4v11M8 11l4 4 4-4M5 20h14"/>', ul: '<path d="M12 15V4M8 8l4-4 4 4M5 20h14"/>',
  note: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/><path d="M9 10l10-2"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
};
const ic = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;

/* ---------- datos ---------- */
const KEY = 'atril.data';
const DEF_PREFS = { cols: 'auto', labels: false, notes: true };
let DB = loadDB();
function loadDB() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && Array.isArray(d.songs)) {
      // 1.1: Verso/Estribillo ya no salen en la hoja salvo que lo actives, y el PDF va sin firma
      if (!d.m11) { d.prefs = { ...(d.prefs || {}), labels: false }; delete d.prefs.credit; d.songs.forEach(x => { if (x.opts) { delete x.opts.labels; delete x.opts.credit; } }); d.m11 = 1; }
      d.prefs = { ...DEF_PREFS, ...(d.prefs || {}) }; return d;
    }
  } catch (e) { }
  return { songs: [], prefs: { ...DEF_PREFS }, m11: 1 };
}
let saveT = 0;
function save(now) {
  clearTimeout(saveT);
  const w = () => { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { toast('No se pudo guardar: la memoria está llena'); } };
  if (now) w(); else saveT = setTimeout(w, 250);
}
window.addEventListener('pagehide', () => save(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) save(true); });
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { }

const getSong = id => DB.songs.find(s => s.id === id);
const optsOf = s => ({ ...DB.prefs, ...(s.opts || {}) });

/* ---------- textos ---------- */
const CHORUS = /^(estribillo|coro)/i;
const NOTES = ['Solo de guitarra', 'Solo de piano', 'Instrumental', 'Pausa', 'Respiro', 'Break', 'Sube un tono', 'Baja la intensidad', 'A capella', 'Coros', 'Ritardando', 'Final'];
const PRESETS = ['Intro', 'Verso', 'Pre-estribillo', 'Estribillo', 'Post-estribillo', 'Puente', 'Interludio', 'Hablado', 'Outro'];
const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ\s]/g, '').replace(/\s+/g, ' ').trim();

/* quita "(Official Video)", "[Lyric Video]", "Artista - " etc. */
function cleanTitle(t, artist) {
  let s = String(t || '');
  s = s.replace(/\s*[\(\[][^\)\]]*(official|oficial|video|vídeo|audio|lyric|letra|visuali[sz]er|hd|4k|mv)[^\)\]]*[\)\]]/gi, '');
  if (artist) { const a = artist.trim(); if (a && s.toLowerCase().startsWith(a.toLowerCase() + ' - ')) s = s.slice(a.length + 3); }
  return s.replace(/\s{2,}/g, ' ').trim() || String(t || '').trim();
}

const TAGS = [
  [/^pre[\s-]?(chorus|coro|estribillo)/i, 'Pre-estribillo'],
  [/^post[\s-]?(chorus|coro|estribillo)/i, 'Post-estribillo'],
  [/^(chorus|coro|estribillo|hook|refr[aá]n)/i, 'Estribillo'],
  [/^(verse|verso|estrofa)\s*(\d+)?/i, m => 'Verso' + (m[2] ? ' ' + m[2] : '')],
  [/^(bridge|puente)/i, 'Puente'], [/^intro/i, 'Intro'], [/^(outro|final|coda)/i, 'Outro'],
  [/^(interlude|interludio|instrumental)/i, 'Interludio'], [/^(spoken|hablado)/i, 'Hablado'],
];
function tagOf(line) {
  const m = line.match(/^\[([^\]]{1,40})\]$/) || line.match(/^\(?((?:pre[\s-]?|post[\s-]?)?(?:chorus|coro|estribillo|verse|verso|estrofa|bridge|puente|intro|outro)\s*\d*)\)?:?$/i);
  if (!m) return null;
  const t = m[1].split(':')[0].trim();
  for (const [re, l] of TAGS) { const mm = t.match(re); if (mm) return typeof l === 'function' ? l(mm) : l; }
  return t.charAt(0).toUpperCase() + t.slice(1);
}
/* si la letra viene sin líneas en blanco, la separa usando las pausas de la versión sincronizada */
function splitBySync(synced) {
  const ent = [];
  for (const l of String(synced || '').split('\n')) {
    const m = l.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/);
    if (m) ent.push({ t: +m[1] * 60 + +m[2], x: m[3].trim() });
  }
  if (ent.length < 6) return null;
  const gaps = []; for (let i = 1; i < ent.length; i++) if (ent[i].x && ent[i - 1].x) gaps.push(ent[i].t - ent[i - 1].t);
  gaps.sort((a, b) => a - b);
  const med = gaps[Math.floor(gaps.length / 2)] || 3, thr = Math.max(med * 2.2, 5);
  const groups = []; let cur = [], prev = null;
  for (const e of ent) {
    if (!e.x) { if (cur.length) groups.push(cur); cur = []; prev = null; continue; }
    if (prev && e.t - prev.t > thr && cur.length) { groups.push(cur); cur = []; }
    cur.push(e.x); prev = e;
  }
  if (cur.length) groups.push(cur);
  return groups;
}
function parseLyrics(raw, synced) {
  let blocks = [], cur = null;
  const flush = () => { if (cur && cur.lines.length) blocks.push(cur); cur = null; };
  for (const L of String(raw || '').replace(/\r/g, '').split('\n')) {
    const line = L.trim(), t = line && tagOf(line);
    if (t) { flush(); cur = { label: t, lines: [], tagged: 1 }; continue; }
    if (!line) { if (cur && cur.lines.length) flush(); continue; }
    if (!cur) cur = { label: '', lines: [] };
    cur.lines.push(line);
  }
  flush();
  if (blocks.length === 1 && blocks[0].lines.length > 10 && synced) {
    const g = splitBySync(synced); if (g && g.length > 1) blocks = g.map(lines => ({ label: '', lines }));
  }
  autoLabel(blocks);
  return blocks.map(b => ({ id: uid(), kind: 'text', label: b.label, text: b.lines.join('\n') }));
}
/* pone nombre a cada parte: lo que se repite es el estribillo, lo demás versos, puente si aparece entre estribillos al final */
function autoLabel(blocks) {
  if (!blocks.length || blocks.every(b => b.label)) return;
  const fam = b => norm(b.lines.slice(0, 2).join(' '));
  const cnt = {}; blocks.forEach(b => { b.f = fam(b); cnt[b.f] = (cnt[b.f] || 0) + 1; });
  let best = null; for (const b of blocks) if (cnt[b.f] >= 2 && (!best || cnt[b.f] > cnt[best.f] || (cnt[b.f] === cnt[best.f] && b.lines.length > best.lines.length))) best = b;
  const bf = best && best.f, cho = blocks.map((b, i) => b.f === bf ? i : -1).filter(i => i >= 0);
  let v = 0;
  blocks.forEach((b, i) => {
    if (b.label) return;
    if (bf && b.f === bf) { b.label = 'Estribillo'; return; }
    if (cnt[b.f] >= 2) { b.label = blocks[i + 1] && blocks[i + 1].f === bf ? 'Pre-estribillo' : 'Estribillo 2'; return; }
    if (cho.length >= 2 && i > cho[1] && cho.some(c => c > i)) { b.label = 'Puente'; return; }
    b.label = 'Verso ' + (++v);
  });
}

/* ---------- toasts ---------- */
function toast(msg, action, fn) {
  const t = document.createElement('div');
  t.className = 'toast' + (action ? '' : ' solo');
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action)}</button>` : ''}`;
  if (action) t.querySelector('button').onclick = () => { fn(); t.remove(); };
  $('#toasts').append(t);
  setTimeout(() => t.remove(), action ? 5000 : 2600);
}

/* ---------- hojas emergentes ---------- */
function sheet(title, body, mount, cls = '') {
  const el = document.createElement('div');
  el.className = 'ov';
  el.innerHTML = `<div class="sh ${cls}"><div class="shh"><b>${esc(title)}</b><button class="x" data-close aria-label="Cerrar">${ic('close')}</button></div><div class="shb">${body}</div></div>`;
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('on'));
  let done = false;
  const close = () => { if (done) return; done = true; el.classList.remove('on'); setTimeout(() => el.remove(), 220); };
  el.addEventListener('click', e => { if (e.target === el || e.target.closest('[data-close]')) close(); });
  if (mount) mount($('.shb', el), close);
  return close;
}
function menu(title, items) {
  sheet(title, items.filter(Boolean).map((it, i) => `<button class="mi ${it.danger ? 'dan' : ''}" data-i="${i}">${ic(it.icon || 'more')}<span>${esc(it.label)}${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span></button>`).join(''), (b, close) => {
    const list = items.filter(Boolean);
    b.addEventListener('click', e => { const x = e.target.closest('.mi'); if (!x) return; close(); setTimeout(() => list[+x.dataset.i].fn(), 60); });
  });
}
function ask(title, fields, okLabel, fn) {
  sheet(title, `<form>${fields.map(f => `<label class="fld"><span>${esc(f.label)}</span><input name="${f.name}" value="${esc(f.value || '')}" autocomplete="off" ${f.ph ? `placeholder="${esc(f.ph)}"` : ''}></label>`).join('')}<button class="btn">${esc(okLabel)}</button></form>`, (b, close) => {
    const f = $('form', b);
    setTimeout(() => { const i = $('input', f); i && i.focus(); }, 250);
    f.onsubmit = e => { e.preventDefault(); const v = {}; fields.forEach(x => v[x.name] = f.elements[x.name].value.trim()); close(); fn(v); };
  });
}
function confirmBox(title, text, okLabel, fn) {
  sheet(title, `<p class="hint" style="font-size:16px">${esc(text)}</p><button class="btn" data-ok>${esc(okLabel)}</button><div style="height:8px"></div><button class="btn sec" data-close>Cancelar</button>`, (b, close) => {
    $('[data-ok]', b).onclick = () => { close(); fn(); };
  });
}

/* ---------- navegación ---------- */
let R = { view: 'lib', id: null };
function route() {
  const m = location.hash.match(/^#cancion-(.+)$/);
  if (m && getSong(m[1])) { if (R.id !== m[1]) resetEd(); R = { view: 'ed', id: m[1] }; }
  else R = { view: 'lib', id: null };
  render();
}
window.addEventListener('hashchange', route);
const go = h => { if (location.hash === h) route(); else location.hash = h; };
function render() { if (R.view === 'ed') renderEditor(); else renderLib(); window.scrollTo(0, 0); }

/* =========================================================
   BIBLIOTECA
   ========================================================= */
let libQ = '';
function paperLines(s) {
  const v = s.versions.find(x => x.id === s.cur) || s.versions[0];
  const out = [];
  for (const sec of v.sections) {
    if (out.length > 8) break;
    if (sec.kind !== 'text') continue;
    const c = CHORUS.test(sec.label);
    sec.text.split('\n').slice(0, 3).forEach(l => out.push(`<i class="${c ? 'c' : ''}" style="width:${30 + Math.min(65, l.length * 1.6)}%"></i>`));
  }
  return out.slice(0, 9).join('');
}
function renderLib() {
  const q = norm(libQ);
  const list = DB.songs.slice().sort((a, b) => b.updated - a.updated).filter(s => !q || norm(s.title + ' ' + s.artist).includes(q));
  $('#app').innerHTML = `
  <div class="top" style="justify-content:flex-end"><button class="tb" data-a="settings" aria-label="Ajustes">${ic('gear')}</button></div>
  <div class="lib">
    <div class="hero"><div class="g"><h1>Atril</h1><p>${DB.songs.length ? DB.songs.length + (DB.songs.length === 1 ? ' canción' : ' canciones') : 'Tus letras, en una hoja'}</p></div>
      <button class="newb" data-a="new">${ic('plus')}Nueva canción</button></div>
    ${DB.songs.length ? `<label class="srch">${ic('search')}<input id="q" placeholder="Buscar en tu biblioteca" value="${esc(libQ)}" autocomplete="off"></label>` : ''}
    ${DB.songs.length ? `<div class="grid">${list.map(s => `
      <div class="song" data-open="${s.id}" role="button" tabindex="0">
        <div class="paper">${paperLines(s)}</div>
        <div><b>${esc(s.title || 'Sin título')}</b><small>${esc(s.artist || 'Sin artista')}${s.versions.length > 1 ? ' · ' + s.versions.length + ' versiones' : ''}</small></div>
        <button class="mo" data-more="${s.id}" aria-label="Opciones">${ic('more')}</button>
      </div>`).join('')}</div>${!list.length ? '<p class="empty">Nada coincide con tu búsqueda.</p>' : ''}`
      : `<div class="empty"><div class="paper"><i style="width:70%"></i><i style="width:85%"></i><i style="width:60%"></i><i class="c" style="width:80%"></i><i class="c" style="width:65%"></i></div><b>Tu atril está vacío</b>Buscá una canción o pegá una letra para empezar.</div>`}
    <div class="credit">Atril · por Facundo Burgos · <a href="https://instagram.com/facuuuburgos" target="_blank" rel="noopener">@facuuuburgos</a></div>
  </div>`;
  const qi = $('#q');
  if (qi) qi.oninput = () => { libQ = qi.value; const p = qi.selectionStart; renderLib(); const n = $('#q'); n.focus(); n.setSelectionRange(p, p); };
}
document.addEventListener('click', e => {
  if (R.view !== 'lib') return;
  const a = e.target.closest('[data-a]'), mo = e.target.closest('[data-more]'), op = e.target.closest('[data-open]');
  if (mo) { e.stopPropagation(); songMenu(getSong(mo.dataset.more)); return; }
  if (a && a.dataset.a === 'new') return newSong();
  if (a && a.dataset.a === 'settings') return settings();
  if (op) go('#cancion-' + op.dataset.open);
});
function songMenu(s) {
  if (!s) return;
  menu(s.title || 'Canción', [
    { label: 'Editar título y artista', icon: 'edit', fn: () => editInfo(s, renderLib) },
    { label: 'Duplicar canción', icon: 'dup', fn: () => { const c = clone(s); c.id = uid(); c.title += ' (copia)'; c.updated = Date.now(); DB.songs.push(c); save(); renderLib(); toast('Canción duplicada'); } },
    { label: 'Eliminar canción', icon: 'trash', danger: true, fn: () => confirmBox('¿Eliminar canción?', `Se borra "${s.title}" con todas sus versiones.`, 'Eliminar', () => { DB.songs = DB.songs.filter(x => x !== s); save(true); renderLib(); toast('Canción eliminada'); }) },
  ]);
}
function editInfo(s, after) {
  ask('Título y artista', [{ name: 'title', label: 'Canción', value: s.title }, { name: 'artist', label: 'Artista', value: s.artist }], 'Guardar', v => {
    s.title = v.title || 'Sin título'; s.artist = v.artist; s.updated = Date.now(); save(); after && after();
  });
}
function createSong(title, artist, text, synced) {
  const s = { id: uid(), title: title || 'Sin título', artist: artist || '', created: Date.now(), updated: Date.now(), opts: {}, versions: [] };
  const sections = parseLyrics(text, synced);
  if (!sections.length) sections.push({ id: uid(), kind: 'text', label: 'Verso 1', text: '' });
  const v = { id: uid(), name: 'Original', sections };
  s.versions.push(v); s.cur = v.id;
  DB.songs.push(s); save(true);
  go('#cancion-' + s.id);
}

/* ---------- nueva canción: buscar o pegar ---------- */
function newSong() {
  let tab = 'buscar';
  sheet('Nueva canción', '<div class="tabs"><button data-t="buscar" class="on">Buscar letra</button><button data-t="pegar">Pegar letra</button></div><div id="nb"></div>', (b, close) => {
    const draw = () => {
      $$('.tabs button', b).forEach(x => x.classList.toggle('on', x.dataset.t === tab));
      const nb = $('#nb', b);
      if (tab === 'buscar') {
        nb.innerHTML = `<form class="sbox"><input name="q" placeholder="Canción y artista" autocomplete="off" enterkeyhint="search"><button aria-label="Buscar">${ic('search')}</button></form>
          <p class="hint">Busca en LRCLIB, una base de letras gratuita. Si no aparece, usá <a href="#" data-t="pegar">Pegar letra</a>.</p><div id="rs"></div>`;
        const f = $('form', nb);
        setTimeout(() => f.q.focus(), 250);
        f.onsubmit = e => { e.preventDefault(); f.q.blur(); search(f.q.value.trim(), $('#rs', nb), close); };
      } else {
        nb.innerHTML = `<form><label class="fld"><span>Canción</span><input name="title" autocomplete="off"></label>
          <label class="fld"><span>Artista</span><input name="artist" autocomplete="off"></label>
          <label class="fld"><span>Letra</span><textarea name="text" placeholder="Pegá la letra acá. Dejá un renglón vacío entre cada parte."></textarea></label>
          <button class="btn">Crear</button></form>`;
        const f = $('form', nb);
        f.onsubmit = e => { e.preventDefault(); if (!f.text.value.trim()) { toast('Pegá la letra primero'); return; } close(); createSong(f.title.value.trim(), f.artist.value.trim(), f.text.value); };
      }
    };
    b.addEventListener('click', e => { const t = e.target.closest('[data-t]'); if (t) { e.preventDefault(); tab = t.dataset.t; draw(); } });
    draw();
  }, 'wide');
}
const fmtDur = d => d ? Math.floor(d / 60) + ':' + String(Math.round(d % 60)).padStart(2, '0') : '';
async function search(q, box, close) {
  if (!q) return;
  box.innerHTML = '<div class="spin"></div>';
  let data;
  try {
    const r = await fetch('https://lrclib.net/api/search?q=' + encodeURIComponent(q));
    if (!r.ok) throw new Error(r.status);
    data = await r.json();
  } catch (e) {
    box.innerHTML = `<p class="hint">No se pudo buscar ${navigator.onLine ? '(LRCLIB no respondió)' : '(sin internet)'}. Probá de nuevo o usá <a href="#" data-t="pegar">Pegar letra</a>.</p>`;
    return;
  }
  const seen = new Map();
  for (const it of data || []) {
    if (!it.plainLyrics || it.instrumental) continue;
    const title = cleanTitle(it.trackName, it.artistName), k = norm(title) + '|' + norm(it.artistName);
    const prev = seen.get(k);
    if (!prev || (!prev.syncedLyrics && it.syncedLyrics) || it.plainLyrics.length > prev.plainLyrics.length * 1.15) seen.set(k, { ...it, title });
  }
  const res = [...seen.values()].slice(0, 25);
  if (!res.length) { box.innerHTML = `<p class="hint">No encontré "${esc(q)}". Probá con otras palabras (por ejemplo solo el nombre de la canción) o usá <a href="#" data-t="pegar">Pegar letra</a>.</p>`; return; }
  box.innerHTML = res.map((it, i) => `<button class="res" data-r="${i}">${ic('music')}<span class="g"><b>${esc(it.title)}</b><small>${esc(it.artistName)}${it.albumName ? ' · ' + esc(it.albumName) : ''}</small></span><span class="tag">${fmtDur(it.duration)}</span></button>`).join('')
    + '<p class="hint" style="margin-top:12px">¿No es ninguna? Usá <a href="#" data-t="pegar">Pegar letra</a>.</p>';
  box.onclick = e => { const x = e.target.closest('[data-r]'); if (!x) return; const it = res[+x.dataset.r]; close(); createSong(it.title, it.artistName, it.plainLyrics, it.syncedLyrics); };
}

/* ---------- ajustes y copia de seguridad ---------- */
function settings() {
  menu('Ajustes', [
    { label: 'Guardar copia de seguridad', sub: 'Un archivo con todas tus canciones', icon: 'dl', fn: backup },
    { label: 'Restaurar copia', sub: 'Suma las canciones de un archivo de copia', icon: 'ul', fn: restore },
    { label: 'Buscar actualización', sub: 'Versión ' + APP_VERSION, icon: 'refresh', fn: () => { toast('Buscando actualización…'); checkNewVersion(true).then(f => { if (!f) setTimeout(() => toast('Ya tenés la última versión (' + APP_VERSION + ')'), 700); }); } },
  ]);
}
async function backup() {
  const blob = new Blob([JSON.stringify(DB, null, 1)], { type: 'application/json' });
  const name = 'Atril copia ' + new Date().toLocaleDateString('es-UY').replace(/\//g, '-') + '.json';
  await shareFile(blob, name);
}
function restore() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = async () => {
    try {
      const d = JSON.parse(await inp.files[0].text());
      if (!Array.isArray(d.songs)) throw 0;
      let n = 0;
      for (const s of d.songs) { const i = DB.songs.findIndex(x => x.id === s.id); if (i >= 0) DB.songs[i] = s; else DB.songs.push(s); n++; }
      save(true); render(); toast(n + ' canciones restauradas');
    } catch (e) { toast('Ese archivo no es una copia de Atril'); }
  };
  inp.click();
}
async function shareFile(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return true; }
  } catch (e) { if (e && e.name === 'AbortError') return false; }
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}

/* =========================================================
   EDITOR
   ========================================================= */
let ED, CLIP = [];
function resetEd() { ED = { sel: new Set(), mode: null, editing: null, undo: [], redo: [], typed: false }; }
resetEd();
const song = () => getSong(R.id);
const ver = () => { const s = song(); return s.versions.find(v => v.id === s.cur) || s.versions[0]; };
const secs = () => ver().sections;

function snap() { ED.undo.push(JSON.stringify(secs())); if (ED.undo.length > 100) ED.undo.shift(); ED.redo = []; }
function touch() { const s = song(); s.updated = Date.now(); save(); }
function mutate(fn, keepSel) {
  snap(); fn(secs()); touch();
  if (!keepSel) ED.sel.clear();
  renderList(); renderTop(); renderBar(); schedPrev();
}
function undo() { if (!ED.undo.length) return; ED.redo.push(JSON.stringify(secs())); ver().sections = JSON.parse(ED.undo.pop()); ED.editing = null; ED.sel.clear(); touch(); renderList(); renderTop(); renderBar(); schedPrev(); }
function redo() { if (!ED.redo.length) return; ED.undo.push(JSON.stringify(secs())); ver().sections = JSON.parse(ED.redo.pop()); ED.editing = null; ED.sel.clear(); touch(); renderList(); renderTop(); renderBar(); schedPrev(); }
const idx = id => secs().findIndex(s => s.id === id);
const copyOf = s => ({ ...clone(s), id: uid() });

function renderEditor() {
  const s = song();
  $('#app').innerHTML = `
  <div class="top" id="top"></div>
  <div class="vers" id="vers"></div>
  <div class="ed">
    <div id="list"></div>
    <aside class="side"><div class="in" id="prevW"></div></aside>
  </div>
  <div id="bar"></div>`;
  renderTop(); renderVers(); renderList(); renderBar();
  renderPrev($('#prevW'));
}
function renderTop() {
  const s = song(); if (!s || !$('#top')) return;
  $('#top').innerHTML = `
    <button class="tb" data-e="back" aria-label="Biblioteca">${ic('back')}</button>
    <button class="ttl" data-e="info"><b>${esc(s.title || 'Sin título')}</b><small>${esc(s.artist || 'Agregar artista')}</small></button>
    <button class="tb" data-e="undo" ${ED.undo.length ? '' : 'disabled'} aria-label="Deshacer">${ic('undo')}</button>
    <button class="tb" data-e="redo" ${ED.redo.length ? '' : 'disabled'} aria-label="Rehacer">${ic('redo')}</button>
    <button class="tb ${ED.mode === 'select' ? 'on' : ''}" data-e="select">${ic('select')}<span class="lbl">Seleccionar</span></button>
    <button class="tb pri onlyN" data-e="sheet">${ic('sheet')}<span class="lbl">Hoja</span></button>`;
}
function renderVers() {
  const s = song();
  $('#vers').innerHTML = s.versions.map(v => `<button class="chip ${v.id === s.cur ? 'on' : ''}" data-v="${v.id}">${esc(v.name)}${v.id === s.cur && s.versions.length ? ic('more', 'sm') : ''}</button>`).join('')
    + `<button class="chip add" data-e="addver">${ic('plus', 'sm')}Versión</button>`;
}
function slot(i) {
  if (ED.mode === 'paste') return `<div class="slot big"><button data-slot="${i}">${ic('paste')}Pegar aquí</button></div>`;
  if (ED.mode === 'move') return `<div class="slot big"><button data-slot="${i}">${ic('move')}Mover aquí</button></div>`;
  return `<div class="slot"><button data-slot="${i}" aria-label="Agregar aquí">${ic('plus', 'sm')}</button></div>`;
}
function cardHTML(sec, i) {
  const sel = ED.sel.has(sec.id), selM = ED.mode === 'select', moveM = ED.mode === 'move';
  const ck = selM ? `<span class="ck"><i>${sel ? ic('check', 'sm') : ''}</i></span>` : '';
  const cls = `card ${sec.kind === 'space' ? 'space' : ''} ${CHORUS.test(sec.label) ? 'cho' : ''} ${sel ? 'sel' : ''} ${moveM && sel ? 'dim' : ''}`;
  const acts = selM || moveM ? '' : `
      <button class="ib" data-c="dup" aria-label="Duplicar">${ic('dup')}<span>Duplicar</span></button>
      <button class="ib" data-c="copy" aria-label="Copiar">${ic('copy')}<span>Copiar</span></button>
      <button class="ib dan" data-c="del" aria-label="Eliminar">${ic('trash')}<span>Eliminar</span></button>
      <button class="ib" data-c="more" aria-label="Más">${ic('more')}</button>`;
  if (sec.kind === 'note') return `<div class="${cls} note"><div class="ch">${ck}<button class="grip" aria-label="Arrastrar">${ic('grip')}</button><button class="nt" data-c="note">${ic('note', 'sm')}<span>${esc(sec.text || 'Indicación')}</span></button><span class="sp"></span>${acts}</div></div>`;
  if (sec.kind === 'space') return `<div class="${cls}"><div class="ch">${ck}<button class="grip" aria-label="Arrastrar">${ic('grip')}</button><span class="lab">Espacio</span><span class="bar"></span>${acts}</div></div>`;
  const editing = ED.editing === sec.id;
  const body = editing
    ? `<div class="tx"><textarea rows="1" data-ta="${sec.id}" spellcheck="false" autocapitalize="sentences">${esc(sec.text)}</textarea></div>
       <div class="et"><button data-k="split">${ic('split', 'sm')}Dividir desde este renglón</button><button data-k="dupline">${ic('line', 'sm')}Duplicar renglón</button><button class="ok" data-k="done">${ic('check', 'sm')}Listo</button></div>`
    : `<div class="tx" data-c="edit">${sec.text.trim() ? sec.text.split('\n').map(l => `<div>${esc(l)}</div>`).join('') : '<div class="ph">Tocá para escribir</div>'}</div>`;
  return `<div class="${cls}"><div class="ch">${ck}<button class="grip" aria-label="Arrastrar">${ic('grip')}</button><button class="lab ${sec.label ? '' : 'no'}" data-c="label">${esc(sec.label || 'Sin etiqueta')}</button><span class="sp"></span>${acts}</div>${body}</div>`;
}
let sortable = null;
function renderList() {
  const L = $('#list'); if (!L) return;
  const S = secs();
  L.innerHTML = slot(0) + `<div id="cards">${S.map((s, i) => `<div class="item" data-id="${s.id}">${cardHTML(s, i)}${slot(i + 1)}</div>`).join('')}</div>`
    + (ED.mode ? '' : `<div class="addend"><button data-e="addsec">${ic('plus', 'sm')}Sección</button><button data-e="addnote">${ic('note', 'sm')}Indicación</button><button data-e="addspace">${ic('space', 'sm')}Espacio</button></div>`);
  if (sortable) { try { sortable.destroy(); } catch (e) { } sortable = null; }
  if (window.Sortable && !ED.mode) {
    sortable = Sortable.create($('#cards'), {
      handle: '.grip', draggable: '.item', animation: 160, forceFallback: true, fallbackTolerance: 3,
      scroll: true, scrollSensitivity: 90, scrollSpeed: 14, bubbleScroll: true,
      onEnd: ev => {
        if (ev.oldIndex === ev.newIndex) return;
        const o = ev.oldIndex, n = ev.newIndex;
        mutate(S2 => { const [x] = S2.splice(o, 1); S2.splice(n, 0, x); });
      },
    });
  }
  const ta = $('textarea[data-ta]', L);
  if (ta) setupTA(ta);
}
function renderBar() {
  const B = $('#bar'); if (!B) return;
  const n = ED.sel.size;
  if (ED.mode === 'select') {
    B.innerHTML = `<div class="mbar"><span class="msg">${n ? n + (n === 1 ? ' seleccionada' : ' seleccionadas') : 'Tocá las partes'}</span>
      <button data-b="dup" ${n ? '' : 'disabled'}>${ic('dup', 'sm')}Duplicar</button>
      <button data-b="copy" ${n ? '' : 'disabled'}>${ic('copy', 'sm')}Copiar</button>
      <button data-b="move" ${n ? '' : 'disabled'}>${ic('move', 'sm')}Mover</button>
      <button data-b="merge" ${n > 1 ? '' : 'disabled'}>${ic('merge', 'sm')}Unir</button>
      <button data-b="del" ${n ? '' : 'disabled'}>${ic('trash', 'sm')}Eliminar</button>
      <button class="ok" data-b="exit">Listo</button></div>`;
  } else if (ED.mode === 'move') {
    B.innerHTML = `<div class="mbar"><span class="msg">Elegí dónde ${n === 1 ? 'ponerla' : 'ponerlas'}</span><button data-b="cancel">Cancelar</button></div>`;
  } else if (ED.mode === 'paste') {
    B.innerHTML = `<div class="mbar"><span class="msg">${CLIP.length === 1 ? esc(CLIP[0].label || 'Sección') + ' copiada' : CLIP.length + ' partes copiadas'} · tocá "Pegar aquí"</span><button class="ok" data-b="exit">Listo</button></div>`;
  } else B.innerHTML = '';
}

/* ---------- edición por renglón ---------- */
function autosize(ta) { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; }
function setupTA(ta) {
  autosize(ta);
  const sec = secs().find(s => s.id === ta.dataset.ta);
  ED.typed = false;
  ta.addEventListener('input', () => {
    if (!ED.typed) { snap(); ED.typed = true; renderTop(); }
    sec.text = ta.value; autosize(ta); touch(); schedPrev();
  });
  ta.addEventListener('blur', () => setTimeout(() => { if (ED.editing === sec.id && document.activeElement !== ta) finishEdit(); }, 120));
  requestAnimationFrame(() => { ta.focus(); });
}
function finishEdit() {
  const id = ED.editing; ED.editing = null;
  const sec = secs().find(s => s.id === id);
  if (sec) sec.text = sec.text.replace(/\s+$/, '').replace(/^\n+/, '');
  touch();
  const it = $(`.item[data-id="${id}"]`);
  if (it && sec) { const i = idx(id); it.innerHTML = cardHTML(sec, i) + slot(i + 1); } else renderList();
  schedPrev();
}
function startEdit(id) {
  if (ED.editing && ED.editing !== id) finishEdit();
  ED.editing = id;
  const it = $(`.item[data-id="${id}"]`), sec = secs().find(s => s.id === id), i = idx(id);
  it.innerHTML = cardHTML(sec, i) + slot(i + 1);
  setupTA($('textarea', it));
}
function lineAt(ta) {
  const v = ta.value, p = ta.selectionStart;
  const st = v.lastIndexOf('\n', p - 1) + 1, en = v.indexOf('\n', p);
  return { st, en: en < 0 ? v.length : en };
}
document.addEventListener('pointerdown', e => { if (e.target.closest('.et button')) e.preventDefault(); });
function editTool(k) {
  const ta = $('textarea[data-ta]'); if (!ta) return;
  const id = ta.dataset.ta, sec = secs().find(s => s.id === id);
  if (k === 'done') { ta.blur(); finishEdit(); return; }
  if (k === 'dupline') {
    const { st, en } = lineAt(ta), line = ta.value.slice(st, en);
    if (!ED.typed) { snap(); ED.typed = true; }
    ta.value = ta.value.slice(0, en) + '\n' + line + ta.value.slice(en);
    sec.text = ta.value; autosize(ta); const p = en + 1 + line.length; ta.setSelectionRange(p, p); touch(); schedPrev(); renderTop();
    return;
  }
  if (k === 'split') {
    const { st } = lineAt(ta), a = ta.value.slice(0, st).replace(/\n+$/, ''), b = ta.value.slice(st).replace(/^\n+/, '');
    if (!a.trim() || !b.trim()) { toast('Poné el cursor en el renglón donde empieza la parte nueva'); return; }
    ED.editing = null;
    if (!ED.typed) snap();
    sec.text = a;
    secs().splice(idx(id) + 1, 0, { id: uid(), kind: 'text', label: '', text: b });
    touch(); renderList(); renderTop(); schedPrev(); toast('Parte dividida en dos');
  }
}

/* ---------- etiquetas ---------- */
function labelPicker(sec) {
  sheet('Etiqueta', `<div class="chips">${PRESETS.map(p => `<button data-p="${p}" class="${(sec.label || '').startsWith(p) ? 'on' : ''}">${p}</button>`).join('')}<button data-p="">Sin etiqueta</button></div>
    <form><label class="fld"><span>Otra</span><input name="o" value="${esc(sec.label)}" autocomplete="off" placeholder="Ej: Estribillo final, Rap, Coda"></label><button class="btn">Usar esta</button></form>`, (b, close) => {
    const set = l => { close(); mutate(() => { sec.label = l; }); };
    b.addEventListener('click', e => {
      const p = e.target.closest('[data-p]'); if (!p) return;
      let l = p.dataset.p;
      if (l === 'Verso') { const i = idx(sec.id); const before = secs().slice(0, i).filter(s => /^Verso \d+/.test(s.label)).map(s => +s.label.split(' ')[1]); l = 'Verso ' + ((before.length ? Math.max(...before) : 0) + 1); }
      set(l);
    });
    $('form', b).onsubmit = e => { e.preventDefault(); set(e.target.o.value.trim()); };
  });
}

/* ---------- indicaciones (lo que no es letra) ---------- */
function notePicker(sec, at) {
  sheet(sec ? 'Cambiar indicación' : 'Agregar indicación', `<p class="hint">Va en la hoja como una marca, sin contar como letra.</p><div class="chips">${NOTES.map(n => `<button data-n="${n}" class="${sec && sec.text === n ? 'on' : ''}">${n}</button>`).join('')}</div>
    <form><label class="fld"><span>Otra</span><input name="o" value="${esc(sec ? sec.text : '')}" autocomplete="off" placeholder="Ej: Solo de bajo 8 compases, entra la batería"></label><button class="btn">${sec ? 'Guardar' : 'Agregar'}</button></form>`, (b, close) => {
    const set = t => {
      if (!t) return; close();
      if (sec) mutate(() => { sec.text = t; });
      else insertAt(at, [{ id: uid(), kind: 'note', label: '', text: t }]);
    };
    b.addEventListener('click', e => { const n = e.target.closest('[data-n]'); if (n) set(n.dataset.n); });
    $('form', b).onsubmit = e => { e.preventDefault(); set(e.target.o.value.trim()); };
  });
}

/* ---------- acciones ---------- */
function insertAt(i, items) { mutate(S => S.splice(i, 0, ...items)); }
function selectedInOrder() { return secs().filter(s => ED.sel.has(s.id)); }
function setMode(m) { if (ED.editing) finishEdit(); ED.mode = m; if (m !== 'select' && m !== 'move') ED.sel.clear(); renderTop(); renderList(); renderBar(); }
function doCopy(items) { CLIP = items.map(clone); ED.sel.clear(); setMode('paste'); }
function delWithUndo(n) { toast(n === 1 ? 'Parte eliminada' : n + ' partes eliminadas', 'Deshacer', undo); }

function cardAction(c, id) {
  const sec = secs().find(s => s.id === id); if (!sec) return;
  const i = idx(id);
  if (c === 'edit') return startEdit(id);
  if (c === 'label') return labelPicker(sec);
  if (c === 'note') return notePicker(sec);
  if (c === 'dup') { insertAt(i + 1, [copyOf(sec)]); return toast((sec.label || 'Parte') + ' duplicada'); }
  if (c === 'copy') return doCopy([sec]);
  if (c === 'del') { mutate(S => S.splice(i, 1)); return delWithUndo(1); }
  if (c === 'more') {
    const S = secs();
    return menu(sec.kind === 'space' ? 'Espacio' : sec.kind === 'note' ? sec.text || 'Indicación' : (sec.label || 'Parte'), [
      sec.kind === 'note' && { label: 'Cambiar indicación', icon: 'note', fn: () => notePicker(sec) },
      sec.kind === 'text' && { label: 'Editar letra', icon: 'edit', fn: () => startEdit(id) },
      sec.kind === 'text' && { label: 'Cambiar etiqueta', icon: 'tag', fn: () => labelPicker(sec) },
      { label: 'Mover a otro lugar…', icon: 'move', fn: () => { ED.sel = new Set([id]); setMode('move'); } },
      { label: 'Cortar', sub: 'La sacás de acá y la pegás donde quieras', icon: 'cut', fn: () => { CLIP = [clone(sec)]; mutate(S2 => S2.splice(i, 1)); setMode('paste'); } },
      i > 0 && { label: 'Subir', icon: 'up', fn: () => mutate(S2 => { S2.splice(i, 1); S2.splice(i - 1, 0, sec); }) },
      i < S.length - 1 && { label: 'Bajar', icon: 'down', fn: () => mutate(S2 => { S2.splice(i, 1); S2.splice(i + 1, 0, sec); }) },
      sec.kind === 'text' && S[i + 1] && S[i + 1].kind === 'text' && { label: 'Unir con la siguiente', icon: 'merge', fn: () => mutate(S2 => { sec.text = (sec.text + '\n' + S2[i + 1].text).trim(); S2.splice(i + 1, 1); }) },
      { label: 'Agregar indicación debajo', icon: 'note', fn: () => notePicker(null, i + 1) },
      { label: 'Agregar espacio debajo', icon: 'space', fn: () => insertAt(i + 1, [{ id: uid(), kind: 'space', label: '', text: '' }]) },
      CLIP.length && { label: 'Pegar debajo', sub: CLIP.length === 1 ? (CLIP[0].label || 'Parte') : CLIP.length + ' partes', icon: 'paste', fn: () => insertAt(i + 1, CLIP.map(copyOf)) },
    ]);
  }
}
function slotAction(i) {
  if (ED.mode === 'paste') { insertAt(i, CLIP.map(copyOf)); renderBar(); return toast('Pegado'); }
  if (ED.mode === 'move') {
    const ids = new Set(ED.sel), S = secs();
    const before = S.slice(0, i).filter(s => ids.has(s.id)).length;
    ED.mode = null;
    mutate(S2 => { const moving = S2.filter(s => ids.has(s.id)); const rest = S2.filter(s => !ids.has(s.id)); rest.splice(i - before, 0, ...moving); S2.splice(0, S2.length, ...rest); });
    return toast('Movido');
  }
  const blank = () => { const t = { id: uid(), kind: 'text', label: '', text: '' }; insertAt(i, [t]); startEdit(t.id); };
  menu('Agregar aquí', [
    { label: 'Parte nueva', sub: 'Escribís la letra a mano', icon: 'plus', fn: blank },
    { label: 'Indicación', sub: 'Solo de guitarra, pausa, instrumental…', icon: 'note', fn: () => notePicker(null, i) },
    { label: 'Espacio', sub: 'Un renglón en blanco en la hoja', icon: 'space', fn: () => insertAt(i, [{ id: uid(), kind: 'space', label: '', text: '' }]) },
    CLIP.length && { label: 'Pegar', sub: CLIP.length === 1 ? (CLIP[0].label || 'Parte') + ' copiada' : CLIP.length + ' partes copiadas', icon: 'paste', fn: () => insertAt(i, CLIP.map(copyOf)) },
  ]);
}
function barAction(b) {
  const items = selectedInOrder();
  if (b === 'exit' || b === 'cancel') { ED.sel.clear(); return setMode(null); }
  if (b === 'dup') { const last = idx(items[items.length - 1].id); ED.mode = null; insertAt(last + 1, items.map(copyOf)); renderTop(); renderBar(); return toast(items.length === 1 ? 'Duplicada' : items.length + ' partes duplicadas'); }
  if (b === 'copy') return doCopy(items);
  if (b === 'move') return setMode('move');
  if (b === 'merge') {
    const first = items[0], ids = new Set(items.slice(1).map(s => s.id));
    ED.mode = null;
    mutate(S => { first.text = items.filter(s => s.kind === 'text').map(s => s.text).join('\n'); first.kind = 'text'; const keep = S.filter(s => !ids.has(s.id)); S.splice(0, S.length, ...keep); });
    renderTop(); return toast('Partes unidas');
  }
  if (b === 'del') { const ids = new Set(ED.sel); ED.mode = null; mutate(S => { const keep = S.filter(s => !ids.has(s.id)); S.splice(0, S.length, ...keep); }); renderTop(); return delWithUndo(ids.size); }
}
function verMenu() {
  const s = song(), v = ver();
  menu(v.name, [
    { label: 'Renombrar versión', icon: 'edit', fn: () => ask('Nombre de la versión', [{ name: 'n', label: 'Nombre', value: v.name, ph: 'Ej: Versión Sofi, Tono bajo' }], 'Guardar', x => { if (x.n) { v.name = x.n; touch(); renderVers(); schedPrev(); } }) },
    { label: 'Duplicar como versión nueva', icon: 'dup', fn: addVersion },
    s.versions.length > 1 && { label: 'Eliminar versión', icon: 'trash', danger: true, fn: () => confirmBox('¿Eliminar versión?', `Se borra "${v.name}". Las otras versiones quedan igual.`, 'Eliminar', () => { s.versions = s.versions.filter(x => x !== v); s.cur = s.versions[0].id; resetEd(); touch(); renderEditor(); }) },
  ]);
}
function addVersion() {
  const s = song(), v = ver();
  ask('Versión nueva', [{ name: 'n', label: 'Nombre', value: 'Versión ' + (s.versions.length + 1), ph: 'Ej: Versión Sofi' }], 'Crear', x => {
    const nv = { id: uid(), name: x.n || 'Versión ' + (s.versions.length + 1), sections: v.sections.map(copyOf) };
    s.versions.push(nv); s.cur = nv.id; resetEd(); touch(); renderEditor(); toast('Versión creada a partir de "' + v.name + '"');
  });
}

document.addEventListener('click', e => {
  if (R.view !== 'ed') return;
  const t = e.target;
  const ek = t.closest('[data-k]'); if (ek) return editTool(ek.dataset.k);
  const sl = t.closest('[data-slot]'); if (sl) return slotAction(+sl.dataset.slot);
  const bb = t.closest('[data-b]'); if (bb) return barAction(bb.dataset.b);
  const vv = t.closest('[data-v]');
  if (vv) { const s = song(); if (vv.dataset.v === s.cur) return verMenu(); if (ED.editing) finishEdit(); s.cur = vv.dataset.v; resetEd(); save(); renderVers(); renderTop(); renderList(); renderBar(); schedPrev(); return; }
  const ee = t.closest('[data-e]');
  if (ee) {
    const a = ee.dataset.e;
    if (a === 'back') { if (ED.editing) finishEdit(); save(true); return go('#'); }
    if (a === 'undo') return undo();
    if (a === 'redo') return redo();
    if (a === 'info') return editInfo(song(), () => { renderTop(); schedPrev(); });
    if (a === 'select') return setMode(ED.mode === 'select' ? null : 'select');
    if (a === 'sheet') return sheetModal();
    if (a === 'addver') return addVersion();
    if (a === 'addsec') { const n = { id: uid(), kind: 'text', label: '', text: '' }; insertAt(secs().length, [n]); return startEdit(n.id); }
    if (a === 'addnote') return notePicker(null, secs().length);
    if (a === 'addspace') return insertAt(secs().length, [{ id: uid(), kind: 'space', label: '', text: '' }]);
  }
  const item = t.closest('.item'); if (!item) return;
  const id = item.dataset.id;
  if (ED.mode === 'select') {
    if (t.closest('.grip')) return;
    ED.sel.has(id) ? ED.sel.delete(id) : ED.sel.add(id);
    const sec = secs().find(s => s.id === id), i = idx(id);
    item.innerHTML = cardHTML(sec, i) + slot(i + 1);
    return renderBar();
  }
  if (ED.mode) return;
  const c = t.closest('[data-c]'); if (c) return cardAction(c.dataset.c, id);
});
document.addEventListener('keydown', e => {
  if (R.view !== 'ed' || !(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z' || e.target.closest('textarea,input')) return;
  e.preventDefault(); e.shiftKey ? redo() : undo();
});

/* =========================================================
   HOJA A4 (misma diagramación para la vista previa y el PDF)
   ========================================================= */
const PT = 0.352778, PW = 210, PH = 297;
const COL = { ink: [22, 19, 28], mut: [120, 115, 132], acc: [232, 78, 50], rule: [226, 222, 234], note: [236, 231, 252] };
let MEAS = null;
function meas() { if (!MEAS && window.jspdf) MEAS = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }); return MEAS; }
/* las fuentes del PDF no tienen emojis ni algunos símbolos: se cambian por equivalentes */
const pdfText = t => String(t || '').replace(/[‘’‚′´]/g, "'").replace(/[“”„″]/g, '"').replace(/…/g, '...').replace(/[–—−]/g, '-').replace(/\t/g, ' ').replace(/[^\x20-\x7E -ÿ]/g, '');

function layout(s, v, o) {
  const doc = meas(); if (!doc) return null;
  const cand = [];
  if (o.cols !== '2') for (let z = 15; z >= 11; z -= 0.5) cand.push([1, z]);
  if (o.cols === '1') for (let z = 10.5; z >= 8; z -= 0.5) cand.push([1, z]);
  if (o.cols !== '1') for (let z = o.cols === '2' ? 14 : 12.5; z >= 8; z -= 0.5) cand.push([2, z]);
  // primero busca un tamaño donde ningún renglón se parta en dos; si no hay, acepta partir alguno
  for (const [c, z] of cand) { const r = place(doc, s, v, o, c, z, false, true); if (r) return r; }
  for (const [c, z] of cand) { const r = place(doc, s, v, o, c, z, false); if (r) return r; }
  // si no entra, primero se achica el margen para notas antes de pasar a dos hojas
  if (o.notes) for (const [c, z] of cand.filter(x => x[1] <= 11)) { const r = place(doc, s, v, { ...o, notes: false }, c, z, false); if (r) { r.noNotes = true; return r; } }
  return place(doc, s, v, o, o.cols === '1' ? 1 : 2, 9.5, true);
}
function place(doc, s, v, o, cols, size, multi, noWrap) {
  const pages = [[]];
  const ML = 18, MT = 16, MB = 15;
  const MR = o.notes ? (cols === 1 ? 66 : 36) : 18, GUT = 10;
  const bodyW = PW - ML - MR, colW = (bodyW - GUT * (cols - 1)) / cols;
  const T = (pg, x, y, sz, txt, b, c) => pages[pg].push({ t: 'x', x, y, s: sz, v: txt, b, c });
  // encabezado
  let y = MT;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(22);
  const tl = doc.splitTextToSize(pdfText(s.title || 'Sin título'), PW - ML - 18).slice(0, 2);
  for (const l of tl) { T(0, ML, y + 22 * PT * 0.78, 22, l, 1, 'ink'); y += 22 * PT * 1.12; }
  const sub = [s.artist, v.name && v.name !== 'Original' ? v.name : ''].filter(Boolean).join('  ·  ');
  if (sub) { y += 0.8; T(0, ML, y + 11 * PT * 0.78, 11, pdfText(sub), 0, 'mut'); y += 11 * PT * 1.3; }
  y += 3; pages[0].push({ t: 'r', x: ML, y, w: PW - ML - 18, h: 0.3, c: 'rule' }); y += 6;
  let top = y, pg = 0, col = 0, x = ML;
  const bottom = PH - MB;
  const lh = size * PT * 1.32, lab = Math.max(6.5, size * 0.68), labH = lab * PT * 1.6, gap = lh * 0.72;
  const next = () => {
    col++;
    if (col >= cols) { if (!multi) return false; pg++; pages.push([]); col = 0; top = MT; }
    x = ML + col * (colW + GUT); y = top; return true;
  };
  doc.setFont('helvetica', 'normal'); doc.setFontSize(size);
  for (const sec of v.sections) {
    if (sec.kind === 'space') { if (y > top) y += lh; continue; }
    if (sec.kind === 'note') {
      if (!sec.text.trim()) continue;
      const nz = Math.max(7, size * 0.82), txt = pdfText(sec.text.trim());
      doc.setFont('helvetica', 'italic'); doc.setFontSize(nz);
      const tw = Math.min(doc.getTextWidth(txt), colW - 8);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(size);
      const bh = nz * PT * 1.9, h = bh + gap * 0.4;
      if (y > top + 0.01 && y + h > bottom) { if (!next()) return null; }
      pages[pg].push({ t: 'rr', x, y: y + gap * 0.2, w: tw + 8.5, h: bh, c: 'note' });
      pages[pg].push({ t: 'x', x: x + 4.2, y: y + gap * 0.2 + bh / 2 + nz * PT * 0.34, s: nz, v: txt, b: 0, it: 1, c: 'ink' });
      y += h + gap; continue;
    }
    if (sec.kind !== 'text') continue;
    const raw = sec.text.replace(/\s+$/, '');
    if (!raw.trim() && !sec.label) continue;
    // si un renglón no entra en el ancho, sigue en el renglón de abajo (sin sangría)
    const lines = raw.split('\n').flatMap(l => l.trim() ? doc.splitTextToSize(pdfText(l.trim()), colW).map((t, k) => ({ t, k })) : [{ t: '', k: 0 }]);
    if (noWrap && lines.some(l => l.k)) return null;
    const label = o.labels && sec.label ? pdfText(sec.label) : '';
    const h = (label ? labH : 0) + lines.length * lh;
    if (y > top + 0.01 && y + Math.min(h, (label ? labH : 0) + lh * 2) > bottom) { if (!next()) return null; }
    else if (y > top + 0.01 && y + h > bottom && h <= bottom - top) { if (!next()) return null; }
    const cho = o.labels && CHORUS.test(sec.label || '');
    let y0 = y;
    if (label) { T(pg, x, y + lab * PT * 0.8, lab, label.toUpperCase(), 1, cho ? 'acc' : 'mut'); y += labH; }
    for (const ln of lines) {
      if (y + lh > bottom + 0.01) {
        if (cho) pages[pg].push({ t: 'r', x: x - 3.6, y: y0 + 0.6, w: 0.9, h: y - y0 - 1.6, c: 'acc' });
        if (!next()) return null; y0 = y;
      }
      if (ln.t) T(pg, x, y + size * PT * 0.8, size, ln.t, 0, 'ink');
      y += lh;
    }
    if (cho) pages[pg].push({ t: 'r', x: x - 3.6, y: y0 + 0.6, w: 0.9, h: y - y0 - 1.6, c: 'acc' });
    y += gap;
  }
  if (pages.length > 1) pages.forEach((p, i) => {
    if (pages.length > 1) p.push({ t: 'x', x: PW - 18, y: PH - 9, s: 7.5, v: (i + 1) + ' / ' + pages.length, b: 0, c: 'mut', r: 1 });
  });
  return { pages, cols, size, multi: pages.length > 1 };
}
const rgb = c => `rgb(${COL[c].join(',')})`;
function svgPage(ops) {
  return `<svg viewBox="0 0 ${PW} ${PH}" xmlns="http://www.w3.org/2000/svg"><rect width="${PW}" height="${PH}" fill="#fff"/>` + ops.map(o => o.t === 'rr'
    ? `<rect x="${o.x.toFixed(2)}" y="${o.y.toFixed(2)}" width="${o.w.toFixed(2)}" height="${o.h.toFixed(2)}" rx="${(o.h / 2).toFixed(2)}" fill="${rgb(o.c)}"/>`
    : o.t === 'r'
    ? `<rect x="${o.x.toFixed(2)}" y="${o.y.toFixed(2)}" width="${o.w.toFixed(2)}" height="${Math.max(0.2, o.h).toFixed(2)}" rx="${o.w > 2 ? 0 : 0.45}" fill="${rgb(o.c)}"/>`
    : `<text x="${o.x.toFixed(2)}" y="${o.y.toFixed(2)}" font-size="${(o.s * PT).toFixed(3)}" font-family="Helvetica, Arial, sans-serif" font-weight="${o.b ? 700 : 400}"${o.it ? ' font-style="italic"' : ''} fill="${rgb(o.c)}"${o.r ? ' text-anchor="end"' : ''}${o.b && o.s < 9 ? ' letter-spacing="0.25"' : ''} xml:space="preserve">${esc(o.v)}</text>`).join('') + '</svg>';
}
function makePDF(s, v, L) {
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
  doc.setProperties({ title: [s.title, s.artist].filter(Boolean).join(' - '), author: 'Atril', creator: 'Atril' });
  L.pages.forEach((ops, i) => {
    if (i) doc.addPage();
    for (const o of ops) {
      if (o.t === 'rr') { doc.setFillColor(...COL[o.c]); doc.roundedRect(o.x, o.y, o.w, o.h, o.h / 2, o.h / 2, 'F'); continue; }
      if (o.t === 'r') { doc.setFillColor(...COL[o.c]); doc.rect(o.x, o.y, o.w, Math.max(0.2, o.h), 'F'); continue; }
      doc.setFont('helvetica', o.b ? 'bold' : o.it ? 'italic' : 'normal'); doc.setFontSize(o.s); doc.setTextColor(...COL[o.c]);
      const opt = {}; if (o.r) opt.align = 'right'; if (o.b && o.s < 9) opt.charSpace = 0.25;
      doc.text(o.v, o.x, o.y, opt);
    }
  });
  return doc.output('blob');
}
const fileName = (s, v) => (pdfText([s.title, s.artist].filter(Boolean).join(' - ') + (v.name && v.name !== 'Original' ? ' (' + v.name + ')' : '')).replace(/[\\/:*?"<>|#&']/g, '').trim() || 'Letra') + '.pdf';

/* panel de la hoja: opciones + vista previa + compartir */
function renderPrev(box) {
  if (!box) return;
  const s = song(), v = ver(), o = optsOf(s);
  const L = layout(s, v, o);
  const tg = (k, t) => `<button class="tg ${o[k] ? 'on' : ''}" data-o="${k}"><i>${o[k] ? ic('check', 'sm') : ''}</i>${t}</button>`;
  const info = !L ? 'Cargando…' : L.multi ? `No entra en una hoja: quedó en ${L.pages.length} (${String(L.size).replace('.', ',')} pt)` : `Entra en una hoja · ${L.cols === 1 ? '1 columna' : '2 columnas'} · letra de ${String(L.size).replace('.', ',')} pt${L.noNotes ? ' · sin margen para notas, para que entre' : ''}`;
  box.innerHTML = `<div class="popts"><div class="seg">${[['auto', 'Auto'], ['1', '1 col'], ['2', '2 col']].map(([k, t]) => `<button data-col="${k}" class="${o.cols === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    ${tg('labels', 'Mostrar Verso, Estribillo…')}${tg('notes', 'Margen para notas')}</div>
    ${L ? L.pages.map(p => `<div class="sheet" style="margin-bottom:12px">${svgPage(p)}</div>`).join('') : '<div class="sheet"></div>'}
    <div class="pinfo"><span class="dot ${L && L.multi ? 'w' : ''}"></span>${info}</div>
    <button class="share" data-share>${ic('share')}Compartir PDF</button>
    <p class="hint" style="text-align:center;margin-top:10px">En el menú de compartir elegí GoodNotes o Noteshelf.</p>`;
  box.onclick = async e => {
    const cb = e.target.closest('[data-col]'), ob = e.target.closest('[data-o]'), sh = e.target.closest('[data-share]');
    const so = s.opts || (s.opts = {});
    if (cb) { so.cols = cb.dataset.col; touch(); refreshPrev(); }
    if (ob) { const k = ob.dataset.o; const nv = !o[k]; so[k] = nv; DB.prefs[k] = nv; touch(); refreshPrev(); }
    if (sh) {
      if (!window.jspdf) { toast('Falta conexión la primera vez para preparar el PDF'); return; }
      if (ED.editing) finishEdit();
      const LL = layout(s, ver(), optsOf(s));
      const ok = await shareFile(makePDF(s, ver(), LL), fileName(s, ver()));
      if (ok === false) return;
    }
  };
}
let prevT = 0, modalBox = null;
function refreshPrev() { renderPrev($('#prevW')); if (modalBox && document.body.contains(modalBox)) renderPrev(modalBox); }
function schedPrev() { clearTimeout(prevT); prevT = setTimeout(refreshPrev, 180); }
function sheetModal() {
  if (ED.editing) finishEdit();
  sheet('Hoja', '<div id="pm"></div>', b => { modalBox = $('#pm', b); renderPrev(modalBox); }, 'wide');
}

/* =========================================================
   ACTUALIZACIONES AUTOMÁTICAS
   Al abrir y cada vez que volvés a la app, se fija si hay una versión nueva en GitHub.
   Si la hay, se recarga sola (sin cortarte si estás escribiendo) y te avisa.
   ========================================================= */
const VKEY = 'atril.version';
let updPending = false, lastCheck = 0;
function applyUpdate() {
  if (!updPending) return;
  if (document.querySelector('.ov') || (document.activeElement && document.activeElement.matches('textarea,input'))) return;
  save(true); location.reload();
}
async function checkNewVersion(force) {
  if (!location.protocol.startsWith('http') || !navigator.onLine) return false;
  if (!force && Date.now() - lastCheck < 30000) return false;
  lastCheck = Date.now();
  try {
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (reg) reg.update().catch(() => { });
    const html = await (await fetch(location.pathname, { cache: 'no-store' })).text();
    const m = html.match(/name="app-version" content="([^"]+)"/);
    if (m && m[1] !== APP_VERSION) { updPending = true; applyUpdate(); return true; }
  } catch (e) { }
  return false;
}
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const hadCtrl = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => { });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadCtrl) { updPending = true; applyUpdate(); } });
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkNewVersion(); });
window.addEventListener('focus', () => checkNewVersion());
document.addEventListener('click', () => setTimeout(applyUpdate, 400), true);
document.addEventListener('focusout', () => setTimeout(applyUpdate, 600));
(() => {
  let prev = null; try { prev = localStorage.getItem(VKEY); localStorage.setItem(VKEY, APP_VERSION); } catch (e) { }
  if (prev && prev !== APP_VERSION) setTimeout(() => toast('Atril se actualizó a la versión ' + APP_VERSION), 600);
})();

/* ---------- arranque ---------- */
route();
checkNewVersion(true);
if (!window.jspdf) window.addEventListener('load', () => { if (R.view === 'ed') refreshPrev(); });
