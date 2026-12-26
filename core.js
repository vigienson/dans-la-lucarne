/* Dans la Lucarne : données, synchronisation avec le Google Sheet, outils communs */
'use strict';
const VERSION_APP = '6.10.1';
const API_URL = ((window.PFT_CONFIG || {}).apiUrl || '').trim();
const TABLES = ['Reglages', 'Saisons', 'Joueurs', 'Rencontres', 'Matchs', 'Buts', 'Images', 'Parents', 'Propositions'];

const LS = {
  get(k, d) { try { const v = localStorage.getItem('pft:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('pft:' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem('pft:' + k); } catch (e) {} }
};
const $ = (q, r) => (r || document).querySelector(q);
const $$ = (q, r) => Array.from((r || document).querySelectorAll(q));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = p => (p || '') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const nowIso = () => new Date().toISOString();
const todayIso = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const num = v => { const n = parseFloat(v); return isNaN(n) ? 0 : n; };
const truthy = v => v === true || v === 'oui' || v === 'true';

/* ---------- base locale (copie du Google Sheet + opérations en attente) ---------- */
let DB = emptyDb();
let SERVER = LS.get('server', null);   // dernière copie reçue du serveur
let OUTBOX = LS.get('outbox', []);
/* v1.3 : suppressions faites sur ce téléphone (« Onglet:id » → date). Une ligne supprimée ne réapparaît plus
   à la réouverture, même si la copie gardée du Sheet est ancienne ou si un vieil envoi la contient encore. */
let GONE = LS.get('deleted', {});
(() => { const lim = Date.now() - 30 * 864e5; let n = 0; for (const k in GONE) if (GONE[k] < lim) { delete GONE[k]; n++; } if (n) LS.set('deleted', GONE); })();
const gone = (t, id) => !!GONE[t + ':' + id];
/* V2 : plus aucun code dans config.js. Thomas tape une fois son code administrateur ; un parent ouvre son lien personnel
   (…/#cle=<64 caractères>) : la clé est gardée sur le téléphone puis effacée de l'adresse. */
const CFG_CODE = '';
let CODE = LS.get('code', '');
let ME = LS.get('me', null);             // {role:'admin'|'parent', id, nom, enfants} renvoyé par le script
let ACCESS_MSG = '';                     // raison de l'écran « Accès » (lien déjà utilisé, accès coupé…)
const DEV = LS.get('dev', '') || (() => { const d = 'D' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12); LS.set('dev', d); return d; })();
function wipeLocal() {
  try { Object.keys(localStorage).filter(k => k.indexOf('pft:') === 0 && k !== 'pft:dev').forEach(k => localStorage.removeItem(k)); } catch (e) {}
  SERVER = null; SERVER_STR = ''; OUTBOX = []; REJECTED = []; GONE = {}; ME = null; IMG.mem = {};
  rebuildDb();
}
let INIT_LIVE_MID = '';
let INIT_LINK = null;
(function readLink() {
  const src = location.hash + '&' + location.search;
  const lv = /[#&?]live=([A-Za-z0-9_-]+)/.exec(src);
  const ev = /[#&?]event=([A-Za-z0-9_-]+)/.exec(src);
  const fi = /[#&?]fiche=([A-Za-z0-9_-]+)/.exec(src);
  const pr = /[#&?]props(?:[&#?]|$)/.test(src);
  const pa = /[#&?]parents(?:[&#?]|$)/.test(src);
  if (lv) { INIT_LIVE_MID = lv[1]; INIT_LINK = { type: 'live', id: lv[1] }; }
  else if (ev) { INIT_LINK = { type: 'event', id: ev[1] }; }
  else if (fi) { INIT_LINK = { type: 'fiche', id: fi[1] }; }
  else if (pr) { INIT_LINK = { type: 'props', id: '' }; }
  else if (pa) { INIT_LINK = { type: 'parents', id: '' }; }
  const m = /[#&?]cle=([A-Za-z0-9]{64})/.exec(src);
  if (m) {
    if (CODE && CODE !== m[1]) { try { Object.keys(localStorage).filter(k => k.indexOf('pft:') === 0 && k !== 'pft:dev').forEach(k => localStorage.removeItem(k)); } catch (e) {} SERVER = null; OUTBOX = []; ME = null; }
    CODE = m[1]; LS.set('code', CODE);
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
  } else if (lv || ev || fi || pr || pa) {
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
  }
})();
const userRole = () => ME && ME.role ? ME.role : (CODE.length === 64 ? 'parent' : 'admin');
const isParent = () => userRole() === 'parent';
const isCoach = () => userRole() === 'coach';
const isAdmin = () => userRole() === 'admin';
const canManage = () => isAdmin() || isCoach();
/* actions permises en consultation parent (les autres sont cachées et bloquées ; le script refuse aussi) */
const RO_OK = new Set(['back', 'home', 'go', 'fSeason', 'fTab', 'progMetric', 'sharePlayerProg', 'openCapsule', 'openPlayerBook', 'capMode', 'capPlayer', 'capOpt', 'capShare', 'capPrint', 'listFilter', 'listSeason', 'advCat', 'advSort', 'advToggle', 'openAdv', 'mTab', 'openEvent', 'openMatch', 'openLiveScore', 'lsTab', 'lsRefresh', 'lsSound', 'lsWake', 'lsReplay', 'lsAudioUnlock', 'palSeason', 'palSort', 'palTSeason', 'palCat', 'palTab', 'stCat', 'shareTeamStats', 'palBView', 'palBPick', 'palBInfo', 'palBStep', 'palBList', 'shareImg', 'shareTxt', 'shareCompo', 'shareFiche', 'recapRedac', 'sheetClose', 'install', 'diag', 'exploit', 'exGo', 'medOpen', 'kidPick', 'kidOk', 'kidAdd', 'kidDel', 'kidSwitch', 'propPhoto', 'propEdit', 'editPlayer', 'accPaste', 'accLink', 'accAdmin', 'accEye', 'accOut', 'themeToggle', 'seasonOptOut', 'seasonBarClose', 'seasonBarGo', 'cView', 'sqView', 'sqPoste', 'playMatchHl', 'playEventHl', 'redacOpen', 'redacShare', 'pushEnable', 'pushDisable', 'pushTest', 'pushDismiss', 'pushGuide', 'pushXiaomi']);
const RO_SCREENS = new Set(['home', 'list', 'event', 'match', 'live', 'livescore', 'squad', 'fiche', 'palmares', 'capsule', 'settings', 'welcome', 'acces']);
/* écrans et actions réservés exclusivement à l'administrateur (refusés au Coach comme au Parent) */
const ADMIN_ONLY_SCREENS = new Set(['setup', 'endSeason', 'parents', 'props', 'themes']);
const ADMIN_ONLY_ACT = new Set(['setSuivi', 'pAdd', 'pSend', 'pAcc', 'pRole', 'pAdm', 'pDel', 'pKids', 'propOk', 'propNo', 'szPrev', 'szSave', 'szReset', 'demoLive', 'demoSim', 'demoReplay', 'pushMuteToggle']);
let SYNC = { busy: false, last: LS.get('lastSync', 0), error: '', sheetUrl: LS.get('sheetUrl', ''), pushStats: LS.get('pushStats', null) };

function emptyDb() { const d = {}; TABLES.forEach(t => d[t] = {}); return d; }
let DBV = 0; // version des données (pour les index et les calculs mémorisés)
function rebuildDb() {
  DBV++;
  DB = emptyDb();
  if (SERVER) TABLES.forEach(t => (SERVER[t] || []).forEach(r => { if (!gone(t, r.id)) DB[t][r.id] = r; }));
  OUTBOX.forEach(op => applyOp(op));
  if (typeof dllLiveWatch === 'function') setTimeout(dllLiveWatch, 0);
}
function applyOp(op) {
  DBV++;
  if (op.op === 'put') { if (op.t !== 'Reglages' && gone(op.t, op.row.id)) return; const cur = DB[op.t][op.row.id] || {}; DB[op.t][op.row.id] = Object.assign({}, cur, op.row); }
  else if (op.op === 'del') delete DB[op.t][op.id];
  else if (op.op === 'img') { DB.Images[op.id] = { id: op.id, type: op.type || '' }; IMG.mem[op.id] = op.data; }
}
/* enregistre des modifications : appliquées tout de suite sur le téléphone, envoyées au Sheet dès que possible */
function commit(ops) {
  ops.forEach(op => {
    applyOp(op);
    if (op.op === 'put') {
      const prev = OUTBOX.find(o => !o.sending && o.op === 'put' && o.t === op.t && o.row.id === op.row.id);
      if (prev) { Object.assign(prev.row, op.row); return; }
      OUTBOX.push({ op: 'put', t: op.t, row: Object.assign({}, op.row) });
    } else if (op.op === 'img') {
      OUTBOX.push({ op: 'img', id: op.id, data: op.data, type: op.type });
      saveImg(op.id, op.data);
    } else {
      if (op.op === 'del' && op.t !== 'Reglages') { GONE[op.t + ':' + op.id] = Date.now(); OUTBOX = OUTBOX.filter(o => o.sending || !(o.op === 'put' && o.t === op.t && o.row.id === op.id)); }
      OUTBOX.push(op);
    }
  });
  if (ops.some(o => o.op === 'del')) LS.set('deleted', GONE);
  if (!SYNC.since) SYNC.since = Date.now();
  saveOutbox();
  RETRY = 0;
  flushSoon(700);
}
const put = (t, row) => ({ op: 'put', t, row });
/* enfants du parent connecté (« C'est mon fils ») */
function myKids() { const P = ME && ME.id ? DB.Parents[ME.id] : null; const k = (P && P.enfants) || (ME && ME.enfants) || []; return k.filter(id => DB.Joueurs[id]); }
const del = (t, id) => ({ op: 'del', t, id });
function saveOutbox() { if (!LS.set('outbox', OUTBOX.map(o => Object.assign({}, o, { sending: undefined })))) toast('Mémoire du téléphone pleine : synchronise dès que possible.'); }

/* appel au script Google, avec délai maximum (un appel qui ne répond jamais ne bloque plus la synchronisation) */
async function api(fn, args, ms) {
  if (!API_URL) throw Object.assign(new Error('Adresse du serveur manquante (config.js).'), { noApi: true });
  const ctl = window.AbortController ? new AbortController() : null;
  const timer = setTimeout(() => { try { ctl && ctl.abort(); } catch (e) {} }, ms || 25000);
  let r;
  try {
    r = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn, args, dev: DEV }), redirect: 'follow', signal: ctl ? ctl.signal : undefined });
  } catch (e) {
    clearTimeout(timer);
    if (e && e.name === 'AbortError') throw Object.assign(new Error('Le Google Sheet met trop de temps à répondre.'), { slow: true });
    throw Object.assign(new Error(navigator.onLine === false ? 'Pas de réseau.' : 'Connexion au Google Sheet impossible.'), { offline: true });
  }
  let j;
  try { j = await r.json(); } catch (e) { clearTimeout(timer); throw Object.assign(new Error('Réponse inattendue de Google (script non déployé pour « Tout le monde » ?).'), { server: true }); }
  clearTimeout(timer);
  if (!j.ok) throw Object.assign(new Error(j.error || 'Erreur du serveur.'), { badCode: j.code === 'CODE' || j.code === 'LIEN' || j.code === 'BLOQUE', acc: j.code, busy: j.code === 'BUSY', server: true });
  return j.result;
}

/* ---------- envoi au Google Sheet ---------- */
let flushTimer = 0, RETRY = 0, BUSY_SINCE = 0;
const BACKOFF = [2000, 5000, 10000, 30000];
let REJECTED = LS.get('rejected', []);   // modifications refusées 3 fois par le Sheet (mises de côté)
SYNC.since = OUTBOX.length ? Date.now() : 0;   // depuis quand quelque chose attend d'être envoyé
function flushSoon(ms) { clearTimeout(flushTimer); flushTimer = setTimeout(flush, ms || 0); }
const strip = o => Object.assign({}, o, { sending: undefined, tries: undefined, err: undefined });
async function flush() {
  /* sécurité : un envoi bloqué depuis plus de 40 s est abandonné */
  if (SYNC.busy && Date.now() - BUSY_SINCE > 40000) SYNC.busy = false;
  if (SYNC.busy || !API_URL || !CODE) return;
  SYNC.busy = true; BUSY_SINCE = Date.now();
  const hadFirst = !!SYNC.first;
  /* lot limité à ~3 Mo pour ne pas dépasser les limites de Google */
  const batch = []; let size = 0;
  for (const o of OUTBOX) { const s = JSON.stringify(o).length; if (batch.length && size + s > 3e6) break; batch.push(o); size += s; }
  batch.forEach(o => o.sending = true);
  refreshStatus();
  try {
    const res = await api('sync', [CODE, batch.map(strip)]);
    const results = res.results || [];   // script 1.1 : pas de détail, tout est considéré comme enregistré
    let refused = '';
    const done = batch.filter((o, i) => {
      o.sending = false;
      if (!results[i]) return true;
      o.tries = (o.tries || 0) + 1; o.err = results[i]; refused = results[i];
      if (o.tries >= 3) { REJECTED.push({ op: strip(o), err: results[i], at: Date.now() }); return true; }
      return false;
    });
    OUTBOX = OUTBOX.filter(o => !done.includes(o));
    if (refused) LS.set('rejected', REJECTED);
    if (res.sheetUrl && res.sheetUrl !== SYNC.sheetUrl) { SYNC.sheetUrl = res.sheetUrl; LS.set('sheetUrl', res.sheetUrl); }
    if (res.pushStats) { SYNC.pushStats = res.pushStats; LS.set('pushStats', res.pushStats); }
    SYNC.version = res.version || '1.1';
    if (res.moi) { const was = JSON.stringify(ME); ME = res.moi; if (JSON.stringify(ME) !== was) { LS.set('me', ME); setTimeout(refresh, 0); } }
    const str = JSON.stringify(res.tables), changed = str !== SERVER_STR;
    if (batch.length) saveOutbox();
    SYNC.last = Date.now(); SYNC.error = refused ? 'Une modification a été refusée par le Google Sheet : ' + refused : ''; SYNC.kind = refused ? 'refus' : '';
    RETRY = 0; SYNC.busy = false; SYNC.first = true;
    setTimeout(cleanOrphans, 800);
    if (!OUTBOX.length) SYNC.since = 0;
    if (changed) {
      /* données différentes de la copie locale : on les garde et on redessine l'écran */
      SERVER = res.tables; SERVER_STR = str; LS.set('server', SERVER); LS.set('lastSync', SYNC.last);
      const before = JSON.stringify(DB);
      rebuildDb();
      /* premier lancement sur un téléphone : le club est déjà configuré dans le Sheet, on ouvre directement l'accueil */
      if (typeof NAV !== 'undefined' && NAV[NAV.length - 1].s === 'setup' && !(NAV[NAV.length - 1].p || {}).edit && curSeason()) { NAV = [{ s: 'home', p: {} }]; render(); return; }
      if (typeof openLiveDeepLink === 'function' && openLiveDeepLink()) { if (OUTBOX.length) flushSoon(refused ? 2000 : 50); return; }
      if (OUTBOX.length) flushSoon(refused ? 2000 : 50); else if (JSON.stringify(DB) !== before) refresh(); else refreshStatus();
    } else { if (OUTBOX.length) flushSoon(refused ? 2000 : 50); else refreshStatus(); }
    if (!hadFirst) setupWake();
  } catch (e) {
    batch.forEach(o => o.sending = false);
    SYNC.busy = false; SYNC.first = true;
    if (e.badCode) { accessLost(e.acc); return; }
    SYNC.kind = e.badCode ? 'code' : e.offline ? 'reseau' : e.slow ? 'lent' : e.busy ? 'occupe' : 'serveur';
    SYNC.error = e.badCode ? 'Code d\'accès refusé par le script Google.' : e.message;
    refreshStatus();
    if (!hadFirst) setupWake();
    if (!e.badCode) { flushSoon(e.busy ? 1500 : BACKOFF[Math.min(RETRY, BACKOFF.length - 1)]); RETRY++; }
  }
}
let SERVER_STR = SERVER ? JSON.stringify(SERVER) : '';
/* V2 : accès refusé par le script (code changé, lien coupé, lien déjà utilisé sur 2 téléphones) */
function accessLost(code) {
  const linked = isParent() || isCoach();
  ACCESS_MSG = code === 'LIEN' ? 'lien' : code === 'BLOQUE' ? 'bloque' : linked ? 'coupe' : 'code';
  if (linked || code === 'LIEN') wipeLocal();   // un lien coupé ne garde rien sur son téléphone
  CODE = ''; LS.del('code');
  if (typeof NAV !== 'undefined') { NAV = [{ s: 'acces', p: {} }]; render(); }
}
/* v1.5 : restes d'anciennes suppressions (rencontre sans saison ni type, match sans rencontre, but sans match),
   recréés autrefois par une modification restée en attente sur un téléphone. Ils sont supprimés pour de bon
   (et notés dans l'onglet Supprimes, donc ils ne peuvent plus revenir). Seulement quand tout est envoyé et relu. */
let ORPH_DONE = false;
function cleanOrphans() {
  if (ORPH_DONE || OUTBOX.length || !SERVER || !rows('Saisons').length || !isAdmin()) return;
  ORPH_DONE = true;
  const ops = [];
  const evOk = e => DB.Saisons[e.saison] && TYPE_LBL[e.type];
  rows('Rencontres').filter(e => !evOk(e)).forEach(e => ops.push(del('Rencontres', e.id)));
  rows('Matchs').filter(m => !DB.Rencontres[m.rencontre] || !evOk(DB.Rencontres[m.rencontre])).forEach(m => ops.push(del('Matchs', m.id)));
  const gone = new Set(ops.filter(o => o.t === 'Matchs').map(o => o.id));
  rows('Buts').filter(g => !DB.Matchs[g.match] || gone.has(g.match)).forEach(g => ops.push(del('Buts', g.id)));
  if (ops.length) { commit(ops); console.log('Nettoyage :', ops.length, 'reste(s) supprimé(s)'); }
}
function setupWake() { if (typeof NAV !== 'undefined' && NAV[NAV.length - 1].s === 'setup') refresh(); }
/* met à jour seulement l'indicateur de synchronisation (sans redessiner l'écran) */
function refreshStatus() {
  const el = document.getElementById('syncDot');
  if (el) { el.className = 'syncdot ' + syncState(); el.title = syncText(); }
  const t = document.getElementById('syncTxt'); if (t) t.textContent = syncText();
  const nb = document.getElementById('netbar'); if (nb) nb.outerHTML = netBanner();
}
/* le bandeau n'apparaît que si quelque chose attend depuis plus de 20 secondes (ou si un envoi a été refusé) */
const showBanner = () => !!API_URL && ((OUTBOX.length && SYNC.since && Date.now() - SYNC.since > 20000) || REJECTED.length > 0 || SYNC.kind === 'code');
function syncState() { return !API_URL ? 'off' : (SYNC.kind === 'code' || REJECTED.length) ? 'err' : (OUTBOX.length || SYNC.busy) ? (showBanner() ? 'err' : 'busy') : 'ok'; }
function syncText() {
  if (!API_URL) return 'Non relié au Google Sheet (config.js)';
  if (SYNC.kind === 'code') return SYNC.error;
  if (OUTBOX.length && showBanner()) return OUTBOX.length + ' modification(s) pas encore enregistrée(s) · ' + (SYNC.error || 'envoi en cours') + ' · nouvel essai automatique';
  if (OUTBOX.length || SYNC.busy) return 'Enregistrement en cours…';
  if (REJECTED.length) return REJECTED.length + ' modification(s) refusée(s) par le Google Sheet (voir Réglages)';
  return 'À jour' + (SYNC.last ? ' · ' + new Date(SYNC.last).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '');
}
setInterval(() => { if (OUTBOX.length || SYNC.busy) refreshStatus(); }, 5000);
/* synchronisation automatique : régulièrement quand l'appli est ouverte, et envoi de secours à la fermeture */
let PULL_AT = Date.now();
setInterval(() => {
  if (document.visibilityState !== 'visible' || !API_URL || !CODE || SYNC.busy) return;
  const onWatch = typeof cur === 'function' && cur().s === 'livescore' && !(cur().p || {}).demo;
  const hasLive = rows('Matchs').some(m => m.statut === 'en_cours');
  /* V4.4 : 8 s sur l'écran Score en direct, 12 s ailleurs pour les spectateurs pendant un direct, 40 s sinon */
  const wait = onWatch && hasLive ? 8000 : ((isParent() || isCoach()) && hasLive ? 12000 : 40000);
  if (Date.now() - PULL_AT >= wait) { PULL_AT = Date.now(); flush(); }
}, 3000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && API_URL && CODE && OUTBOX.length && navigator.sendBeacon) {
    /* les opérations sont rejouables sans risque : elles seront renvoyées normalement à la prochaine ouverture */
    try { navigator.sendBeacon(API_URL, new Blob([JSON.stringify({ fn: 'sync', args: [CODE, OUTBOX.map(o => Object.assign({}, o, { sending: undefined }))], dev: DEV })], { type: 'text/plain;charset=utf-8' })); } catch (e) {}
  }
});
/* rafraîchit l'écran sans casser une saisie en cours */
function refresh() {
  const a = document.activeElement;
  if (a && (a.tagName === 'INPUT' || a.tagName === 'SELECT' || a.tagName === 'TEXTAREA')) return;
  if (!$('#sheet').hidden) return;
  render();
}

/* ---------- images : logo et photo, gardées sur le téléphone après le premier chargement ---------- */
const IMG = { mem: {}, el: {}, asking: {} };
function saveImg(id, data) { IMG.mem[id] = data; if (!LS.set('img:' + id, data)) { /* mémoire pleine : on garde en mémoire vive */ } }
function imgData(id) {
  if (!id) return '';
  if (IMG.mem[id]) return IMG.mem[id];
  const d = LS.get('img:' + id, '');
  if (d) { IMG.mem[id] = d; return d; }
  fetchImg(id);
  return '';
}
async function fetchImg(id) {
  if (IMG.asking[id] || !API_URL || !CODE) return;
  IMG.asking[id] = true;
  try { const d = await api('image', [CODE, id]); if (d) { saveImg(id, d); refresh(); } } catch (e) {}
  setTimeout(() => { delete IMG.asking[id]; }, 30000);
}
/* élément <img> chargé (pour dessiner sur les cartes) ; null tant qu'il n'est pas prêt */
function imgEl(id) {
  const d = imgData(id); if (!d) return null;
  const k = id + ':' + d.length;
  let e = IMG.el[k];
  if (!e) { e = IMG.el[k] = new Image(); e.onload = () => { paintCards(); if (typeof paintRecaps === 'function') paintRecaps(); if (typeof paintProps === 'function') paintProps(); }; e.src = d; }
  return e.complete && e.naturalWidth ? e : null;
}
function loadImage(src) { return new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; }); }
function readFile(file) { return new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(file); }); }
function pickFile() {
  return new Promise(ok => {
    const f = $('#filePick'); f.value = '';
    f.onchange = () => ok(f.files && f.files[0] ? f.files[0] : null);
    f.click();
  });
}
/* réduit une photo (JPEG) avant l'envoi */
async function shrinkPhoto(dataUrl, max) {
  const im = await loadImage(dataUrl);
  const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
  const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .86);
}

/* ---------- couleurs, mode clair/sombre & thèmes de saison (V4, repris de FUT 5V5) ---------- */
const hex2rgb = h => { h = String(h || '').replace('#', ''); if (h.length === 3) h = h.split('').map(x => x + x).join(''); const n = parseInt(h || '0', 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const rgb2hex = (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
function lum(h) { const [r, g, b] = hex2rgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * r + .7152 * g + .0722 * b; }
const onColor = h => lum(h) > .36 ? '#0D1118' : '#FFFFFF';
const mixHex = (h, k) => { const [r, g, b] = hex2rgb(h); return rgb2hex(r * k, g * k, b * k); };
function getTheme() { return LS.get('theme', 'dark') === 'light' ? 'light' : 'dark'; }
function setTheme(mode) {
  const light = mode === 'light';
  LS.set('theme', light ? 'light' : 'dark');
  if (light) document.documentElement.dataset.theme = 'light';
  else delete document.documentElement.dataset.theme;
  applyTheme();
  if (typeof render === 'function') render();
}
function toggleTheme() { setTheme(getTheme() === 'light' ? 'dark' : 'light'); }
function applyTheme() {
  const s = curSeason();
  const c1 = (s && s.couleur1) || '#2A4B71', c2 = (s && s.couleur2) || '#E5D52B';
  const st = document.documentElement.style;
  const [r1, g1, b1] = hex2rgb(c1), [r2, g2, b2] = hex2rgb(c2);
  st.setProperty('--c1', c1); st.setProperty('--c2', c2);
  st.setProperty('--on1', onColor(c1)); st.setProperty('--on2', onColor(c2));
  st.setProperty('--c1-rgb', r1 + ',' + g1 + ',' + b1);
  st.setProperty('--c2-rgb', r2 + ',' + g2 + ',' + b2);
  st.setProperty('--bg-top', mixHex(c1, .34));
  st.setProperty('--bg-bot', mixHex(c1, .16));
  const light = getTheme() === 'light';
  if (light) document.documentElement.dataset.theme = 'light'; else delete document.documentElement.dataset.theme;
  const m = $('meta[name=theme-color]');
  if (m) m.content = document.body.classList.contains('neutral') ? (light ? '#EEF2FA' : '#121315') : c1;
}

/* ---------- thèmes de saison (identiques à FUT 5V5) ---------- */
const SEASONS_DEF = [
  { k: 'halloween', name: 'Halloween', ic: '🎃', start: '10-25', end: '11-02', heure: 10 },
  { k: 'noel', name: 'Noël', ic: '🎄', start: '12-01', end: '12-30', heure: 10 },
  { k: 'nouvelan', name: 'Bonne année', ic: '🥂', start: '12-31', end: '01-06', heure: 10 },
  { k: 'poisson', name: "Poisson d'avril", ic: '🐟', start: '04-01', end: '04-01', heure: 10 }
];
let SEASON = null, SEASON_RAW = null, sdRaf = 0, sdResize = null;
const seasonNow = () => window.DLL_SEASON_NOW ? new Date(window.DLL_SEASON_NOW) : new Date();
const mdOf = d => String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const fmtMD = md => { const [m, d] = String(md || '').split('-').map(Number); if (!m || !d) return ''; return d + (d === 1 ? 'er' : '') + ' ' + ['janv.', 'févr.', 'mars', 'avril', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'][m - 1]; };
const mdToFr = md => { const [m, d] = String(md || '').split('-'); return m && d ? d + '/' + m : ''; };
const frToMd = fr => { const x = /^(\d{1,2})\D+(\d{1,2})$/.exec(String(fr || '').trim()); if (!x) return ''; const d = +x[1], m = +x[2]; if (m < 1 || m > 12 || d < 1 || d > 31) return ''; return String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'); };
function themesReg() { try { return JSON.parse(reg('themes') || '{}') || {}; } catch (e) { return {}; } }
function seasonCfg() {
  const s = (themesReg().seasons) || {};
  return SEASONS_DEF.map(x => Object.assign({}, x, s[x.k] || {}));
}
function seasonAt(d) {
  const t = mdOf(d);
  for (const x of seasonCfg()) {
    const a = x.start, b = x.end; if (!a || !b) continue;
    const h = x.heure >= 0 ? +x.heure : 10;
    if (t === a && d.getHours() < h) continue;
    if (a <= b ? (t >= a && t <= b) : (t >= a || t <= b)) {
      return { k: x.k, id: x.k + '-' + ((a > b && t <= b) ? d.getFullYear() - 1 : d.getFullYear()) };
    }
  }
  return null;
}
function computeSeason() {
  const fz = window.DLL_SEASON_FORCE; if (fz && SEASONS_DEF.some(x => x.k === fz)) return { k: fz, id: fz + '-demo', demo: true };
  const q = (location.search.match(/[?&]saison=(\w+)/) || [])[1];
  if (q && SEASONS_DEF.some(x => x.k === q)) return { k: q, id: q + '-test', preview: true };
  const pv = LS.get('saisonPrev', '');
  if (pv && isAdmin() && SEASONS_DEF.some(x => x.k === pv)) return { k: pv, id: pv + '-apercu', preview: true };
  const s = seasonAt(seasonNow());
  if (!s) return null;
  if (LS.get('saisonOff', '') === s.id) s.optedOut = true;
  return s;
}
const seasonYear = () => { const d = seasonNow(); return d.getFullYear() + (d.getMonth() === 11 ? 1 : 0); };
const SEASON_LOGO = {
  halloween: { css: 'right:-10px;bottom:-6px;font-size:20px;transform:rotate(12deg)', html: '🎃' },
  noel: { css: 'left:-8px;top:-12px;width:30px;transform:rotate(-22deg)', html: '<svg viewBox="0 0 62 54" width="30" height="26"><path d="M8 40Q20 4 50 8Q40 20 46 34z" fill="#d6322b"/><rect x="2" y="36" width="50" height="12" rx="6" fill="#f5f7fc"/><circle cx="52" cy="10" r="7" fill="#f5f7fc"/></svg>' },
  nouvelan: { css: 'right:-10px;top:-6px;font-size:20px;transform:rotate(-8deg)', html: '🎉' },
  poisson: { css: 'right:-12px;bottom:-5px;transform:rotate(-16deg)', html: '<svg viewBox="0 0 60 34" width="34" height="20"><path d="M4 17Q16 2 36 6Q48 8 52 17Q48 26 36 28Q16 32 4 17z" fill="#ff9d3c" stroke="#fff" stroke-width="2"/><path d="M50 17L60 6V28z" fill="#ff9d3c" stroke="#fff" stroke-width="2"/><circle cx="14" cy="14" r="2.6" fill="#1b1b1b"/><path d="M24 10q4 7 0 14M31 9q4 8 0 16" stroke="#fff" stroke-width="1.6" fill="none" opacity=".8"/></svg>' }
};
function seasonLogoHtml() {
  if (!SEASON || !SEASON_LOGO[SEASON.k]) return '';
  const L = SEASON_LOGO[SEASON.k];
  return '<span class="s-logo" aria-hidden="true" style="' + L.css + '">' + L.html + '</span>';
}
function seasonDecoHtml(k) {
  if (k === 'halloween') return '<svg class="sd" style="left:0;top:0" width="150" height="150" viewBox="0 0 150 150"><g stroke="rgba(255,255,255,.3)" fill="none" stroke-width="1.2"><path d="M0 0L150 40M0 0L110 110M0 0L40 150"/><path d="M38 10Q30 22 12 30M75 20Q60 45 26 60M112 30Q90 70 40 100M150 40Q120 95 58 140"/><path d="M58 15Q45 34 18 45M95 25Q76 58 33 80M130 35Q105 82 48 120"/></g><path d="M86 68v22" stroke="rgba(255,255,255,.45)"/><circle cx="86" cy="94" r="5" fill="#111"/><g stroke="#111" stroke-width="1.4"><path d="M81 92l-5-4M81 96l-6 1M91 92l5-4M91 96l6 1"/></g></svg>' +
    '<svg class="sd" style="right:0;top:0;transform:scaleX(-1)" width="110" height="110" viewBox="0 0 150 150"><g stroke="rgba(255,255,255,.24)" fill="none" stroke-width="1.4"><path d="M0 0L150 40M0 0L110 110M0 0L40 150"/><path d="M38 10Q30 22 12 30M75 20Q60 45 26 60M112 30Q90 70 40 100"/></g></svg>';
  if (k === 'noel') {
    const cols = ['#ff5a5a', '#f2d27a', '#5ad1ff', '#7dff8a'], w = Math.max(390, window.innerWidth || 400);
    let b = '', wire = 'M0 10';
    for (let x = 0; x <= w; x += 6) wire += ' L' + x + ' ' + (10 + 10 * Math.sin(x / 30)).toFixed(1);
    for (let i = 0, x = 12; x < w; x += 26, i++) b += '<circle cx="' + x + '" cy="' + (14 + 10 * Math.sin(x / 30)).toFixed(1) + '" r="4.5" fill="' + cols[i % 4] + '" style="filter:drop-shadow(0 0 5px ' + cols[i % 4] + ');animation:sdTw ' + (1.2 + (i % 3) * .4) + 's ease-in-out ' + (i % 5) * .3 + 's infinite alternate"/>';
    return '<svg class="sd" style="left:0;top:0" width="' + w + '" height="34" viewBox="0 0 ' + w + ' 34"><path d="' + wire + '" stroke="#1d3b2a" stroke-width="2" fill="none"/>' + b + '</svg>';
  }
  return '';
}
function seasonParticles(cv, k) {
  const ctx = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1); let W = 0, H = 0;
  const size = () => { W = window.innerWidth || 390; H = window.innerHeight || 844; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  size(); sdResize = size; window.addEventListener('resize', size);
  const R = Math.random, N = { halloween: 7, noel: 34, nouvelan: 22, poisson: 12 }[k] || 16, COL = ['#f5d77a', '#fff3c4', '#c9a2ff', '#ff8fb1', '#8fd0ff'];
  const mk = init => {
    const p = { x: R() * W, y: init ? R() * H : -20, s: .5 + R(), a: R() * 6.28, v: R(), vx: 0, vy: 0 };
    if (k === 'halloween') { p.y = 40 + R() * H * .55; if (!init) p.x = -30; p.vx = 14 + R() * 20; }
    else if (k === 'noel') p.vy = 14 + R() * 22;
    else if (k === 'nouvelan') { p.vy = 16 + R() * 18; p.c = COL[R() * 5 | 0]; }
    else if (k === 'poisson') { p.fish = R() < .3; if (p.fish) { if (!init) p.x = -30; p.vx = 16 + R() * 14; } else { if (!init) p.y = H + 20; p.vy = -(10 + R() * 16); } }
    return p;
  };
  const P = []; for (let i = 0; i < N; i++) P.push(mk(true));
  const draw = p => {
    if (k === 'halloween') {
      const f = Math.sin(p.a * 7) * .6 + .7, z = .7 + p.s * .5; ctx.save(); ctx.translate(p.x, p.y); ctx.scale(z, z * f); ctx.fillStyle = 'rgba(8,2,14,.7)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-8, -10, -20, -6); ctx.quadraticCurveTo(-14, -2, -16, 4); ctx.quadraticCurveTo(-8, 0, -4, 6); ctx.lineTo(0, 3); ctx.lineTo(4, 6); ctx.quadraticCurveTo(8, 0, 16, 4); ctx.quadraticCurveTo(14, -2, 20, -6); ctx.quadraticCurveTo(8, -10, 0, 0); ctx.fill(); ctx.restore();
    } else if (k === 'noel') { ctx.fillStyle = 'rgba(255,255,255,' + (.18 + p.v * .3).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, 1 + p.s * 2, 0, 6.283); ctx.fill(); }
    else if (k === 'nouvelan') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a * 2); ctx.globalAlpha = .45; ctx.fillStyle = p.c; ctx.fillRect(-4, -1.5, 8, 3); ctx.restore(); }
    else if (k === 'poisson') {
      if (p.fish) { ctx.globalAlpha = .3; ctx.font = (16 + p.s * 10 | 0) + "px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif"; ctx.fillText('🐟', p.x, p.y); ctx.globalAlpha = 1; }
      else { ctx.strokeStyle = 'rgba(190,240,255,' + (.15 + p.v * .25).toFixed(2) + ')'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(p.x, p.y, 2 + p.s * 4, 0, 6.283); ctx.stroke(); }
    }
  };
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { P.forEach(draw); return; }
  let last = performance.now(), lastDraw = 0;
  const frame = now => {
    if (!cv.isConnected) return;
    if (document.visibilityState !== 'visible') { last = now; sdRaf = requestAnimationFrame(frame); return; }
    if (now - lastDraw < 33) { sdRaf = requestAnimationFrame(frame); return; } lastDraw = now;
    const dt = Math.min(.05, (now - last) / 1000); last = now; ctx.clearRect(0, 0, W, H);
    P.forEach((p, i) => {
      p.a += dt * (1 + p.v);
      p.x += (p.vx + ((k === 'noel' || k === 'nouvelan') ? Math.sin(p.a) * 12 : 0)) * dt;
      p.y += (p.vy + (k === 'halloween' || p.fish ? Math.sin(p.a * 2) * 14 : 0)) * dt;
      if (p.y > H + 30 || p.y < -40 || p.x > W + 40) P[i] = mk(false);
      draw(P[i]);
    });
    sdRaf = requestAnimationFrame(frame);
  };
  sdRaf = requestAnimationFrame(frame);
}
function renderSeasonDeco(active) {
  cancelAnimationFrame(sdRaf); if (sdResize) { window.removeEventListener('resize', sdResize); sdResize = null; }
  let box = document.getElementById('seasonDeco');
  if (!active) { if (box) box.remove(); return; }
  if (!box) { box = document.createElement('div'); box.id = 'seasonDeco'; box.setAttribute('aria-hidden', 'true'); document.body.prepend(box); }
  box.innerHTML = seasonDecoHtml(active.k);
  if (active.k === 'noel') {
    /* V5.1.2 : flocons CSS fluides sans <canvas> (0 artefact GPU sur Android) */
    const layer = document.createElement('div'); layer.className = 'sz-snow';
    let s = '';
    for (let i = 0; i < 28; i++) {
      const x = ((i * 37.3 + 11) % 98).toFixed(1);
      const sz = (2 + (i % 4) * 1.1).toFixed(1);
      const dur = (8 + (i % 7) * 1.8).toFixed(1);
      const del = (-((i * 1.37) % 14)).toFixed(2);
      const op = (.22 + (i % 5) * .09).toFixed(2);
      s += '<i style="left:' + x + '%;width:' + sz + 'px;height:' + sz + 'px;opacity:' + op + ';animation-duration:' + dur + 's;animation-delay:' + del + 's"></i>';
    }
    layer.innerHTML = s;
    box.appendChild(layer);
    return;
  }
  const cv = document.createElement('canvas'); box.appendChild(cv);
  seasonParticles(cv, active.k);
}
function renderSeasonPreview() {
  let e = document.getElementById('seasonPrev');
  if (!SEASON || !SEASON.preview) { if (e) e.remove(); return; }
  const cfg = seasonCfg().find(x => x.k === SEASON.k) || { name: SEASON.k };
  if (!e) { e = document.createElement('div'); e.id = 'seasonPrev'; e.className = 'season-prev'; document.body.appendChild(e); }
  e.innerHTML = '<span>👁️ Aperçu ' + esc(cfg.name) + ' · visible que par toi</span><button type="button" id="spStop">Arrêter</button>';
  $('#spStop').onclick = () => { LS.del('saisonPrev'); if (/[?&]saison=/.test(location.search)) try { history.replaceState(null, '', location.pathname + location.hash); } catch (er) {} seasonChanged(); };
}
function applySeason(neutral) {
  const s = computeSeason(), before = SEASON && SEASON.k + (SEASON.preview ? 'p' : '');
  SEASON_RAW = s; SEASON = !neutral && s && !s.optedOut ? s : null;
  if (SEASON) document.documentElement.dataset.season = SEASON.k;
  else delete document.documentElement.dataset.season;
  const after = SEASON && SEASON.k + (SEASON.preview ? 'p' : '');
  if (before !== after || (!document.getElementById('seasonDeco')) === !!SEASON) renderSeasonDeco(SEASON);
  renderSeasonPreview();
}
function seasonChanged() {
  if (typeof CARD_CACHE !== 'undefined') CARD_CACHE.clear();
  if (typeof SMALL_CARDS !== 'undefined') SMALL_CARDS.clear();
  if (typeof RECAP_CACHE !== 'undefined') RECAP_CACHE.clear();
  applySeason(document.body.classList.contains('neutral'));
  if (typeof render === 'function') render();
}
function aprilVictim() {
  const me = suiviId(), list = roster().filter(p => p.id !== me);
  if (!list.length) return player(me);
  const d = seasonNow();
  return list[(d.getFullYear() * 7 + d.getDate()) % list.length];
}
function seasonBarHtml() {
  if (!SEASON) return '';
  if (!SEASON.preview && LS.get('saisonBar', '') === SEASON.id) return '';
  const cfg = seasonCfg().find(x => x.k === SEASON.k) || {}, fin = fmtMD(cfg.end || ''), dot = fin.endsWith('.') ? '' : '.';
  let ic = cfg.ic || '✨', t = '', sub = '', go = '';
  if (SEASON.k === 'halloween') { ic = '🎃'; t = 'Joyeux Halloween !'; sub = 'Cartes « Ultimate Scream » et terrain hanté jusqu\'au ' + fin + dot; }
  else if (SEASON.k === 'noel') { ic = '🎄'; t = 'Joyeux Noël !'; sub = 'Cartes « Winter Wildcard » et terrain enneigé jusqu\'au ' + fin + dot; }
  else if (SEASON.k === 'nouvelan') { ic = '🥂'; t = 'Bonne année ' + seasonYear() + ' !'; sub = 'Plein de buts, de passes décisives et de belles victoires cette année !'; }
  else if (SEASON.k === 'poisson') {
    const v = aprilVictim(); ic = '📰'; t = 'Mercato : ' + (v ? v.nom : 'un coéquipier') + ' signe au PSG !';
    sub = 'Transfert record à 180 M€. Il ne jouera plus avec nous ce week-end…'; go = 'Lire ›';
  }
  return '<div class="seasonbar"><span class="sic" aria-hidden="true">' + ic + '</span><span style="flex:1;min-width:0"><b>' + esc(t) + '</b><small>' + esc(sub) + '</small></span>' +
    (go ? '<button type="button" class="go" data-a="seasonBarGo">' + go + '</button>' : '<button type="button" class="x" data-a="seasonBarClose" aria-label="Masquer">✕</button>') + '</div>';
}
/* décors de saison dessinés dans le repère du terrain (w × h) — repris de FUT 5V5 */
function paintPitchDeco(c, w, h, k) {
  if (!k || (k !== 'halloween' && k !== 'noel' && k !== 'nouvelan')) return;
  let a = (k.length * 13 + 1) | 0;
  const rnd = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  c.save(); c.scale(w / 500, h / 640);
  const H = 640;
  if (k === 'halloween') {
    const web = (x, y, r, rot, al) => {
      c.save(); c.translate(x, y); c.rotate(rot); c.strokeStyle = 'rgba(255,255,255,' + al + ')'; c.lineWidth = 1.4;
      const N = 7; for (let i = 0; i < N; i++) { const t = i / (N - 1) * Math.PI / 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(t) * r, Math.sin(t) * r); c.stroke(); }
      for (let rg = 1; rg <= 5; rg++) { const rr = r * rg / 5.4; c.beginPath(); for (let i = 0; i < N; i++) { const t = i / (N - 1) * Math.PI / 2, q = rr * (1 - .08 * Math.sin(i * 1.7 + rg)), px = Math.cos(t) * q, py = Math.sin(t) * q; if (!i) c.moveTo(px, py); else { const tp = (i - .5) / (N - 1) * Math.PI / 2; c.quadraticCurveTo(Math.cos(tp) * q * .86, Math.sin(tp) * q * .86, px, py); } } c.stroke(); }
      c.restore();
    };
    web(0, 0, 115, 0, .6); web(500, 0, 95, Math.PI / 2, .5); web(0, H, 90, -Math.PI / 2, .45); web(500, H, 115, Math.PI, .55);
    c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(62, 36); c.lineTo(62, 84); c.stroke();
    c.fillStyle = '#120814'; c.beginPath(); c.arc(62, 90, 7, 0, Math.PI * 2); c.fill();
    const pumpkin = (x, y, r) => {
      const g = c.createRadialGradient(x - r * .3, y - r * .3, 1, x, y, r); g.addColorStop(0, '#ffb35c'); g.addColorStop(1, '#c95a0c'); c.fillStyle = g;
      c.beginPath(); c.ellipse(x, y, r * 1.15, r, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#2d5a1d'; c.fillRect(x - 2, y - r - 6, 4, 7);
    };
    pumpkin(466, H - 36, 15); pumpkin(36, H - 52, 11);
    for (let i = 0; i < 8; i++) { c.fillStyle = 'rgba(181,108,255,' + (.08 + rnd() * .1).toFixed(2) + ')'; c.beginPath(); c.ellipse(rnd() * 500, rnd() < .5 ? 20 + rnd() * 50 : H - 65 + rnd() * 50, 60 + rnd() * 50, 14 + rnd() * 10, 0, 0, Math.PI * 2); c.fill(); }
  } else if (k === 'noel') {
    const v = c.createLinearGradient(0, 0, 0, H); v.addColorStop(0, 'rgba(220,240,255,.2)'); v.addColorStop(.5, 'rgba(220,240,255,.06)'); v.addColorStop(1, 'rgba(220,240,255,.2)'); c.fillStyle = v; c.fillRect(0, 0, 500, H);
    const patch = (x, y, r) => { c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); for (let i = 0; i < 12; i++) { const al = i / 12 * Math.PI * 2, q = r * (.7 + rnd() * .45); i ? c.lineTo(x + Math.cos(al) * q * 1.4, y + Math.sin(al) * q * .7) : c.moveTo(x + Math.cos(al) * q * 1.4, y + Math.sin(al) * q * .7); } c.closePath(); c.fill(); };
    patch(22, 26, 30); patch(478, 34, 24); patch(24, H - 28, 28); patch(474, H - 24, 22);
    for (let i = 0; i < 50; i++) { c.fillStyle = 'rgba(255,255,255,' + (.35 + rnd() * .5).toFixed(2) + ')'; c.beginPath(); c.arc(rnd() * 500, rnd() * H, .8 + rnd() * 1.8, 0, Math.PI * 2); c.fill(); }
  } else if (k === 'nouvelan') {
    c.save(); c.globalAlpha = .2; c.fillStyle = '#fff3c4'; c.font = "italic 900 66px 'Barlow Condensed',sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(seasonYear()), 250, H / 2); c.restore();
    const cols = ['#f5d77a', '#fff3c4', '#c9a2ff', '#ff8fb1', '#8fd0ff'];
    for (let i = 0; i < 70; i++) { const x = rnd() * 500, y = rnd() * H; if (x > 65 && x < 435 && y > 60 && y < H - 60 && rnd() < .75) continue; c.save(); c.translate(x, y); c.rotate(rnd() * 6.28); c.fillStyle = cols[i % 5]; c.globalAlpha = .85; c.fillRect(-4, -1.5, 8, 3); c.restore(); }
    const burst = (x, y, r, col) => { c.strokeStyle = col; c.lineWidth = 1.6; for (let i = 0; i < 14; i++) { const al = i / 14 * Math.PI * 2; c.beginPath(); c.moveTo(x + Math.cos(al) * r * .35, y + Math.sin(al) * r * .35); c.lineTo(x + Math.cos(al) * r, y + Math.sin(al) * r); c.stroke(); } };
    burst(452, 56, 32, 'rgba(245,215,122,.85)'); burst(48, H - 56, 26, 'rgba(201,162,255,.8)');
  }
  c.restore();
}
window.DLL_SAISON = k => { window.DLL_SEASON_FORCE = k || null; seasonChanged(); };

/* ---------- Annuler / Rétablir générique (repris de FUT 5V5) ---------- */
function makeUndo(snap, restore) {
  const u = [], r = []; let lastKey = null, lastT = 0;
  return {
    record(key) {
      const now = Date.now(); if (key && key === lastKey && now - lastT < 800) { lastT = now; return; }
      lastKey = key || null; lastT = now; u.push(snap()); if (u.length > 40) u.shift(); r.length = 0;
    },
    undo() { if (!u.length) return false; r.push(snap()); restore(u.pop()); lastKey = null; return true; },
    redo() { if (!r.length) return false; u.push(snap()); restore(r.pop()); lastKey = null; return true; },
    clear() { u.length = 0; r.length = 0; lastKey = null; },
    get canUndo() { return u.length > 0; },
    get canRedo() { return r.length > 0; }
  };
}

/* ---------- accès aux données ---------- */
const rows = t => Object.values(DB[t]);
const reg = k => (DB.Reglages[k] || {}).valeur || '';
const curSeason = () => DB.Saisons[reg('saison')] || null;
/* joueur suivi : Paul chez Thomas (réglage commun) ; chez un parent, son enfant (choisi sur ce téléphone s'il en a 2) */
const suiviId = () => { if (isCoach()) return ''; if (isParent()) { const k = myKids(), c = LS.get('kid', ''); return k.includes(c) ? c : (k[0] || ''); } return reg('suivi'); };
const player = id => DB.Joueurs[id] || null;
const seasons = () => rows('Saisons').sort((a, b) => String(b.debut || '').localeCompare(String(a.debut || '')) || String(b.libelle).localeCompare(String(a.libelle)));
/* index recalculés seulement quand les données changent */
let IDX = { v: -1 };
function idx() {
  if (IDX.v === DBV) return IDX;
  const e = {}, m = {}, g = {};
  rows('Rencontres').forEach(x => (e[x.saison] = e[x.saison] || []).push(x));
  Object.values(e).forEach(l => l.sort((a, b) => String(b.date + (b.heure || '')).localeCompare(String(a.date + (a.heure || ''))) || String(b.creeLe).localeCompare(String(a.creeLe))));
  rows('Matchs').forEach(x => (m[x.rencontre] = m[x.rencontre] || []).push(x));
  Object.values(m).forEach(l => l.sort((a, b) => num(a.ordre) - num(b.ordre)));
  rows('Buts').forEach(x => (g[x.match] = g[x.match] || []).push(x));
  Object.values(g).forEach(l => l.sort((a, b) => num(a.minute) - num(b.minute) || String(a.creeLe).localeCompare(String(b.creeLe))));
  IDX = { v: DBV, e, m, g, memo: {} };
  return IDX;
}
const eventsOf = sid => (idx().e[sid] || []).slice();
const matchesOf = eid => (idx().m[eid] || []).slice();
const goalsOf = mid => (idx().g[mid] || []).slice();
function memo(k, f) { const M = idx().memo; return k in M ? M[k] : (M[k] = f()); }
const isDone = m => m && m.statut === 'termine';
function roster(sid) {
  const s = DB.Saisons[sid || reg('saison')]; const ids = (s && s.effectif) || [];
  const list = ids.map(player).filter(Boolean);
  const order = { GB: 0, DEF: 1, MIL: 2, ATT: 3 };
  return list.sort((a, b) => (a.id === suiviId() ? -1 : b.id === suiviId() ? 1 : 0) || (order[a.poste] ?? 9) - (order[b.poste] ?? 9) || num(a.numero) - num(b.numero) || String(a.nom).localeCompare(b.nom));
}
function score(m) {
  return memo('sc|' + m.id, () => { let p = 0, c = 0; goalsOf(m.id).forEach(g => g.camp === 'eux' ? c++ : p++); return { p, c }; });
}
function result(m) {
  const s = score(m);
  if (s.p !== s.c) return s.p > s.c ? 'V' : 'D';
  if (m.tab && m.tab.nous != null && m.tab.eux != null) {
    const tn = num(m.tab.nous), te = num(m.tab.eux);
    if (tn !== te) return tn > te ? 'V' : 'D';
  }
  return 'N';
}
function wonKO(m) { const s = score(m); if (s.p !== s.c) return s.p > s.c; return !!(m.tab && num(m.tab.nous) > num(m.tab.eux)); }

/* ---------- V6.6 : Tirs au but (TAB) — normalisation, logique mort subite & stats ---------- */
function tabNormalize(tab, fallbackN) {
  if (!tab || (tab.nous == null && tab.eux == null && (!tab.tirs || !tab.tirs.length))) return null;
  const tirs = Array.isArray(tab.tirs) ? tab.tirs.filter(x => x && (x.camp === 'nous' || x.camp === 'eux')).map(x => ({
    camp: x.camp,
    tireur: x.tireur || '',
    gardien: x.gardien || '',
    ok: !!x.ok,
    r: num(x.r) || 1
  })) : [];
  let nous = num(tab.nous), eux = num(tab.eux);
  if (tirs.length) {
    nous = tirs.filter(x => x.camp === 'nous' && x.ok).length;
    eux = tirs.filter(x => x.camp === 'eux' && x.ok).length;
  }
  const n = Math.max(1, num(tab.n) || fallbackN || 3);
  const first = tab.first === 'eux' ? 'eux' : 'nous';
  return { nous, eux, n, first, tirs };
}
function tabDefaultN(m) {
  const e = m && DB.Rencontres[m.rencontre] || {};
  const fmt = String((m && m.format) || e.format || '5');
  return fmt === '5' ? 3 : 5;
}
function tabStatsOf(tab, fallbackN) {
  const T = tabNormalize(tab, fallbackN) || { nous: 0, eux: 0, n: fallbackN || 3, first: 'nous', tirs: [] };
  const us = T.tirs.filter(x => x.camp === 'nous');
  const op = T.tirs.filter(x => x.camp === 'eux');
  const usC = us.length, opC = op.length;
  const remUs = Math.max(0, T.n - usC), remOp = Math.max(0, T.n - opC);
  let clinch = null;
  if (usC <= T.n && opC <= T.n) {
    if (T.nous > T.eux + remOp) clinch = 'V';
    else if (T.eux > T.nous + remUs) clinch = 'D';
    else if (usC === T.n && opC === T.n && T.nous !== T.eux) clinch = T.nous > T.eux ? 'V' : 'D';
  }
  if (!clinch && usC === opC && usC >= T.n && T.nous !== T.eux) {
    clinch = T.nous > T.eux ? 'V' : 'D';
  }
  const suddenDeath = (usC >= T.n && opC >= T.n && T.nous === T.eux) || usC > T.n || opC > T.n;
  const nextCamp = usC === opC ? T.first : (usC < opC ? 'nous' : 'eux');
  const nextRound = Math.max(usC, opC) === Math.min(usC, opC) ? usC + 1 : Math.max(usC, opC);
  return { ...T, us, op, usC, opC, remUs, remOp, clinch, suddenDeath, nextCamp, nextRound };
}
function tabSummaryHtml(m) {
  const T = tabNormalize(m && m.tab, tabDefaultN(m));
  if (!T) return '';
  const S = curSeason() || {};
  const won = T.nous > T.eux, lost = T.nous < T.eux;
  let h = '<div class="card tab-card"><div class="lbl-row"><p class="lbl" style="margin:0">🎯 Séance de tirs au but</p><b class="' + (won ? 'win' : lost ? 'loss' : 'draw') + '" style="font-size:15px">' + T.nous + ' – ' + T.eux + '</b></div>';
  if (T.tirs.length) {
    const us = T.tirs.filter(x => x.camp === 'nous');
    const op = T.tirs.filter(x => x.camp === 'eux');
    const rounds = Math.max(T.n, us.length, op.length);
    const dot = x => x ? (x.ok ? '<i class="tab-dot ok" title="But">✓</i>' : '<i class="tab-dot ko" title="Arrêt / raté">✕</i>') : '<i class="tab-dot">·</i>';
    h += '<div class="tab-dots-grid">';
    h += '<div class="tab-dots-row"><span class="tab-side">' + esc(S.abrev || 'NOUS') + '</span><span class="tab-dots">' + Array.from({ length: rounds }, (_, i) => dot(us[i])).join('') + '</span><b>' + T.nous + '</b></div>';
    h += '<div class="tab-dots-row"><span class="tab-side">' + esc(advAbbr(m.adversaire)) + '</span><span class="tab-dots">' + Array.from({ length: rounds }, (_, i) => dot(op[i])).join('') + '</span><b>' + T.eux + '</b></div>';
    h += '</div>';
    if (us.some(x => x.tireur)) {
      h += '<div class="tab-shots-list">' + us.map((x, i) => '<span class="tab-shot-pill ' + (x.ok ? 'ok' : 'ko') + '">' + (i + 1) + '. ' + esc(x.tireur ? pname(x.tireur) : 'Tireur') + ' ' + (x.ok ? '⚽' : '🧤') + '</span>').join('') + '</div>';
    }
  } else {
    h += '<p class="mu" style="margin:0;font-size:12.5px">Score saisi manuellement (' + esc(S.abrev || 'Nous') + ' ' + T.nous + ' – ' + T.eux + ' ' + esc(m.adversaire) + ').</p>';
  }
  h += '</div>';
  return h;
}
function penaltyStats(sid, catFilter) {
  const res = { matches: 0, gagnes: 0, perdus: 0, tirs: 0, marques: 0, rates: 0, pct: 0, joueurs: {}, gardiens: {}, subis: 0, arrets: 0 };
  const all = sid === '*' ? Object.values(DB.Saisons).flatMap(s => eventsOf(s.id)) : eventsOf(sid || reg('saison'));
  all.forEach(e => {
    if (!e || !TYPE_LBL[e.type]) return;
    matchesOf(e.id).filter(isDone).forEach(m => {
      if (catFilter && catFilter !== 'all') {
        const c = matchCatOf(m);
        if (catFilter === 'noint' && c === 'INT') return;
        if (catFilter !== 'noint' && c !== catFilter) return;
      }
      const T = tabNormalize(m.tab, tabDefaultN(m));
      if (!T) return;
      res.matches++;
      if (T.nous > T.eux) res.gagnes++;
      else if (T.nous < T.eux) res.perdus++;
      T.tirs.forEach(x => {
        if (x.camp === 'nous') {
          res.tirs++;
          if (x.ok) res.marques++; else res.rates++;
          if (x.tireur) {
            const j = res.joueurs[x.tireur] || (res.joueurs[x.tireur] = { id: x.tireur, tirs: 0, marques: 0, rates: 0 });
            j.tirs++;
            if (x.ok) j.marques++; else j.rates++;
          }
        } else {
          res.subis++;
          if (!x.ok) res.arrets++;
          if (x.gardien) {
            const g = res.gardiens[x.gardien] || (res.gardiens[x.gardien] = { id: x.gardien, subis: 0, arrets: 0, encaisses: 0 });
            g.subis++;
            if (!x.ok) g.arrets++; else g.encaisses++;
          }
        }
      });
    });
  });
  res.pct = res.tirs ? Math.round(res.marques / res.tirs * 100) : 0;
  res.pctArret = res.subis ? Math.round(res.arrets / res.subis * 100) : 0;
  res.list = Object.values(res.joueurs).map(j => ({ ...j, pct: j.tirs ? Math.round(j.marques / j.tirs * 100) : 0 }))
    .sort((a, b) => b.marques - a.marques || b.pct - a.pct || b.tirs - a.tirs);
  res.gkList = Object.values(res.gardiens).map(g => ({ ...g, pct: g.subis ? Math.round(g.arrets / g.subis * 100) : 0 }))
    .sort((a, b) => b.arrets - a.arrets || b.pct - a.pct || b.subis - a.subis);
  return res;
}
function playerPenStats(pid, sid) {
  const ps = penaltyStats(sid);
  const j = ps.joueurs[pid];
  const g = ps.gardiens[pid];
  return {
    tirs: j ? j.tirs : 0,
    marques: j ? j.marques : 0,
    rates: j ? j.rates : 0,
    pct: j && j.tirs ? Math.round(j.marques / j.tirs * 100) : 0,
    subis: g ? g.subis : 0,
    arrets: g ? g.arrets : 0,
    pctArret: g && g.subis ? Math.round(g.arrets / g.subis * 100) : 0
  };
}
const RCLS = { V: 'win', N: 'draw', D: 'loss' };
/* « 2V 1N 0D » : victoires en vert, nuls en blanc, défaites en rouge */
const vnd = (v, n, d, sep) => '<span class="win">' + v + 'V</span>' + (sep || ' ') + '<span class="draw">' + n + 'N</span>' + (sep || ' ') + '<span class="loss">' + d + 'D</span>';
const vndDash = (v, n, d) => '<span class="win">' + v + '</span>-<span class="draw">' + n + '</span>-<span class="loss">' + d + '</span>';
const plural = (n, a, b) => n + ' ' + (n > 1 ? b : a);
/* « 9 Buts - 2 Passes D » + variante visuelle icônes ballon / chaussure / G/A */
function bpLine(b, pd) { return plural(b, 'But', 'Buts') + ' - ' + plural(pd, 'Passe D', 'Passes D'); }
function bpIcons(b, pd, withGa) {
  return '<span class="sci" style="gap:6px">' +
    '<span class="sci" title="Buts">' + IC_BALL + ' <b>' + b + '</b></span>' +
    '<span class="sci" title="Passes décisives">' + IC_BOOT + ' <b>' + pd + '</b></span>' +
    (withGa ? '<span class="sci" title="G/A (buts + passes D)" style="color:var(--c2)">' + IC_GA + ' <b>' + (b + pd) + '</b></span>' : '') +
    '</span>';
}
const inMatch = (m, pid) => !!(m.compo && (m.compo.joueurs || []).includes(pid));

const PHASES = ['Poule', '32e de finale', '16e de finale', '8e de finale', 'Quart de finale', 'Demi-finale', 'Match de classement', 'Finale'];
const PHASE_RANK = { 'Poule': 0, '32e de finale': 1, '16e de finale': 2, '8e de finale': 3, 'Quart de finale': 4, 'Demi-finale': 5, 'Match de classement': 5, 'Finale': 6 };
const isKO = ph => !!ph && ph !== 'Poule';
const phaseBase = ph => String(ph || '').split(' · ')[0];

/* ---------- V3 : organisation des tournois (poules puis 1, 2 ou 3 arbres) et classement final ---------- */
const TREE_DEF = ['Ligue des Champions', 'Ligue Europa', 'Ligue Conférence'];
const TREE_COL = ['#6FB3FF', '#FF9F43', '#4CD08A'];
const ROUND_TEAMS = { 'Finale': 2, 'Demi-finale': 4, 'Quart de finale': 8, '8e de finale': 16, '16e de finale': 32, '32e de finale': 64 };
const ROUNDS = ['32e de finale', '16e de finale', '8e de finale', 'Quart de finale', 'Demi-finale', 'Finale'];
const departFor = n => n <= 2 ? 'Finale' : n <= 4 ? 'Demi-finale' : n <= 8 ? 'Quart de finale' : n <= 16 ? '8e de finale' : n <= 32 ? '16e de finale' : '32e de finale';
/* organisation proposée : arbres découpés selon les places de poule (ex. poules de 6 en 3 arbres = 1-2 / 3-4 / 5-6) */
function proposeOrga(equipes, poules, parPoule, nArbres, old) {
  equipes = Math.max(0, num(equipes)); poules = Math.max(0, num(poules));
  parPoule = num(parPoule) || (equipes && poules ? Math.ceil(equipes / poules) : 0);
  nArbres = Math.max(1, Math.min(3, num(nArbres) || 1));
  const arbres = [], per = parPoule ? Math.ceil(parPoule / nArbres) : 0;
  for (let i = 0; i < nArbres; i++) {
    const de = per ? i * per + 1 : 0, a = per ? Math.min(parPoule, (i + 1) * per) : 0;
    const n = poules && de ? poules * (a - de + 1) : 0;
    const prev = old && old.arbres && old.arbres[i];
    arbres.push({ nom: (prev && prev.nom) || TREE_DEF[i], de, a, n, depart: n ? departFor(n) : 'Quart de finale' });
  }
  const o = { equipes: equipes || '', poules: poules || '', parPoule: parPoule || '', arbres };
  if (old) { if (old.place != null) o.place = old.place; if (old.arbre != null) o.arbre = old.arbre; }
  return o;
}
const orgaOf = e => (e && e.orga && typeof e.orga === 'object' && Array.isArray(e.orga.arbres) && e.orga.arbres.length) ? e.orga : null;
/* places du classement final couvertes par chaque arbre (arbre 1 = 1..n1, arbre 2 = n1+1..n1+n2, …) */
function treeRanges(o) {
  let lo = 1; const tot = num(o.equipes);
  return o.arbres.map((t, i) => { const n = num(t.n), r = { lo, hi: n ? lo + n - 1 : 0 }; if (i === o.arbres.length - 1 && tot) r.hi = tot; if (n) lo += n; return r; });
}
/* arbre de l'équipe (choisi en sortie de poule) */
function myTree(e) {
  const o = orgaOf(e); if (!o || o.arbre == null || o.arbre === '' || !o.arbres[+o.arbre]) return null;
  const i = +o.arbre, r = treeRanges(o)[i];
  return { i, nom: o.arbres[i].nom || TREE_DEF[i], col: TREE_COL[i] || '#FFC46B', lo: r.lo, hi: r.hi, multi: o.arbres.length > 1 };
}
const treeForPlace = (o, place) => o.arbres.findIndex(t => num(t.de) && place >= num(t.de) && place <= num(t.a));
/* classement calculé : finale gagnée = 1er de l'arbre, perdue = 2e, match de classement pour la Xe place, sinon le tour perdu (demi = 3e-4e, quart = 5e-8e…) */
function autoRank(e) {
  const tr = myTree(e), off = tr ? tr.lo - 1 : 0, cap = tr && tr.hi ? tr.hi : (num((orgaOf(e) || {}).equipes) || 0);
  const ko = matchesOf(e.id).filter(m => isDone(m) && isKO(phaseBase(m.phase))).sort((a, b) => num(a.ordre) - num(b.ordre));
  if (!ko.length) return null;
  const clamp = r => { if (cap) { r.hi = Math.min(r.hi, cap); r.lo = Math.min(r.lo, cap); } return r; };
  const fin = ko.filter(m => phaseBase(m.phase) === 'Finale').pop();
  if (fin) { const p = off + (wonKO(fin) ? 1 : 2); return clamp({ lo: p, hi: p }); }
  const cl = ko.filter(m => phaseBase(m.phase) === 'Match de classement' && num(String(m.phase).split(' · ')[1])).pop();
  if (cl) { const p = off + num(String(cl.phase).split(' · ')[1]) + (wonKO(cl) ? 0 : 1); return clamp({ lo: p, hi: p }); }
  const last = ko.filter(m => ROUND_TEAMS[phaseBase(m.phase)]).pop(); if (!last) return null;
  const size = ROUND_TEAMS[phaseBase(last.phase)];
  if (wonKO(last)) return clamp({ lo: off + 1, hi: off + size / 2 });   // qualifié pour le tour suivant
  return clamp({ lo: off + size / 2 + 1, hi: off + size });
}
/* classement final : celui saisi par l'organisateur, sinon le calcul */
function finalRank(e) { const c = num(e && e.classement); return c > 0 ? { lo: c, hi: c, manual: true } : autoRank(e); }
const ordinal = n => n + (n === 1 ? 'er' : 'e');
const rankTxt = r => !r ? '' : r.lo === r.hi ? ordinal(r.lo) : r.lo + 'e-' + r.hi + 'e';
const eventTeams = e => num((orgaOf(e) || {}).equipes) || 0;

function eventResult(e) {
  const ms = matchesOf(e.id).filter(isDone);
  if (!ms.length) return { txt: e.statut === 'termine' ? '—' : 'À jouer', cls: '' };
  if (e.type === 'amical') { const m = ms[0], s = score(m); return { txt: s.p + '-' + s.c, cls: RCLS[result(m)], big: true }; }
  if (e.type === 'plateau') {
    const c = { V: 0, N: 0, D: 0 }; ms.forEach(m => c[result(m)]++);
    return { txt: c.V + 'V ' + c.N + 'N ' + c.D + 'D', cls: '', v: c };
  }
  const tr = myTree(e), place = finalRank(e), tn = tr && (tr.multi || tr.i > 0) ? ' ' + tr.nom : '';
  const R = o => { o.tree = tr; o.place = place; o.total = eventTeams(e); if (place) o.rank = 1000 - place.lo; return o; };
  const fin = ms.find(m => phaseBase(m.phase) === 'Finale');
  if (fin) return R(wonKO(fin) ? { txt: 'Vainqueur' + tn, cls: 'gold', rank: 9, win: true } : { txt: 'Finaliste' + tn, cls: 'gold', rank: 8, final: true });
  let best = -1, ph = '', bm = null;
  ms.forEach(m => { const b = phaseBase(m.phase); const r = PHASE_RANK[b] ?? 0; if (r > best && b !== 'Match de classement') { best = r; ph = b; bm = m; } });
  if (best <= 0) return R({ txt: tr ? tr.nom : 'Phase de poules', cls: 'gold', rank: 0, pool: true });
  /* match à élimination gagné : l'équipe a atteint le tour suivant */
  const NEXT = ['Poule', '16e de finale', '8e de finale', 'Quart de finale', 'Demi-finale', 'Finale', 'Finale'];
  if (bm && wonKO(bm)) return R({ txt: NEXT[best] + tn, cls: 'gold', rank: best + .5 });
  return R({ txt: ph + tn, cls: 'gold', rank: best });
}

/* statistiques d'une saison (ou de toutes si sid = '*') ; pid = joueur (facultatif) */
function stats(sid, pid) { return memo('st|' + sid + '|' + (pid || ''), () => stats_(sid, pid)); }
function stats_(sid, pid) {
  const evs = sid === '*' ? rows('Rencontres').filter(e => DB.Saisons[e.saison] && TYPE_LBL[e.type]) : eventsOf(sid);   // v1.5 : la carrière ne compte que les vraies rencontres (comme les saisons)
  const o = { mj: 0, v: 0, n: 0, d: 0, bp: 0, bc: 0, b: 0, pd: 0, ev: 0, type: { amical: z(), plateau: z(), tournoi: z() } };
  function z() { return { ev: 0, mj: 0, b: 0, pd: 0 }; }
  evs.forEach(e => {
    let counted = false;
    matchesOf(e.id).filter(isDone).forEach(m => {
      if (pid && !inMatch(m, pid)) return;
      const s = score(m), r = result(m), T = o.type[e.type] || o.type.amical;
      o.mj++; T.mj++; o[r.toLowerCase()]++; o.bp += s.p; o.bc += s.c;
      if (!counted) { counted = true; o.ev++; T.ev++; }
      if (pid) goalsOf(m.id).forEach(g => {
        if (g.camp !== 'nous') return;
        if (g.buteur === pid) { o.b++; T.b++; }
        if (g.passeur === pid) { o.pd++; T.pd++; }
      });
    });
  });
  return o;
}
function playerLine(m, pid) {
  let b = 0, pd = 0; goalsOf(m.id).forEach(g => { if (g.camp === 'nous') { if (g.buteur === pid) b++; if (g.passeur === pid) pd++; } });
  return { b, pd };
}
function eventPlayerLine(e, pid) {
  let b = 0, pd = 0; matchesOf(e.id).forEach(m => { const x = playerLine(m, pid); b += x.b; pd += x.pd; }); return { b, pd };
}
function bestTournament(sid) {
  let best = null;
  eventsOf(sid).filter(e => e.type === 'tournoi').forEach(e => {
    const r = eventResult(e);
    if (r.rank != null && (!best || r.rank > best.r.rank)) best = { e, r };
  });
  return best;
}
/* V6.7.3 : libellé de tournoi représentatif dans le résumé de saison (Palmarès / fin de saison).
   Les titres flatteurs (Vainqueur, Finaliste) ne s'affichent que pour un vrai Top 3 général ;
   sinon on affiche la position finale (ex. « 18e place sur 24 »). */
function seasonTourneyTxt(r) {
  if (!r) return '';
  const p = r.place;
  if (p && p.lo > 0) {
    if (r.tree && r.tree.i > 0 && p.lo <= 3 && !p.manual) return r.txt || '';
    const suf = r.total ? ' sur ' + r.total : '';
    if (p.lo === p.hi && p.lo <= 3) {
      if (p.lo === 1) return 'Vainqueur' + suf;
      if (p.lo === 2) return 'Finaliste' + suf;
      return '3e place' + suf;
    }
    return rankTxt(p) + ' place' + suf;
  }
  return r.txt || '';
}
/* V4 / V4.6 / V5.5 : catalogue des formations tactiques (à 5, à 8, à 11) & helpers composition en direct */
const FORMATIONS = {
  '5': [
    { id: '1-2-1', label: '1-2-1', desc: 'Losange · 1 déf., 2 mil., 1 att. (défaut)',
      slots: [['GB', 50, 88, '🧤 GB'], ['DEF', 50, 66, 'DEF'], ['MIL', 21, 46, 'MIL G'], ['MIL', 79, 46, 'MIL D'], ['ATT', 50, 21, 'ATT']] },
    { id: '2-2', label: '2-2', desc: 'Carré · 2 déf., 2 att.',
      slots: [['GB', 50, 88, '🧤 GB'], ['DEF', 30, 60, 'DEF G'], ['DEF', 70, 60, 'DEF D'], ['ATT', 30, 25, 'ATT G'], ['ATT', 70, 25, 'ATT D']] }
  ],
  '8': [
    { id: '3-3-1', label: '3-3-1', desc: 'Référence FFF · 3 déf., 3 mil., 1 att. (défaut)',
      slots: [['GB', 50, 89, '🧤 GB'], ['DEF', 20, 67, 'DEF G'], ['DEF', 50, 68, 'DEF C'], ['DEF', 80, 67, 'DEF D'], ['MIL', 19, 44, 'MIL G'], ['MIL', 50, 45, 'MIL C'], ['MIL', 81, 44, 'MIL D'], ['ATT', 50, 19, 'ATT']] },
    { id: '3-2-2', label: '3-2-2', desc: 'Solide derrière · 3 déf., 2 mil., 2 att.',
      slots: [['GB', 50, 89, '🧤 GB'], ['DEF', 20, 68, 'DEF G'], ['DEF', 50, 69, 'DEF C'], ['DEF', 80, 68, 'DEF D'], ['MIL', 31, 45, 'MIL G'], ['MIL', 69, 45, 'MIL D'], ['ATT', 31, 20, 'ATT G'], ['ATT', 69, 20, 'ATT D']] },
    { id: '2-3-2', label: '2-3-2', desc: 'Offensif · 2 déf., 3 mil., 2 att.',
      slots: [['GB', 50, 89, '🧤 GB'], ['DEF', 31, 68, 'DEF G'], ['DEF', 69, 68, 'DEF D'], ['MIL', 19, 45, 'MIL G'], ['MIL', 50, 46, 'MIL C'], ['MIL', 81, 45, 'MIL D'], ['ATT', 31, 20, 'ATT G'], ['ATT', 69, 20, 'ATT D']] },
    { id: '2-4-1', label: '2-4-1', desc: 'Maîtrise du milieu · 2 déf., 4 mil., 1 att.',
      slots: [['GB', 50, 89, '🧤 GB'], ['DEF', 31, 69, 'DEF G'], ['DEF', 69, 69, 'DEF D'], ['MIL', 15, 44, 'MIL G'], ['MIL', 38, 47, 'MIL C'], ['MIL', 62, 47, 'MIL C'], ['MIL', 85, 44, 'MIL D'], ['ATT', 50, 19, 'ATT']] }
  ],
  '11': [
    { id: '4-3-3', label: '4-3-3', desc: 'Classique offensif · 4 déf., 3 mil., 3 att. (défaut)',
      slots: [['GB', 50, 90, '🧤 GB'], ['DEF', 14, 71, 'DEF G'], ['DEF', 38, 74, 'DEF C'], ['DEF', 62, 74, 'DEF C'], ['DEF', 86, 71, 'DEF D'], ['MIL', 22, 48, 'MIL G'], ['MIL', 50, 52, 'MIL C'], ['MIL', 78, 48, 'MIL D'], ['ATT', 19, 23, 'ATT G'], ['ATT', 50, 18, 'ATT'], ['ATT', 81, 23, 'ATT D']] },
    { id: '4-4-2', label: '4-4-2', desc: 'Équilibré · 4 déf., 4 mil., 2 att.',
      slots: [['GB', 50, 90, '🧤 GB'], ['DEF', 14, 71, 'DEF G'], ['DEF', 38, 74, 'DEF C'], ['DEF', 62, 74, 'DEF C'], ['DEF', 86, 71, 'DEF D'], ['MIL', 14, 47, 'MIL G'], ['MIL', 38, 50, 'MIL C'], ['MIL', 62, 50, 'MIL C'], ['MIL', 86, 47, 'MIL D'], ['ATT', 34, 21, 'ATT G'], ['ATT', 66, 21, 'ATT D']] },
    { id: '4-2-3-1', label: '4-2-3-1', desc: 'Moderne · 4 déf., 2 récup., 3 off., 1 pointe',
      slots: [['GB', 50, 90, '🧤 GB'], ['DEF', 14, 73, 'DEF G'], ['DEF', 38, 76, 'DEF C'], ['DEF', 62, 76, 'DEF C'], ['DEF', 86, 73, 'DEF D'], ['MIL', 35, 56, 'MIL'], ['MIL', 65, 56, 'MIL'], ['MIL', 17, 36, 'MIL G'], ['MIL', 50, 38, 'MIL C'], ['MIL', 83, 36, 'MIL D'], ['ATT', 50, 16, 'ATT']] },
    { id: '3-5-2', label: '3-5-2', desc: '3 centraux · 2 pistons · 2 pointes',
      slots: [['GB', 50, 90, '🧤 GB'], ['DEF', 22, 73, 'DEF G'], ['DEF', 50, 75, 'DEF C'], ['DEF', 78, 73, 'DEF D'], ['MIL', 13, 47, 'MIL G'], ['MIL', 33, 52, 'MIL C'], ['MIL', 50, 44, 'MIL C'], ['MIL', 67, 52, 'MIL C'], ['MIL', 87, 47, 'MIL D'], ['ATT', 34, 20, 'ATT G'], ['ATT', 66, 20, 'ATT D']] },
    { id: '3-4-3', label: '3-4-3', desc: 'Très offensif · 3 déf., 4 mil., 3 att.',
      slots: [['GB', 50, 90, '🧤 GB'], ['DEF', 22, 72, 'DEF G'], ['DEF', 50, 74, 'DEF C'], ['DEF', 78, 72, 'DEF D'], ['MIL', 15, 48, 'MIL G'], ['MIL', 38, 51, 'MIL C'], ['MIL', 62, 51, 'MIL C'], ['MIL', 85, 48, 'MIL D'], ['ATT', 19, 22, 'ATT G'], ['ATT', 50, 18, 'ATT'], ['ATT', 81, 22, 'ATT D']] }
  ]
};
function defaultFormation(fmt) {
  const list = FORMATIONS[String(fmt || '8')] || FORMATIONS['8'];
  return list[0].id;
}
function formationsFor(fmt) { return FORMATIONS[String(fmt || '8')] || FORMATIONS['8']; }
function formationDef(fmt, formId) {
  const list = formationsFor(fmt);
  return list.find(f => f.id === formId) || list[0];
}
function formationOf(m, customCompo) {
  const fmt = String((m && m.format) || (m && DB.Rencontres[m.rencontre] && DB.Rencontres[m.rencontre].format) || '8');
  const c = customCompo || (m && m.compo) || {};
  return formationDef(fmt, c.formation).id;
}
function formSlotsOf(fmt, formId) {
  return formationDef(fmt, formId).slots.map(s => s[0]);
}
const FORM_SLOTS = {
  '5': formSlotsOf('5', '1-2-1'),
  '8': formSlotsOf('8', '3-3-1'),
  '11': formSlotsOf('11', '4-3-3')
};
/* Réaffectation intelligente des joueurs sur le terrain lors d'un changement de formation (garde le GB et chaque poste au mieux) */
function remapPlacesToFormation(oldPlaces, fmt, oldFormId, newFormId) {
  const oldDef = formationDef(fmt, oldFormId), newDef = formationDef(fmt, newFormId);
  const pl = oldPlaces || {}, out = {};
  if (pl[0]) out[0] = pl[0];
  const usedSlots = new Set(out[0] ? [0] : []);
  const entries = Object.keys(pl).map(k => +k).filter(k => k > 0 && pl[k])
    .sort((a, b) => a - b)
    .map(k => ({ pid: pl[k], oldSlot: k, role: (oldDef.slots[k] && oldDef.slots[k][0]) || (player(pl[k]) && player(pl[k]).poste) || 'MIL' }));
  const placed = new Set(out[0] ? [out[0]] : []);
  /* Passe 1 : même rôle exact dans la nouvelle formation */
  entries.forEach(en => {
    if (placed.has(en.pid)) return;
    const idx = newDef.slots.findIndex((s, i) => i > 0 && !usedSlots.has(i) && s[0] === en.role);
    if (idx >= 0) { out[idx] = en.pid; usedSlots.add(idx); placed.add(en.pid); }
  });
  /* Passe 2 : poste naturel du joueur s'il reste disponible */
  entries.forEach(en => {
    if (placed.has(en.pid)) return;
    const nat = (player(en.pid) && player(en.pid).poste) || '';
    const idx = nat ? newDef.slots.findIndex((s, i) => i > 0 && !usedSlots.has(i) && s[0] === nat) : -1;
    if (idx >= 0) { out[idx] = en.pid; usedSlots.add(idx); placed.add(en.pid); }
  });
  /* Passe 3 : premier poste de champ libre */
  entries.forEach(en => {
    if (placed.has(en.pid)) return;
    const idx = newDef.slots.findIndex((s, i) => i > 0 && !usedSlots.has(i));
    if (idx >= 0) { out[idx] = en.pid; usedSlots.add(idx); placed.add(en.pid); }
  });
  return out;
}
function compoHistOf(m) {
  const c = (m && m.compo) || {};
  const fmt = String((m && m.format) || (m && DB.Rencontres[m.rencontre] && DB.Rencontres[m.rencontre].format) || '8');
  const defF = formationDef(fmt, c.formation).id;
  if (Array.isArray(c.hist) && c.hist.length) {
    return c.hist.slice().sort((a, b) => num(a.min) - num(b.min))
      .map(h => Object.assign({}, h, { formation: formationDef(fmt, h.formation || defF).id }));
  }
  return [{ min: 0, formation: defF, places: Object.assign({}, c.places || {}) }];
}
/* Formation la plus utilisée en temps cumulé sur une liste de matchs (bilans plateau / tournoi / match) */
function dominantFormationOf(ms, e) {
  const byKey = {};
  (ms || []).forEach(m => {
    const fmt = String(m.format || (e && e.format) || '5');
    const hist = compoHistOf(m), dur = matchDurationMin(m);
    for (let i = 0; i < hist.length; i++) {
      const t0 = num(hist[i].min);
      const t1 = i + 1 < hist.length ? Math.max(t0, num(hist[i + 1].min)) : Math.max(t0, dur);
      const dt = Math.max(1, t1 - t0);
      const fId = formationDef(fmt, hist[i].formation || (m.compo && m.compo.formation)).id;
      const key = fmt + '|' + fId;
      byKey[key] = (byKey[key] || 0) + dt;
    }
  });
  const best = Object.keys(byKey).sort((a, b) => byKey[b] - byKey[a])[0];
  if (best) { const [fmt, formId] = best.split('|'); return { format: fmt, formation: formId, def: formationDef(fmt, formId) }; }
  const fallbackFmt = String((ms && ms[0] && ms[0].format) || (e && e.format) || '5');
  const fId = defaultFormation(fallbackFmt);
  return { format: fallbackFmt, formation: fId, def: formationDef(fallbackFmt, fId) };
}
function compoAt(m, minute) {
  const hist = compoHistOf(m), t = num(minute);
  let cur = hist[0] ? (hist[0].places || {}) : {};
  for (let i = 0; i < hist.length; i++) {
    if (num(hist[i].min) <= t) cur = hist[i].places || {};
    else break;
  }
  return cur;
}
function gkAtMinute(m, minute) { return compoAt(m, minute)[0] || ''; }
function matchDurationMin(m) {
  const e = DB.Rencontres[(m && m.rencontre) || ''] || {};
  const x = /^(\d)x(\d*)$/.exec(String(e.mitemps || ''));
  const cfgMin = x && x[2] ? (+x[1] || 2) * (+x[2]) : 0;
  const gs = goalsOf(m.id), lastG = gs.reduce((a, g) => Math.max(a, num(g.minute)), 0);
  const hist = compoHistOf(m), lastH = hist.reduce((a, h) => Math.max(a, num(h.min)), 0);
  const c = (m && m.chrono) || {};
  let elMin = 0;
  if (c.start) {
    const end = c.end || c.paused || Date.now();
    const h2 = c.half === 2 ? (x && x[2] ? (+x[2]) * 60000 : (c.h1 || 0)) : 0;
    elMin = Math.round((h2 + Math.max(0, end - c.start - (c.off || 0))) / 60000);
  }
  return Math.max(cfgMin || 0, lastG, lastH + 1, elMin, 10);
}
/* Passages au goal dans un match : minutes, buts encaissés pendant le passage, clean sheet (0 encaissé, sans durée minimale) */
function matchGkPassages(m) {
  const hist = compoHistOf(m), dur = matchDurationMin(m), gs = goalsOf(m.id).filter(g => g.camp === 'eux');
  const byPid = {};
  for (let i = 0; i < hist.length; i++) {
    const gk = (hist[i].places || {})[0];
    if (!gk || !player(gk)) continue;
    const t0 = num(hist[i].min);
    const t1 = i + 1 < hist.length ? Math.max(t0, num(hist[i + 1].min)) : Math.max(t0, dur);
    if (!byPid[gk]) byPid[gk] = { pid: gk, mins: 0, ga: 0, intervals: [] };
    byPid[gk].mins += Math.max(0, t1 - t0);
    byPid[gk].intervals.push([t0, t1, i === 0, i === hist.length - 1]);
  }
  gs.forEach(g => {
    const gm = num(g.minute);
    const gk = gkAtMinute(m, gm);
    if (gk && byPid[gk]) byPid[gk].ga++;
  });
  Object.values(byPid).forEach(o => { o.cs = o.ga === 0; });
  return byPid;
}
/* V6.0 (F) : temps de jeu cumulé par joueur (champ / gardien / banc) sur un match */
function matchPlayTimes(m) {
  const hist = compoHistOf(m), c = (m && m.compo) || {};
  const lastH = hist.reduce((a, h) => Math.max(a, num(h.min)), 0);
  const done = isDone(m);
  const endMin = done ? matchDurationMin(m) : Math.max(curMinute(m), lastH);
  const map = {};
  const ensure = pid => {
    if (!pid || !player(pid)) return null;
    if (!map[pid]) map[pid] = { pid, field: 0, gk: 0, bench: 0, total: 0 };
    return map[pid];
  };
  (c.joueurs || []).forEach(ensure);
  hist.forEach(h => Object.values(h.places || {}).forEach(ensure));
  for (let i = 0; i < hist.length; i++) {
    const t0 = num(hist[i].min);
    const t1 = i + 1 < hist.length ? Math.max(t0, num(hist[i + 1].min)) : Math.max(t0, endMin);
    const dt = Math.max(0, t1 - t0);
    const pl = hist[i].places || {};
    const onPitch = new Set();
    Object.keys(pl).forEach(slot => {
      const pid = pl[slot];
      const o = ensure(pid); if (!o) return;
      onPitch.add(pid);
      if (String(slot) === '0') o.gk += dt;
      else o.field += dt;
    });
    Object.keys(map).forEach(pid => { if (!onPitch.has(pid)) map[pid].bench += dt; });
  }
  Object.values(map).forEach(o => { o.total = o.field + o.gk; });
  return { endMin, hasHist: hist.length > 1, byPid: map, list: Object.values(map).sort((a, b) => (b.total - a.total) || String(pname(a.pid)).localeCompare(pname(b.pid))) };
}

/* ---------- V6.0 (A) : catégories adverses adaptatives, clubs normalisés & face-à-face ---------- */
function seasonAgeNum(sid) {
  const s = (sid && DB.Saisons[sid]) || curSeason() || {};
  const mm = /^U(\d+)/i.exec(String(s.categorie || '').trim());
  return mm ? +mm[1] : 8;
}
function matchCatOptions(sid) {
  const n = seasonAgeNum(sid);
  const low = Math.max(6, n - 1);
  return ['U' + low, 'U' + n, 'U' + (n + 1), 'MIX', 'INT'];
}
function matchCatLbl(cat) {
  const k = String(cat || '').toUpperCase();
  if (!k) return '';
  if (k === 'MIX') return 'Mix';
  if (k === 'INT') return 'Interne';
  return k;
}
function matchCatOf(m) { return String((m && m.compo && m.compo.cat) || '').toUpperCase(); }
function matchCatClass(cat, sid) {
  const k = String(cat || '').toUpperCase();
  if (!k) return '';
  if (k === 'INT') return 'cat-int';
  if (k === 'MIX') return 'cat-mix';
  const m = /^U(\d+)$/.exec(k), n = seasonAgeNum(sid);
  if (m) {
    const a = +m[1];
    if (a > n) return 'cat-up';
    if (a < n) return 'cat-dn';
  }
  return 'cat-eq';
}
function matchCatBadge(cat, sid) {
  const k = String(cat || '').toUpperCase(); if (!k) return '';
  return '<span class="cat-pill ' + matchCatClass(k, sid) + '">' + esc(matchCatLbl(k)) + '</span>';
}
function catPickerHtml(curCat, id, sid) {
  const opts = matchCatOptions(sid);
  return '<div class="field"><span class="flab">Niveau adverse <span class="mu" style="font-weight:400">(optionnel)</span></span><div class="chips" id="' + esc(id) + '">' +
    '<button type="button" class="chip' + (!curCat ? ' on' : '') + '" data-cat="">Standard</button>' +
    opts.map(k => '<button type="button" class="chip' + (curCat === k ? ' on' : '') + '" data-cat="' + k + '">' + esc(matchCatLbl(k)) + '</button>').join('') +
    '</div></div>';
}
function clubNameOf(raw, cat) {
  let s = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!s || s === '?') return 'Adversaire inconnu';
  s = s.replace(/\s*\([^)]*\)\s*$/g, '').trim();
  s = s.replace(/\s*[-–]\s*U\d+\s*$/i, '').trim();
  s = s.replace(/\s+MT\d+\s*$/i, '').trim();
  s = s.replace(/\s+\d+\s*$/, '').trim();
  s = s.replace(/\s+[A-C]\s*$/, '').trim();
  s = s.replace(/\s*-\s+/g, '-');
  if (String(cat || '').toUpperCase() === 'INT' && !/interne/i.test(s)) return s + ' (Interne)';
  return s || 'Adversaire inconnu';
}
function clubKeyOf(raw) {
  const s = clubNameOf(raw, '').toLowerCase();
  if (s === 'adversaire inconnu') return '?';
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
}
function h2hForClub(raw, opts) {
  opts = opts || {};
  const key = clubKeyOf(raw);
  if (!key || key === '?') return null;
  const evs = opts.sid && opts.sid !== '*' ? eventsOf(opts.sid) : rows('Rencontres').filter(e => DB.Saisons[e.saison] && TYPE_LBL[e.type]);
  const out = { key, label: clubNameOf(raw, opts.cat), mj: 0, v: 0, n: 0, d: 0, bp: 0, bc: 0, matches: [], lastDate: '' };
  evs.forEach(e => matchesOf(e.id).forEach(m => {
    if (!isDone(m) || m.id === opts.excludeMid) return;
    if (opts.cat && opts.cat !== 'all') {
      const mc = matchCatOf(m);
      if (opts.cat === 'NOINT' ? mc === 'INT' : opts.cat === 'NONE' ? !!mc : mc !== opts.cat) return;
    }
    if (clubKeyOf(m.adversaire) !== key) return;
    const sc = score(m), r = result(m);
    out.mj++; out[r.toLowerCase()]++; out.bp += sc.p; out.bc += sc.c;
    out.matches.push({ e, m, sc, r });
    if (String(e.date || '') > out.lastDate) out.lastDate = String(e.date || '');
  }));
  out.matches.sort((a, b) => String(b.e.date || '').localeCompare(String(a.e.date || '')) || (num(b.m.ordre) - num(a.m.ordre)));
  return out;
}
function knownClubs(sid, catFilter) {
  const evs = sid && sid !== '*' ? eventsOf(sid) : rows('Rencontres').filter(e => DB.Saisons[e.saison] && TYPE_LBL[e.type]);
  const map = {};
  evs.forEach(e => matchesOf(e.id).filter(isDone).forEach(m => {
    const mc = matchCatOf(m);
    if (catFilter && catFilter !== 'all') {
      if (catFilter === 'NOINT' ? mc === 'INT' : catFilter === 'NONE' ? !!mc : mc !== catFilter) return;
    }
    const key = clubKeyOf(m.adversaire);
    if (!key) return;
    if (!map[key]) map[key] = { key, label: clubNameOf(m.adversaire, mc), rawEx: m.adversaire, mj: 0, v: 0, n: 0, d: 0, bp: 0, bc: 0, matches: [], cats: {}, lastDate: '' };
    const o = map[key], sc = score(m), r = result(m);
    o.mj++; o[r.toLowerCase()]++; o.bp += sc.p; o.bc += sc.c;
    if (mc) o.cats[mc] = (o.cats[mc] || 0) + 1;
    o.matches.push({ e, m, sc, r });
    if (String(e.date || '') > o.lastDate) o.lastDate = String(e.date || '');
  }));
  Object.values(map).forEach(o => o.matches.sort((a, b) => String(b.e.date || '').localeCompare(String(a.e.date || '')) || (num(b.m.ordre) - num(a.m.ordre))));
  return Object.values(map);
}
function h2hBannerHtml(raw, excludeMid) {
  const h = h2hForClub(raw, { excludeMid });
  if (!h || !h.mj) return '';
  return '<div class="h2h-bar"><span>⚔️ Historique vs <b>' + esc(h.label) + '</b></span><span class="h2h-pills"><b class="v">' + h.v + 'V</b><b class="n">' + h.n + 'N</b><b class="d">' + h.d + 'D</b><span class="mu">' + h.bp + '–' + h.bc + '</span></span></div>';
}
function advDatalistHtml(id) {
  const clubs = knownClubs('*').filter(c => c.key !== '?').sort((a, b) => b.mj - a.mj || a.label.localeCompare(b.label));
  return '<datalist id="' + esc(id) + '">' + clubs.map(c => '<option value="' + esc(c.label.replace(/\s*\(Interne\)$/, '')) + '">').join('') + '</datalist>';
}

/* ---------- V6.0 (C) : statistiques globales d'équipe, évolution mensuelle, records & timing buts ---------- */
function teamAnalytics(sid, catFilter) {
  const evs = sid === '*' ? rows('Rencontres').filter(e => DB.Saisons[e.saison] && TYPE_LBL[e.type]) : eventsOf(sid);
  const ms = [];
  evs.forEach(e => matchesOf(e.id).filter(isDone).forEach(m => {
    const mc = matchCatOf(m);
    if (catFilter && catFilter !== 'all') {
      if (catFilter === 'NOINT' ? mc === 'INT' : catFilter === 'NONE' ? !!mc : mc !== catFilter) return;
    }
    ms.push({ e, m, sc: score(m), r: result(m), cat: mc });
  }));
  ms.sort((a, b) => String(a.e.date || '').localeCompare(String(b.e.date || '')) || (num(a.m.ordre) - num(b.m.ordre)));
  const tot = { mj: 0, v: 0, n: 0, d: 0, bp: 0, bc: 0, cs: 0 };
  const dom = { mj: 0, v: 0, n: 0, d: 0, bp: 0, bc: 0 };
  const ext = { mj: 0, v: 0, n: 0, d: 0, bp: 0, bc: 0 };
  const byCat = {};
  const mMap = {};
  let maxW = 0, curW = 0, maxU = 0, curU = 0, bestWin = null, worstLoss = null;
  let maxDur = 0;
  ms.forEach(x => {
    const rk = x.r.toLowerCase();
    tot.mj++; tot[rk]++; tot.bp += x.sc.p; tot.bc += x.sc.c;
    if (x.sc.c === 0) tot.cs++;
    const L = x.e.lieu === 'dom' ? dom : ext;
    L.mj++; L[rk]++; L.bp += x.sc.p; L.bc += x.sc.c;
    const ck = x.cat || 'NONE';
    if (!byCat[ck]) byCat[ck] = { key: ck, lbl: ck === 'NONE' ? 'Non précisé' : matchCatLbl(ck), mj: 0, v: 0, n: 0, d: 0, bp: 0, bc: 0 };
    byCat[ck].mj++; byCat[ck][rk]++; byCat[ck].bp += x.sc.p; byCat[ck].bc += x.sc.c;
    const mk = String(x.e.date || '').slice(0, 7);
    if (mk && mk.length === 7) {
      if (!mMap[mk]) {
        const dt = new Date(mk + '-15T12:00:00');
        const lbl = isNaN(dt) ? mk : dt.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '');
        mMap[mk] = { key: mk, lbl: lbl.charAt(0).toUpperCase() + lbl.slice(1), mj: 0, v: 0, n: 0, d: 0, bp: 0, bc: 0 };
      }
      mMap[mk].mj++; mMap[mk][rk]++; mMap[mk].bp += x.sc.p; mMap[mk].bc += x.sc.c;
    }
    if (x.r === 'V') { curW++; curU++; }
    else if (x.r === 'N') { curW = 0; curU++; }
    else { curW = 0; curU = 0; }
    if (curW > maxW) maxW = curW;
    if (curU > maxU) maxU = curU;
    const diff = x.sc.p - x.sc.c;
    if (diff > 0 && (!bestWin || diff > bestWin.diff || (diff === bestWin.diff && x.sc.p > bestWin.sc.p))) bestWin = { m: x.m, e: x.e, sc: x.sc, diff };
    if (diff < 0 && (!worstLoss || diff < worstLoss.diff)) worstLoss = { m: x.m, e: x.e, sc: x.sc, diff };
    const dm = /^(\d)x(\d*)$/.exec(String(x.e.mitemps || ''));
    const cfgD = dm && dm[2] ? (+dm[1] || 1) * (+dm[2]) : 12;
    if (cfgD > maxDur) maxDur = cfgD;
  });
  const months = Object.keys(mMap).sort().map(k => {
    const o = mMap[k];
    o.avgP = o.mj ? o.bp / o.mj : 0;
    o.avgC = o.mj ? o.bc / o.mj : 0;
    return o;
  });
  /* Tranches de minutes adaptées au format (à 5 / à 8 / à 11) */
  const buckets = maxDur > 30
    ? [['0-10\'', 0, 10], ['11-20\'', 11, 20], ['21-30\'', 21, 30], ['31+\'', 31, 999]]
    : maxDur > 16
      ? [['0-5\'', 0, 5], ['6-10\'', 6, 10], ['11-15\'', 11, 15], ['16+\'', 16, 999]]
      : [['0-3\'', 0, 3], ['4-6\'', 4, 6], ['7-9\'', 7, 9], ['10+\'', 10, 999]];
  const timing = buckets.map(([lbl, lo, hi]) => ({ lbl, lo, hi, p: 0, c: 0 }));
  const duoMap = {};
  let totalPd = 0;
  ms.forEach(x => goalsOf(x.m.id).forEach(g => {
    const mn = num(g.minute);
    if (mn > 0 || String(g.minute) === '0') {
      const b = timing.find(t => mn >= t.lo && mn <= t.hi) || timing[timing.length - 1];
      if (g.camp === 'nous') b.p++; else b.c++;
    }
    if (g.camp === 'nous' && g.passeur) {
      totalPd++;
      if (g.buteur && !g.special && player(g.passeur) && player(g.buteur)) {
        const dk = g.passeur + '|' + g.buteur;
        duoMap[dk] = (duoMap[dk] || 0) + 1;
      }
    }
  }));
  const duos = Object.keys(duoMap).map(k => {
    const [pId, bId] = k.split('|');
    return { pass: pId, but: bId, n: duoMap[k] };
  }).sort((a, b) => b.n - a.n).slice(0, 6);
  const catOrder = matchCatOptions(sid).concat(['NONE']);
  const cats = Object.values(byCat).sort((a, b) => (catOrder.indexOf(a.key) < 0 ? 99 : catOrder.indexOf(a.key)) - (catOrder.indexOf(b.key) < 0 ? 99 : catOrder.indexOf(b.key)));
  return { tot, dom, ext, cats, months, timing, duos, totalPd, streaks: { curW, curU, maxW, maxU, bestWin, worstLoss } };
}

/* ---------- V6.2 : progression individuelle par enfant (courbe mensuelle, postes %, temps de jeu cumulé) ---------- */
function playerProgression(pid, sid) {
  return memo('pprog|' + sid + '|' + pid, () => {
    const evs = sid === '*' ? rows('Rencontres').filter(e => DB.Saisons[e.saison] && TYPE_LBL[e.type]) : eventsOf(sid);
    const mMap = {}, posMin = {};
    let mj = 0, b = 0, pd = 0, field = 0, gk = 0, bench = 0;
    evs.forEach(e => matchesOf(e.id).filter(isDone).forEach(m => {
      const c = m.compo || {}, hist = compoHistOf(m);
      const inList = (c.joueurs || []).includes(pid);
      const inHist = hist.some(h => Object.values(h.places || {}).includes(pid));
      if (!inList && !inHist) return;
      mj++;
      const mk = String(e.date || '').slice(0, 7);
      if (mk && mk.length === 7) {
        if (!mMap[mk]) {
          const dt = new Date(mk + '-15T12:00:00');
          const lbl = isNaN(dt) ? mk : dt.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '');
          mMap[mk] = { key: mk, lbl: lbl.charAt(0).toUpperCase() + lbl.slice(1), mj: 0, b: 0, pd: 0, ga: 0, min: 0 };
        }
        mMap[mk].mj++;
      }
      const dur = matchDurationMin(m), fmt = String(m.format || e.format || '5');
      for (let i = 0; i < hist.length; i++) {
        const t0 = num(hist[i].min);
        const t1 = i + 1 < hist.length ? Math.max(t0, num(hist[i + 1].min)) : Math.max(t0, dur);
        const dt = Math.max(0, t1 - t0);
        const slots = formSlotsOf(fmt, hist[i].formation || c.formation);
        const pl = hist[i].places || {};
        let found = '';
        Object.keys(pl).forEach(sk => { if (pl[sk] === pid && !found) found = slots[+sk] || (String(sk) === '0' ? 'GB' : 'MIL'); });
        if (found) {
          posMin[found] = (posMin[found] || 0) + dt;
          if (mk && mMap[mk]) mMap[mk].min += dt;
          if (found === 'GB') gk += dt; else field += dt;
        } else {
          bench += dt;
        }
      }
      goalsOf(m.id).forEach(g => {
        if (g.camp !== 'nous') return;
        if (g.buteur === pid && !g.special) { b++; if (mk && mMap[mk]) mMap[mk].b++; }
        if (g.passeur === pid) { pd++; if (mk && mMap[mk]) mMap[mk].pd++; }
      });
    }));
    const totalMin = field + gk;
    const months = Object.keys(mMap).sort().map(k => {
      const o = mMap[k];
      o.ga = o.b + o.pd;
      o.ratio = o.mj ? o.ga / o.mj : 0;
      return o;
    });
    const posOrder = ['ATT', 'MIL', 'DEF', 'GB'];
    const posList = Object.keys(posMin).map(k => ({
      key: k, lbl: posteLbl(k), min: posMin[k], pct: totalMin ? Math.round(posMin[k] / totalMin * 100) : 0
    })).sort((a, b) => (b.min - a.min) || (posOrder.indexOf(a.key) - posOrder.indexOf(b.key)));
    const ga = b + pd, ratio = mj ? ga / mj : 0;
    const name = pname(pid);
    const note = !mj ? ''
      : posList.length >= 3 ? 'Super polyvalence ! ' + name + ' a déjà découvert ' + posList.length + ' postes cette saison.'
      : gk > field && gk > 0 ? 'Pilier dans les cages avec ' + gk + '\' au goal' + (field > 0 ? ', et déjà ' + field + '\' dans le champ !' : ' !')
      : 'Très belle régularité : ' + plural(mj, 'match', 'matchs') + ' et ' + totalMin + '\' sur le terrain !';
    return { mj, b, pd, ga, ratio, field, gk, bench, totalMin, months, posList, note };
  });
}

/* ---------- V6.3 / V6.7.2 : données complètes de la Capsule / Poster souvenir de fin de saison ---------- */
function capsuleMinMatches() {
  const raw = reg('capsule_min_m');
  if (raw === '' || raw == null) return 10;
  const n = parseInt(raw, 10);
  return isNaN(n) || n < 0 ? 10 : n;
}
function playerPositiveTag(pl, st, gk, pr) {
  let tag = '⭐ Toujours présent';
  if (gk.cs >= 3 && (pl.poste === 'GB' || gk.gm >= 10)) tag = '🧤 Le Mur (' + gk.cs + ' CS)';
  else if (pr.posList && pr.posList.length >= 3 && st.mj >= 15) tag = '💪 Couteau suisse';
  else if (st.b >= 30 && st.b > st.pd) tag = '🔥 Buteur infatigable';
  else if (st.pd >= 15) tag = '🎯 Le Maestro';
  else if (st.mj <= 5 && st.b > 0 && st.pd > 0) tag = '🌟 Buteur & passeur';
  else if (st.mj <= 5 && st.b > 0) tag = '✨ Débuts canons';
  else if (pl.poste === 'GB' && gk.gm > 0) tag = '🧤 Rempart';
  else if (st.b >= 12 && st.pd >= 10) tag = '⚡ Électron libre';
  else if (st.b >= 10) tag = '🚀 Sens du but';
  else if (pl.poste === 'DEF') tag = '🛡️ Roc défensif';
  else if (st.b > 0) tag = '🔥 Grosse envie';
  return tag;
}
function playerBookData(pid, sid) {
  const pl = player(pid); if (!pl) return null;
  const S = (sid !== '*' && DB.Saisons[sid]) || curSeason() || {};
  const st = stats(sid, pid), gk = gkStats(sid, pid), pr = playerProgression(pid, sid);
  const pen = playerPenStats(pid, sid), duo = playerComplice(pid, sid);
  const pm = playedMatches(pid, sid);
  const tag = playerPositiveTag(pl, st, gk, pr);
  const bestMonth = (pr.months || []).slice().sort((a, b) => ((b.b + b.pd) - (a.b + a.pd)) || (b.mj - a.mj))[0] || null;
  /* Top 3 matchs souvenirs (100% positifs : buts, passes D, CS, TAB, Remontada) */
  const scored = pm.map(r => {
    const m = r.m, sc = score(m), res = result(m), gs = goalsOf(m.id);
    const gkP = matchGkPassages(m)[pid];
    const isCs = !!(gkP && gkP.cs);
    let a = 0, b = 0, minDiff = 0;
    gs.forEach(g => { if (g.camp === 'eux') b++; else a++; if (a - b < minDiff) minDiff = a - b; });
    const isRemontada = res === 'V' && minDiff <= -2;
    const T = tabNormalize(m.tab, tabDefaultN(m));
    const tabWin = !!(T && T.nous > T.eux);
    const tabSav = T ? T.tirs.filter(x => x.camp === 'eux' && x.gardien === pid && !x.ok).length : 0;
    const tabGol = T ? T.tirs.filter(x => x.camp === 'nous' && x.tireur === pid && x.ok).length : 0;
    const pts = r.x.b * 3 + r.x.pd * 2.5 + (isCs ? 4 : 0) + (isRemontada ? 4 : 0) + (tabWin ? 3 : 0) + tabSav * 4 + tabGol * 2 + (res === 'V' ? 1 : 0);
    const tags = [];
    if (r.x.b > 0) tags.push('⚽' + (r.x.b > 1 ? '×' + r.x.b : ''));
    if (r.x.pd > 0) tags.push('👟' + (r.x.pd > 1 ? '×' + r.x.pd : ''));
    if (isCs) tags.push('🧤 CS');
    if (tabSav > 0) tags.push('🧤 TAB');
    if (tabGol > 0) tags.push('🥅 TAB');
    if (isRemontada) tags.push('💪 Remontada');
    else if (tabWin) tags.push('🏅 TAB');
    return { pts, adv: m.adversaire || '?', date: fdate(r.e.date), sc: sc.p + '–' + sc.c, res, tags: tags.join('  '), rawDate: String(r.e.date || '') };
  }).filter(x => x.pts > 0).sort((a, b) => (b.pts - a.pts) || b.rawDate.localeCompare(a.rawDate));
  return {
    season: S, sid,
    player: { id: pl.id, nom: pl.nom, numero: pl.numero || '', poste: pl.poste || 'MIL', posteLbl: posteLbl(pl.poste) },
    tag, st, gk, pen,
    ratio: st.mj ? (st.b + st.pd) / st.mj : 0,
    winPct: st.mj ? Math.round(st.v / st.mj * 100) : 0,
    posList: pr.posList || [],
    months: pr.months || [], bestMonth,
    duo: duo ? { nom: pname(duo.id), total: duo.total } : null,
    bestMatches: scored.slice(0, 3)
  };
}
function seasonCapsuleData(sid) {
  const S = (sid !== '*' && DB.Saisons[sid]) || curSeason() || {};
  const A = teamAnalytics(sid, 'all');
  const evs = sid === '*' ? rows('Rencontres').filter(e => DB.Saisons[e.saison] && TYPE_LBL[e.type]) : eventsOf(sid);
  const nClubs = knownClubs(sid, 'NOINT').length;
  const ids = new Set();
  if (sid === '*') seasons().forEach(s => (s.effectif || []).forEach(id => ids.add(id)));
  else (S.effectif || []).forEach(id => ids.add(id));
  const minM = capsuleMinMatches();
  const allPlayers = Array.from(ids).map(player).filter(Boolean).map(pl => {
    const st = stats(sid, pl.id), gk = gkStats(sid, pl.id), pr = playerProgression(pl.id, sid);
    const tag = playerPositiveTag(pl, st, gk, pr);
    return {
      id: pl.id, nom: pl.nom, numero: pl.numero || '', poste: pl.poste || 'MIL',
      mj: st.mj, b: st.b, pd: st.pd, gkCs: gk.cs, tag
    };
  }).sort((a, b) => (b.mj - a.mj) || (b.b + b.pd - (a.b + a.pd)) || a.nom.localeCompare(b.nom));
  const players = allPlayers.filter(pl => pl.mj >= minM);
  const excludedCount = allPlayers.length - players.length;

  /* Moments forts positifs (max 4) */
  const moments = [];
  const tour = evs.filter(e => e.type === 'tournoi').sort((a, b) => matchesOf(b.id).length - matchesOf(a.id).length)[0];
  if (tour) {
    const nm = matchesOf(tour.id).filter(isDone).length;
    if (nm) moments.push('🏆 ' + tour.titre + ' · ' + nm + ' matchs (' + fdate(tour.date) + ')');
  }
  if (A.streaks.bestWin) {
    const bw = A.streaks.bestWin;
    moments.push('🔥 Plus large victoire · ' + bw.sc.p + '–' + bw.sc.c + ' vs ' + (bw.m.adversaire || '?') + ' (' + fdate(bw.e.date) + ')');
  }
  const bestPlat = evs.filter(e => e.type === 'plateau').map(e => {
    const ms = matchesOf(e.id).filter(isDone);
    let v = 0, n = 0, d = 0, bp = 0, bc = 0;
    ms.forEach(m => { const sc = score(m), r = result(m); if (r === 'V') v++; else if (r === 'N') n++; else d++; bp += sc.p; bc += sc.c; });
    return { e, mj: ms.length, v, n, d, bp, bc };
  }).filter(x => x.mj >= 3 && x.d === 0).sort((a, b) => b.v - a.v || String(b.e.date).localeCompare(String(a.e.date)))[0];
  if (bestPlat) {
    moments.push('🎉 ' + bestPlat.e.titre + ' · ' + bestPlat.v + 'V / 0D · ' + bestPlat.bp + '–' + bestPlat.bc + ' (' + fdate(bestPlat.e.date) + ')');
  }
  if (A.totalPd > 0 && A.tot.bp > 0) {
    moments.push('🤝 ' + A.totalPd + ' passes décisives · ' + Math.round(A.totalPd / A.tot.bp * 100) + ' % de buts collectifs !');
  }
  const bestMonth = A.months.slice().sort((a, b) => (b.v - b.d) - (a.v - a.d))[0] || null;
  return {
    season: S, sid,
    nEvents: evs.length, nClubs,
    tot: A.tot, dom: A.dom, ext: A.ext, streaks: A.streaks,
    months: A.months, duos: A.duos.map(d => ({ pass: pname(d.pass), but: pname(d.but), n: d.n })),
    players, moments, bestMonth
  };
}
function gkStats(sid, pid) {
  return memo('gks|' + sid + '|' + pid, () => {
    const evs = sid === '*' ? rows('Rencontres').filter(e => DB.Saisons[e.saison] && TYPE_LBL[e.type]) : eventsOf(sid);
    const o = { gm: 0, min: 0, ga: 0, cs: 0, csMatches: [] };
    evs.forEach(e => matchesOf(e.id).filter(isDone).forEach(m => {
      const p = matchGkPassages(m)[pid];
      if (!p) return;
      o.gm++; o.min += p.mins; o.ga += p.ga;
      if (p.cs) { o.cs++; o.csMatches.push({ e, m, x: playerLine(m, pid), gk: p }); }
    }));
    o.avg = o.gm ? o.ga / o.gm : 0;
    return o;
  });
}
function playerPostes(pid, sid) {
  return memo('pos|' + sid + '|' + pid, () => {
    const evs = sid === '*' ? rows('Rencontres').filter(e => DB.Saisons[e.saison] && TYPE_LBL[e.type]) : eventsOf(sid);
    const set = new Set();
    evs.forEach(e => matchesOf(e.id).filter(isDone).forEach(m => {
      const fmt = String(m.format || e.format || '8');
      compoHistOf(m).forEach(h => {
        const slots = formSlotsOf(fmt, h.formation);
        const pl = h.places || {};
        Object.keys(pl).forEach(k => { if (pl[k] === pid && slots[+k]) set.add(slots[+k]); });
      });
    }));
    return Array.from(set);
  });
}
function playerCurrentRole(m, pid) {
  if (!m || !pid) return { onPitch: false, poste: '', bench: false };
  const c = m.compo || {}, pl = c.places || {}, slots = formSlotsOf(m.format || '8', formationOf(m));
  for (const k of Object.keys(pl)) {
    if (pl[k] === pid) return { onPitch: true, slot: +k, poste: slots[+k] || '' };
  }
  return { onPitch: false, poste: '', bench: (c.joueurs || []).includes(pid) };
}
function diffCompoEvents(prevPlaces, nextPlaces, fmt, prevForm, nextForm) {
  const p = prevPlaces || {}, n = nextPlaces || {};
  const f1Id = formationDef(fmt, prevForm).id, f2Id = formationDef(fmt, nextForm || prevForm).id;
  const slots1 = formSlotsOf(fmt, f1Id), slots2 = formSlotsOf(fmt, f2Id);
  const evs = [];
  if (prevForm && nextForm && f1Id !== f2Id) evs.push({ kind: 'form', from: f1Id, to: f2Id });
  if (p[0] !== n[0] && (p[0] || n[0])) evs.push({ kind: 'gk', out: p[0] || '', in: n[0] || '' });
  const prevIds = new Set(Object.values(p).filter(Boolean));
  const nextIds = new Set(Object.values(n).filter(Boolean));
  const outs = Array.from(prevIds).filter(id => !nextIds.has(id));
  const ins = Array.from(nextIds).filter(id => !prevIds.has(id));
  const pairs = Math.min(outs.length, ins.length);
  for (let i = 0; i < pairs; i++) evs.push({ kind: 'sub', out: outs[i], in: ins[i] });
  for (let i = pairs; i < ins.length; i++) evs.push({ kind: 'sub', out: '', in: ins[i] });
  for (let i = pairs; i < outs.length; i++) evs.push({ kind: 'sub', out: outs[i], in: '' });
  /* Rotations de postes sur le terrain (hors changement de gardien déjà noté) */
  const posOf = (pl, sl, id) => { for (const k of Object.keys(pl)) if (pl[k] === id) return sl[+k] || ''; return ''; };
  nextIds.forEach(id => {
    if (!prevIds.has(id) || id === n[0] || id === p[0]) return;
    const r1 = posOf(p, slots1, id), r2 = posOf(n, slots2, id);
    if (r1 && r2 && r1 !== r2) evs.push({ kind: 'pos', pid: id, from: r1, to: r2 });
  });
  return evs;
}
const isStarter = (m, pid) => !!(m && compoHistOf(m)[0] && Object.values(compoHistOf(m)[0].places || {}).includes(pid));
const isGkMatch = (m, pid) => !!(m && compoHistOf(m).some(h => (h.places || {})[0] === pid));
function playerComplice(pid, sid) {
  return memo('duo|' + sid + '|' + pid, () => {
    const evs = sid === '*' ? rows('Rencontres').filter(e => DB.Saisons[e.saison] && TYPE_LBL[e.type]) : eventsOf(sid);
    const map = {};
    evs.forEach(e => matchesOf(e.id).filter(isDone).forEach(m => goalsOf(m.id).forEach(g => {
      if (g.camp !== 'nous' || !g.buteur || !g.passeur || g.buteur === g.passeur) return;
      if (g.buteur === pid && player(g.passeur)) { const o = map[g.passeur] || (map[g.passeur] = { id: g.passeur, total: 0, given: 0, received: 0 }); o.total++; o.received++; }
      else if (g.passeur === pid && player(g.buteur)) { const o = map[g.buteur] || (map[g.buteur] = { id: g.buteur, total: 0, given: 0, received: 0 }); o.total++; o.given++; }
    })));
    const list = Object.values(map).sort((a, b) => b.total - a.total || b.given - a.given);
    return list[0] && list[0].total >= 2 ? list[0] : null;
  });
}
function groupScorers(mid, camp) {
  const gs = goalsOf(mid).filter(g => g.camp === camp);
  if (camp === 'eux') return gs.map(g => num(g.minute) + '\'');
  const map = new Map();
  gs.forEach(g => {
    const k = g.special ? '_' + g.special : (g.buteur || '_inconnu');
    const lbl = g.special === 'csc' ? 'CSC' : g.special === 'inconnu' || !g.buteur ? 'Buteur ?' : pname(g.buteur).split(' ')[0];
    if (!map.has(k)) map.set(k, { lbl, mins: [] });
    map.get(k).mins.push(num(g.minute) + '\'');
  });
  return Array.from(map.values()).map(x => x.lbl + ' ' + x.mins.join(', '));
}

/* ---------- textes ---------- */
const TYPE_LBL = { amical: 'Amical', plateau: 'Plateau', tournoi: 'Tournoi' };
const LIEU_LBL = { dom: 'Domicile', ext: 'Extérieur', neutre: 'Terrain neutre' };
function fdate(d, long) {
  if (!d) return '';
  const x = new Date(String(d).slice(0, 10) + 'T12:00:00');
  if (isNaN(x)) return d;
  return x.toLocaleDateString('fr-FR', long ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short' });
}
function monthLbl(d) { const x = new Date(String(d).slice(0, 10) + 'T12:00:00'); return isNaN(x) ? '' : x.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); }
const pname = id => (player(id) || {}).nom || '?';
const initials = s => String(s || '?').replace(/[^A-Za-zÀ-ÿ0-9 ]/g, '').split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 3).toUpperCase() || '?';
function evTitle(e) { return e.type === 'amical' ? 'vs ' + (e.titre || '?') : (e.titre || TYPE_LBL[e.type]); }
function matchTitle(m) { const e = DB.Rencontres[m.rencontre] || {}; return 'vs ' + (m.adversaire || e.titre || '?'); }

/* ---------- petites interfaces ---------- */
let toastT = 0;
function toast(msg, actLbl, fn) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT);
  if (actLbl && fn) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'toast-act'; b.textContent = actLbl;
    b.onclick = ev => { ev.stopPropagation(); t.hidden = true; fn(); }; t.appendChild(b);
  }
  toastT = setTimeout(() => t.hidden = true, actLbl ? 5000 : 2600);
}
function openSheet(html) {
  const s = $('#sheet');
  s.innerHTML = '<div class="pan" role="dialog" aria-modal="true"><div class="sheet-top"><div class="grab"></div><button type="button" class="sheet-x" data-a="sheetClose" aria-label="Fermer">✕</button></div><div class="sheet-body">' + html + '</div></div>';
  s.hidden = false;
  s.onclick = ev => { if (ev.target === s) closeSheet(); };
}
function closeSheet() { const s = $('#sheet'); s.hidden = true; s.innerHTML = ''; render(); }
function confirmBox(title, text, okLbl, danger) {
  return new Promise(ok => {
    openSheet('<h2>' + esc(title) + '</h2><p class="mu" style="font-size:15px">' + esc(text) + '</p><div class="row"><button type="button" class="btn2" id="cfNo">Annuler</button><button type="button" class="' + (danger ? 'btn2 danger' : 'btn') + '" id="cfOk">' + esc(okLbl || 'OK') + '</button></div>');
    $('#cfNo').onclick = () => { $('#sheet').hidden = true; ok(false); render(); };
    $('#cfOk').onclick = () => { $('#sheet').hidden = true; ok(true); };
  });
}

/* icônes (traits) */
/* v1.3 : icônes ballon / chaussure reprises telles quelles de FUT 5V5, avec « ×N » quand il y en a plusieurs */
const IC_BALL = '<svg class="icx" viewBox="0 0 40 40" aria-hidden="true"><defs><clipPath id="icBallClip"><circle cx="20" cy="20" r="16.92"/></clipPath></defs><circle cx="20" cy="20" r="18" fill="#fff" stroke="#1ed760" stroke-width="2.3"/><g clip-path="url(#icBallClip)" fill="#1ed760"><polygon points="20.00,13.52 26.16,18.00 23.81,25.24 16.19,25.24 13.84,18.00"/><polygon points="20.00,-3.04 25.14,0.69 23.17,6.73 16.83,6.73 14.86,0.69"/><polygon points="36.78,9.15 41.91,12.88 39.95,18.92 33.60,18.92 31.64,12.88"/><polygon points="30.37,28.87 35.50,32.60 33.54,38.64 27.19,38.64 25.23,32.60"/><polygon points="9.63,28.87 14.77,32.60 12.81,38.64 6.46,38.64 4.50,32.60"/><polygon points="3.22,9.15 8.36,12.88 6.40,18.92 0.05,18.92 -1.91,12.88"/></g></svg>';
const IC_GOAL_RED = '<svg class="icx" viewBox="0 0 44 36" aria-hidden="true"><rect x="2.5" y="3.5" width="39" height="29" rx="4" fill="rgba(255,107,99,.22)" stroke="#FF786E" stroke-width="2.6"/><path d="M12 3.5v29M22 3.5v29M32 3.5v29M2.5 13h39M2.5 23h39" stroke="rgba(255,175,168,.55)" stroke-width="1.2"/><circle cx="25" cy="19" r="7.4" fill="#fff" stroke="#EF4444" stroke-width="1.9"/><polygon points="25,15.6 28.2,17.9 27,21.7 23,21.7 21.8,17.9" fill="#EF4444"/></svg>';
const IC_BOOT = '<svg class="icx" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.6" fill="#fff" stroke="rgba(0,0,0,.3)" stroke-width="1"/><g transform="translate(10 9.6) rotate(31) scale(.5)" fill="#1f8bff"><path d="M-11,-8L-5.5,-9.5Q-3.5,-4 2.5,-3.2Q10,-2.6 12.6,1.2Q13.6,4.2 10.8,4.6L-10,4.6Q-13.2,4 -12.6,-.5Z"/><rect x="-11" y="4.6" width="22.5" height="2"/><path d="M-9.2,6.5h2.6l-1.3,3.1zM-4.6,6.5h2.4l-1.2,3.1zM2.2,6.5h2.4l-1.2,3.1zM7.4,6.5h2.4l-1.2,3.1z"/></g></svg>';
const IC_GA = '<svg class="icx" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#fff" stroke="#f5b400" stroke-width="2.4"/><g transform="translate(14.5 24.5) rotate(-18) scale(.76)" fill="#1f8bff"><path d="M-11,-7L-5.5,-8.5Q-3.5,-3.5 2.5,-2.8Q9.5,-2.2 12,1.2Q12.8,4 10,4.4L-10,4.4Q-13,3.8 -12.4,-.5Z"/><rect x="-10.5" y="4.4" width="21" height="2"/><path d="M-8.5,6.3h2.6l-1.3,2.9zM-3.5,6.3h2.4l-1.2,2.9zM2.2,6.3h2.4l-1.2,2.9zM6.8,6.3h2.4l-1.2,2.9z"/></g><g transform="translate(27 13.5)"><circle r="7.5" fill="#fff" stroke="#1ed760" stroke-width="1.7"/><polygon points="0,-3.5 3.3,-1.1 2.1,2.8 -2.1,2.8 -3.3,-1.1" fill="#1ed760"/><path d="M0,-7.2v3.7M6.8,-2.2l-3.5,1.1M4.2,5.8l-2.1,-3M-4.2,5.8l2.1,-3M-6.8,-2.2l3.5,1.1" stroke="#1ed760" stroke-width="1.3"/></g><path d="M17.5 14.5l2.5-2M15.5 18.5l2-1.2" stroke="#f5b400" stroke-width="1.9" stroke-linecap="round"/></svg>';
const icn = (svg, n) => n > 0 ? '<span class="icn">' + svg + (n > 1 ? '×' + n : '') + '</span>' : '';
const icBP = (b, pd) => icn(IC_BALL, b) + icn(IC_BOOT, pd);
const ICON = {
  back: '<svg viewBox="0 0 24 24" class="ic"><path d="M15 5l-7 7 7 7"/></svg>',
  plus: '<svg viewBox="0 0 24 24" class="ic"><path d="M12 5v14M5 12h14"/></svg>',
  edit: '<svg viewBox="0 0 24 24" class="ic"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  undo: '<svg viewBox="0 0 24 24" class="ic"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
  redo: '<svg viewBox="0 0 24 24" class="ic"><path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/></svg>',
  sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.6" fill="#f5b400"/><g stroke="#f5b400" stroke-width="2" stroke-linecap="round"><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M5.3 18.7L7 17M17 7l1.7-1.7"/></g></svg>',
  moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill="#e9c76a"/></svg>',
  pause: '<svg viewBox="0 0 24 24" class="ic"><path d="M9 6v12M15 6v12"/></svg>',
  play: '<svg viewBox="0 0 24 24" class="ic"><path d="M8 5l11 7-11 7z"/></svg>',
  share: '<svg viewBox="0 0 24 24" class="ic"><path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
  cam: '<svg viewBox="0 0 24 24" class="ic"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  trash: '<svg viewBox="0 0 24 24" class="ic"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg>',
  chev: '<svg viewBox="0 0 24 24" class="ic"><path d="M9 6l6 6-6 6"/></svg>',
  dl: '<svg viewBox="0 0 24 24" class="ic"><path d="M12 3v12M7 10l5 5 5-5M5 20h14"/></svg>',
  amical: '<svg viewBox="0 0 24 24" class="ic"><circle cx="12" cy="12" r="9"/><path d="M12 7.5l4 3-1.5 4.5h-5L8 10.5z"/></svg>',
  plateau: '<svg viewBox="0 0 24 24" class="ic"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>',
  tournoi: '<svg viewBox="0 0 24 24" class="ic"><path d="M3 5h5v5h5M3 19h5v-5M13 10v4M13 12h8"/></svg>',
  trophy: '<svg viewBox="0 0 24 24" class="ic"><path d="M8 4h8v5a4 4 0 0 1-8 0zM12 13v4M9.5 17h5v4h-5z"/></svg>',
  pitch: '<svg viewBox="0 0 24 24" class="ic"><rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M12 5v14"/><circle cx="12" cy="12" r="2.6"/><path d="M2.5 9h3v6h-3M21.5 9h-3v6h3"/></svg>',
  ball: '<svg viewBox="0 0 24 24" class="ic"><circle cx="12" cy="12" r="9"/><path d="M12 7.6l3.9 2.8-1.5 4.6H9.6l-1.5-4.6z"/><path d="M12 3v4.6M15.9 10.4l4.3-1.5M14.4 15l2.7 3.6M9.6 15l-2.7 3.6M8.1 10.4 3.8 8.9"/></svg>',
  boot: '<svg viewBox="0 0 24 24" class="ic"><path d="M4 5h5v5.5l3.2 1.3 5.6 1.1c2 .4 3.2 1.6 3.2 3.1v.5c0 .8-.7 1.5-1.5 1.5H4.8c-.5 0-.8-.3-.8-.8z"/><path d="M6.5 17.5V20M10.5 17.5V20M14.5 17.5V20M18.5 17.5V20M9 7.5h-2M9 10h-2"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z" fill="currentColor"/></svg>',
  shield: '<svg viewBox="0 0 24 24" class="ic"><path d="M12 3l7 3v5.5c0 4.6-3 8-7 9.5-4-1.5-7-4.9-7-9.5V6z"/></svg>'
};

/* ---------- V5.0 : Notifications Web Push (Firebase Cloud Messaging) ---------- */
const NOTIF_LIST = [
  ['kickoff', '🔴 Coup d\'envoi', 'Dès qu\'un match démarre, pour ouvrir le Score en direct en 1 tap.', true, false],
  ['result', '🏁 Résultat final', 'Score final, buteurs et accès direct au résumé & Highlights.', true, false],
  ['kid', '⭐ Actions de mon enfant', 'Quand ton enfant marque, fait une passe décisive, entre en jeu ou passe gardien.', true, false],
  ['goals', '⚽ Tous les buts en direct', 'Chaque but du match en temps réel (désactivé par défaut pour éviter trop d\'alertes en tournoi).', false, false],
  ['event', '🏆 Fin de plateau / tournoi', 'Bilan complet de la journée et Film du tournoi prêts à voir.', true, false],
  ['a_photo', '📸 Photo ajoutée ou modifiée', 'Quand un parent ou un coach ajoute, change ou recadre une photo.', true, true],
  ['a_parent', '👋 Nouveau parent connecté', 'Quand un parent ouvre l\'application pour la 1re fois et choisit son enfant.', true, true]
];
const PUSH_CFG = window.PFT_CONFIG || {};
const FB_CFG = PUSH_CFG.firebase || {};
const VAPID_KEY = (PUSH_CFG.vapidKey || '').trim();
const isIOSDevice = () => /iphone|ipad|ipod/i.test(navigator.userAgent || '');
const pushConfigured = () => !!(FB_CFG.apiKey && FB_CFG.projectId && FB_CFG.messagingSenderId && FB_CFG.appId && VAPID_KEY);
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const pushToken = () => LS.get('pushToken', '') || '';
const pushPerm = () => (typeof Notification !== 'undefined' && Notification.permission) ? Notification.permission : 'default';
const pushOn = () => !!pushToken() && pushPerm() === 'granted';
const pushMuted = () => reg('push_mute') === 'oui';
function pushDeviceLabel() {
  const ua = navigator.userAgent || '';
  if (isIOSDevice()) return 'iPhone / iPad';
  if (/pixel/i.test(ua)) return 'Android (Pixel)';
  if (/android/i.test(ua)) return 'Android';
  return 'Ordinateur';
}
function pushPrefs() {
  const raw = LS.get('pushPrefs', {}) || {};
  const p = {};
  NOTIF_LIST.forEach(([k, , , def]) => { p[k] = typeof raw[k] === 'boolean' ? raw[k] : def; });
  return p;
}
function setPushPref(k, v) {
  const p = pushPrefs();
  p[k] = !!v;
  LS.set('pushPrefs', p);
  syncPush();
}
let _fbReady = null;
function loadFirebase() {
  if (_fbReady) return _fbReady;
  const add = src => new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.onload = res;
    s.onerror = () => rej(new Error('Impossible de charger Firebase (vérifie la connexion).'));
    document.head.appendChild(s);
  });
  _fbReady = add('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js')
    .then(() => add('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js'))
    .then(() => { if (!firebase.apps.length) firebase.initializeApp(FB_CFG); return firebase.messaging(); });
  _fbReady.catch(() => { _fbReady = null; });
  return _fbReady;
}
async function getPushToken() {
  const messaging = await loadFirebase();
  const reg = await navigator.serviceWorker.ready;
  return messaging.getToken({ vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
}
async function syncPush() {
  const t = pushToken();
  if (!t || !API_URL || !CODE || pushPerm() !== 'granted') return false;
  try {
    await api('registerPush', [CODE, t, { prefs: pushPrefs(), appareil: pushDeviceLabel() }], 15000);
    return true;
  } catch (e) { return false; }
}
async function enablePush() {
  if (!pushConfigured()) {
    toast('Les notifications ne sont pas encore configurées par l\'administrateur.');
    return false;
  }
  if (!pushSupported()) {
    toast(isIOSDevice()
      ? 'Sur iPhone : ajoute d\'abord l\'appli sur l\'écran d\'accueil (Safari › Partager), puis rouvre-la.'
      : 'Ce navigateur ne gère pas les notifications.');
    return false;
  }
  if (pushPerm() === 'denied') {
    toast('Notifications bloquées dans les réglages du téléphone : autorise-les pour Chrome / Dans la Lucarne.');
    return false;
  }
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      toast('Notifications refusées. Tu pourras les activer dans les réglages du téléphone.');
      return false;
    }
    const t = await getPushToken();
    if (!t) throw new Error('Aucun jeton reçu de Firebase.');
    LS.set('pushToken', t);
    LS.set('pushDate', Date.now());
    LS.del('pushDismiss');
    const r = await api('registerPush', [CODE, t, { prefs: pushPrefs(), appareil: pushDeviceLabel() }], 20000);
    toast(r && r.pushReady === false
      ? '🔔 Activé sur ce téléphone (clé serveur Firebase à terminer).'
      : '🔔 Notifications activées ! Tu seras prévenu au coup d\'envoi.');
    render();
    return true;
  } catch (e) {
    toast('Activation impossible : ' + (e && e.message || e));
    return false;
  }
}
async function disablePush() {
  const t = pushToken();
  try { if (t && API_URL && CODE) await api('unregisterPush', [CODE, t], 15000); } catch (e) {}
  try { if (pushConfigured()) { const m = await loadFirebase(); await m.deleteToken(); } } catch (e) {}
  LS.del('pushToken');
  toast('Notifications désactivées sur ce téléphone.');
  render();
}
async function testPush() {
  const t = pushToken();
  if (!t) return toast('Active d\'abord les notifications sur ce téléphone.');
  toast('Envoi de la notification test…');
  try {
    await api('testPush', [CODE, t], 20000);
    toast('✅ Notification test envoyée ! Vérifie ta barre de notifications.');
  } catch (e) {
    toast('Test impossible : ' + (e && e.message || e));
  }
}
function pushHomeBanner() {
  if (!pushConfigured() || pushOn()) return '';
  const dis = LS.get('pushDismiss', 0);
  if (dis && Date.now() - dis < 14 * 864e5) return '';
  const needIOS = isIOSDevice() && !pushSupported();
  return '<div class="push-ban">' +
    '<div class="push-ban-top"><span class="push-ban-ic">🔔</span><div class="push-ban-txt">' +
    '<b>Ne rate aucun match !</b>' +
    '<p>' + (needIOS
      ? 'Sur iPhone : ajoute d\'abord l\'appli à l\'écran d\'accueil (Partager › Sur l\'écran d\'accueil) pour recevoir les alertes.'
      : 'Reçois une alerte au coup d\'envoi pour suivre le Score en direct, et le score final dès la fin du match.') + '</p></div></div>' +
    '<div class="row" style="gap:8px">' +
    (needIOS
      ? '<button type="button" class="btn" style="min-height:42px;font-size:15px" data-a="pushGuide">Voir comment faire</button>'
      : '<button type="button" class="btn" style="min-height:42px;font-size:15px" data-a="pushEnable">🔔 Activer les alertes</button>') +
    '<button type="button" class="btn2" style="flex:none;width:auto;min-height:42px;padding:0 14px;font-size:14px" data-a="pushDismiss">Plus tard</button>' +
    '</div></div>';
}
