/* Dans la Lucarne : navigation, accueil, rencontres, matchs, composition, direct */
'use strict';
let NAV = [{ s: 'home', p: {} }], TAB_HIST = [];
const cur = () => NAV[NAV.length - 1];
function pushHistGuard() { try { history.pushState({ app: 1 }, ''); } catch (e) {} }
function go(s, p, opt) {
  opt = opt || {};
  if (opt.replace) NAV[NAV.length - 1] = { s, p: p || {} };
  else { NAV.push({ s, p: p || {} }); pushHistGuard(); }
  render(); window.scrollTo(0, 0);
}
function back() {
  const sh = $('#sheet');
  if (sh && !sh.hidden) { sh.hidden = true; sh.innerHTML = ''; render(); return; }
  if (NAV.length > 1 || TAB_HIST.length > 0) {
    if (NAV.length > 1) NAV.pop();
    else NAV = TAB_HIST.pop();
    render(); window.scrollTo(0, 0);
    return;
  }
  if (cur().s !== 'home') { NAV = [{ s: 'home', p: {} }]; render(); window.scrollTo(0, 0); }
}
function tab(s) {
  if (NAV.length > 1 || cur().s !== s) {
    TAB_HIST.push(NAV.map(x => ({ s: x.s, p: Object.assign({}, x.p) })));
    if (TAB_HIST.length > 20) TAB_HIST.shift();
    pushHistGuard();
  }
  NAV = [{ s, p: {} }];
  render(); window.scrollTo(0, 0);
}
window.addEventListener('popstate', () => {
  const sh = $('#sheet');
  if (sh && !sh.hidden) { sh.hidden = true; sh.innerHTML = ''; pushHistGuard(); return; }
  if (NAV.length > 1) { NAV.pop(); render(); return; }
  if (TAB_HIST.length > 0) { NAV = TAB_HIST.pop(); render(); return; }
  if (cur().s !== 'home') { NAV = [{ s: 'home', p: {} }]; render(); pushHistGuard(); return; }
  pushHistGuard();
  toast('Déjà sur l\'accueil');
});

const SCREENS = {}, ACT = {};
let LIVE_T = 0, LS_WAKE = null;
async function toggleWakeLock(on) {
  try {
    if (!on) { if (LS_WAKE) { await LS_WAKE.release(); LS_WAKE = null; } return false; }
    if ('wakeLock' in navigator) { LS_WAKE = await navigator.wakeLock.request('screen'); LS_WAKE.addEventListener('release', () => { LS_WAKE = null; }); return true; }
  } catch (e) {}
  return false;
}
function isConfigured() { return !!curSeason() && (!!CODE || !API_URL); }
/* V2 : écran d'accès (pas de code ou lien), consultation pour les parents */
function route() {
  if (API_URL && !CODE) { if (cur().s !== 'acces') NAV = [{ s: 'acces', p: {} }]; return; }
  if (isParent()) {
    if (!RO_SCREENS.has(cur().s)) NAV = [{ s: 'home', p: {} }];
    if (curSeason() && !myKids().length && SYNC.first && cur().s === 'home') NAV = [{ s: 'welcome', p: {} }];
    return;
  }
  if (isCoach()) {
    if (ADMIN_ONLY_SCREENS.has(cur().s) || cur().s === 'welcome') NAV = [{ s: 'home', p: {} }];
    return;
  }
  if (!isConfigured() && cur().s !== 'setup') NAV = [{ s: 'setup', p: {} }];
}
function render() {
  clearInterval(LIVE_T);
  const _c0 = cur();
  if (_c0.s !== 'livescore') {
    if (LS_WAKE) toggleWakeLock(false);
    if (typeof stopDemoAuto === 'function') stopDemoAuto();
  }
  route();
  const c = cur();
  applySeason(c.s === 'acces' || c.s === 'setup');
  const fn = SCREENS[c.s] || SCREENS.home;
  let r;
  try { r = fn(c.p || {}); } catch (e) { console.error(e); r = { html: '<div class="main"><div class="empty">Écran indisponible : ' + esc(e.message) + '</div><button class="btn2" data-a="home">Retour à l\'accueil</button></div>', tab: 'home' }; }
  document.body.classList.toggle('neutral', !!r.neutral);
  document.body.classList.toggle('ro', isParent());
  document.body.classList.toggle('coach', isCoach());
  document.body.classList.toggle('notabs', !r.tab);
  applyTheme();
  if (!!r.neutral !== (c.s === 'acces' || c.s === 'setup')) applySeason(!!r.neutral);
  $('#view').innerHTML = (r.neutral ? '' : netBanner()) + r.html;
  $$('#tabs [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === r.tab));
  paintCards();
  paintPitchDecos();
  paintMomentums();
  if (typeof paintRecaps === 'function') paintRecaps();
  if (r.after) r.after();
}
function netBanner() {
  if (!API_URL) return '<div class="netbar" id="netbar">Mode local : l\'adresse du serveur n\'est pas renseignée dans config.js.</div>';
  if (SYNC.error && OUTBOX.length) return '<div class="netbar" id="netbar">' + OUTBOX.length + ' modification(s) en attente · envoi automatique dès que le réseau revient</div>';
  if (!SYNC.first && SERVER && CODE) return '<div class="netbar upd" id="netbar"><span class="spin"></span>Actualisation…</div>';   // v1.3 : à l'ouverture, jusqu'à la première relecture du Sheet
  return '<div id="netbar" hidden></div>';
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-tab]'); if (t) { tab(t.dataset.tab); return; }
  const a = e.target.closest('[data-a]'); if (!a) return;
  if (isParent() && !RO_OK.has(a.dataset.a)) { e.preventDefault(); return; }   // consultation seule
  if (isParent() && a.dataset.a === 'go' && !RO_SCREENS.has(a.dataset.s)) { e.preventDefault(); return; }
  if (isCoach() && (ADMIN_ONLY_ACT.has(a.dataset.a) || (a.dataset.a === 'go' && ADMIN_ONLY_SCREENS.has(a.dataset.s)))) { e.preventDefault(); return; }
  const f = ACT[a.dataset.a]; if (f) { e.preventDefault(); f(a, a.dataset); }
});
ACT.back = () => back();
ACT.home = () => tab('home');
ACT.go = (el, d) => go(d.s, JSON.parse(d.p || '{}'));
ACT.themeToggle = () => toggleTheme();
ACT.seasonBarClose = () => { if (SEASON) LS.set('saisonBar', SEASON.id); render(); };
ACT.seasonBarGo = () => {
  if (!SEASON || SEASON.k !== 'poisson') return;
  LS.set('saisonBar', SEASON.id);
  const v = aprilVictim();
  openSheet('<h2>🐟 Poisson d\'avril !</h2><p class="mu" style="font-size:15px;line-height:1.5">Personne ne part, rassure-toi ! <b>' + esc(v ? v.nom : 'Tout le groupe') + '</b> reste fidèle au club pour la suite de la saison 😏</p><button type="button" class="btn" data-a="sheetClose">Je me suis fait avoir 🐟</button>');
};

/* ---------- cartes ---------- */
function cardCv(pid, s, withStats, extra) {
  return '<canvas class="card-cv" data-pid="' + esc(pid) + '" data-s="' + s + '"' + (withStats ? ' data-st="1"' : '') + ' style="width:' + Math.round(PFT_CARDS.W * s) + 'px;height:' + Math.round(PFT_CARDS.H * s) + 'px' + (extra || '') + '" aria-label="Carte de ' + esc(pname(pid)) + '"></canvas>';
}
const VALID_FONDS = new Set(['or', 'forme', 'hof', 'marbre']);
function playerFond(p) {
  if (p && VALID_FONDS.has(p.carte)) return p.carte;
  return p && p.id === reg('suivi') ? 'forme' : 'or';
}
function cardData(pid, withStats, sid, opt) {
  opt = opt || {};
  const p = player(pid) || {}, S = curSeason() || {}, fond = playerFond(p), me = !!p.photo;
  const season = !opt.noSeason && SEASON ? SEASON.k : '';
  const d = { nom: p.nom, numero: p.numero, poste: p.poste, fond, season, noSeason: !!opt.noSeason, photoImg: imgEl(p.photo), cadre: p.photoCadre, logoImg: imgEl(S.logo) };
  if (withStats) { const st = stats(sid || S.id, pid); d.stats = [['MJ', st.mj], ['BUTS', st.b], ['PASSES D', st.pd]]; }
  d._k = JSON.stringify([d.nom, d.numero, d.poste, d.fond, d.season, me && p.photo, !!d.photoImg, d.cadre, S.logo, !!d.logoImg, d.stats]);
  return d;
}
/* les cartes déjà dessinées sont gardées en mémoire : on ne les redessine que si leur contenu change */
const CARD_CACHE = new Map();
function paintCards() {
  const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  $$('canvas.card-cv').forEach(cv => {
    const s = +cv.dataset.s, d = cardData(cv.dataset.pid, !!cv.dataset.st), k = d._k + '|' + s * dpr;
    let c = CARD_CACHE.get(k);
    try {
      if (!c) { c = document.createElement('canvas'); PFT_CARDS.drawCard(c, d, s * dpr); CARD_CACHE.set(k, c); if (CARD_CACHE.size > 100) CARD_CACHE.delete(CARD_CACHE.keys().next().value); }
      if (cv._k === k) return;
      cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); cv._k = k;
    } catch (e) {}
  });
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => paintCards());
function paintPitchDecos() {
  $$('canvas.pitch-deco').forEach(cv => {
    const k = cv.dataset.season || ''; if (!k || cv._season === k) return;
    cv._season = k;
    cv.width = 700; cv.height = 900;
    const x = cv.getContext('2d'); x.clearRect(0, 0, 700, 900);
    paintPitchDeco(x, 700, 900, k);
  });
}

/* ---------- morceaux communs ---------- */
function themeToggleBtn() {
  const light = getTheme() === 'light';
  return '<button type="button" class="theme-pill" data-a="themeToggle" aria-label="' + (light ? 'Passer en mode sombre' : 'Passer en mode clair') + '">' +
    (light ? ICON.moon + '<span>Sombre</span>' : ICON.sun + '<span>Clair</span>') + '</button>';
}
function topBar(title, sub, opt) {
  opt = opt || {};
  const S = curSeason() || {}, logo = imgData(S.logo);
  const logoHtml = logo && opt.logo !== false ? '<span class="logo-wrap"><img class="logo" src="' + logo + '" alt="">' + (opt.home ? seasonLogoHtml() : '') + '</span>' : '';
  return '<header class="top">' + (opt.back ? '<button type="button" class="ib" data-a="back" aria-label="Retour">' + ICON.back + '</button>' : logoHtml) +
    '<div class="grow"><h1>' + esc(title) + '</h1>' + (sub ? '<p class="sub">' + esc(sub) + '</p>' : '') + '</div>' + (opt.right || '') + '</header>';
}
const typeBadge = t => '<span class="badge t-' + t + '">' + TYPE_LBL[t] + '</span>';
const typeIcon = t => '<span class="bi t-' + t + '">' + ICON[t] + '</span>';
function evItem(e) {
  const r = eventResult(e), ms = matchesOf(e.id), pid = suiviId(), pl = pid ? eventPlayerLine(e, pid) : { b: 0, pd: 0 };
  const live = e.statut !== 'termine';
  const sub = fdate(e.date) + ' · à ' + (e.format || '8') + (e.type === 'amical' ? '' : ' · ' + ms.length + ' match' + (ms.length > 1 ? 's' : ''));
  const right = live ? '<span style="font-weight:700;font-size:13px;color:var(--c2)">En cours</span>' :
    r.big ? '<span class="cd ' + r.cls + '" style="font-size:20px">' + r.txt + '</span>' :
      r.v ? '<span class="cd" style="font-size:17px">' + vnd(r.v.V, r.v.N, r.v.D) + '</span>' :
        '<span style="font-weight:700;font-size:14px;color:var(--gold)">' + esc(r.txt + (r.place && !live ? ' · ' + rankTxt(r.place) + (r.total ? '/' + r.total : '') : '')) + '</span>';
  const pls = pid && (pl.b || pl.pd) ? '<span class="sci">' + esc(pname(pid)) + icBP(pl.b, pl.pd) + '</span>' : '';
  return '<button type="button" class="it' + (live ? ' live' : '') + '" data-a="openEvent" data-id="' + e.id + '">' + typeIcon(e.type) +
    '<div class="grow"><div class="t1">' + esc(evTitle(e)) + '</div><p class="mu">' + esc(sub) + '</p></div><div class="res">' + right + (pls ? '<span class="mu">' + pls + '</span>' : '') + '</div></button>';
}
ACT.openEvent = (el, d) => {
  const e = DB.Rencontres[d.id]; if (!e) return;
  const sh = $('#sheet'); if (!sh.hidden) { sh.hidden = true; sh.innerHTML = ''; }
  if (e.type === 'amical') {
    const m = matchesOf(e.id)[0];
    if (!m) return go('event', { eid: e.id });
    if (m.statut === 'prevu') return go(isParent() ? 'match' : 'compo', { mid: m.id });
    if (m.statut === 'en_cours') return go(isParent() ? 'livescore' : 'live', { mid: m.id });
    return go('match', { mid: m.id });
  }
  go('event', { eid: e.id });
};
ACT.openLiveScore = (el, d) => {
  const m = DB.Matchs[d.id]; if (!m) return;
  const sh = $('#sheet'); if (!sh.hidden) { sh.hidden = true; sh.innerHTML = ''; }
  go('livescore', { mid: m.id, t: 'direct' });
};

/* carte saison palmarès (partagée entre l'accueil Coach et l'onglet Palmarès) */
function seasonCardHtml(s, opts) {
  opts = opts || {};
  const cs = reg('saison'), pid = opts.teamOnly ? '' : suiviId();
  const t = stats(s.id), me = pid && player(pid) ? stats(s.id, pid) : null;
  const lg = imgData(s.logo), bt = bestTournament(s.id), on1 = onColor(s.couleur1 || '#2A4B71');
  const attrs = opts.toPalmares ? 'data-tab="palmares"' : 'data-a="palSeason" data-id="' + esc(s.id) + '"';
  const rightStat = me
    ? '<div><b class="bp"><span class="bpi">' + IC_BALL + '</span>' + me.b + '<span class="bpi">' + IC_BOOT + '</span>' + me.pd + '</b></div>'
    : '<div><b class="bp"><span class="bpi">' + IC_BALL + '</span><span class="win">' + t.bp + '</span><span style="opacity:.45;font-size:15px">·</span><span class="loss">' + t.bc + '</span></b><span>marqués · enc.</span></div>';
  return '<button type="button" class="season' + (s.id === cs ? ' cur' : '') + '" ' + attrs + '><div class="sh" style="background:' + esc(s.couleur1) + ';color:' + on1 + '">' + (lg ? '<img src="' + lg + '" alt="">' : '') +
    '<div style="flex:1;min-width:0"><div class="cd" style="font-size:19px">' + esc(s.libelle) + '</div><div style="font-size:13px;opacity:.86">' + esc([s.club, s.categorie].filter(Boolean).join(' · ')) + '</div></div>' +
    (s.id === cs ? '<span style="background:' + esc(s.couleur2) + ';color:' + onColor(s.couleur2 || '#E5D52B') + ';border-radius:7px;padding:3px 8px;font-size:12px;font-weight:700">En cours</span>' : '<span style="font-size:12px;font-weight:700;opacity:.85">Archivée</span>') + '</div>' +
    '<div class="sb"><div><b>' + t.mj + '</b><span>matchs</span></div><div><b>' + vndDash(t.v, t.n, t.d) + '</b><span>V-N-D</span></div>' + rightStat + '</div>' +
    (bt ? '<div class="tr">' + ICON.trophy.replace('class="ic"', 'class="ic" style="width:16px;height:16px"') + esc(seasonTourneyTxt(bt.r) + ' · ' + bt.e.titre) + '</div>' : '<div style="height:8px"></div>') + '</button>';
}

/* ---------- accueil éditorial V4 ---------- */
function livePeriodTxt(m, cfg, c) {
  cfg = cfg || mtCfg(m); c = c || chronoOf(m);
  if (isDone(m)) return 'Terminé';
  if (c.mt) return 'Mi-temps';
  if (c.paused) return 'Pause';
  return cfg.n === 1 ? 'En cours' : c.half === 2 ? '2e MT' : '1re MT';
}
function liveScoreHeroHome(m, e) {
  const S = curSeason() || {}, sc = score(m), gs = goalsOf(m.id), c = chronoOf(m), cfg = mtCfg(m);
  const last = gs[gs.length - 1];
  const lastTxt = last
    ? (last.camp === 'eux'
      ? '🔴 ' + num(last.minute) + '\' · But ' + (m.adversaire || 'adverse')
      : last.special === 'csc'
        ? '🎯 ' + num(last.minute) + '\' · CSC adverse'
        : '⚽ ' + num(last.minute) + '\' · ' + goalWho(last) + (last.passeur ? ' (👟 ' + pname(last.passeur) + ')' : ''))
    : '⏱️ Coup d\'envoi donné, en attente du 1er but';
  const ctx = [e.type === 'amical' ? 'Match amical' : evTitle(e), m.phase ? phLabel(m.phase) : '', 'à ' + (m.format || e.format || 8)].filter(Boolean).join(' · ');
  let h = '<div class="ls-hero"><div class="ls-top"><span class="live-pill"><span class="dot pulse"></span>EN DIRECT · <span class="home-clk" data-mid="' + m.id + '">' + (c.mt ? 'MT' : fmtClock(elapsed(m))) + '</span> · ' + esc(livePeriodTxt(m, cfg, c)) + '</span><span class="ls-ctx">' + esc(ctx) + '</span></div>';
  h += '<div class="live-score-row"><div class="side">' + clubBadge(40) + '<span>' + esc(S.abrev || 'NOUS') + '</span></div><div class="sc">' + sc.p + ' – ' + sc.c + '</div><div class="side">' + VS(38) + '<span>' + esc(advAbbr(m.adversaire)) + '</span></div></div>';
  h += '<canvas class="mom-cv" data-mid="' + m.id + '" data-compact="1" style="width:100%" aria-label="Momentum en direct"></canvas>';
  h += '<div class="ls-last"><span>' + esc(lastTxt) + '</span></div>';
  if (isParent()) {
    h += '<button type="button" class="ls-cta" data-a="openLiveScore" data-id="' + m.id + '"><span class="dot pulse" style="background:#fff"></span><span>SCORE EN DIRECT</span><span>›</span></button>';
  } else {
    h += '<div class="row" style="gap:8px"><button type="button" class="ls-cta" style="flex:1;min-height:46px;font-size:15px" data-a="openLiveScore" data-id="' + m.id + '"><span class="dot pulse" style="background:#fff"></span><span>SCORE EN DIRECT</span></button>' +
      '<button type="button" class="btn" style="flex:1;min-height:46px;font-size:16px" data-a="go" data-s="live" data-p=\'{"mid":"' + m.id + '"}\'>✏️ Saisie Direct</button></div>';
  }
  h += '</div>';
  return h;
}
function liveHomeCard(e) {
  const ms = matchesOf(e.id), r = eventResult(e), lm = ms.find(m => m.statut === 'en_cours');
  const S = curSeason() || {};
  if (lm) {
    const sc = score(lm);
    return '<button type="button" class="live-card" data-a="openEvent" data-id="' + e.id + '" style="text-align:left;color:inherit">' +
      '<div class="live-top"><span class="live-pill"><span class="dot pulse"></span>En direct · ' + curMinute(lm) + '\'</span><span>' + esc(TYPE_LBL[e.type]) + ' · à ' + esc(lm.format || e.format || 8) + '</span></div>' +
      '<div class="live-score-row"><div class="side">' + clubBadge(36) + '<span>' + esc(S.abrev || 'NOUS') + '</span></div><div class="sc">' + sc.p + ' – ' + sc.c + '</div><div class="side">' + VS(34) + '<span>' + esc(advAbbr(lm.adversaire)) + '</span></div></div>' +
      '<div class="row" style="justify-content:space-between"><span class="mu">' + esc(e.type === 'amical' ? fdate(e.date, true) : evTitle(e)) + '</span><span class="live-cta" style="color:var(--c2);font-weight:800">' + (isParent() ? 'Score en direct ›' : 'Reprendre le direct ›') + '</span></div></button>';
  }
  const pm = ms[0], placed = pm && pm.compo ? Object.keys(pm.compo.places || {}).length : 0;
  const sub = [fdate(e.date, true), e.heure, LIEU_LBL[e.lieu], 'à ' + (e.format || 8)].filter(Boolean).join(' · ');
  const detail = e.type === 'amical' ? (placed ? placed + ' joueur' + (placed > 1 ? 's' : '') + ' en compo' : 'Composition à préparer') : ms.length + ' match' + (ms.length > 1 ? 's' : '') + (r.v ? ' · ' + r.txt : r.rank != null ? ' · ' + r.txt : '');
  return '<button type="button" class="live-card" data-a="openEvent" data-id="' + e.id + '" style="text-align:left;color:inherit">' +
    '<div class="live-top"><span class="live-lbl" style="color:var(--c2)">' + (e.type === 'amical' ? 'Prochain match' : TYPE_LBL[e.type] + ' en cours') + '</span>' + typeBadge(e.type) + '</div>' +
    '<div class="cd" style="font-size:22px">' + esc(evTitle(e)) + '</div><p class="mu">' + esc(sub) + '</p>' +
    '<div class="row" style="justify-content:space-between"><span class="mu">' + (r.v ? esc(ms.length + ' match' + (ms.length > 1 ? 's' : '')) + ' · ' + vnd(r.v.V, r.v.N, r.v.D) : esc(detail)) + '</span><span class="live-cta" style="color:var(--c2);font-weight:800">' + (isParent() ? 'Voir ›' : 'Ouvrir ›') + '</span></div></button>';
}
function lastEventHero(e) {
  const S = curSeason() || {}, ms = matchesOf(e.id).filter(isDone), r = eventResult(e);
  if (e.type === 'amical' && ms.length) {
    const m = ms[0], s = score(m), res = result(m), scUs = groupScorers(m.id, 'nous');
    return '<button type="button" class="last-card" data-a="openEvent" data-id="' + e.id + '">' +
      '<div class="last-top"><strong>Dernier match</strong><span>' + esc(fdate(e.date, true)) + ' · à ' + esc(m.format || e.format || 8) + '</span></div>' +
      '<div class="last-sc"><div class="tm">' + clubBadge(42) + '<span>' + esc(S.abrev || 'NOUS') + '</span></div>' +
      '<div class="digits"><span class="' + (s.p > s.c ? 'win' : '') + '">' + s.p + '</span><span class="dash">–</span><span>' + s.c + '</span></div>' +
      '<div class="tm">' + VS(40) + '<span>' + esc(advAbbr(m.adversaire)) + '</span></div></div>' +
      (scUs.length ? '<div class="last-scorers">' + scUs.map(x => '<span class="sci">' + IC_BALL + '&nbsp;' + esc(x) + '</span>').join('') + '</div>' : '') +
      '<div class="last-foot"><span class="' + RCLS[res] + '">' + { V: 'Victoire', N: 'Match nul', D: 'Défaite' }[res] + '</span><span class="hint">Détails du match ›</span></div></button>';
  }
  let v = 0, n = 0, d = 0, bp = 0, bc = 0;
  ms.forEach(m => { const s = score(m); const x = result(m); if (x === 'V') v++; else if (x === 'N') n++; else d++; bp += s.p; bc += s.c; });
  const placeTxt = r.place ? rankTxt(r.place) + (r.total ? ' / ' + r.total : '') : '';
  return '<button type="button" class="last-card" data-a="openEvent" data-id="' + e.id + '">' +
    '<div class="last-top"><strong>Dernier ' + esc(TYPE_LBL[e.type].toLowerCase()) + '</strong><span>' + esc(fdate(e.date, true)) + ' · ' + ms.length + ' match' + (ms.length > 1 ? 's' : '') + '</span></div>' +
    '<div class="cd" style="font-size:25px;color:#FFFFFF">' + esc(evTitle(e)) + '</div>' +
    (e.type === 'tournoi' && r.txt && r.txt !== '—' ? '<div class="row" style="gap:8px;flex-wrap:wrap"><span class="badge" style="background:rgba(233,199,106,.2);color:#FFE28A;height:28px;font-size:13px">🏆 ' + esc(r.txt) + '</span>' + (placeTxt ? '<span class="badge" style="background:var(--c2);color:var(--on2);height:28px;font-size:13px">' + esc(placeTxt) + '</span>' : '') + '</div>' : '') +
    '<div class="last-scorers" style="justify-content:space-between;align-items:center"><span class="cd" style="font-size:20px">' + vnd(v, n, d, ' · ') + '</span><span class="cd sci" style="font-size:16px;gap:5px">' + IC_BALL + ' ' + bp + ' marqués · ' + bc + ' encaissés</span></div>' +
    '<div class="last-foot"><span>' + esc(LIEU_LBL[e.lieu] || '') + '</span><span class="hint">Voir le bilan ›</span></div></button>';
}
SCREENS.home = () => {
  if (!curSeason()) return { html: '<div class="main" style="padding-top:120px;align-items:center;text-align:center"><div class="spin"></div><p class="mu">Connexion au Google Sheet…</p></div>', neutral: true };
  const S = curSeason(), pid = suiviId(), p = pid ? player(pid) : null;
  const st = p ? stats(S.id, pid) : stats(S.id), kids = isParent() ? myKids() : [];
  const evs = eventsOf(S.id), live = evs.filter(e => e.statut !== 'termine');
  const liveMatches = [];
  live.forEach(e => matchesOf(e.id).filter(m => m.statut === 'en_cours').forEach(m => liveMatches.push({ m, e })));
  const liveEventIds = new Set(liveMatches.map(x => x.e.id));
  const subHead = [S.categorie, 'Saison ' + (S.libelle || ''), isCoach() ? 'Coach' : ''].filter(Boolean).join(' · ');
  let h = topBar(S.club || 'Mon club', subHead, { home: true, right: themeToggleBtn() });
  h += '<div class="main">';
  h += seasonBarHtml();
  liveMatches.forEach(({ m, e }) => { h += liveScoreHeroHome(m, e); });
  if (isCoach() || !p) {
    /* Vue Coach (ou sans enfant suivi) : résumé du palmarès d'équipe en tête de l'accueil */
    h += seasonCardHtml(S, { teamOnly: true, toPalmares: true });
  } else {
    h += '<div class="hero-me">' +
      '<button type="button" class="hero-me-btn" data-a="go" data-s="fiche" data-p=\'{"pid":"' + esc(pid) + '"}\'>' + cardCv(pid, .23) +
      '<div style="flex:1;min-width:0"><p class="lbl" style="color:rgba(255,255,255,.78)">' + (isParent() ? 'Mon fils' : 'Ma saison') + '</p>' +
      '<div class="cd" style="font-size:26px;line-height:1.05">' + esc(p.nom || '') + (p.numero ? ' · n°' + esc(p.numero) : '') + '</div>' +
      '<p style="margin:2px 0 0;font-size:13px;opacity:.85">' + esc(posteLbl(p.poste)) + '</p>' +
      '<div class="hero-me-stats"><span>' + st.mj + ' MJ</span><span>' + IC_BALL + ' ' + st.b + '</span><span>' + IC_BOOT + ' ' + st.pd + '</span><span title="G/A : buts + passes D" style="color:#FFE28A">' + IC_GA + ' ' + (st.b + st.pd) + ' G/A</span><span style="color:#6FF0A8">' + st.v + ' V</span></div>' +
      '<span class="hero-me-link">Voir sa fiche ›</span></div></button>' +
      (kids.length > 1 ? '<div class="kid-pills">' + kids.map(k => '<button type="button" class="' + (k === pid ? 'on' : '') + '" data-a="kidSwitch" data-id="' + k + '">' + esc(pname(k)) + '</button>').join('') + '</div>' : '') + '</div>';
  }
  if (typeof pushHomeBanner === 'function') h += pushHomeBanner();
  const nProp = isAdmin() ? rows('Propositions').filter(x => x.statut === 'attente').length : 0;
  if (nProp) h += '<button type="button" class="card" data-a="go" data-s="props" style="flex-direction:row;align-items:center;background:#3A2A12;color:#FFC46B;border-color:#7A561F;font-weight:700">' + ICON.cam + '<span style="flex:1;text-align:left">' + nProp + ' photo' + (nProp > 1 ? 's proposées' : ' proposée') + ' par les parents</span><span>Voir ›</span></button>';
  live.filter(e => !liveEventIds.has(e.id)).forEach(e => { h += liveHomeCard(e); });
  h += '<button type="button" class="newbig" data-a="newPick"><span class="plus">' + ICON.plus + '</span><span><b>Nouvelle rencontre</b><small>Match amical · Plateau · Tournoi</small></span></button>';
  const recent = evs.filter(e => e.statut === 'termine');
  if (recent.length) {
    h += lastEventHero(recent[0]);
    if (recent.length > 1) {
      h += '<div class="lbl-row"><p class="lbl">Rencontres précédentes</p><button type="button" class="chip" style="min-height:30px;padding:0 10px;font-size:12px" data-tab="list">Tout voir</button></div>' + recent.slice(1, 3).map(evItem).join('');
    }
  } else if (!live.length) {
    h += '<div class="empty">Aucune rencontre pour l\'instant.' + (isParent() ? '' : '<br>Crée la première avec le bouton « Nouvelle rencontre ».') + '</div>';
  }
  if (isCoach() || !p) {
    h += '<div class="lbl-row" style="margin-top:2px"><p class="lbl">Bilan de l\'équipe · ' + esc(S.libelle || '') + '</p><button type="button" class="chip" style="min-height:30px;padding:0 10px;font-size:12px" data-tab="palmares">Palmarès ›</button></div>' + summaryBoard(stats(S.id));
  } else {
    h += statBoard('Saison ' + (S.libelle || '') + ' de ' + (p.nom || ''), [['pitch', st.mj, plural(st.mj, 'match', 'matchs').replace(/^\d+ /, '')], ['ball', st.b, 'buts', 'var(--c2)'], ['boot', st.pd, 'passes D'], ['ga', st.b + st.pd, 'G/A', 'var(--c2)'], ['star', st.v, 'victoires', 'var(--win)']]);
  }
  h += '</div>';
  return { html: h, tab: 'home', after: liveMatches.length ? () => {
    LIVE_T = setInterval(() => {
      $$('.home-clk').forEach(el => {
        const mm = DB.Matchs[el.dataset.mid]; if (!mm) return;
        const cc = chronoOf(mm);
        el.textContent = cc.mt ? 'MT' : fmtClock(elapsed(mm));
      });
    }, 1000);
  } : null };
};
/* bilan d'une série de matchs : matchs, buts marqués, buts encaissés, puis V / N / D en couleurs */
function summaryBoard(o) {
  return '<div class="sboard">' + '<div class="sgrid" style="grid-template-columns:repeat(3,minmax(0,1fr))">' +
    '<div class="si"><span class="sic">' + ICON.pitch + '</span><b>' + o.mj + '</b><span>match' + (o.mj > 1 ? 's' : '') + '</span></div>' +
    '<div class="si"><span class="sic">' + IC_BALL + '</span><b style="color:var(--win)">' + o.bp + '</b><span>marqués</span></div>' +
    '<div class="si"><span class="sic" style="color:var(--loss)">' + ICON.ball + '</span><b style="color:var(--loss)">' + o.bc + '</b><span>encaissés</span></div></div>' +
    '<div class="vndrow"><div><b class="win">' + o.v + '</b><span>victoire' + (o.v > 1 ? 's' : '') + '</span></div><div><b class="draw">' + o.n + '</b><span>nul' + (o.n > 1 ? 's' : '') + '</span></div><div><b class="loss">' + o.d + '</b><span>défaite' + (o.d > 1 ? 's' : '') + '</span></div></div></div>';
}
/* tableau de statistiques avec icônes : items = [[icône, valeur, libellé, couleur], …] */
function statBoard(title, items) {
  const icOf = k => k === 'ball' ? IC_BALL : k === 'boot' ? IC_BOOT : k === 'ga' ? IC_GA : ICON[k];
  return '<div class="sboard">' + (title ? '<p class="lbl">' + esc(title) + '</p>' : '') + '<div class="sgrid" style="grid-template-columns:repeat(' + items.length + ',minmax(0,1fr))">' +
    items.map(x => { const g = x[3] === 'var(--c2)' ? ' class="s-gold"' : ''; return '<div class="si"><span class="sic' + (x[3] === 'var(--c2)' ? ' s-gold' : '') + '"' + (x[3] ? ' style="color:' + x[3] + '"' : '') + '>' + icOf(x[0]) + '</span><b' + g + (x[3] ? ' style="color:' + x[3] + '"' : '') + '>' + x[1] + '</b><span>' + x[2] + '</span></div>'; }).join('') + '</div></div>';
}
ACT.newPick = () => {
  openSheet('<h2>Nouvelle rencontre</h2><p class="mu">Quel type de rencontre ?</p><div class="pick3">' +
    [['amical', 'Match amical', 'Un seul match contre un adversaire'], ['plateau', 'Plateau', 'Plusieurs matchs dans la journée'], ['tournoi', 'Tournoi', 'Poules puis phases finales']].map(x =>
      '<button type="button" data-a="newGo" data-t="' + x[0] + '"><span class="bi t-' + x[0] + '">' + ICON[x[0]] + '</span><span style="flex:1;text-align:left"><b>' + x[1] + '</b><small>' + x[2] + '</small></span>' + ICON.chev + '</button>').join('') +
    '</div><button type="button" class="btn2" data-a="sheetClose">Annuler</button>');
};
ACT.newGo = (el, d) => { const s = $('#sheet'); s.hidden = true; s.innerHTML = ''; go('new', { type: d.t }); };
const POSTES = { GB: 'Gardien', DEF: 'Défenseur', MIL: 'Milieu', ATT: 'Attaquant' };
const posteLbl = p => POSTES[p] || p || '';

/* ---------- liste des rencontres ---------- */
const ADV_ST = { cat: 'all', sort: 'mj', open: '' };
function adversairesViewHtml(sid) {
  const catOpts = matchCatOptions(sid);
  const all = knownClubs(sid, ADV_ST.cat);
  const sort = ADV_ST.sort || 'mj';
  all.sort((a, b) => sort === 'az' ? a.label.localeCompare(b.label) : sort === 'pct' ? ((b.v / b.mj) - (a.v / a.mj) || b.mj - a.mj) : (b.mj - a.mj || b.v - a.v || a.label.localeCompare(b.label)));
  let h = '<div class="scroll-x" role="group" aria-label="Filtrer par niveau">' +
    [['all', 'Tous'], ['NOINT', 'Hors interne']].concat(catOpts.map(k => [k, matchCatLbl(k)])).map(([k, l]) =>
      '<button type="button" class="chip' + (ADV_ST.cat === k ? ' on' : '') + '" data-a="advCat" data-k="' + k + '">' + esc(l) + '</button>'
    ).join('') + '</div>';
  h += '<div class="row" style="justify-content:space-between;align-items:center"><p class="lbl" style="margin:0">' + plural(all.length, 'club affronté', 'clubs affrontés') + '</p>' +
    '<div class="seg" style="padding:2px">' + [['mj', 'Matchs'], ['pct', '%V'], ['az', 'A–Z']].map(([k, l]) =>
      '<button type="button" class="' + (sort === k ? 'on' : '') + '" data-a="advSort" data-k="' + k + '" style="min-height:30px;padding:0 10px;font-size:12px">' + l + '</button>'
    ).join('') + '</div></div>';
  if (!all.length) return h + '<div class="empty">Aucun club pour ce filtre.</div>';
  all.forEach(c => {
    const open = ADV_ST.open === c.key;
    const diff = c.bp - c.bc;
    const vp = Math.round(c.v / c.mj * 100), np = Math.round(c.n / c.mj * 100), dp = Math.max(0, 100 - vp - np);
    const catTags = Object.keys(c.cats).map(k => matchCatBadge(k, sid)).join('');
    h += '<div class="card adv-card"><button type="button" class="adv-head" data-a="advToggle" data-k="' + esc(c.key) + '">' +
      '<div style="flex:1;min-width:0"><div style="display:flex;align-items:center;flex-wrap:wrap;gap:2px"><b style="font-size:16px">' + esc(c.label) + '</b>' + catTags + '</div>' +
      '<p class="mu" style="margin-top:2px">' + plural(c.mj, 'match', 'matchs') + ' · ' + c.bp + '–' + c.bc + ' (' + (diff > 0 ? '+' : '') + diff + ') · dernier : ' + esc(fdate(c.lastDate)) + '</p></div>' +
      '<span class="h2h-pills"><b class="v">' + c.v + 'V</b><b class="n">' + c.n + 'N</b><b class="d">' + c.d + 'D</b></span></button>' +
      '<div class="adv-bar"><i class="v" style="width:' + vp + '%"></i><i class="n" style="width:' + np + '%"></i><i class="d" style="width:' + dp + '%"></i></div>';
    if (open) {
      h += '<div class="adv-ms">' + c.matches.map(x => {
        const mc = matchCatOf(x.m);
        return '<button type="button" class="adv-m" data-a="openMatch" data-id="' + x.m.id + '">' +
          '<span class="mu" style="width:58px;flex:none;font-size:11.5px">' + esc(fdate(x.e.date)) + '</span>' +
          '<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(x.m.adversaire) + matchCatBadge(mc, x.e.saison) + '</span>' +
          '<b class="cd ' + RCLS[x.r] + '" style="font-size:17px">' + x.sc.p + '–' + x.sc.c + '</b></button>';
      }).join('') + '</div>';
    }
    h += '</div>';
  });
  return h;
}
ACT.advCat = (el, d) => { ADV_ST.cat = d.k; render(); };
ACT.advSort = (el, d) => { ADV_ST.sort = d.k; render(); };
ACT.advToggle = (el, d) => { ADV_ST.open = ADV_ST.open === d.k ? '' : d.k; render(); };
SCREENS.list = p => {
  const ss = seasons(), sid = p.sid || reg('saison'), f = p.f || 'all', S = DB.Saisons[sid] || curSeason();
  const evs = eventsOf(sid).filter(e => f === 'all' || e.type === f);
  let h = topBar('Rencontres', 'Saison ' + (S.libelle || ''), { right: '<button type="button" class="chip' + (f === 'adv' ? ' on' : '') + '" style="min-height:34px;font-size:12.5px;padding:0 11px" data-a="listFilter" data-f="' + (f === 'adv' ? 'all' : 'adv') + '">' + (f === 'adv' ? '← Rencontres' : '⚔️ Adversaires') + '</button>' });
  h += '<div class="main">';
  if (ss.length > 1) h += '<div class="scroll-x">' + ss.map(s => '<button type="button" class="chip' + (s.id === sid ? ' on' : '') + '" data-a="listSeason" data-id="' + s.id + '">' + esc(s.libelle) + '</button>').join('') + '</div>';
  h += '<div class="scroll-x" role="group" aria-label="Filtrer">' + [['all', 'Tous'], ['amical', 'Amicaux'], ['plateau', 'Plateaux'], ['tournoi', 'Tournois'], ['adv', '⚔️ Adversaires']].map(x =>
    '<button type="button" class="chip' + (f === x[0] ? ' on' : '') + '" data-a="listFilter" data-f="' + x[0] + '">' + (x[0] !== 'all' && x[0] !== 'adv' ? ICON[x[0]] : '') + x[1] + '</button>').join('') + '</div>';
  if (f === 'adv') {
    h += adversairesViewHtml(sid) + '</div>';
    return { html: h, tab: 'list' };
  }
  let o = { v: 0, n: 0, d: 0, bp: 0, bc: 0, mj: 0 };
  evs.forEach(e => matchesOf(e.id).filter(isDone).forEach(m => { const s = score(m); o.mj++; o[result(m).toLowerCase()]++; o.bp += s.p; o.bc += s.c; }));
  h += summaryBoard(o);
  const amCount = canManage() ? eventsOf(sid).filter(e => e.type === 'amical' && matchesOf(e.id).length > 0).length : 0;
  if (amCount >= 2 && (f === 'all' || f === 'amical')) {
    h += '<button type="button" class="btn2" style="min-height:44px;font-size:14.5px;font-weight:700;border-color:rgba(var(--c2-rgb),.55);color:var(--c2)" data-a="mergeAmicaux" data-sid="' + esc(sid) + '">📦 Regrouper des matchs amicaux en plateau</button>';
  }
  if (!evs.length) h += '<div class="empty">Aucune rencontre' + (f !== 'all' ? ' de ce type' : '') + ' sur cette saison.</div>';
  let month = '';
  evs.forEach(e => { const mo = monthLbl(e.date); if (mo !== month) { month = mo; h += '<p class="lbl">' + esc(mo) + '</p>'; } h += evItem(e); });
  h += '</div>';
  return { html: h, tab: 'list' };
};
ACT.listSeason = (el, d) => { cur().p.sid = d.id; render(); };
ACT.listFilter = (el, d) => { cur().p.f = d.f; render(); };
/* V5.1 : regrouper 2+ matchs amicaux existants sous un même Plateau sans perdre aucun but/compo/chrono */
ACT.mergeAmicaux = (el, d) => {
  const sid = d.sid || cur().p.sid || reg('saison');
  const ams = eventsOf(sid).filter(e => e.type === 'amical' && matchesOf(e.id).length > 0)
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.heure || '').localeCompare(String(a.heure || '')));
  if (ams.length < 2) return toast('Il faut au moins 2 matchs amicaux à regrouper.');
  /* Pré-cocher automatiquement les amicaux de la date la plus récente comptant ≥ 2 matchs */
  const byDate = {};
  ams.forEach(e => { const k = e.date || ''; (byDate[k] = byDate[k] || []).push(e.id); });
  const bestDate = Object.keys(byDate).sort().reverse().find(k => byDate[k].length >= 2) || (ams[0].date || '');
  const preSel = new Set(bestDate && byDate[bestDate].length >= 2 ? byDate[bestDate] : [ams[0].id, ams[1].id]);
  const refEv = ams.find(e => preSel.has(e.id)) || ams[0];
  const defTitle = refEv.date ? 'Plateau du ' + fdate(refEv.date, true) : 'Plateau';
  let h = '<h2>Regrouper en plateau</h2>' +
    '<p class="mu">Coche les matchs amicaux à réunir : tous les buts, passes D, compos et historiques sont conservés.</p>' +
    '<div class="field"><label for="mpTitre">Nom du plateau</label><input id="mpTitre" class="inp" value="' + esc(defTitle) + '" placeholder="ex. Plateau de Bussy" autocomplete="off"></div>' +
    '<div class="row"><div class="field" style="flex:1"><label for="mpDate">Date</label><input id="mpDate" type="date" class="inp" value="' + esc(refEv.date || todayIso()) + '"></div>' +
    '<div class="field" style="flex:1"><label for="mpLieu">Lieu</label><select id="mpLieu" class="inp">' + Object.keys(LIEU_LBL).map(k => '<option value="' + k + '"' + (k === refEv.lieu ? ' selected' : '') + '>' + LIEU_LBL[k] + '</option>').join('') + '</select></div></div>' +
    '<div class="field"><span class="flab">Matchs amicaux à regrouper</span><div style="display:flex;flex-direction:column;gap:6px">' +
    ams.map(e => {
      const m = matchesOf(e.id)[0], s = m ? score(m) : { p: 0, c: 0 };
      const lbl = 'vs ' + (m ? m.adversaire : e.titre || '?');
      const sub = [fdate(e.date, true), e.heure, isDone(m) ? s.p + '–' + s.c : 'en cours'].filter(Boolean).join(' · ');
      return '<label class="row" style="min-height:46px;padding:8px 10px;border-radius:12px;background:var(--s2);border:1px solid var(--line);gap:10px">' +
        '<input type="checkbox" class="mp-chk" value="' + esc(e.id) + '"' + (preSel.has(e.id) ? ' checked' : '') + ' style="width:22px;height:22px;accent-color:var(--c2);flex:none">' +
        '<span style="flex:1;min-width:0"><b style="display:block;font-size:15px">' + esc(lbl) + '</b><span class="mu" style="font-size:12px">' + esc(sub) + '</span></span></label>';
    }).join('') +
    '</div></div>' +
    '<div class="row"><button type="button" class="btn2" data-a="sheetClose">Annuler</button><button type="button" class="btn" id="mpOk">Créer le plateau</button></div>';
  openSheet(h);
  $('#mpOk').onclick = () => {
    const ids = $$('#sheet .mp-chk:checked').map(i => i.value);
    if (ids.length < 2) return toast('Coche au moins 2 matchs amicaux.');
    const titre = ($('#mpTitre').value || '').trim() || 'Plateau';
    const date = $('#mpDate').value || refEv.date || todayIso();
    const lieu = $('#mpLieu').value || refEv.lieu || 'dom';
    const pickedEvs = ids.map(id => DB.Rencontres[id]).filter(Boolean);
    /* Ordre chronologique des matchs dans le plateau */
    const pickedMatches = [];
    pickedEvs.forEach(ev => matchesOf(ev.id).forEach(m => pickedMatches.push({ ev, m })));
    pickedMatches.sort((a, b) =>
      String(a.ev.date || '').localeCompare(String(b.ev.date || '')) ||
      String(a.ev.heure || '').localeCompare(String(b.ev.heure || '')) ||
      String(a.m.creeLe || '').localeCompare(String(b.m.creeLe || ''))
    );
    const firstEv = pickedMatches[0].ev;
    const allDone = pickedMatches.every(x => isDone(x.m));
    const newId = uid('R');
    const newEv = {
      id: newId, saison: sid, type: 'plateau', titre, orga: null,
      date, heure: firstEv.heure || '', lieu,
      format: firstEv.format || '5',
      duree: firstEv.duree || '', mitemps: firstEv.mitemps || '', tab: false,
      statut: allDone ? 'termine' : 'en_cours',
      creeLe: nowIso()
    };
    const ops = [put('Rencontres', newEv)];
    pickedMatches.forEach((x, idx) => ops.push(put('Matchs', { id: x.m.id, rencontre: newId, ordre: idx + 1 })));
    pickedEvs.forEach(ev => ops.push(del('Rencontres', ev.id)));
    commit(ops);
    $('#sheet').hidden = true; $('#sheet').innerHTML = '';
    go('event', { eid: newId });
    toast('📦 ' + pickedMatches.length + ' matchs regroupés dans « ' + titre + ' » !');
  };
};

/* ---------- nouvelle rencontre ---------- */
function formationFieldHtml(fmt, formId, actName) {
  const list = formationsFor(fmt), curF = formationDef(fmt, formId);
  return '<div class="field"><span class="flab">📐 Formation</span><div class="chips">' +
    list.map(x => '<button type="button" class="chip' + (x.id === curF.id ? ' on' : '') + '" data-a="' + actName + '" data-k="' + esc(x.id) + '">' + esc(x.label) + '</button>').join('') +
    '</div><p class="mu" style="margin-top:2px">' + esc(curF.desc) + '</p></div>';
}
SCREENS.new = p => {
  const defFmt = LS.get('lastFormat', '8');
  const f = p.f || (p.f = { date: todayIso(), heure: '', lieu: 'dom', format: defFmt, formation: formationDef(defFmt, LS.get('lastForm_' + defFmt, defaultFormation(defFmt))).id, mtMin: LS.get('lastMtMin', ''), mtN: LS.get('lastMtN', '2'), titre: '', tab: true });
  f.formation = formationDef(f.format, f.formation).id;
  const t = p.type || 'amical';
  let h = topBar('Nouvelle rencontre', TYPE_LBL[t], { back: true });
  h += '<div class="main">';
  h += '<div class="seg" role="group" aria-label="Type de rencontre">' + ['amical', 'plateau', 'tournoi'].map(x => '<button type="button" class="' + (x === t ? 'on' : '') + '" data-a="newType" data-t="' + x + '">' + TYPE_LBL[x] + '</button>').join('') + '</div>';
  h += '<div class="field"><label for="nTitre">' + (t === 'amical' ? 'Équipe adverse' : t === 'plateau' ? 'Titre du plateau' : 'Titre du tournoi') + '</label><input id="nTitre" class="inp" name="titre" value="' + esc(f.titre) + '"' + (t === 'amical' ? ' list="newAdvList"' : '') + ' placeholder="' + (t === 'amical' ? 'ex. US Plaine' : t === 'plateau' ? 'ex. Plateau de Rivière' : 'ex. Tournoi d\'automne') + '" autocomplete="off">' + (t === 'amical' ? advDatalistHtml('newAdvList') + '<div id="newH2h" style="margin-top:4px">' + h2hBannerHtml(f.titre) + '</div>' : '') + '</div>';
  if (t === 'amical') h += catPickerHtml(f.cat !== undefined ? f.cat : ('U' + seasonAgeNum(reg('saison'))), 'newCat', reg('saison'));
  h += '<div class="row"><div class="field" style="flex:1"><label for="nDate">Date</label><input id="nDate" type="date" class="inp" name="date" value="' + esc(f.date) + '"></div><div class="field" style="flex:1"><label for="nHeure">Heure</label><input id="nHeure" type="time" class="inp" name="heure" value="' + esc(f.heure) + '"></div></div>';
  h += '<div class="field"><span class="flab">Lieu</span><div class="chips">' + Object.keys(LIEU_LBL).map(k => '<button type="button" class="chip' + (f.lieu === k ? ' on' : '') + '" data-a="newLieu" data-k="' + k + '">' + LIEU_LBL[k] + '</button>').join('') + '</div></div>';
  h += '<div class="field"><span class="flab">Format de jeu</span><div class="row">' + [['5', 'futsal, U7-U9'], ['8', 'U10-U13'], ['11', 'grand terrain']].map(x => '<button type="button" class="fmt' + (f.format === x[0] ? ' on' : '') + '" data-a="newFmt" data-k="' + x[0] + '"><b>à ' + x[0] + '</b><span>' + x[1] + '</span></button>').join('') + '</div></div>';
  h += formationFieldHtml(f.format, f.formation, 'newForm');
  h += '<div class="row" style="align-items:flex-end"><div class="field" style="flex:1"><label for="nMt">Durée d\'une mi-temps</label><div class="row" style="gap:8px"><input id="nMt" class="inp" name="mtMin" type="number" inputmode="numeric" min="1" max="60" value="' + esc(f.mtMin) + '" placeholder="ex. 25" style="width:90px"><span class="mu">minutes</span></div></div>' +
    '<div class="field"><span class="flab">Mi-temps</span><div class="seg" style="padding:3px">' + ['1', '2'].map(n => '<button type="button" class="' + (String(f.mtN) === n ? 'on' : '') + '" data-a="newMtN" data-k="' + n + '" style="min-height:40px;padding:0 14px">' + n + '</button>').join('') + '</div></div></div>' +
    '<p class="mu" style="margin-top:-6px">Le chronomètre du match suit ces durées (laisser vide pour un chrono libre).</p>';
  if (t === 'tournoi') h += '<label class="row" style="font-weight:600"><input type="checkbox" name="tab" ' + (f.tab ? 'checked' : '') + ' style="width:22px;height:22px;accent-color:var(--c2)">Tirs au but en cas d\'égalité (phases finales)</label>' + orgaCard(f.orga, 'new');
  h += '<button type="button" class="btn" data-a="newCreate">' + (t === 'amical' ? 'Choisir les joueurs' : 'Créer le ' + TYPE_LBL[t].toLowerCase()) + '</button>';
  h += '</div>';
  return { html: h, after: t === 'amical' ? () => {
    const inp = $('#nTitre'), box = $('#newH2h');
    if (inp && box) inp.oninput = () => { box.innerHTML = h2hBannerHtml(inp.value); };
    $$('#newCat .chip').forEach(b => b.onclick = () => {
      readNewForm().cat = b.dataset.cat;
      $$('#newCat .chip').forEach(x => x.classList.toggle('on', x === b));
    });
  } : null };
};
function readNewForm() {
  const f = cur().p.f;
  $$('#view [name]').forEach(i => { f[i.name] = i.type === 'checkbox' ? i.checked : i.value.trim(); });
  return f;
}
ACT.newType = (el, d) => { readNewForm(); cur().p.type = d.t; render(); };
ACT.newLieu = (el, d) => { readNewForm().lieu = d.k; render(); };
ACT.newFmt = (el, d) => { const f = readNewForm(); f.format = d.k; f.formation = formationDef(d.k, LS.get('lastForm_' + d.k, defaultFormation(d.k))).id; render(); };
ACT.newForm = (el, d) => { const f = readNewForm(); f.formation = formationDef(f.format, d.k).id; render(); };
ACT.newMtN = (el, d) => { readNewForm().mtN = d.k; render(); };
ACT.newCreate = () => {
  const f = readNewForm(), t = cur().p.type || 'amical';
  if (!f.titre) { toast(t === 'amical' ? 'Indique l\'équipe adverse.' : 'Indique un titre.'); $('#nTitre').focus(); return; }
  const formId = formationDef(f.format, f.formation).id;
  LS.set('lastFormat', f.format);
  LS.set('lastForm_' + f.format, formId);
  const mtMin = Math.max(0, Math.min(60, parseInt(f.mtMin, 10) || 0)), mtN = f.mtN === '1' ? 1 : 2;
  LS.set('lastMtMin', mtMin ? String(mtMin) : ''); LS.set('lastMtN', String(mtN));
  const e = { id: uid('R'), saison: reg('saison'), type: t, titre: f.titre, orga: t === 'tournoi' && f.orga ? f.orga : null, date: f.date || todayIso(), heure: f.heure, lieu: f.lieu, format: f.format, duree: mtMin ? (mtN === 2 ? '2 × ' + mtMin + ' min' : mtMin + ' min') : (mtN === 1 ? '1 mi-temps' : ''), mitemps: mtN + 'x' + (mtMin || ''), tab: t === 'tournoi' ? !!f.tab : false, statut: 'en_cours', creeLe: nowIso() };
  const ops = [put('Rencontres', e)];
  if (t === 'amical') {
    const m = newMatch(e, f.titre, '', f.format, formId, f.cat !== undefined ? f.cat : ('U' + seasonAgeNum(reg('saison'))));
    ops.push(put('Matchs', m)); commit(ops);
    go('compo', { mid: m.id }, { replace: true });
  } else { commit(ops); go('event', { eid: e.id }, { replace: true }); }
};
function newMatch(e, adv, phase, format, formation, cat) {
  const fmt = String(format || e.format || '8');
  const formId = formationDef(fmt, formation || LS.get('lastForm_' + fmt, defaultFormation(fmt))).id;
  const prev = lastCompo(e.id, fmt, formId);
  if (cat) prev.cat = String(cat).toUpperCase();
  return { id: uid('M'), rencontre: e.id, ordre: matchesOf(e.id).length + 1, adversaire: adv, phase: phase || '', format: fmt, statut: 'prevu', chrono: null, butsPour: 0, butsContre: 0, tab: null, compo: prev, creeLe: nowIso() };
}
function lastCompo(eid, targetFmt, targetForm) {
  const ids = new Set(((curSeason() || {}).effectif) || []);
  let list = eid ? matchesOf(eid).filter(m => m.compo).reverse() : [];
  if (!list.length) list = rows('Matchs').filter(m => m.compo && (m.compo.joueurs || []).length).sort((a, b) => String(b.creeLe).localeCompare(String(a.creeLe)));
  const srcM = list[0], c = srcM && srcM.compo;
  const fmt = String(targetFmt || (srcM && srcM.format) || '8');
  const formId = formationDef(fmt, targetForm || (c && c.formation)).id;
  if (!c) return { joueurs: [], places: {}, formation: formId };
  let places = {};
  Object.keys(c.places || {}).forEach(k => { if (ids.has(c.places[k])) places[k] = c.places[k]; });
  if (srcM && String(srcM.format || fmt) === fmt) {
    const srcForm = formationDef(fmt, c.formation).id;
    if (srcForm !== formId) places = remapPlacesToFormation(places, fmt, srcForm, formId);
  } else if (srcM && String(srcM.format || fmt) !== fmt) {
    places = {};
  }
  return { joueurs: (c.joueurs || []).filter(x => ids.has(x)), places, formation: formId };
}

/* ---------- plateau / tournoi ---------- */
SCREENS.event = p => {
  const e = DB.Rencontres[p.eid]; if (!e) return SCREENS.home({});
  const ms = matchesOf(e.id), done = ms.filter(isDone), live = e.statut !== 'termine';
  const pid = suiviId();
  let o = { v: 0, n: 0, d: 0, bp: 0, bc: 0 };
  done.forEach(m => { const s = score(m); o[result(m).toLowerCase()]++; o.bp += s.p; o.bc += s.c; });
  let h = topBar(evTitle(e), [fdate(e.date, true), 'à ' + (e.format || 8), LIEU_LBL[e.lieu]].filter(Boolean).join(' · '), { back: true, right: typeBadge(e.type) });
  h += '<div class="main">';
  if (!live && done.length) h += recapPreview(e.id);
  if (e.type === 'tournoi') {
    /* V3 : résultat, arbre de l'équipe et classement final */
    const r = eventResult(e), tr = myTree(e), pl = r.place, tot = eventTeams(e);
    h += '<div class="card tour-res" style="' + (tr ? 'border-top:4px solid ' + tr.col : '') + '"><div class="row" style="align-items:center;gap:12px"><span style="color:#FFC46B;width:30px;height:30px;flex:none">' + ICON.trophy.replace('class="ic"', 'class="ic" style="width:30px;height:30px"') + '</span><div style="flex:1;min-width:0"><div class="cd" style="font-size:24px;color:#FFC46B">' + esc(live && !done.length ? 'À jouer' : r.txt) + '</div>' + (tr && !r.txt.includes(tr.nom) ? '<p class="mu" style="color:' + tr.col + ';font-weight:700">' + esc(tr.nom) + '</p>' : '') + '</div>' +
      (pl ? '<div style="text-align:right"><span class="mu" style="font-size:11px;font-weight:700;letter-spacing:.05em">' + (live ? 'CLASSEMENT' : 'CLASSEMENT FINAL') + '</span><div><b class="cd" style="font-size:32px;color:var(--c2)">' + rankTxt(pl) + '</b>' + (tot ? '<span class="mu"> / ' + tot + '</span>' : '') + '</div></div>' : '') + '</div>' +
      (orgaOf(e) ? '<p class="mu">' + esc(orgaSummary(orgaOf(e))) + '</p>' : '') + '<button type="button" class="chip" style="align-self:flex-start" data-a="orgaEdit">' + (orgaOf(e) ? 'Organisation du tournoi' : 'Définir l\'organisation (arbres, classement)') + '</button></div>';
  }
  o.mj = done.length;
  h += summaryBoard(o);
  h += '<p class="lbl">Matchs</p>';
  if (!ms.length) h += '<div class="empty">Aucun match pour l\'instant.</div>';
  let ph = '';
  ms.forEach((m, i) => {
    if (e.type === 'tournoi' && m.phase !== ph) {
      const tr = myTree(e), firstKO = isKO(phaseBase(m.phase)) && !isKO(phaseBase(ph));
      if (tr && firstKO) h += '<p class="ph-sep" style="color:' + tr.col + ';font-size:14px">' + esc(tr.nom) + '</p>';
      ph = m.phase; h += '<p class="ph-sep">' + esc(phLabel(m.phase) || 'Match') + '</p>';
    }
    const s = score(m), sc = goalsOf(m.id).filter(g => g.camp === 'nous' && g.buteur && g.special !== 'inconnu');
    /* v1.3 : qui a marqué / fait une passe D, avec les icônes ballon et chaussure */
    const cnt = {}, add = (k, f) => { (cnt[k] = cnt[k] || { b: 0, pd: 0 })[f]++; };
    sc.forEach(g => add(g.buteur, 'b')); goalsOf(m.id).forEach(g => { if (g.camp === 'nous' && g.passeur) add(g.passeur, 'pd'); });
    const scorers = Object.keys(cnt).filter(k => player(k)).sort((a, b) => cnt[b].b - cnt[a].b || cnt[b].pd - cnt[a].pd).map(k => '<span class="sci">' + esc(pname(k)) + icBP(cnt[k].b, cnt[k].pd) + '</span>').join('');
    const st = m.statut === 'en_cours' ? '<span class="mu" style="display:flex;align-items:center;gap:6px"><span class="dot"></span>En cours</span>' : m.statut === 'prevu' ? '<span class="mu">À jouer</span>' : '';
    const tab = m.tab && m.tab.nous != null ? ' <small class="mu">(' + m.tab.nous + '-' + m.tab.eux + ' tab)</small>' : '';
    h += '<button type="button" class="it' + (m.statut === 'en_cours' ? ' live' : '') + '" data-a="openMatch" data-id="' + m.id + '"><span class="bi" style="background:var(--s2);font-family:var(--cd);font-weight:800;color:var(--mu);width:32px;height:32px">' + (i + 1) + '</span><div class="grow"><div class="t1">vs ' + esc(m.adversaire) + matchCatBadge(matchCatOf(m), e.saison) + '</div>' + (st || '<p class="mu scl">' + (scorers || '—') + '</p>') + '</div><span class="cd ' + (isDone(m) ? RCLS[result(m)] : '') + '" style="font-size:22px">' + s.p + '-' + s.c + tab + '</span></button>';
  });
  if (live) h += '<button type="button" class="btn2 dash" data-a="addMatch">' + ICON.plus + 'Ajouter un match</button>';
  /* buteurs et passeurs (triés par contribution totale G/A) */
  const tally = {};
  ms.forEach(m => goalsOf(m.id).forEach(g => { if (g.camp !== 'nous') return; if (g.buteur) (tally[g.buteur] = tally[g.buteur] || { b: 0, pd: 0 }).b++; if (g.passeur) (tally[g.passeur] = tally[g.passeur] || { b: 0, pd: 0 }).pd++; }));
  const ks = Object.keys(tally).filter(k => player(k)).sort((a, b) => (tally[b].b + tally[b].pd) - (tally[a].b + tally[a].pd) || tally[b].b - tally[a].b || tally[b].pd - tally[a].pd || pname(a).localeCompare(pname(b)));
  if (ks.length) {
    h += '<div class="card" style="gap:0"><div class="tbl"><div class="tr th"><span style="flex:1">Buteurs et passeurs</span><span class="c" title="Buts">' + IC_BALL + '</span><span class="c" title="Passes D">' + IC_BOOT + '</span><span class="c" title="G/A (Buts + Passes D)">' + IC_GA + '</span></div>' +
      ks.map(k => '<div class="tr"' + (k === pid ? ' style="background:var(--s2);border-radius:10px;margin:0 -8px;padding:0 8px"' : '') + '><span style="flex:1;font-weight:' + (k === pid ? 800 : 500) + (k === pid ? ';color:var(--c2)' : '') + '">' + esc(pname(k)) + '</span><span class="c">' + tally[k].b + '</span><span class="c">' + tally[k].pd + '</span><span class="c s-gold" style="color:var(--c2)">' + (tally[k].b + tally[k].pd) + '</span></div>').join('') + '</div></div>';
  }
  if (done.length && typeof playEventHighlights === 'function') {
    h += '<button type="button" class="hl-cta" data-a="playEventHl" data-id="' + e.id + '">🎬 Film du ' + TYPE_LBL[e.type].toLowerCase() + ' · faits marquants</button>';
  }
  if (done.length && typeof redacSectionHtml === 'function') h += redacSectionHtml(e, null);
  if (live) h += '<button type="button" class="btn" data-a="finishEvent">Terminer le ' + TYPE_LBL[e.type].toLowerCase() + '</button>';
  else if (e.type === 'tournoi') h += '<button type="button" class="btn2" data-a="distinctions">' + ICON.trophy + 'Classement final et distinctions</button>';
  if (live && done.length) h += '<p class="lbl">Compte rendu provisoire</p>' + recapPreview(e.id);
  h += '<div class="row"><button type="button" class="btn2" data-a="editEvent">' + ICON.edit + 'Modifier</button>' + (live ? '' : '<button type="button" class="btn2" data-a="reopenEvent">Rouvrir</button>') + '<button type="button" class="btn2 danger" data-a="deleteEvent">' + ICON.trash + 'Supprimer</button></div>';
  h += '</div>';
  return { html: h };
};
ACT.openMatch = (el, d) => { const m = DB.Matchs[d.id]; if (!m) return; const sh = $('#sheet'); if (!sh.hidden) { sh.hidden = true; sh.innerHTML = ''; } go(m.statut === 'prevu' ? (isParent() ? 'match' : 'compo') : m.statut === 'en_cours' ? (isParent() ? 'livescore' : 'live') : 'match', { mid: m.id }); };
ACT.addMatch = () => {
  const e = DB.Rencontres[cur().p.eid], ms = matchesOf(e.id), last = ms.slice(-1)[0], o = orgaOf(e);
  /* V3 : sortie de poule → place dans la poule → arbre (Ligue des Champions, Europa, Conférence) */
  if (e.type === 'tournoi' && o && (o.place == null || o.place === '') && last && !isKO(phaseBase(last.phase))) return poolExitSheet(e);
  matchSheet(e);
};
function poolExitSheet(e, sel) {
  const o = orgaOf(e), maxP = Math.max(num(o.parPoule) || 0, ...o.arbres.map(t => num(t.a)), 4);
  let h = '<h2>Fin des poules ?</h2><p class="mu">L\'équipe a fini à quelle place de sa poule ?</p><div class="chips">' + Array.from({ length: maxP }, (x, i) => i + 1).map(n => '<button type="button" class="chip' + (sel === n ? ' on' : '') + '" data-p="' + n + '" style="min-width:48px;justify-content:center">' + ordinal(n) + '</button>').join('') + '</div>';
  if (sel) {
    const i = treeForPlace(o, sel), rg = i >= 0 ? treeRanges(o)[i] : null;
    h += i >= 0 ? '<div class="card" style="background:var(--s2);border-top:4px solid ' + TREE_COL[i] + '"><span class="mu" style="font-weight:700;font-size:12px">DIRECTION</span><b class="cd" style="font-size:28px;color:' + TREE_COL[i] + '">' + esc((o.arbres[i].nom || TREE_DEF[i]).toUpperCase()) + '</b>' + (rg.hi ? '<span class="mu">Classement final entre le ' + ordinal(rg.lo) + ' et le ' + ordinal(rg.hi) + '</span>' : '') + '</div><button type="button" class="btn" id="peGo">Continuer en ' + esc(o.arbres[i].nom || TREE_DEF[i]) + '</button>'
      : '<div class="card" style="background:var(--s2)"><b>Pas de phase finale pour cette place</b><p class="mu">Le classement final se met à la main en fin de tournoi.</p></div><button type="button" class="btn" id="peGo">Enregistrer</button>';
  }
  h += '<button type="button" class="btn2" id="pePoule">Encore un match de poule</button><button type="button" class="btn2" data-a="sheetClose">Annuler</button>';
  openSheet(h);
  $$('#sheet [data-p]').forEach(b => b.onclick = () => poolExitSheet(e, +b.dataset.p));
  $('#pePoule').onclick = () => matchSheet(e, true);
  if (sel) $('#peGo').onclick = () => {
    const i = treeForPlace(o, sel), no = Object.assign({}, o, { place: sel, arbre: i >= 0 ? i : null });
    commit([put('Rencontres', { id: e.id, orga: no })]);
    if (i >= 0) matchSheet(DB.Rencontres[e.id]); else closeSheet();
  };
}
/* phase proposée pour le prochain match : tour suivant après une victoire, tour de départ de l'arbre en sortie de poule */
function nextPhase(e) {
  const ms = matchesOf(e.id), last = ms.slice(-1)[0], tr = myTree(e), o = orgaOf(e);
  if (!last) return 'Poule';
  const b = phaseBase(last.phase);
  if (!isKO(b)) return tr ? (o.arbres[tr.i].depart || 'Quart de finale') : b;
  if (b === 'Finale' || b === 'Match de classement') return b;
  const k = ROUNDS.indexOf(b);
  if (k >= 0 && isDone(last) && !wonKO(last)) return 'Match de classement';
  return k >= 0 && k < ROUNDS.length - 1 ? ROUNDS[k + 1] : b;
}
const phLabel = ph => { const b = phaseBase(ph), x = String(ph || '').split(' · ')[1]; return b === 'Match de classement' && x ? 'Match pour la ' + ordinal(num(x)) + ' place' : (ph || ''); };
/* champ « Phase » d'un match de tournoi : phase + groupe (poule) ou place (match de classement) */
function phaseFields(e, ph, sfx, id) {
  const tr = myTree(e);
  return '<div class="row"><div class="field" style="flex:2"><label for="' + id + 'Ph">Phase' + (tr ? ' · <span style="color:' + tr.col + '">' + esc(tr.nom) + '</span>' : '') + '</label><select id="' + id + 'Ph" class="inp">' + PHASES.map(x => '<option' + (x === ph ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></div><div class="field" style="flex:1"><label for="' + id + 'Gr">Groupe / place</label><input id="' + id + 'Gr" class="inp" maxlength="3" value="' + esc(sfx) + '" placeholder="A ou 3"></div></div><p class="mu" style="margin-top:-6px">Groupe pour une poule (A, B…), place jouée pour un match de classement (3 = match pour la 3e place).</p>';
}
function readPhase(id) {
  let p = $('#' + id + 'Ph').value; const g = $('#' + id + 'Gr').value.trim();
  if (p === 'Poule' && g) p += ' · ' + g.toUpperCase();
  if (p === 'Match de classement' && num(g)) p += ' · ' + num(g);
  return p;
}
function bindSheetFormPicker(fmtSel, formWrap, descEl, initFmt, initForm) {
  let curFmt = String(initFmt || '8');
  let curForm = formationDef(curFmt, initForm).id;
  const paint = () => {
    const list = formationsFor(curFmt), def = formationDef(curFmt, curForm);
    curForm = def.id;
    formWrap.innerHTML = list.map(x => '<button type="button" class="chip' + (x.id === curForm ? ' on' : '') + '" data-f="' + esc(x.id) + '">' + esc(x.label) + '</button>').join('');
    if (descEl) descEl.textContent = def.desc;
    $$('.chip', formWrap).forEach(b => b.onclick = () => { curForm = b.dataset.f; paint(); });
  };
  $$('.chip', fmtSel).forEach(b => b.onclick = () => {
    $$('.chip', fmtSel).forEach(x => x.classList.remove('on')); b.classList.add('on');
    curFmt = b.dataset.k;
    curForm = formationDef(curFmt, LS.get('lastForm_' + curFmt, defaultFormation(curFmt))).id;
    paint();
  });
  paint();
  return () => ({ fmt: curFmt, form: curForm });
}
function bindCatPicker(wrap, initCat) {
  let curCat = String(initCat || '').toUpperCase();
  if (!wrap) return () => curCat;
  $$('.chip', wrap).forEach(b => b.onclick = () => {
    curCat = b.dataset.cat || '';
    $$('.chip', wrap).forEach(x => x.classList.toggle('on', x === b));
  });
  return () => curCat;
}
function matchSheet(e, stayPool) {
  const last = matchesOf(e.id).slice(-1)[0];
  const initFmt = String(last ? last.format : e.format || '8');
  const initForm = last ? formationOf(last) : LS.get('lastForm_' + initFmt, defaultFormation(initFmt));
  const ph = e.type === 'tournoi' ? (stayPool ? 'Poule' : nextPhase(e)) : '';
  const grp = ph === 'Poule' && last && last.phase && last.phase.includes(' · ') ? last.phase.split(' · ')[1] : '';
  const defCat = 'U' + seasonAgeNum(e.saison);
  let h = '<h2>Nouveau match</h2><div class="field"><label for="amAdv">Adversaire</label><input id="amAdv" class="inp" list="amAdvList" autocomplete="off" placeholder="ex. AS Colline">' + advDatalistHtml('amAdvList') + '<div id="amH2h" style="margin-top:4px"></div></div>';
  h += catPickerHtml(defCat, 'amCat', e.saison);
  if (e.type === 'tournoi') h += phaseFields(e, ph, grp, 'am');
  h += '<div class="field"><span class="flab">Format</span><div class="chips" id="amFmt">' + ['5', '8', '11'].map(x => '<button type="button" class="chip' + (x === initFmt ? ' on' : '') + '" data-k="' + x + '">à ' + x + '</button>').join('') + '</div></div>';
  h += '<div class="field"><span class="flab">📐 Formation</span><div class="chips" id="amForm"></div><p class="mu" id="amFormDesc" style="margin-top:2px"></p></div>';
  h += '<div class="row"><button type="button" class="btn2" data-a="sheetClose">Annuler</button><button type="button" class="btn" id="amOk">Choisir les joueurs</button></div>';
  openSheet(h);
  const getFmtForm = bindSheetFormPicker($('#amFmt'), $('#amForm'), $('#amFormDesc'), initFmt, initForm);
  const getCat = bindCatPicker($('#amCat'), defCat);
  const inpAdv = $('#amAdv'), boxH2h = $('#amH2h');
  if (inpAdv && boxH2h) inpAdv.oninput = () => { boxH2h.innerHTML = h2hBannerHtml(inpAdv.value); };
  $('#amOk').onclick = () => {
    const adv = $('#amAdv').value.trim(); if (!adv) { toast('Indique l\'adversaire.'); return; }
    const p = e.type === 'tournoi' ? readPhase('am') : '';
    const { fmt, form } = getFmtForm();
    LS.set('lastForm_' + fmt, form);
    const m = newMatch(e, adv, p, fmt, form, getCat());
    commit([put('Matchs', m)]);
    $('#sheet').hidden = true; go('compo', { mid: m.id });
  };
}
ACT.sheetClose = () => closeSheet();
/* V2.1 / V5.5 / V6.0 : modifier n'importe quel match (adversaire, niveau, phase, format, formation ; date et lieu pour un amical) */
ACT.editMatch = () => {
  const m = DB.Matchs[cur().p.mid]; if (!m) return; const e = DB.Rencontres[m.rencontre] || {};
  const initFmt = String(m.format || e.format || '8'), initForm = formationOf(m), initCat = matchCatOf(m);
  const ph = phaseBase(m.phase), grp = String(m.phase || '').includes(' · ') ? m.phase.split(' · ')[1] : '';   // groupe (poule) ou place (classement)
  let h = '<h2>Modifier le match</h2><div class="field"><label for="emAdv">Équipe adverse</label><input id="emAdv" class="inp" list="emAdvList" autocomplete="off" value="' + esc(m.adversaire) + '">' + advDatalistHtml('emAdvList') + '<div id="emH2h" style="margin-top:4px">' + h2hBannerHtml(m.adversaire, m.id) + '</div></div>';
  h += catPickerHtml(initCat, 'emCat', e.saison);
  if (e.type === 'tournoi') h += phaseFields(e, ph, grp, 'em');
  h += '<div class="field"><span class="flab">Format</span><div class="chips" id="emFmt">' + ['5', '8', '11'].map(x => '<button type="button" class="chip' + (x === initFmt ? ' on' : '') + '" data-k="' + x + '">à ' + x + '</button>').join('') + '</div></div>';
  h += '<div class="field"><span class="flab">📐 Formation</span><div class="chips" id="emForm"></div><p class="mu" id="emFormDesc" style="margin-top:2px"></p></div>';
  if (e.type === 'amical') h += '<div class="row"><div class="field" style="flex:1"><label for="emD">Date</label><input id="emD" type="date" class="inp" value="' + esc(e.date) + '"></div><div class="field" style="flex:1"><label for="emH">Heure</label><input id="emH" type="time" class="inp" value="' + esc(e.heure) + '"></div></div>' +
    '<div class="field"><label for="emL">Lieu</label><select id="emL" class="inp">' + Object.keys(LIEU_LBL).map(k => '<option value="' + k + '"' + (k === e.lieu ? ' selected' : '') + '>' + LIEU_LBL[k] + '</option>').join('') + '</select></div>';
  h += '<div class="row"><button type="button" class="btn2" data-a="sheetClose">Annuler</button><button type="button" class="btn" id="emOk">Enregistrer</button></div>';
  openSheet(h);
  const getFmtForm = bindSheetFormPicker($('#emFmt'), $('#emForm'), $('#emFormDesc'), initFmt, initForm);
  const getCat = bindCatPicker($('#emCat'), initCat);
  const inpAdv = $('#emAdv'), boxH2h = $('#emH2h');
  if (inpAdv && boxH2h) inpAdv.oninput = () => { boxH2h.innerHTML = h2hBannerHtml(inpAdv.value, m.id); };
  $('#emOk').onclick = () => {
    const adv = $('#emAdv').value.trim(); if (!adv) return toast('Indique l\'équipe adverse.');
    const { fmt, form } = getFmtForm();
    const cat = getCat();
    const c = compoOf(m);
    if (cat) c.cat = cat; else delete c.cat;
    if (fmt !== initFmt) { c.places = {}; c.formation = form; }
    else if (form !== initForm) { c.places = remapPlacesToFormation(c.places, fmt, initForm, form); c.formation = form; }
    const row = { id: m.id, adversaire: adv, format: fmt, compo: c };
    if (e.type === 'tournoi') row.phase = readPhase('em');
    const ops = [put('Matchs', row)];
    if (e.type === 'amical' && e.id) ops.push(put('Rencontres', { id: e.id, titre: adv, date: $('#emD').value, heure: $('#emH').value, lieu: $('#emL').value }));
    commit(ops); closeSheet(); toast('Match modifié');
  };
};
ACT.distinctions = () => distinctionSheet(DB.Rencontres[cur().p.eid]);
ACT.finishEvent = async () => {
  const e = DB.Rencontres[cur().p.eid];
  const open = matchesOf(e.id).filter(m => !isDone(m));
  if (open.length && !await confirmBox('Terminer ?', open.length + ' match(s) ne sont pas terminés : ils seront retirés du résumé.', 'Terminer quand même')) return;
  const ops = [put('Rencontres', { id: e.id, statut: 'termine' })];
  open.filter(m => !goalsOf(m.id).length).forEach(m => ops.push(del('Matchs', m.id)));
  open.filter(m => goalsOf(m.id).length).forEach(m => ops.push(put('Matchs', finishFields(m))));
  commit(ops); render();
  if (e.type === 'tournoi') distinctionSheet(DB.Rencontres[e.id]);
};
ACT.reopenEvent = () => { commit([put('Rencontres', { id: cur().p.eid, statut: 'en_cours' })]); render(); };
ACT.deleteEvent = async () => {
  const e = DB.Rencontres[cur().p.eid];
  if (!await confirmBox('Supprimer ?', '« ' + evTitle(e) + ' » et tous ses matchs seront supprimés.', 'Supprimer', true)) return;
  const ops = [];
  matchesOf(e.id).forEach(m => { goalsOf(m.id).forEach(g => ops.push(del('Buts', g.id))); ops.push(del('Matchs', m.id)); });
  ops.push(del('Rencontres', e.id)); commit(ops); tab('list');
};
ACT.editEvent = () => {
  const e = DB.Rencontres[cur().p.eid] || DB.Rencontres[(DB.Matchs[cur().p.mid] || {}).rencontre];
  let h = '<h2>Modifier</h2><div class="field"><label for="eeT">' + (e.type === 'amical' ? 'Équipe adverse' : 'Titre') + '</label><input id="eeT" class="inp" value="' + esc(e.titre) + '"></div>' +
    '<div class="row"><div class="field" style="flex:1"><label for="eeD">Date</label><input id="eeD" type="date" class="inp" value="' + esc(e.date) + '"></div><div class="field" style="flex:1"><label for="eeH">Heure</label><input id="eeH" type="time" class="inp" value="' + esc(e.heure) + '"></div></div>' +
    '<div class="field"><label for="eeL">Lieu</label><select id="eeL" class="inp">' + Object.keys(LIEU_LBL).map(k => '<option value="' + k + '"' + (k === e.lieu ? ' selected' : '') + '>' + LIEU_LBL[k] + '</option>').join('') + '</select></div>' +
    '<div class="row"><button type="button" class="btn2" data-a="sheetClose">Annuler</button><button type="button" class="btn" id="eeOk">Enregistrer</button></div>';
  openSheet(h);
  $('#eeOk').onclick = () => {
    const t = $('#eeT').value.trim(); if (!t) return toast('Le titre est vide.');
    const ops = [put('Rencontres', { id: e.id, titre: t, date: $('#eeD').value, heure: $('#eeH').value, lieu: $('#eeL').value })];
    if (e.type === 'amical') matchesOf(e.id).forEach(m => ops.push(put('Matchs', { id: m.id, adversaire: t })));
    commit(ops); closeSheet();
  };
};

/* ---------- V3 : organisation du tournoi (équipes, poules, 1 à 3 arbres) ---------- */
function orgaSummary(o) {
  if (!o) return '';
  const rg = treeRanges(o);
  return [o.equipes ? o.equipes + ' équipes' : '', o.poules ? o.poules + ' poules' + (o.parPoule ? ' de ' + o.parPoule : '') : '', o.arbres.map((t, i) => (t.nom || TREE_DEF[i]) + (t.de ? ' (' + t.de + (t.a > t.de ? '-' + t.a : '') + ')' : '') + (rg[i].hi ? ' → ' + rg[i].lo + '-' + rg[i].hi : '')).join(' · ')].filter(Boolean).join(' · ');
}
function orgaCard(o, k) {
  return '<div class="card"><p class="lbl">Organisation du tournoi</p><p class="mu">' + (o ? esc(orgaSummary(o)) : 'Nombre d\'équipes, poules, puis 1, 2 ou 3 arbres (Ligue des Champions, Ligue Europa, Ligue Conférence) pour calculer le classement final. Facultatif, modifiable plus tard.') + '</p><button type="button" class="btn2" data-a="orgaEdit" data-k="' + k + '">' + (o ? 'Modifier l\'organisation' : 'Définir l\'organisation') + '</button></div>';
}
let ORG = null;
ACT.orgaEdit = (el, d) => {
  const isNew = d && d.k === 'new';
  if (isNew) readNewForm();
  const e = isNew ? null : DB.Rencontres[cur().p.eid];
  const cur0 = isNew ? cur().p.f.orga : orgaOf(e);
  ORG = { isNew, eid: e && e.id, o: JSON.parse(JSON.stringify(cur0 || proposeOrga(24, 4, 6, 3))) };
  orgaSheet();
};
function readOrgaSheet() {
  const o = ORG.o, v = id => { const x = $('#' + id); return x ? x.value.trim() : ''; };
  o.equipes = num(v('ogEq')) || ''; o.poules = num(v('ogPo')) || ''; o.parPoule = num(v('ogPp')) || '';
  o.arbres.forEach((t, i) => { t.nom = v('ogN' + i) || TREE_DEF[i]; t.de = num(v('ogDe' + i)) || ''; t.a = num(v('ogA' + i)) || ''; t.n = num(v('ogNb' + i)) || ''; t.depart = v('ogDp' + i) || t.depart; });
  if (!ORG.isNew) { const pl = num(v('ogPl')); o.place = pl || null; o.arbre = pl ? (treeForPlace(o, pl) >= 0 ? treeForPlace(o, pl) : null) : (o.arbre != null && o.arbres[o.arbre] ? o.arbre : null); }
}
function orgaSheet() {
  const o = ORG.o, rg = treeRanges(o), inp = (id, val, w) => '<input id="' + id + '" class="inp" inputmode="numeric" value="' + esc(val == null ? '' : val) + '" style="text-align:center' + (w ? ';width:' + w : '') + '">';
  let h = '<h2>Organisation du tournoi</h2><div class="row"><div class="field" style="flex:1"><label for="ogEq">Équipes</label>' + inp('ogEq', o.equipes) + '</div><div class="field" style="flex:1"><label for="ogPo">Poules</label>' + inp('ogPo', o.poules) + '</div><div class="field" style="flex:1"><label for="ogPp">Par poule</label>' + inp('ogPp', o.parPoule) + '</div></div>';
  h += '<div class="field"><span class="flab">Après les poules</span><div class="seg">' + [1, 2, 3].map(n => '<button type="button" class="' + (o.arbres.length === n ? 'on' : '') + '" data-n="' + n + '">' + n + ' arbre' + (n > 1 ? 's' : '') + '</button>').join('') + '</div></div>';
  o.arbres.forEach((t, i) => {
    h += '<div class="card og-tree" style="border-top:4px solid ' + TREE_COL[i] + ';background:var(--s2)"><input id="ogN' + i + '" class="inp" value="' + esc(t.nom) + '" aria-label="Nom de l\'arbre ' + (i + 1) + '" style="font-weight:800">' +
      '<div class="row" style="align-items:flex-end;flex-wrap:wrap"><div class="field" style="flex:1;min-width:80px"><label for="ogDe' + i + '">Places de poule</label><div class="row" style="gap:6px">' + inp('ogDe' + i, t.de, '54px') + '<span class="mu">à</span>' + inp('ogA' + i, t.a, '54px') + '</div></div><div class="field" style="width:76px"><label for="ogNb' + i + '">Équipes</label>' + inp('ogNb' + i, t.n) + '</div></div>' +
      '<div class="field"><label for="ogDp' + i + '">Premier tour</label><select id="ogDp' + i + '" class="inp">' + ROUNDS.map(r => '<option' + (r === t.depart ? ' selected' : '') + '>' + r + '</option>').join('') + '</select></div>' +
      (rg[i].hi ? '<p style="margin:0;font-weight:700;color:' + TREE_COL[i] + '">Classement final : ' + ordinal(rg[i].lo) + ' à ' + ordinal(rg[i].hi) + '</p>' : '<p class="mu" style="margin:0">Indique le nombre d\'équipes pour calculer les places.</p>') + '</div>';
  });
  if (!ORG.isNew) h += '<div class="field"><label for="ogPl">Place de l\'équipe dans sa poule (sortie de poule)</label>' + inp('ogPl', o.place, '80px') + '</div>';
  h += '<button type="button" class="btn2" id="ogCalc">Recalculer à partir des équipes et des poules</button><div class="row"><button type="button" class="btn2" data-a="sheetClose">Annuler</button><button type="button" class="btn" id="ogOk">Enregistrer</button></div>';
  openSheet(h);
  $$('#sheet .seg [data-n]').forEach(b => b.onclick = () => { readOrgaSheet(); ORG.o = proposeOrga(o.equipes, o.poules, o.parPoule, +b.dataset.n, o); orgaSheet(); });
  ['ogEq', 'ogPo'].forEach(id => $('#' + id).onchange = () => { readOrgaSheet(); if (o.equipes && o.poules) o.parPoule = Math.ceil(o.equipes / o.poules); ORG.o = proposeOrga(o.equipes, o.poules, o.parPoule, o.arbres.length, o); orgaSheet(); });
  $$('#sheet .og-tree input, #sheet .og-tree select, #ogPp').forEach(x => x.onchange = () => { readOrgaSheet(); orgaSheet(); });
  $('#ogCalc').onclick = () => { readOrgaSheet(); ORG.o = proposeOrga(o.equipes, o.poules, o.parPoule, o.arbres.length, o); orgaSheet(); };
  $('#ogOk').onclick = () => {
    readOrgaSheet();
    if (ORG.isNew) { cur().p.f.orga = ORG.o; ORG = null; closeSheet(); return; }
    commit([put('Rencontres', { id: ORG.eid, orga: ORG.o })]); ORG = null; closeSheet(); toast('Organisation enregistrée');
  };
}

/* ---------- composition (V4 / V5.5 : formations tactiques, mini-cartes FUT, décors saisonniers, Annuler/Rétablir, partage PNG) ---------- */
function slotsOf(m, customCompo) {
  const fmt = String((m && m.format) || '8');
  return formationDef(fmt, formationOf(m, customCompo)).slots;
}
let CSEL = null; // joueur sélectionné dans la composition {pid, slot}
const compoMode = () => LS.get('compoMode', 'cards') === 'tokens' ? 'tokens' : 'cards';
const PITCH_SVG = (() => {
  const N = 12, fx = 14, fy = 14, fw = 322, fh = 422;
  let s = '<rect width="350" height="450" rx="14" fill="#2c7a33"/>';
  for (let i = 0; i < N; i++) s += '<rect x="' + fx + '" y="' + (fy + fh * i / N).toFixed(1) + '" width="' + fw + '" height="' + (fh / N + .6).toFixed(1) + '" fill="' + (i % 2 ? '#45a342' : '#3b9539') + '"/>';
  s += '<g fill="none" stroke="rgba(255,255,255,.88)" stroke-width="2"><rect x="14" y="14" width="322" height="422"/><path d="M14 225h322"/><circle cx="175" cy="225" r="42"/><rect x="85" y="14" width="180" height="64"/><rect x="85" y="372" width="180" height="64"/><rect x="143" y="4" width="64" height="10" fill="rgba(255,255,255,.16)"/><rect x="143" y="436" width="64" height="10" fill="rgba(255,255,255,.16)"/></g>' +
    '<g fill="#fff"><circle cx="175" cy="225" r="3"/><circle cx="175" cy="58" r="2.5"/><circle cx="175" cy="392" r="2.5"/></g>' +
    '<text x="175" y="34" text-anchor="middle" font-family="Barlow" font-weight="700" font-size="10" letter-spacing="1" fill="rgba(255,255,255,.72)">ADVERSAIRE</text>';
  return '<svg class="lines" viewBox="0 0 350 450" preserveAspectRatio="none" aria-hidden="true">' + s + '</svg>';
})();
function pitchHtml(m, interactive, customCompo) {
  const c = customCompo || m.compo || { joueurs: [], places: {} }, fmt = String(m.format || '8'), F = slotsOf(m, c);
  const cards = compoMode() === 'cards';
  const sc = fmt === '5' ? .19 : fmt === '11' ? .12 : .155;
  const sk = SEASON && (SEASON.k === 'halloween' || SEASON.k === 'noel' || SEASON.k === 'nouvelan') ? SEASON.k : '';
  let h = '<div class="pitch">' + PITCH_SVG + (sk ? '<canvas class="pitch-deco" data-season="' + sk + '" aria-hidden="true"></canvas>' : '');
  F.forEach((sl, i) => {
    const pid = (c.places || {})[i];
    const sel = interactive && CSEL && CSEL.slot === i;
    if (cards) {
      const inner = pid ? cardCv(pid, sc) : '<span class="slot empty-card' + (fmt === '11' ? ' sm' : '') + '" style="position:static;transform:none">' + sl[0] + '</span>';
      const pt = (interactive && isLiveDraft(m) && pid && typeof LIVE_PT_MAP !== 'undefined' && LIVE_PT_MAP[pid]) ? LIVE_PT_MAP[pid] : null;
      const ptTag = pt ? '<span class="play-pill' + (sl[0] === 'GB' ? ' gk' : '') + '" style="bottom:-2px;right:-2px">' + (sl[0] === 'GB' ? '🧤' : '') + pt.total + '\'</span>' : '';
      if (interactive) {
        h += '<button type="button" data-a="cSlot" data-i="' + i + '"' + (pid ? ' data-drag="' + pid + '" data-from="' + i + '"' : '') + ' class="slot card-slot' + (sel ? ' sel' : '') + '" style="left:' + sl[1] + '%;top:' + sl[2] + '%">' + inner + ptTag + '</button>';
      } else if (pid) {
        h += '<button type="button" data-a="go" data-s="fiche" data-p=\'{"pid":"' + esc(pid) + '"}\' class="slot card-slot" style="left:' + sl[1] + '%;top:' + sl[2] + '%">' + inner + '</button>';
      } else {
        h += '<div class="slot card-slot" style="left:' + sl[1] + '%;top:' + sl[2] + '%">' + inner + '</div>';
      }
    } else {
      const cls = 'tok' + (pid ? (pid === suiviId() ? ' me' : sl[0] === 'GB' ? ' gk' : '') : ' empty');
      const inner = pid ? esc((player(pid) || {}).numero || initials(pname(pid))) : sl[0];
      const pt = (interactive && isLiveDraft(m) && pid && typeof LIVE_PT_MAP !== 'undefined' && LIVE_PT_MAP[pid]) ? LIVE_PT_MAP[pid] : null;
      const ptTag = pt ? '<span class="play-pill' + (sl[0] === 'GB' ? ' gk' : '') + '">' + (sl[0] === 'GB' ? '🧤' : '') + pt.total + '\'</span>' : '';
      if (interactive) {
        h += '<button type="button" data-a="cSlot" data-i="' + i + '"' + (pid ? ' data-drag="' + pid + '" data-from="' + i + '"' : '') + ' class="slot' + (sel ? ' sel' : '') + '" style="left:' + sl[1] + '%;top:' + sl[2] + '%"><span class="' + cls + '">' + inner + '</span>' + ptTag + (pid ? '<span class="nm">' + esc(pname(pid)) + '</span>' : '') + '</button>';
      } else if (pid) {
        h += '<button type="button" data-a="go" data-s="fiche" data-p=\'{"pid":"' + esc(pid) + '"}\' class="slot" style="left:' + sl[1] + '%;top:' + sl[2] + '%"><span class="' + cls + '">' + inner + '</span><span class="nm">' + esc(pname(pid)) + '</span></button>';
      } else {
        h += '<div class="slot" style="left:' + sl[1] + '%;top:' + sl[2] + '%"><span class="' + cls + '">' + inner + '</span></div>';
      }
    }
  });
  return h + '</div>';
}
let COMPO_UNDO = { mid: '', api: null };
function compoUndoFor(mid) {
  if (COMPO_UNDO.mid !== mid || !COMPO_UNDO.api) {
    COMPO_UNDO = {
      mid,
      api: makeUndo(
        () => { const m = DB.Matchs[mid]; return { format: m ? m.format : '8', compo: compoOf(m || {}) }; },
        st => { commit([put('Matchs', { id: mid, format: st.format, compo: st.compo })]); CSEL = null; render(); }
      )
    };
  }
  return COMPO_UNDO.api;
}
function compoModeSeg() {
  const mode = compoMode();
  return '<div class="seg" style="padding:3px"><button type="button" class="' + (mode === 'cards' ? 'on' : '') + '" data-a="cView" data-k="cards" style="min-height:36px;padding:0 12px">🃏 Cartes</button><button type="button" class="' + (mode === 'tokens' ? 'on' : '') + '" data-a="cView" data-k="tokens" style="min-height:36px;padding:0 12px">⚪ Jetons</button></div>';
}
ACT.cView = (el, d) => { LS.set('compoMode', d.k === 'tokens' ? 'tokens' : 'cards'); render(); };
let LIVE_DRAFT = { mid: '', compo: null };
function isLiveDraft(m) { return !!(m && m.statut === 'en_cours'); }
function activeCompoOf(m) {
  if (isLiveDraft(m)) {
    if (LIVE_DRAFT.mid !== m.id || !LIVE_DRAFT.compo) LIVE_DRAFT = { mid: m.id, compo: compoOf(m) };
    return LIVE_DRAFT.compo;
  }
  return compoOf(m);
}
function saveActiveCompo(m, c) {
  if (isLiveDraft(m)) { LIVE_DRAFT = { mid: m.id, compo: c }; return; }
  saveCompo(m, c);
}
function compoChangesListHtml(m) {
  const hist = compoHistOf(m);
  if (hist.length <= 1) return '';
  const items = [];
  for (let i = 1; i < hist.length; i++) {
    const h = hist[i], prev = hist[i - 1];
    const evs = Array.isArray(h.evs) ? h.evs : diffCompoEvents(prev.places, h.places, m.format, prev.formation, h.formation);
    evs.forEach(ev => {
      if (ev.kind === 'form') items.push('<span class="ch-chip cs"><b>' + num(h.min) + '\'</b> 📐 ' + esc(ev.from) + ' ➔ ' + esc(ev.to) + '</span>');
      else if (ev.kind === 'gk') items.push('<span class="ch-chip"><b>' + num(h.min) + '\'</b> 🧤 ' + (ev.out ? esc(pname(ev.out)) + ' ➔ ' : '') + esc(pname(ev.in)) + '</span>');
      else if (ev.kind === 'sub') items.push('<span class="ch-chip"><b>' + num(h.min) + '\'</b> 🔄 ' + (ev.in ? '▲ ' + esc(pname(ev.in)) : '') + (ev.in && ev.out ? ' · ' : '') + (ev.out ? '▼ ' + esc(pname(ev.out)) : '') + '</span>');
      else if (ev.kind === 'pos') items.push('<span class="ch-chip"><b>' + num(h.min) + '\'</b> 🔁 ' + esc(pname(ev.pid)) + ' → ' + esc(posteLbl(ev.to)) + '</span>');
    });
  }
  return items.length ? '<div class="card"><p class="lbl">Changements &amp; rotations</p><div class="chips">' + items.join('') + '</div></div>' : '';
}
function compoGkSummaryHtml(m) {
  const pass = Object.values(matchGkPassages(m));
  if (!pass.length) return '';
  return '<div class="card"><p class="lbl">🧤 Gardien(s) du match</p><div class="chips">' + pass.map(g =>
    '<span class="ch-chip' + (g.cs && isDone(m) ? ' cs' : '') + '">🧤 <b>' + esc(pname(g.pid)) + '</b> · ' + g.mins + ' min · ' + g.ga + ' enc.' + (g.cs && isDone(m) ? ' · ✨ Clean sheet' : '') + '</span>'
  ).join('') + '</div></div>';
}
function compoPlayTimesHtml(m) {
  const pt = matchPlayTimes(m);
  if (!pt.list.length || (!pt.hasHist && !isDone(m))) return '';
  const maxM = Math.max(1, pt.endMin || 1);
  return '<div class="card" style="gap:7px"><div class="row" style="justify-content:space-between"><p class="lbl" style="margin:0">⏱️ Temps de jeu</p><span class="mu" style="font-size:11.5px">champ (vert) · gardien (bleu)</span></div>' +
    pt.list.map(o => '<div class="pt-bar"><b style="width:74px;flex:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(pname(o.pid)) + '</b>' +
      '<div class="pt-track"><i class="f" style="width:' + Math.round(o.field / maxM * 100) + '%"></i><i class="g" style="width:' + Math.round(o.gk / maxM * 100) + '%"></i></div>' +
      '<span style="width:68px;flex:none;text-align:right;font-size:12px;font-weight:700">' + o.total + '\'' + (o.gk ? ' <span class="mu" style="font-weight:600">(🧤' + o.gk + ')</span>' : '') + '</span></div>').join('') +
    '</div>';
}
let LIVE_PT_MAP = {};
SCREENS.compo = p => {
  const m = DB.Matchs[p.mid]; if (!m) return SCREENS.home({});
  const e = DB.Rencontres[m.rencontre] || {};
  const liveM = isLiveDraft(m);
  LIVE_PT_MAP = liveM ? matchPlayTimes(m).byPid : {};
  const c = activeCompoOf(m);
  const fmt = String(m.format || e.format || '8');
  const curFormId = formationOf(m, c), curFormDef = formationDef(fmt, curFormId);
  const placed = new Set(Object.values(c.places || {}));
  const bench = (c.joueurs || []).filter(x => !placed.has(x) && player(x));
  const R = roster(), u = compoUndoFor(m.id), cards = compoMode() === 'cards';
  const pendEvs = liveM ? diffCompoEvents((m.compo && m.compo.places) || {}, c.places, fmt, formationOf(m), curFormId) : [];
  let h = topBar(liveM ? 'Compo en direct' : 'Composition', TYPE_LBL[e.type] + ' · vs ' + (m.adversaire || ''), { back: true });
  h += '<div class="main">';
  if (liveM) {
    const gkId = c.places[0];
    h += '<div class="card lc-bar"><div class="row" style="justify-content:space-between"><span class="live-pill"><span class="dot pulse"></span>En direct · <span id="compoClk">' + curMinute(m) + '\'</span></span><span class="mu">🧤 Gardien : <b style="color:var(--tx)">' + esc(gkId ? pname(gkId) : 'Non défini') + '</b></span></div>' +
      (pendEvs.length ? '<div class="chips">' + pendEvs.map(ev => {
        if (ev.kind === 'form') return '<span class="ch-chip cs">📐 ' + esc(ev.from) + ' ➔ ' + esc(ev.to) + '</span>';
        if (ev.kind === 'gk') return '<span class="ch-chip cs">🧤 ' + (ev.out ? esc(pname(ev.out)) + ' ➔ ' : '') + esc(pname(ev.in)) + '</span>';
        if (ev.kind === 'sub') return '<span class="ch-chip">🔄 ' + (ev.in ? '▲ ' + esc(pname(ev.in)) : '') + (ev.in && ev.out ? ' / ' : '') + (ev.out ? '▼ ' + esc(pname(ev.out)) : '') + '</span>';
        return '<span class="ch-chip">🔁 ' + esc(pname(ev.pid)) + ' → ' + esc(posteLbl(ev.to)) + '</span>';
      }).join('') + '</div>' : '<p class="mu">Change de formation, glisse un remplaçant ou échange deux postes, puis valide.</p>') + '</div>';
  }
  if (!liveM) h += '<div class="hbar"><button type="button" data-a="cUndo"' + (u.canUndo ? '' : ' disabled') + '>' + ICON.undo + 'Annuler</button><button type="button" data-a="cRedo"' + (u.canRedo ? '' : ' disabled') + '>' + ICON.redo + 'Rétablir</button></div>';
  h += '<div class="row">' + (!liveM ? ['5', '8', '11'].map(x => '<button type="button" class="chip' + (fmt === x ? ' on' : '') + '" data-a="cFmt" data-k="' + x + '">à ' + x + '</button>').join('') : '<span class="badge" style="background:var(--s2);color:var(--tx)">Format à ' + esc(fmt) + '</span>') + '<span class="mu" style="flex:1;text-align:right">' + placed.size + ' sur le terrain<br>' + bench.length + ' sur le banc</span></div>';
  h += '<div class="field" style="gap:6px"><span class="flab">📐 Formation · ' + esc(curFormDef.desc) + '</span><div class="chips">' + formationsFor(fmt).map(f => '<button type="button" class="chip' + (f.id === curFormId ? ' on' : '') + '" data-a="cForm" data-k="' + esc(f.id) + '">' + esc(f.label) + '</button>').join('') + '</div></div>';
  h += compoModeSeg();
  h += pitchHtml(m, true, c);
  h += '<p class="mu" style="text-align:center">' + (CSEL ? (CSEL.slot != null ? 'Touche une autre place pour échanger, ou ' : 'Touche une place sur le terrain pour faire entrer ' + esc(pname(CSEL.pid)) + '.') : 'Fais glisser un joueur sur le terrain pour le placer ou l\'échanger (ou touche-le puis touche une place).') + '</p>';
  if (CSEL && CSEL.slot != null) h += '<button type="button" class="btn2" data-a="cBench">Sortir ' + esc(pname(CSEL.pid)) + ' sur le banc</button>';
  h += '<div class="card" id="benchZone"><p class="lbl">Remplaçants · glisser sur le terrain pour faire entrer</p><div class="chips">' + (bench.length ? bench.map(x => {
    const pt = liveM && LIVE_PT_MAP[x] ? LIVE_PT_MAP[x] : null;
    const ptTxt = pt ? ' <span class="bplay">' + pt.total + '\'</span>' : '';
    return cards
      ? '<button type="button" class="bcard' + (CSEL && CSEL.pid === x && CSEL.slot == null ? ' sel' : '') + '" data-a="cPick" data-id="' + x + '" data-drag="' + x + '">' + cardCv(x, .145) + (pt ? '<span class="play-pill" style="bottom:2px;right:2px">' + pt.total + '\'</span>' : '') + '</button>'
      : '<button type="button" class="pchip' + (CSEL && CSEL.pid === x && CSEL.slot == null ? ' sel' : '') + '" data-a="cPick" data-id="' + x + '" data-drag="' + x + '"><span class="tok' + (x === suiviId() ? ' me' : '') + '">' + esc((player(x) || {}).numero || initials(pname(x))) + '</span>' + esc(pname(x)) + ptTxt + '</button>';
  }).join('') : '<span class="mu">Personne sur le banc.</span>') + '</div></div>';
  if (liveM) {
    h += '<button type="button" class="btn" data-a="cLiveSave"' + (pendEvs.length ? '' : ' disabled style="opacity:.55"') + '>✅ Valider le changement (' + curMinute(m) + '\')</button>';
    h += '<button type="button" class="btn2" data-a="cLiveCancel">Annuler et revenir au direct</button>';
    h += compoChangesListHtml(m);
  }
  h += '<div class="card"><p class="lbl">Joueurs convoqués (' + (c.joueurs || []).length + ' / ' + R.length + ')</p><div class="chips">' + R.map(pl => { const on = (c.joueurs || []).includes(pl.id); return '<button type="button" class="pchip' + (on ? '' : ' off') + '" data-a="cToggle" data-id="' + pl.id + '"><span class="tok' + (pl.id === suiviId() ? ' me' : '') + '">' + esc(pl.numero || initials(pl.nom)) + '</span>' + esc(pl.nom) + (on ? ' ✓' : '') + '</button>'; }).join('') + '</div>' + (R.length ? '' : '<p class="mu">L\'effectif est vide : ajoute les joueurs dans l\'onglet Effectif.</p>') + '</div>';
  if (m.statut === 'prevu') h += '<button type="button" class="btn" data-a="kickoff">Coup d\'envoi</button>';
  else if (!liveM) h += '<button type="button" class="btn" data-a="back">Valider la composition</button>';
  if (!liveM) h += '<div class="row"><button type="button" class="btn2" data-a="shareCompo" data-id="' + m.id + '">' + ICON.share + 'Partager la compo</button><button type="button" class="btn2" data-a="editMatch" style="flex:none;width:auto" aria-label="Modifier le match">' + ICON.edit + '</button></div>';
  h += '</div>';
  return { html: h, after: liveM ? () => {
    LIVE_T = setInterval(() => {
      const mm = DB.Matchs[p.mid], el = $('#compoClk');
      if (mm && el) el.textContent = curMinute(mm) + '\'';
    }, 5000);
  } : null };
};
function saveCompo(m, c) { commit([put('Matchs', { id: m.id, compo: c })]); }
function compoOf(m) {
  const c = m.compo || {};
  const o = { joueurs: (c.joueurs || []).slice(), places: Object.assign({}, c.places || {}), formation: formationOf(m, c) };
  if (c.cat) o.cat = String(c.cat).toUpperCase();
  if (Array.isArray(c.hist)) o.hist = c.hist.map(h => Object.assign({}, h, { places: Object.assign({}, h.places || {}), evs: Array.isArray(h.evs) ? h.evs.slice() : undefined }));
  return o;
}
function commitLiveCompoChange(m, nextCompo) {
  const prevPlaces = Object.assign({}, (m.compo && m.compo.places) || {});
  const nextPlaces = Object.assign({}, nextCompo.places || {});
  const prevForm = formationOf(m), nextForm = formationOf(m, nextCompo);
  const evs = diffCompoEvents(prevPlaces, nextPlaces, m.format, prevForm, nextForm);
  if (!evs.length) return false;
  const min = curMinute(m);
  const hist = Array.isArray(nextCompo.hist) && nextCompo.hist.length ? nextCompo.hist.slice() : [{ min: 0, formation: prevForm, places: prevPlaces }];
  hist.push({ min, formation: nextForm, places: nextPlaces, evs });
  nextCompo.formation = nextForm;
  nextCompo.hist = hist;
  commit([put('Matchs', { id: m.id, compo: nextCompo })]);
  evs.forEach(ev => {
    if (ev.kind === 'gk' && typeof fxKeeper === 'function') fxKeeper(DB.Matchs[m.id] || m, ev.out, ev.in, min);
    else if (ev.kind === 'sub' && typeof fxSub === 'function') fxSub(DB.Matchs[m.id] || m, ev.out, ev.in, min);
  });
  return true;
}
ACT.cLiveSave = () => {
  const m = DB.Matchs[cur().p.mid]; if (!m || !LIVE_DRAFT.compo) return;
  const ok = commitLiveCompoChange(m, LIVE_DRAFT.compo);
  LIVE_DRAFT = { mid: '', compo: null }; CSEL = null;
  if (ok) toast('Changement enregistré à la ' + curMinute(m) + '\'');
  back();
};
ACT.cLiveCancel = () => { LIVE_DRAFT = { mid: '', compo: null }; CSEL = null; back(); };
ACT.cUndo = () => { const m = DB.Matchs[cur().p.mid]; if (m && compoUndoFor(m.id).undo()) toast('Modification annulée'); };
ACT.cRedo = () => { const m = DB.Matchs[cur().p.mid]; if (m && compoUndoFor(m.id).redo()) toast('Modification rétablie'); };
ACT.cFmt = (el, d) => {
  const m = DB.Matchs[cur().p.mid]; if (!m || String(m.format) === d.k) return;
  compoUndoFor(m.id).record();
  const c = activeCompoOf(m); c.places = {}; c.formation = formationDef(d.k, LS.get('lastForm_' + d.k, defaultFormation(d.k))).id;
  CSEL = null; commit([put('Matchs', { id: m.id, format: d.k, compo: c })]); render();
};
ACT.cForm = (el, d) => {
  const m = DB.Matchs[cur().p.mid]; if (!m) return;
  const fmt = String(m.format || '8'), c = activeCompoOf(m);
  const oldForm = formationOf(m, c), newForm = formationDef(fmt, d.k).id;
  if (oldForm === newForm) return;
  if (!isLiveDraft(m)) compoUndoFor(m.id).record();
  c.places = remapPlacesToFormation(c.places, fmt, oldForm, newForm);
  c.formation = newForm;
  if (!isLiveDraft(m)) LS.set('lastForm_' + fmt, newForm);
  CSEL = null; saveActiveCompo(m, c); render();
};
ACT.cToggle = (el, d) => {
  const m = DB.Matchs[cur().p.mid]; if (!m) return;
  if (!isLiveDraft(m)) compoUndoFor(m.id).record();
  const c = activeCompoOf(m);
  if (c.joueurs.includes(d.id)) { c.joueurs = c.joueurs.filter(x => x !== d.id); Object.keys(c.places).forEach(k => { if (c.places[k] === d.id) delete c.places[k]; }); }
  else {
    c.joueurs.push(d.id);
    if (!isLiveDraft(m)) {
      const F = slotsOf(m, c), pl = player(d.id) || {};
      const free = F.findIndex((s, i) => !c.places[i] && s[0] === pl.poste);
      if (free >= 0) c.places[free] = d.id;
    }
  }
  CSEL = null; saveActiveCompo(m, c); render();
};
ACT.cPick = (el, d) => { CSEL = CSEL && CSEL.pid === d.id && CSEL.slot == null ? null : { pid: d.id }; render(); };
ACT.cSlot = (el, d) => {
  const m = DB.Matchs[cur().p.mid]; if (!m) return;
  const c = activeCompoOf(m), i = +d.i, occ = c.places[i];
  if (!CSEL) { if (occ) { CSEL = { pid: occ, slot: i }; render(); } else toast('Touche d\'abord un remplaçant.'); return; }
  if (CSEL.slot === i) { CSEL = null; render(); return; }
  if (!isLiveDraft(m)) compoUndoFor(m.id).record();
  if (CSEL.slot != null) { if (occ) c.places[CSEL.slot] = occ; else delete c.places[CSEL.slot]; }
  c.places[i] = CSEL.pid;
  if (!c.joueurs.includes(CSEL.pid)) c.joueurs.push(CSEL.pid);
  CSEL = null; saveActiveCompo(m, c); render();
};
/* glisser-déposer sur le terrain (doigt ou souris) */
function compoMove(pid, from, to) {
  const m = DB.Matchs[cur().p.mid]; if (!m) return;
  if (String(from) === String(to)) { render(); return; }
  if (!isLiveDraft(m)) compoUndoFor(m.id).record();
  const c = activeCompoOf(m);
  if (from != null && from !== '') delete c.places[from];
  if (to == null) { CSEL = null; saveActiveCompo(m, c); render(); return; }
  const occ = c.places[to];
  if (occ && occ !== pid && from != null && from !== '') c.places[from] = occ;
  c.places[to] = pid;
  if (!c.joueurs.includes(pid)) c.joueurs.push(pid);
  CSEL = null; saveActiveCompo(m, c); render();
}
let DRAG = null, DRAG_CLICK = 0;
document.addEventListener('pointerdown', e => {
  const t = e.target.closest('[data-drag]'); if (!t || cur().s !== 'compo') return;
  DRAG = { pid: t.dataset.drag, from: t.dataset.from, x: e.clientX, y: e.clientY, on: false, el: t };
});
document.addEventListener('pointermove', e => {
  if (!DRAG) return;
  if (!DRAG.on) {
    if (Math.hypot(e.clientX - DRAG.x, e.clientY - DRAG.y) < 8) return;
    DRAG.on = true;
    const g = DRAG.ghost = document.createElement('div'); g.className = 'drag-ghost';
    const cv = DRAG.el.querySelector('canvas.card-cv');
    if (cv) {
      const c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height;
      c2.style.width = cv.style.width; c2.style.height = cv.style.height;
      c2.getContext('2d').drawImage(cv, 0, 0); g.appendChild(c2);
    } else {
      const tok = DRAG.el.querySelector('.tok');
      g.innerHTML = (tok ? tok.outerHTML : '') + '<span class="nm">' + esc(pname(DRAG.pid)) + '</span>';
    }
    document.body.appendChild(g); DRAG.el.style.opacity = '.35';
  }
  e.preventDefault();
  DRAG.ghost.style.left = e.clientX + 'px'; DRAG.ghost.style.top = e.clientY + 'px';
  $$('.slot.over').forEach(x => x.classList.remove('over'));
  const under = document.elementFromPoint(e.clientX, e.clientY), sl = under && under.closest('[data-i]');
  if (sl) sl.classList.add('over');
}, { passive: false });
function endDrag(e) {
  if (!DRAG) return;
  const d = DRAG; DRAG = null;
  if (!d.on) return;
  d.ghost.remove(); d.el.style.opacity = '';
  DRAG_CLICK = Date.now();
  const under = document.elementFromPoint(e.clientX, e.clientY);
  const sl = under && under.closest('[data-i]'), bz = under && under.closest('#benchZone');
  if (sl) compoMove(d.pid, d.from, sl.dataset.i);
  else if (bz && d.from != null) compoMove(d.pid, d.from, null);
  else render();
}
document.addEventListener('pointerup', endDrag);
document.addEventListener('pointercancel', e => { if (DRAG && DRAG.ghost) { DRAG.ghost.remove(); DRAG.el.style.opacity = ''; } DRAG = null; });
document.addEventListener('click', e => { if (Date.now() - DRAG_CLICK < 400) { e.stopPropagation(); e.preventDefault(); } }, true);
ACT.cBench = () => {
  const m = DB.Matchs[cur().p.mid]; if (!m || !CSEL) return;
  if (!isLiveDraft(m)) compoUndoFor(m.id).record();
  const c = activeCompoOf(m); delete c.places[CSEL.slot]; CSEL = null; saveActiveCompo(m, c); render();
};
ACT.kickoff = () => {
  const m = DB.Matchs[cur().p.mid];
  if (!(m.compo && m.compo.joueurs && m.compo.joueurs.length)) toast('Aucun joueur convoqué : les stats individuelles ne compteront pas.');
  CSEL = null; LIVE_DRAFT = { mid: '', compo: null };
  const c0 = compoOf(m);
  c0.formation = formationOf(m, c0);
  c0.hist = [{ min: 0, formation: c0.formation, places: Object.assign({}, c0.places || {}) }];
  commit([put('Matchs', { id: m.id, statut: 'en_cours', compo: c0, chrono: { start: Date.now(), off: 0, paused: null } })]);
  go('live', { mid: m.id }, { replace: true });
  if (typeof fxKickoff === 'function') fxKickoff(DB.Matchs[m.id] || m);
};
ACT.shareCompo = (el, d) => {
  const m = DB.Matchs[d.id]; if (!m) return;
  const e = DB.Rencontres[m.rencontre] || {}, S = DB.Saisons[e.saison] || curSeason() || {};
  const c = m.compo || { joueurs: [], places: {} }, fmt = String(m.format || e.format || '8'), formId = formationOf(m, c), F = formationDef(fmt, formId).slots;
  const placed = new Set(Object.values(c.places || {}));
  const bench = (c.joueurs || []).filter(x => !placed.has(x) && player(x)).map(pname);
  const mkCard = pid => { const cv = document.createElement('canvas'); try { PFT_CARDS.drawCard(cv, cardData(pid, false), .75); } catch (er) {} return cv; };
  const slots = F.map((sl, i) => { const pid = (c.places || {})[i]; return { x: sl[1], y: sl[2], poste: sl[0], pid, name: pid ? pname(pid) : '', card: pid ? mkCard(pid) : null }; });
  const cv = document.createElement('canvas');
  DLL_RECAP.drawCompo(cv, {
    club: { name: S.club || '', abbr: S.abrev || '', cat: S.categorie || '', c1: S.couleur1 || '#2A4B71', c2: S.couleur2 || '#E5D52B', logoImg: imgEl(S.logo) },
    appIcon: APP_ICON.complete && APP_ICON.naturalWidth ? APP_ICON : null,
    opp: m.adversaire || e.titre || '?',
    phase: e.type === 'tournoi' ? phShort(m.phase) : '',
    date: [fdate(e.date, true), e.heure].filter(Boolean).join(' · '),
    lieu: LIEU_LBL[e.lieu] || '',
    format: fmt,
    formation: formId,
    season: SEASON ? SEASON.k : '',
    slots, bench
  });
  const txt = '👕 Composition (' + formId + ') ' + [S.club, S.categorie].filter(Boolean).join(' ') + ' vs ' + (m.adversaire || e.titre || '') + (e.date ? ' (' + fdate(e.date, true) + ')' : '');
  shareCanvas(cv, 'compo-' + String(m.adversaire || 'match').replace(/[^a-z0-9]+/gi, '-').toLowerCase(), txt, 'Composition');
};

/* ---------- Momentum (V4, repris de FUT 5V5 et adapté aux mi-temps et couleurs du club) ---------- */
function momentumValues(gs, len) {
  const v = new Array(len + 1).fill(0); let sa = 0, sb = 0, prev = null;
  gs.forEach(g => {
    const sg = g.camp === 'nous' ? 1 : -1, t0 = Math.max(0, Math.min(len, num(g.minute) || 0)); let k = 1;
    if (prev && prev.camp === g.camp && t0 - (num(prev.minute) || 0) <= Math.max(5, Math.round(len * .15))) k *= 1.45;
    const before = sa - sb; if (g.camp === 'nous') sa++; else sb++; const after = sa - sb;
    if (after === 0 || (before !== 0 && Math.sign(after) !== Math.sign(before)) || (before === 0 && after !== 0 && prev)) k *= 1.2;
    const pre = Math.max(1, Math.min(3, Math.round(len * .06))), decay = Math.max(2, Math.min(5, len * .08));
    for (let t = Math.max(0, t0 - pre); t <= len; t++) { const d = t - t0; const w = d < 0 ? .35 + .39 * (1 + d / pre) : Math.exp(-d / decay); if (w < .01) break; v[t] += sg * k * w; }
    prev = g;
  });
  return v;
}
function drawMomentum(cv, m, compact, opts) {
  opts = opts || {};
  const gs = opts.goals || goalsOf(m.id), cfg = opts.cfg || mtCfg(m), live = m.statut === 'en_cours';
  const lastMin = gs.reduce((a, g) => Math.max(a, num(g.minute)), 0);
  const nowMin = live ? (opts.nowMin != null ? opts.nowMin : curMinute(m)) : null;
  const base = cfg.min ? cfg.min * cfg.n : Math.max(20, lastMin + 2, nowMin || 0);
  const len = Math.max(base, lastMin, nowMin || 0);
  const cssW = Math.max(240, cv.clientWidth || (cv.parentNode && cv.parentNode.clientWidth) || 320);
  const cssH = compact ? 70 : 112, dpr = Math.min(3, window.devicePixelRatio || 1);
  cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr); cv.style.height = cssH + 'px';
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, cssW, cssH);
  const light = getTheme() === 'light' && !cv.closest('.ls-hero'), S = curSeason() || {}, cUs = light ? (S.couleur1 || '#2A4B71') : (S.couleur2 || '#E5D52B'), cThem = '#FF5C52';
  const L = 8, R = cssW - 8, top = 16, bot = cssH - (compact ? 14 : 26), mid = (top + bot) / 2, X = t => L + (R - L) * t / len, h = (bot - top) / 2 - 2;
  c.fillStyle = light ? 'rgba(42,75,113,.08)' : 'rgba(255,255,255,.06)'; c.fillRect(L, top, R - L, mid - top);
  c.fillStyle = 'rgba(255,92,82,.11)'; c.fillRect(L, mid, R - L, bot - mid);
  if (nowMin != null && nowMin < len) { c.fillStyle = light ? 'rgba(12,26,61,.08)' : 'rgba(0,0,0,.22)'; c.fillRect(X(nowMin), top, R - X(nowMin), bot - top); }
  if (cfg.n === 2) {
    const ht = cfg.min || len / 2;
    c.strokeStyle = light ? 'rgba(12,26,61,.25)' : 'rgba(255,255,255,.25)'; c.setLineDash([3, 4]);
    c.beginPath(); c.moveTo(X(ht), top); c.lineTo(X(ht), bot); c.stroke(); c.setLineDash([]);
  }
  const v = momentumValues(gs, len), end = nowMin != null ? Math.min(len, nowMin) : len, mx = Math.max(1.2, ...v.map(Math.abs)), bw = Math.max(1.6, (R - L) / (len + 1) * .72);
  for (let t = 0; t <= end; t++) {
    const y = v[t] / mx * h;
    if (Math.abs(y) < 1) { c.fillStyle = light ? 'rgba(12,26,61,.2)' : 'rgba(255,255,255,.25)'; c.fillRect(X(t) - bw / 2, mid - .75, bw, 1.5); continue; }
    c.fillStyle = y > 0 ? cUs : cThem; c.fillRect(X(t) - bw / 2, y > 0 ? mid - y : mid, bw, Math.abs(y));
  }
  c.strokeStyle = light ? 'rgba(12,26,61,.3)' : 'rgba(255,255,255,.32)'; c.lineWidth = 1; c.beginPath(); c.moveTo(L, mid); c.lineTo(R, mid); c.stroke();
  const br = compact ? 4 : 5;
  gs.forEach(g => {
    const x = X(Math.min(len, num(g.minute) || 0)), y = g.camp === 'nous' ? top - br - 2 : bot + br + 2;
    c.beginPath(); c.arc(x, y, br, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); c.lineWidth = br * .45; c.strokeStyle = g.camp === 'nous' ? cUs : cThem; c.stroke();
  });
  if (nowMin != null && nowMin < len) { c.fillStyle = '#FFC46B'; c.fillRect(X(nowMin) - 1.25, top - 3, 2.5, bot - top + 6); }
  if (!compact) {
    c.font = '700 11px Barlow,system-ui,sans-serif'; c.textBaseline = 'alphabetic'; c.fillStyle = light ? '#5A6A90' : '#9AA8C5';
    const marks = [[0, 'left'], [len, 'right']];
    if (cfg.n === 2) marks.push([cfg.min || Math.round(len / 2), 'center']);
    marks.forEach(([t, a]) => { c.textAlign = a; c.fillText(Math.round(t) + '\'', X(t), cssH - 3); });
  }
}
function paintMomentums() {
  $$('canvas.mom-cv').forEach(cv => {
    if (cv.dataset.demo === '1' && typeof DEMO_LS !== 'undefined' && DEMO_LS) {
      const m = DEMO_LS.m, c = chronoOf(m), cfg = DEMO_LS.cfg;
      const before = c.half === 2 ? cfg.min * 60000 : 0;
      const nowMin = Math.max(1, Math.floor((before + elapsed(m)) / 60000) + 1);
      try { drawMomentum(cv, m, cv.dataset.compact === '1', { goals: DEMO_LS.goals, cfg, nowMin }); } catch (e) {}
      return;
    }
    const m = DB.Matchs[cv.dataset.mid]; if (!m) return;
    try { drawMomentum(cv, m, cv.dataset.compact === '1'); } catch (e) {}
  });
}

/* ---------- match en direct (V4 : Annuler/Rétablir + mini-Momentum) ---------- */
/* mi-temps de la rencontre : « 2x25 » = 2 mi-temps de 25 min ; minutes vides = chrono libre */
function mtCfg(m) {
  const e = DB.Rencontres[m.rencontre] || {}, x = /^(\d)x(\d*)$/.exec(String(e.mitemps || ''));
  return { n: x ? +x[1] || 2 : 2, min: x && x[2] ? +x[2] : 0 };
}
function chronoOf(m) { return Object.assign({ start: 0, off: 0, paused: null, half: 1, mt: false, h1: 0 }, m.chrono || {}); }
/* temps écoulé dans la mi-temps en cours (ms) */
function elapsed(m) {
  const c = chronoOf(m); if (!c.start) return 0;
  const end = c.end || c.paused || Date.now();
  return Math.max(0, end - c.start - (c.off || 0));
}
function curMinute(m) {
  const c = chronoOf(m), cfg = mtCfg(m);
  const before = c.half === 2 ? (cfg.min ? cfg.min * 60000 : c.h1 || 0) : 0;
  return Math.floor((before + elapsed(m)) / 60000) + 1;
}
const fmtClock = ms => { const s = Math.floor(ms / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const VS = (sz, cls) => '<span class="vs' + (cls ? ' ' + cls : '') + '" style="width:' + sz + 'px;height:' + sz + 'px;font-size:' + Math.round(sz * .36) + 'px">VS</span>';
function clubBadge(sz) {
  const S = curSeason() || {}, logo = imgData(S.logo);
  return logo ? '<img src="' + logo + '" alt="" style="width:' + sz + 'px;height:' + sz + 'px;object-fit:contain;flex:none">' : '<span class="vs" style="width:' + sz + 'px;height:' + sz + 'px;background:var(--c1);color:var(--on1);font-size:' + Math.round(sz * .3) + 'px">' + esc(initials(S.abrev)) + '</span>';
}
function scoreBlock(m) {
  const S = curSeason() || {}, s = score(m);
  return '<div class="score"><div class="side">' + clubBadge(46) + '<span>' + esc(S.abrev || 'NOUS') + '</span></div>' +
    '<div class="num">' + s.p + '<i>–</i>' + s.c + '</div><div class="side">' + VS(44) + '<span>' + esc(advAbbr(m.adversaire)) + '</span></div></div>';
}
function advAbbr(n) { const w = String(n || '').trim().split(/\s+/); if (w.length === 1) return w[0].slice(0, 6).toUpperCase(); return initials(n); }
function clockLine(m) {
  const c = chronoOf(m), cfg = mtCfg(m), el = elapsed(m), over = cfg.min && el >= cfg.min * 60000;
  const per = cfg.n === 1 ? 'Match' : c.half === 2 ? '2e mi-temps' : '1re mi-temps';
  if (c.mt) return '<div class="clock"><span class="cd" style="font-size:26px;color:#FFC46B">MI-TEMPS</span><span class="mu">' + fmtClock(c.h1 || 0) + ' jouées</span></div>';
  return '<div class="clock"><span class="dot' + (c.paused ? '' : ' pulse') + '" style="background:' + (c.paused ? '#FFC46B' : 'var(--win)') + '"></span><span class="cd" id="clock" style="font-size:26px' + (over ? ';color:#FFA24D' : '') + '">' + fmtClock(el) + '</span>' +
    (cfg.min ? '<span class="mu">/ ' + fmtClock(cfg.min * 60000) + '</span>' : '') + '<span class="mu">· ' + per + (c.paused ? ' · pause' : '') + '</span>' +
    '<button type="button" class="ib" style="background:var(--s2);width:40px;height:40px;color:var(--tx)" data-a="lPause" aria-label="' + (c.paused ? 'Reprendre' : 'Pause') + '">' + (c.paused ? ICON.play : ICON.pause) + '</button></div>';
}
let LIVE_HIST = { mid: '', u: [], r: [] };
function liveHist(mid) { if (LIVE_HIST.mid !== mid) LIVE_HIST = { mid, u: [], r: [] }; return LIVE_HIST; }
function livePush(mid, item) { const H = liveHist(mid); H.u.push(item); if (H.u.length > 40) H.u.shift(); H.r.length = 0; }
function liveRemapId(mid, oldId, newId) {
  const H = liveHist(mid);
  [H.u, H.r].forEach(arr => arr.forEach(it => {
    if (it.before && it.before.id === oldId) it.before.id = newId;
    if (it.after && it.after.id === oldId) it.after.id = newId;
  }));
}
SCREENS.live = p => {
  const m = DB.Matchs[p.mid]; if (!m) return SCREENS.home({});
  const e = DB.Rencontres[m.rencontre] || {}, S = curSeason() || {};
  const done = isDone(m), c = chronoOf(m), cfg = mtCfg(m), over = cfg.min && elapsed(m) >= cfg.min * 60000;
  const gs = goalsOf(m.id), H = liveHist(m.id);
  const fmt = m.format || e.format || '';
  let h = topBar(TYPE_LBL[e.type] + ' · vs ' + (m.adversaire || ''), [m.phase, matchCatLbl(matchCatOf(m)), fmt ? 'à ' + fmt : '', e.duree].filter(Boolean).join(' · '), { back: true });
  h += '<div class="main">';
  const liveH2h = h2hBannerHtml(m.adversaire, m.id);
  if (liveH2h) h += liveH2h;
  h += '<div class="card" style="align-items:center;padding:16px">' + scoreBlock(m);
  h += done ? '<p class="mu" style="font-weight:700">Match terminé · correction des buts</p>' : clockLine(m);
  if (gs.length) h += '<canvas class="mom-cv" data-mid="' + m.id + '" data-compact="1" style="width:100%;margin-top:4px" aria-label="Momentum du match"></canvas>';
  h += '</div>';
  h += '<div class="row" style="gap:12px;align-items:stretch">' +
    '<button type="button" class="goal" data-a="lGoal" data-camp="nous" style="background:var(--c1);color:var(--on1);border:3px solid var(--c2)"><b>BUT</b><span class="gl">' + clubBadge(30) + '<span>' + esc(S.abrev || S.club || 'Nous') + '</span></span></button>' +
    '<button type="button" class="goal" data-a="lGoal" data-camp="eux" style="background:#C62828;color:#FFFFFF;border:3px solid #FF8A80"><b>BUT</b><span class="gl">' + VS(30, 'inv') + '<span>' + esc(m.adversaire || 'Adversaire') + '</span></span></button></div>';
  h += '<div class="hbar"><button type="button" data-a="lUndo"' + (H.u.length || gs.length ? '' : ' disabled') + '>' + ICON.undo + 'Annuler</button><button type="button" data-a="lRedo"' + (H.r.length ? '' : ' disabled') + '>' + ICON.redo + 'Rétablir</button></div>';
  if (!done) {
    const mc = m.compo || { joueurs: [], places: {} }, plN = Object.values(mc.places || {}).filter(Boolean).length;
    const bnN = Math.max(0, (mc.joueurs || []).filter(player).length - plN), gkId = (mc.places || {})[0];
    const fId = formationOf(m);
    h += '<div class="card lc-bar"><div class="row" style="justify-content:space-between;font-size:13px"><span>🧤 Gardien : <b>' + esc(gkId ? pname(gkId) : 'Non défini') + '</b> · <b style="color:var(--c2)">' + esc(fId) + '</b></span><span class="mu">' + plN + ' terrain · ' + bnN + ' banc</span></div>' +
      '<div class="row" style="gap:8px"><button type="button" class="btn2" style="flex:1.4;min-height:42px;font-size:14px" data-a="liveCompoOpen">🔄 Compo &amp; schéma</button>' +
      '<button type="button" class="btn2" style="flex:1;min-height:42px;font-size:14px" data-a="liveGkQuick">🧤 Changer GB</button></div></div>';
  }
  if (!done && cfg.n === 2 && c.half === 1 && !c.mt) h += '<button type="button" class="' + (over ? 'btn' : 'btn2') + '" data-a="lHalf">Siffler la mi-temps</button>';
  if (!done && c.mt) h += '<button type="button" class="btn" data-a="l2nd">' + ICON.play + 'Coup d\'envoi de la 2e mi-temps</button>';
  h += '<div class="card" style="gap:0"><p class="lbl" style="padding-bottom:8px">Fil du match · toucher un but pour le corriger</p>';
  let a = 0, b = 0; const lines = gs.map(g => { g.camp === 'eux' ? b++ : a++; return { g, sc: a + '-' + b }; }).reverse();
  lines.forEach(x => {
    const g = x.g;
    const t = g.camp === 'eux' ? '<span style="font-weight:700;color:#FF8A80">' + IC_BALL + ' But ' + esc(m.adversaire) + '</span>' : '<span style="font-weight:700">' + IC_BALL + ' But ' + esc(S.abrev || '') + ' · ' + esc(goalWho(g)) + '</span><p class="mu">' + (g.passeur ? IC_BOOT + ' passe décisive de ' + esc(pname(g.passeur)) : g.special === 'csc' ? 'contre son camp' : 'sans passe') + '</p>';
    h += '<button type="button" class="ev" data-a="lEdit" data-id="' + g.id + '"><span class="min">' + num(g.minute) + '\'</span><div style="flex:1">' + t + '</div><span class="cd">' + x.sc + '</span></button>';
  });
  h += '<div class="ev" style="cursor:default"><span class="min">0\'</span><span class="mu">Coup d\'envoi</span></div></div>';
  h += '<div class="row"><button type="button" class="btn2" data-a="go" data-s="compo" data-p=\'{"mid":"' + m.id + '"}\'>Composition</button>' + (!done ? '<button type="button" class="btn2" data-a="openLiveScore" data-id="' + m.id + '">👁️ Score en direct</button>' : '') + '<button type="button" class="btn2" style="flex:none;width:auto" data-a="editMatch" aria-label="Modifier le match">' + ICON.edit + '</button></div>';
  const lastHalf = cfg.n === 1 || c.half === 2;
  const tabCur = tabNormalize(m.tab, tabDefaultN(m));
  h += '<button type="button" class="btn2" data-a="lTab" style="border-color:rgba(var(--c2-rgb),.45)">' + (tabCur ? '🎯 Tirs au but · ' + tabCur.nous + '–' + tabCur.eux : '🎯 Tirs au but (égalité)') + '</button>';
  h += done ? '<button type="button" class="btn" data-a="lDone">Enregistrer</button>' : '<button type="button" class="' + (over && lastHalf ? 'btn' : 'btn2 danger') + '" data-a="lFinish">Fin du match</button>';
  h += '</div>';
  return { html: h, after: () => {
    if (done || c.paused || c.mt) return;
    let wasOver = over;
    LIVE_T = setInterval(() => {
      const mm = DB.Matchs[p.mid] || m, el = elapsed(mm), k = $('#clock'); if (k) k.textContent = fmtClock(el);
      if (!wasOver && cfg.min && el >= cfg.min * 60000) { wasOver = true; try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {} refresh(); }
    }, 1000);
  } };
};
function goalWho(g) { return g.special === 'inconnu' ? 'buteur inconnu' : g.special === 'csc' ? 'contre son camp adverse' : pname(g.buteur); }
function saveChrono(m, c) { commit([put('Matchs', { id: m.id, chrono: c })]); render(); }
ACT.liveCompoOpen = () => {
  const m = DB.Matchs[cur().p.mid]; if (!m) return;
  LIVE_DRAFT = { mid: m.id, compo: compoOf(m) }; CSEL = null;
  go('compo', { mid: m.id });
};
ACT.liveGkQuick = () => {
  const m = DB.Matchs[cur().p.mid]; if (!m) return;
  const c = compoOf(m), curGk = c.places[0] || '', ps = matchPlayers(m);
  const big = id => '<button type="button" class="pb big' + (id === curGk ? ' on' : '') + '" data-a="liveGkSet" data-id="' + esc(id) + '"><i>' + esc((player(id) || {}).numero || '🧤') + '</i><span>' + esc(pname(id)) + (id === curGk ? ' · actuel' : '') + '</span></button>';
  openSheet('<h2>🧤 Qui passe gardien ?</h2><p class="mu">Minute actuelle : ' + curMinute(m) + '\' · L\'ancien gardien échange automatiquement de poste (ou passe sur le banc).</p>' +
    '<div class="pgrid big">' + ps.map(big).join('') + '</div><button type="button" class="btn2" data-a="sheetClose">Annuler</button>');
};
ACT.liveGkSet = (el, d) => {
  const m = DB.Matchs[cur().p.mid]; if (!m) return;
  const nextGk = d.id, c = compoOf(m), prevGk = c.places[0] || '';
  if (!nextGk || nextGk === prevGk) { closeSheet(); return; }
  const oldSlot = Object.keys(c.places).find(k => c.places[k] === nextGk);
  c.places[0] = nextGk;
  if (oldSlot != null && prevGk) c.places[oldSlot] = prevGk;
  if (!c.joueurs.includes(nextGk)) c.joueurs.push(nextGk);
  closeSheet();
  commitLiveCompoChange(m, c);
  toast('🧤 Nouveau gardien : ' + pname(nextGk) + ' (' + curMinute(m) + '\')');
  render();
};
ACT.lPause = () => {
  const m = DB.Matchs[cur().p.mid], c = chronoOf(m); if (!c.start) c.start = Date.now();
  if (c.paused) { c.off = (c.off || 0) + (Date.now() - c.paused); c.paused = null; } else c.paused = Date.now();
  saveChrono(m, c);
};
ACT.lHalf = () => { const m = DB.Matchs[cur().p.mid], c = chronoOf(m); c.h1 = elapsed(m); c.mt = true; c.paused = c.paused || Date.now(); saveChrono(m, c); toast('Mi-temps'); if (typeof fxHalf === 'function') fxHalf(DB.Matchs[m.id] || m); };
ACT.l2nd = () => { const m = DB.Matchs[cur().p.mid], c = chronoOf(m); Object.assign(c, { half: 2, mt: false, start: Date.now(), off: 0, paused: null }); saveChrono(m, c); if (typeof fx2nd === 'function') fx2nd(DB.Matchs[m.id] || m); };

/* saisie d'un but en deux fenêtres : d'abord le buteur, puis le passeur (validation au toucher) */
let GS = null;
ACT.lGoal = (el, d) => {
  const m = DB.Matchs[cur().p.mid], live = !isDone(m), minute = live ? curMinute(m) : 1;
  if (d.camp === 'eux') {
    const g = { id: uid('B'), match: m.id, camp: 'eux', minute, buteur: '', passeur: '', special: '', creeLe: nowIso() };
    commit([put('Buts', g)]); syncScore(m.id);
    livePush(m.id, { type: 'add', after: Object.assign({}, g) });
    render();
    try { navigator.vibrate && navigator.vibrate(80); } catch (e) {}
    if (live && typeof fxGoal === 'function') { const sc = score(DB.Matchs[m.id] || m); fxGoal(DB.Matchs[m.id] || m, g, sc.p, sc.c); }
    toast('But ' + (m.adversaire || 'adverse') + ' · ' + minute + '\'', 'Annuler', () => ACT.lUndo());
    return;
  }
  GS = { mid: m.id, camp: 'nous', minute, buteur: '', passeur: '', special: '', step: 'but' };
  goalSheet();
};
ACT.lEdit = (el, d) => {
  const g = DB.Buts[d.id]; if (!g) return;
  GS = { mid: g.match, gid: g.id, camp: g.camp, minute: num(g.minute), buteur: g.buteur || '', passeur: g.passeur || '', special: g.special || '', step: 'but' };
  goalSheet();
};
function matchPlayers(m) {
  const c = m.compo || {}, F = slotsOf(m);
  const placed = F.map((s, i) => (c.places || {})[i]).filter(Boolean);
  const all = placed.concat((c.joueurs || []).filter(x => !placed.includes(x))).filter(x => player(x));
  return all.length ? all : roster().map(p => p.id);
}
function goalSheet() {
  const m = DB.Matchs[GS.mid], S = curSeason() || {};
  const minStep = '<div class="stepper"><button type="button" data-a="gsMin" data-id="-1" aria-label="Minute moins">−</button><b>' + GS.minute + '\'</b><button type="button" data-a="gsMin" data-id="1" aria-label="Minute plus">+</button></div>';
  const big = (act, id, lbl, sub, cls) => '<button type="button" class="pb big' + (cls ? ' ' + cls : '') + '" data-a="' + act + '" data-id="' + id + '">' + (sub ? '<i>' + esc(sub) + '</i>' : '') + '<span>' + esc(lbl) + '</span></button>';
  let h;
  if (GS.camp === 'eux') {
    h = '<div class="row"><h2 style="flex:1;color:#FF8A80">But ' + esc(m.adversaire) + '</h2>' + minStep + '</div>' +
      '<div class="row"><button type="button" class="btn2 danger" data-a="gsDel">' + ICON.trash + 'Supprimer</button><button type="button" class="btn" data-a="gsSave">OK</button></div>';
  } else if (GS.step === 'but') {
    const ps = matchPlayers(m);
    h = '<div class="row"><div style="flex:1"><p class="lbl">Étape 1 sur 2</p><h2 style="color:var(--c2)">' + (GS.gid ? 'Qui a marqué ?' : 'BUT ' + esc(S.abrev || '') + ' ! Qui a marqué ?') + '</h2></div>' + minStep + '</div>' +
      '<div class="pgrid big">' + ps.map(x => big('gsBut', x, pname(x), (player(x) || {}).numero, GS.buteur === x && !GS.special ? 'on' : '')).join('') +
      big('gsBut', '_inconnu', 'Je ne sais pas', '', 'alt') + big('gsBut', '_csc', 'Contre son camp adverse', '', 'csc') + '</div>' +
      '<div class="row">' + (GS.gid ? '<button type="button" class="btn2 danger" data-a="gsDel" style="flex:none;width:auto" aria-label="Supprimer le but">' + ICON.trash + '</button>' : '') + '<button type="button" class="btn2" data-a="gsCancel">' + (GS.gid ? 'Fermer' : 'Annuler le but') + '</button></div>';
  } else {
    const ps = matchPlayers(m).filter(x => x !== GS.buteur);
    h = '<div class="row"><div style="flex:1"><p class="lbl">Étape 2 sur 2 · but de ' + esc(goalWho(GS)) + ' · ' + GS.minute + '\'</p><h2>Passe décisive ?</h2></div></div>' +
      '<div class="pgrid big">' + big('gsPass', '_none', 'Pas de passe', '', 'alt span2' + (!GS.passeur && GS.gid ? ' on' : '')) + ps.map(x => big('gsPass', x, pname(x), (player(x) || {}).numero, GS.passeur === x ? 'on' : '')).join('') + '</div>' +
      '<div class="row"><button type="button" class="btn2" data-a="gsRedo">' + ICON.back + 'Refaire le buteur</button><button type="button" class="btn2" data-a="gsCancel">' + (GS.gid ? 'Fermer' : 'Annuler le but') + '</button></div>';
  }
  openSheet(h);
}
ACT.gsMin = (el, d) => { GS.minute = Math.max(1, Math.min(150, GS.minute + +d.id)); goalSheet(); };
ACT.gsBut = (el, d) => {
  if (d.id === '_inconnu' || d.id === '_csc') { GS.special = d.id.slice(1); GS.buteur = ''; }
  else { GS.special = ''; GS.buteur = d.id; if (GS.passeur === d.id) GS.passeur = ''; }
  if (GS.special === 'csc') { GS.passeur = ''; return saveGoal(); }
  GS.step = 'passe'; goalSheet();
};
ACT.gsPass = (el, d) => { GS.passeur = d.id === '_none' ? '' : d.id; saveGoal(); };
ACT.gsRedo = () => { GS.step = 'but'; goalSheet(); };
ACT.gsCancel = () => { GS = null; closeSheet(); };
ACT.gsSave = () => saveGoal();
ACT.gsDel = () => {
  const mid = GS.mid, before = DB.Buts[GS.gid] ? Object.assign({}, DB.Buts[GS.gid]) : null;
  commit([del('Buts', GS.gid)]); syncScore(mid);
  if (before) livePush(mid, { type: 'del', before });
  GS = null; closeSheet(); toast('But supprimé');
};
function saveGoal() {
  const before = GS.gid && DB.Buts[GS.gid] ? Object.assign({}, DB.Buts[GS.gid]) : null;
  const g = { id: GS.gid || uid('B'), match: GS.mid, camp: GS.camp, minute: GS.minute, buteur: GS.camp === 'nous' ? GS.buteur : '', passeur: GS.camp === 'nous' ? GS.passeur : '', special: GS.camp === 'nous' ? GS.special : '' };
  if (!GS.gid) g.creeLe = nowIso();
  else if (before && before.creeLe) g.creeLe = before.creeLe;
  const isNew = !GS.gid, mid = GS.mid, mm = DB.Matchs[mid], live = mm && !isDone(mm);
  commit([put('Buts', g)]); syncScore(mid);
  livePush(mid, isNew ? { type: 'add', after: Object.assign({}, g) } : { type: 'edit', before, after: Object.assign({}, g) });
  GS = null; closeSheet();
  if (isNew) {
    try { navigator.vibrate && navigator.vibrate([60, 40, 120]); } catch (e) {}
    if (live && typeof fxGoal === 'function') { const sc = score(DB.Matchs[mid] || mm); fxGoal(DB.Matchs[mid] || mm, g, sc.p, sc.c); }
    toast('BUT ! ' + goalWho(g) + (g.passeur ? ' (passe de ' + pname(g.passeur) + ')' : ''), 'Annuler', () => ACT.lUndo());
  } else toast('But corrigé');
}
function syncScore(mid) { const m = DB.Matchs[mid]; if (!m) return; const s = score(m); commit([put('Matchs', { id: mid, butsPour: s.p, butsContre: s.c })]); }
ACT.lUndo = () => {
  const mid = cur().p.mid, H = liveHist(mid), mm = DB.Matchs[mid], live = mm && !isDone(mm);
  if (H.u.length) {
    const it = H.u.pop();
    if (it.type === 'add') {
      commit([del('Buts', it.after.id)]); syncScore(mid);
      H.r.push(it); toast('But annulé');
      if (live && typeof fxVar === 'function') fxVar(mm, it.after);
    } else if (it.type === 'del') {
      const oldId = it.before.id, fresh = Object.assign({}, it.before, { id: uid('B') });
      liveRemapId(mid, oldId, fresh.id); it.before.id = fresh.id;
      commit([put('Buts', fresh)]); syncScore(mid);
      H.r.push(it); toast('Suppression annulée');
    } else if (it.type === 'edit' && it.before) {
      commit([put('Buts', it.before)]); syncScore(mid);
      H.r.push(it); toast('Modification annulée');
    }
    render(); return;
  }
  /* secours si des buts existaient avant l'ouverture de l'écran */
  const gs = goalsOf(mid).sort((a, b) => String(a.creeLe).localeCompare(String(b.creeLe)));
  const g = gs[gs.length - 1]; if (!g) return;
  const before = Object.assign({}, g);
  commit([del('Buts', g.id)]); syncScore(mid);
  H.r.push({ type: 'add', after: before });
  if (live && typeof fxVar === 'function') fxVar(mm, before);
  toast('But annulé'); render();
};
ACT.lRedo = () => {
  const mid = cur().p.mid, H = liveHist(mid);
  if (!H.r.length) return;
  const it = H.r.pop();
  if (it.type === 'add') {
    const oldId = it.after.id, fresh = Object.assign({}, it.after, { id: uid('B') });
    liveRemapId(mid, oldId, fresh.id); it.after.id = fresh.id;
    commit([put('Buts', fresh)]); syncScore(mid);
    H.u.push(it); toast('But rétabli');
  } else if (it.type === 'del') {
    commit([del('Buts', it.before.id)]); syncScore(mid);
    H.u.push(it); toast('Suppression rétablie');
  } else if (it.type === 'edit' && it.after) {
    commit([put('Buts', it.after)]); syncScore(mid);
    H.u.push(it); toast('Modification rétablie');
  }
  render();
};
function finishFields(m, tab) {
  const s = score(m), c = chronoOf(m);
  if (c.start && !c.end) c.end = c.paused || Date.now();
  return { id: m.id, statut: 'termine', chrono: c, butsPour: s.p, butsContre: s.c, tab: tab || m.tab || null };
}
ACT.lTab = () => {
  const m = DB.Matchs[cur().p.mid]; if (!m) return;
  go('tab', { mid: m.id, finish: false });
};
ACT.lFinish = async () => {
  const m = DB.Matchs[cur().p.mid], e = DB.Rencontres[m.rencontre] || {}, s = score(m);
  if (s.p === s.c && !tabNormalize(m.tab)) {
    if (e.type === 'tournoi' && truthy(e.tab) && isKO(phaseBase(m.phase))) {
      go('tab', { mid: m.id, finish: true });
      return;
    }
    return tiedChoiceSheet(m);
  }
  const T = tabNormalize(m.tab);
  const sub = T ? 'Score : ' + s.p + ' – ' + s.c + ' (TAB ' + T.nous + ' – ' + T.eux + ')' : 'Score final : ' + s.p + ' – ' + s.c;
  if (!await confirmBox('Fin du match ?', sub, 'Terminer')) { render(); return; }
  endMatch(m, T || null);
};
function tiedChoiceSheet(m) {
  const s = score(m);
  openSheet('<h2>Égalité (' + s.p + ' – ' + s.c + ')</h2><p class="mu">Ce match est à égalité. Souhaites-tu le départager aux tirs au but ou enregistrer un match nul ?</p>' +
    '<div class="col" style="gap:8px;margin-top:8px">' +
    '<button type="button" class="btn" id="tcTab">🎯 Lancer les tirs au but</button>' +
    '<button type="button" class="btn2" id="tcDraw">Terminer en match nul</button>' +
    '<button type="button" class="btn2" data-a="sheetClose">Annuler</button></div>');
  $('#tcTab').onclick = () => { $('#sheet').hidden = true; go('tab', { mid: m.id, finish: true }); };
  $('#tcDraw').onclick = () => { $('#sheet').hidden = true; endMatch(m, null); };
}

/* ---------- V6.6 : Écran interactif « Tirs au but » (TAB) ---------- */
let TAB_PICK = '';
let TAB_GK = '';
SCREENS.tab = p => {
  const m = DB.Matchs[p.mid]; if (!m) return SCREENS.home({});
  const e = DB.Rencontres[m.rencontre] || {}, S = curSeason() || {};
  const defN = tabDefaultN(m);
  const raw = tabNormalize(m.tab, defN);
  const T = tabStatsOf(raw || { nous: 0, eux: 0, n: p.n || defN, first: p.first || 'nous', tirs: [] }, defN);
  const started = !!raw;
  const finishMode = !!p.finish;
  const ps = matchPlayers(m);
  const allSquad = ps.length ? ps : roster(e.saison || reg('saison'));
  const usedIds = new Set(T.us.map(x => x.tireur).filter(Boolean));
  const availIds = allSquad.filter(x => !usedIds.has(x.id));
  const orderedShooters = [...availIds, ...allSquad.filter(x => usedIds.has(x.id))];

  let h = topBar('🎯 Tirs au but', 'vs ' + (m.adversaire || '?') + ' · ' + (score(m).p + '–' + score(m).c), { back: true });
  h += '<div class="main">';

  /* Scoreboard TAB + indicateurs de rondes */
  const rounds = Math.max(T.n, T.us.length, T.op.length);
  const dot = x => x ? (x.ok ? '<i class="tab-dot ok">✓</i>' : '<i class="tab-dot ko">✕</i>') : '<i class="tab-dot">·</i>';
  h += '<div class="card tab-hero">' +
    '<div class="tab-score-row"><div><small>' + esc(S.abrev || 'NOUS') + '</small><b>' + T.nous + '</b></div>' +
    '<span class="tab-sep">–</span>' +
    '<div><small>' + esc(advAbbr(m.adversaire)) + '</small><b>' + T.eux + '</b></div></div>' +
    '<div class="tab-dots-grid" style="margin-top:8px">' +
    '<div class="tab-dots-row"><span class="tab-side">' + esc(S.abrev || 'NOUS') + '</span><span class="tab-dots">' + Array.from({ length: rounds }, (_, i) => dot(T.us[i])).join('') + '</span></div>' +
    '<div class="tab-dots-row"><span class="tab-side">' + esc(advAbbr(m.adversaire)) + '</span><span class="tab-dots">' + Array.from({ length: rounds }, (_, i) => dot(T.op[i])).join('') + '</span></div>' +
    '</div>' +
    (T.suddenDeath ? '<div class="tab-pill-sd">⚡ Mort subite</div>' : '') +
    (T.clinch ? '<div class="tab-pill-end ' + (T.clinch === 'V' ? 'win' : 'loss') + '">' + (T.clinch === 'V' ? '🏆 Victoire ' + esc(S.abrev || 'NOUS') + ' !' : 'Fin de séance : défaite') + '</div>' : '') +
    '</div>';

  /* Étape 1 : paramétrage avant le 1er tir */
  if (!started || p.cfg) {
    const selN = num(p.n || (raw && raw.n) || defN);
    const selFirst = p.first || (raw && raw.first) || 'nous';
    h += '<div class="card" style="gap:10px">' +
      '<p class="lbl" style="margin:0">Nombre de tireurs prévus</p>' +
      '<div class="seg">' + [3, 4, 5].map(k => '<button type="button" class="' + (selN === k ? 'on' : '') + '" data-a="tabSetN" data-n="' + k + '">' + k + ' tireurs</button>').join('') + '</div>' +
      '<p class="lbl" style="margin:6px 0 0">Qui tire en premier ?</p>' +
      '<div class="seg"><button type="button" class="' + (selFirst === 'nous' ? 'on' : '') + '" data-a="tabSetFirst" data-f="nous">' + esc(S.abrev || 'Nous') + '</button><button type="button" class="' + (selFirst === 'eux' ? 'on' : '') + '" data-a="tabSetFirst" data-f="eux">' + esc(advAbbr(m.adversaire)) + '</button></div>' +
      '<button type="button" class="btn" data-a="tabStart">▶️ ' + (started ? 'Enregistrer les réglages' : 'Démarrer la séance') + '</button>' +
      '</div>';
    if (started) h += '<button type="button" class="btn2 danger" data-a="tabClear">Supprimer cette séance</button>';
  } else {
    /* Saisie du tir en cours */
    if (!T.clinch) {
      if (T.nextCamp === 'nous') {
        const picked = TAB_PICK && allSquad.some(x => x.id === TAB_PICK) ? TAB_PICK : '';
        h += '<div class="card" style="gap:10px">' +
          '<div class="lbl-row"><p class="lbl" style="margin:0">🎯 Tir #' + T.nextRound + ' · ' + esc(S.abrev || 'NOUS') + '</p><span class="mu" style="font-size:12px">' + (picked ? 'Tireur : <b>' + esc(pname(picked)) + '</b>' : 'Choisir le tireur') + '</span></div>' +
          '<div class="tab-shooters">' + orderedShooters.map(pl => {
            const isUsed = usedIds.has(pl.id), isSel = picked === pl.id;
            return '<button type="button" class="tab-shooter' + (isSel ? ' on' : '') + (isUsed ? ' used' : '') + '" data-a="tabPick" data-id="' + pl.id + '">' +
              (pl.numero ? '<span class="num">' + esc(pl.numero) + '</span>' : '') + esc(pl.nom) + '</button>';
          }).join('') + '</div>' +
          '<div class="row" style="gap:10px">' +
          '<button type="button" class="btn" style="background:var(--win);color:#fff" data-a="tabShot" data-camp="nous" data-ok="1">⚽ BUT</button>' +
          '<button type="button" class="btn" style="background:var(--loss);color:#fff" data-a="tabShot" data-camp="nous" data-ok="0">🧤 ARRÊT / RATÉ</button>' +
          '</div></div>';
      } else {
        const defaultGk = (m.compo && m.compo.places && m.compo.places[0]) || '';
        const gkSel = (TAB_GK && allSquad.some(x => x.id === TAB_GK)) ? TAB_GK : defaultGk;
        h += '<div class="card" style="gap:10px">' +
          '<div class="lbl-row"><p class="lbl" style="margin:0">🎯 Tir #' + T.nextRound + ' · ' + esc(m.adversaire || 'Adversaire') + '</p><span class="mu" style="font-size:12px">' + (gkSel ? '🧤 <b>' + esc(pname(gkSel)) + '</b>' : 'Gardien') + '</span></div>' +
          '<div class="tab-shooters">' + allSquad.map(pl => {
            const isSel = gkSel === pl.id;
            return '<button type="button" class="tab-shooter' + (isSel ? ' on' : '') + '" data-a="tabPickGk" data-id="' + pl.id + '">' +
              (pl.numero ? '<span class="num">' + esc(pl.numero) + '</span>' : '') + esc(pl.nom) + '</button>';
          }).join('') + '</div>' +
          '<div class="row" style="gap:10px">' +
          '<button type="button" class="btn" style="background:var(--loss);color:#fff" data-a="tabShot" data-camp="eux" data-ok="1">⚽ BUT ADVERSE</button>' +
          '<button type="button" class="btn" style="background:var(--win);color:#fff" data-a="tabShot" data-camp="eux" data-ok="0">🧤 ARRÊTÉ !</button>' +
          '</div></div>';
      }
    }

    /* Historique des tirs */
    if (T.tirs.length) {
      h += '<div class="card" style="gap:6px"><p class="lbl" style="margin:0">Déroulé de la séance</p>' +
        T.tirs.slice().reverse().map((x, idx) => {
          const isUs = x.camp === 'nous';
          const who = isUs ? (x.tireur ? pname(x.tireur) : (S.abrev || 'Nous')) : (m.adversaire || 'Adversaire');
          return '<div class="tab-log-row"><span><b>#' + x.r + '</b> · ' + esc(who) + '</span><b class="' + (x.ok ? (isUs ? 'win' : 'loss') : (isUs ? 'loss' : 'win')) + '">' + (x.ok ? '⚽ But' : '🧤 Arrêt') + '</b></div>';
        }).join('') + '</div>';
    }

    /* Contrôles */
    h += '<div class="row" style="gap:8px">' +
      '<button type="button" class="btn2" data-a="tabUndo"' + (T.tirs.length ? '' : ' disabled') + '>↩ Annuler dernier tir</button>' +
      '<button type="button" class="btn2" style="flex:none;width:auto" data-a="tabCfg" aria-label="Réglages">⚙️</button></div>';

    if (T.clinch || finishMode) {
      h += '<button type="button" class="btn" data-a="tabFinish">🏁 Terminer le match (' + (T.nous > T.eux ? 'Victoire' : T.nous < T.eux ? 'Défaite' : 'Nul') + ')</button>';
    } else {
      h += '<div class="row" style="gap:8px"><button type="button" class="btn2" data-a="back">Garder &amp; retour</button><button type="button" class="btn2 danger" data-a="tabFinish">Clôturer le match</button></div>';
    }
  }
  h += '</div>';
  return { html: h };
};
ACT.tabSetN = (el, d) => { cur().p.n = +d.n; render(); };
ACT.tabSetFirst = (el, d) => { cur().p.first = d.f; render(); };
ACT.tabStart = () => {
  const p = cur().p, m = DB.Matchs[p.mid]; if (!m) return;
  const raw = tabNormalize(m.tab, tabDefaultN(m));
  const next = {
    nous: raw ? raw.nous : 0,
    eux: raw ? raw.eux : 0,
    n: num(p.n || (raw && raw.n) || tabDefaultN(m)),
    first: p.first || (raw && raw.first) || 'nous',
    tirs: raw ? raw.tirs : []
  };
  commit([put('Matchs', { id: m.id, tab: next })]);
  p.cfg = false; TAB_PICK = ''; render();
};
ACT.tabCfg = () => { cur().p.cfg = true; render(); };
ACT.tabPick = (el, d) => { TAB_PICK = TAB_PICK === d.id ? '' : d.id; render(); };
ACT.tabPickGk = (el, d) => { TAB_GK = d.id; render(); };
ACT.tabShot = (el, d) => {
  const m = DB.Matchs[cur().p.mid]; if (!m) return;
  const T = tabStatsOf(m.tab, tabDefaultN(m));
  const camp = d.camp === 'eux' ? 'eux' : 'nous';
  const ok = d.ok === '1';
  if (camp === 'nous' && !TAB_PICK && matchPlayers(m).length) {
    toast('Choisis d\'abord le tireur'); return;
  }
  const defaultGk = (m.compo && m.compo.places && m.compo.places[0]) || '';
  const gkId = camp === 'eux' ? (TAB_GK || defaultGk) : '';
  const shot = { camp, tireur: camp === 'nous' ? TAB_PICK : '', gardien: gkId, ok, r: T.nextRound };
  const tirs = [...T.tirs, shot];
  const nous = tirs.filter(x => x.camp === 'nous' && x.ok).length;
  const eux = tirs.filter(x => x.camp === 'eux' && x.ok).length;
  commit([put('Matchs', { id: m.id, tab: { nous, eux, n: T.n, first: T.first, tirs } })]);
  if (camp === 'nous') TAB_PICK = '';
  render();
};
ACT.tabUndo = () => {
  const m = DB.Matchs[cur().p.mid]; if (!m) return;
  const T = tabNormalize(m.tab, tabDefaultN(m)); if (!T || !T.tirs.length) return;
  const tirs = T.tirs.slice(0, -1);
  const nous = tirs.filter(x => x.camp === 'nous' && x.ok).length;
  const eux = tirs.filter(x => x.camp === 'eux' && x.ok).length;
  commit([put('Matchs', { id: m.id, tab: { nous, eux, n: T.n, first: T.first, tirs } })]);
  render();
};
ACT.tabClear = async () => {
  const m = DB.Matchs[cur().p.mid]; if (!m) return;
  if (!await confirmBox('Supprimer la séance ?', 'Les tirs au but de ce match seront effacés.', 'Supprimer', true)) return;
  commit([put('Matchs', { id: m.id, tab: null })]);
  back();
};
ACT.tabFinish = () => {
  const m = DB.Matchs[cur().p.mid]; if (!m) return;
  const T = tabNormalize(m.tab, tabDefaultN(m));
  endMatch(m, T || null);
};
function tabSheet(m) { go('tab', { mid: m.id, finish: true }); }
function endMatch(m, tab) {
  const e = DB.Rencontres[m.rencontre] || {};
  const ops = [put('Matchs', finishFields(m, tab))];
  if (e.type === 'amical') ops.push(put('Rencontres', { id: e.id, statut: 'termine' }));
  commit(ops);
  if (e.type === 'amical') go('match', { mid: m.id }, { replace: true });
  else backTo('event', { eid: e.id });
  if (typeof fxEnd === 'function') fxEnd(DB.Matchs[m.id] || m);
}
/* revient à l'écran précédent s'il s'agit déjà de celui-là, sinon le remplace */
function backTo(s, p) {
  const prev = NAV[NAV.length - 2];
  if (prev && prev.s === s && JSON.stringify(prev.p.eid) === JSON.stringify(p.eid)) back();
  else go(s, p, { replace: true });
}
ACT.lDone = () => back();

/* ---------- V4.4 : Écran spectateur « SCORE EN DIRECT » (SofaScore × FUT 5V5 + Mode Démo Admin) ---------- */
function lsAgeTxt() {
  if (!SYNC.last) return 'en direct';
  const s = Math.max(0, Math.round((Date.now() - SYNC.last) / 1000));
  return s < 5 ? 'à jour' : s < 60 ? 'màj il y a ' + s + ' s' : 'màj il y a ' + Math.round(s / 60) + ' min';
}
SCREENS.livescore = p => {
  const demo = !!p.demo && isAdmin();
  if (demo && typeof DEMO_LS !== 'undefined' && !DEMO_LS) resetDemoMatch();
  const D = demo ? DEMO_LS : null;
  const m = demo ? (D && D.m) : DB.Matchs[p.mid];
  if (!m) return SCREENS.home({});
  const e = demo ? D.e : (DB.Rencontres[m.rencontre] || {}), S = curSeason() || {};
  const gs = demo ? D.goals : goalsOf(m.id);
  const cfg = demo ? D.cfg : mtCfg(m);
  const c = chronoOf(m), done = m.statut === 'termine', el = elapsed(m);
  let sp = 0, sc = 0; gs.forEach(g => { if (g.camp === 'eux') sc++; else sp++; });
  const t = p.t || 'direct', fmt = m.format || e.format || 8;
  const hasDay = !demo && e.type !== 'amical';
  const fxOn = typeof liveFxOn === 'function' ? liveFxOn() : true;
  const wakeOn = !!LS_WAKE;
  const pop = typeof LS_SCORE_POP !== 'undefined' && LS_SCORE_POP === m.id;
  if (pop) LS_SCORE_POP = '';

  const topRight = '<div class="row" style="gap:6px;flex:none">' +
    (!demo ? '<button type="button" class="ib ls-ib" data-a="lsRefresh" aria-label="Actualiser le score">🔄</button>' : '') +
    '<button type="button" class="ib ls-ib' + (fxOn ? ' on' : '') + '" data-a="lsSound" aria-label="' + (fxOn ? 'Couper les sons' : 'Activer les sons') + '">' + (fxOn ? '🔊' : '🔇') + '</button>' +
    ('wakeLock' in navigator ? '<button type="button" class="ib ls-ib' + (wakeOn ? ' on' : '') + '" data-a="lsWake" aria-label="Garder l\'écran allumé">💡</button>' : '') +
    '</div>';
  const topTitle = demo ? '🧪 Démo · Score en direct' : (done ? '🏁 Score final' : 'Score en direct');
  const topSub = demo ? 'Simulation locale (0 écriture sur le Sheet)' : (evTitle(e) + ' · <span id="lsAge">' + lsAgeTxt() + '</span>');
  let h = '<header class="top"><button type="button" class="ib" data-a="back" aria-label="Retour">' + ICON.back + '</button>' +
    '<div class="grow"><h1>' + (!done && !demo ? '<span class="dot pulse" style="display:inline-block;margin-right:7px;vertical-align:middle"></span>' : '') + esc(topTitle) + '</h1><p class="sub">' + topSub + '</p></div>' + topRight + '</header>';
  h += '<div class="main">';

  /* Bandeau son iOS / Safari si non déverrouillé */
  if (fxOn && typeof FX_PRIMED !== 'undefined' && !FX_PRIMED) {
    h += '<button type="button" class="ls-audio-bar" data-a="lsAudioUnlock">🔊 Toucher ici pour activer les sons du direct (sifflet, buts, foule)</button>';
  }

  /* Barre Mode Démo (Admin uniquement) */
  if (demo) {
    const p1Nom = D.p1 ? pname(D.p1) : 'Joueur';
    h += '<div class="card ls-demo"><div class="ls-demo-head"><b>🧪 Console Mode Démo</b><div class="row" style="gap:6px">' +
      '<button type="button" class="chip' + (D.auto ? ' on' : '') + '" style="min-height:32px;font-size:12px" data-a="demoSim" data-k="auto">' + (D.auto ? '⏹ Arrêter' : '▶ Scénario auto') + '</button>' +
      '<button type="button" class="chip" style="min-height:32px;font-size:12px" data-a="demoSim" data-k="reset">↺ Reset</button></div></div>' +
      '<div class="ls-demo-grid">' +
      '<button type="button" data-a="demoSim" data-k="kickoff">🎺 Coup d\'envoi</button>' +
      '<button type="button" data-a="demoSim" data-k="goal_pass">⭐ But ' + esc(p1Nom) + ' + passe</button>' +
      '<button type="button" data-a="demoSim" data-k="goal_solo">⚽ But solo</button>' +
      '<button type="button" data-a="demoSim" data-k="goal_assist_kid">👟 Passe ' + esc(p1Nom) + '</button>' +
      '<button type="button" data-a="demoSim" data-k="goal_csc">🎯 CSC adverse</button>' +
      '<button type="button" data-a="demoSim" data-k="goal_opp">🔴 But adverse</button>' +
      '<button type="button" data-a="demoSim" data-k="gk">🧤 Changer GB</button>' +
      '<button type="button" data-a="demoSim" data-k="sub">🔄 Remplacement</button>' +
      '<button type="button" data-a="demoSim" data-k="var">📺 VAR (annuler)</button>' +
      '<button type="button" data-a="demoSim" data-k="half">⏸️ Mi-temps</button>' +
      '<button type="button" data-a="demoSim" data-k="second">▶️ 2e Mi-temps</button>' +
      '<button type="button" data-a="demoSim" data-k="end">🏁 Sifflet final</button>' +
      '</div></div>';
  }

  /* Scoreboard TV */
  const totalMin = cfg.min ? cfg.min * cfg.n : 30;
  const beforeMs = c.half === 2 ? (cfg.min ? cfg.min * 60000 : c.h1 || 0) : 0;
  const progPct = done ? 100 : Math.min(100, Math.round((beforeMs + el) / (totalMin * 60000) * 100));
  const tabTxt = m.tab && m.tab.nous != null ? ' · TAB ' + m.tab.nous + '–' + m.tab.eux : '';
  const per = livePeriodTxt(m, cfg, c);
  h += '<div class="ls-hero"><div class="ls-top"><span>' + esc([m.phase ? phLabel(m.phase) : TYPE_LBL[e.type], 'à ' + fmt, formationOf(m)].filter(Boolean).join(' · ')) + '</span>' +
    '<span class="ls-clk-pill">' + (done ? 'SCORE FINAL' + esc(tabTxt) : '<span id="lsClock">' + (c.mt ? 'MI-TEMPS' : fmtClock(el)) + '</span>' + (c.mt ? '' : ' · ' + esc(per))) + '</span></div>';
  h += '<div class="live-score-row"><div class="side">' + clubBadge(46) + '<span>' + esc(S.abrev || 'NOUS') + '</span></div>' +
    '<div class="sc' + (pop ? ' ls-pop' : '') + '">' + sp + ' – ' + sc + '</div>' +
    '<div class="side">' + VS(44) + '<span>' + esc(advAbbr(m.adversaire)) + '</span></div></div>';
  h += '<div class="ls-prog"><div class="ls-prog-bar"><i id="lsProg" style="width:' + progPct + '%"></i>' + (cfg.n === 2 ? '<span class="ls-prog-mt"></span>' : '') + '</div>' +
    '<div class="ls-prog-lbl"><span>0\'</span>' + (cfg.n === 2 ? '<span>MT ' + (cfg.min || Math.round(totalMin / 2)) + '\'</span>' : '') + '<span>' + totalMin + '\'</span></div></div>';

  /* Bandeau enfant suivi avec poste actuel en direct */
  const kid = suiviId(), kp = kid ? player(kid) : null;
  if (kp) {
    const kr = playerCurrentRole(m, kid);
    const kb = gs.filter(g => g.camp === 'nous' && g.buteur === kid && !g.special).length;
    const kpd = gs.filter(g => g.camp === 'nous' && g.passeur === kid).length;
    const kRole = kr.onPitch ? (kr.poste === 'GB' ? '🧤 Gardien' : posteLbl(kr.poste)) : (kr.bench ? 'Sur le banc' : '');
    h += '<div class="ls-kid"><span>⭐ ' + esc(kp.nom) + (kp.numero ? ' (n°' + esc(kp.numero) + ')' : '') + (kRole ? ' · ' + esc(kRole) : '') + '</span><span class="sci">' + IC_BALL + ' ' + kb + ' · ' + IC_BOOT + ' ' + kpd + '</span></div>';
  }
  h += '</div>';
  const lsH2h = !demo ? h2hBannerHtml(m.adversaire, m.id) : '';
  if (lsH2h) h += lsH2h;

  /* Si le match vient de se terminer : accès direct Highlights & Compte rendu */
  if (done && !demo) {
    h += '<div class="row" style="gap:8px">' +
      (typeof playMatchHighlights === 'function' ? '<button type="button" class="hl-cta" style="flex:1;font-size:15px" data-a="playMatchHl" data-id="' + m.id + '">🎬 Highlights</button>' : '') +
      '<button type="button" class="btn" style="flex:1;min-height:48px;font-size:16px" data-a="go" data-s="match" data-p=\'{"mid":"' + m.id + '","t":"recap"}\'>🖼️ Compte rendu</button></div>';
  }

  /* Onglets façon SofaScore */
  h += '<div class="seg" role="tablist">' +
    '<button type="button" class="' + (t === 'direct' ? 'on' : '') + '" data-a="lsTab" data-t="direct">⚡ Direct</button>' +
    '<button type="button" class="' + (t === 'stats' ? 'on' : '') + '" data-a="lsTab" data-t="stats">📊 Stats</button>' +
    '<button type="button" class="' + (t === 'compo' ? 'on' : '') + '" data-a="lsTab" data-t="compo">👕 Compo</button>' +
    (hasDay ? '<button type="button" class="' + (t === 'day' ? 'on' : '') + '" data-a="lsTab" data-t="day">🏆 Journée</button>' : '') +
    '</div>';

  const feed = typeof buildLiveFeed === 'function' ? buildLiveFeed(m, { goals: gs, cfg, chrono: c, done }) : [];

  if (t === 'direct') {
    h += '<div class="dmom"><div class="dmom-top"><b>📈 Momentum en direct</b><span>' + esc(S.abrev || 'Nous') + ' haut · ' + esc(advAbbr(m.adversaire)) + ' bas</span></div>' +
      '<canvas class="mom-cv" ' + (demo ? 'data-demo="1"' : 'data-mid="' + m.id + '"') + ' aria-label="Momentum du match"></canvas></div>';
    const latest = feed[feed.length - 1];
    if (latest) {
      h += '<div class="card ls-flash"><div class="ls-flash-top"><span>🎙️ EN DIRECT DU BORD DU TERRAIN</span><span>' + (latest.min ? latest.min + '\'' : 'Coup d\'envoi') + '</span></div><p>' + esc(latest.text) + '</p></div>';
    }
    if (typeof liveFeedHtml === 'function') h += liveFeedHtml(m, { feed, reverse: true, demo, title: 'Fil commenté du direct' });
  } else if (t === 'stats') {
    const len = Math.max(totalMin, gs.reduce((a, g) => Math.max(a, num(g.minute)), 0));
    const mv = momentumValues(gs, len);
    const nowM = done ? len : Math.min(len, Math.max(1, Math.floor((beforeMs + el) / 60000) + 1));
    let domUs = 0, domTh = 0;
    for (let i = 0; i <= nowM; i++) { if (mv[i] > .05) domUs++; else if (mv[i] < -.05) domTh++; }
    const domT = domUs + domTh || 1, pctUs = Math.round(domUs / domT * 100), pctTh = 100 - pctUs;
    const htCut = cfg.min || Math.round(totalMin / 2);
    const h1Us = gs.filter(g => g.camp === 'nous' && num(g.minute) <= htCut).length;
    const h1Th = gs.filter(g => g.camp === 'eux' && num(g.minute) <= htCut).length;
    const h2Us = gs.filter(g => g.camp === 'nous' && num(g.minute) > htCut).length;
    const h2Th = gs.filter(g => g.camp === 'eux' && num(g.minute) > htCut).length;
    const assisted = gs.filter(g => g.camp === 'nous' && g.passeur).length;
    const astPct = sp ? Math.round(assisted / sp * 100) : 0;
    const statBar = (lbl, a, b, pa, suf) => '<div class="ls-stat"><div class="ls-stat-top"><b>' + a + (suf || '') + '</b><span>' + lbl + '</span><b>' + b + (suf || '') + '</b></div>' +
      '<div class="ls-stat-bar"><i style="width:' + pa + '%;background:var(--c2)"></i><i style="width:' + (100 - pa) + '%;background:var(--loss)"></i></div></div>';
    h += '<div class="card"><div class="ls-stat-head"><span style="color:var(--c2)">' + esc(S.abrev || 'NOUS') + '</span><span class="mu">STATS DU MATCH</span><span style="color:var(--loss)">' + esc(advAbbr(m.adversaire)) + '</span></div>' +
      statBar('Dominance Momentum', pctUs, pctTh, pctUs, '%') +
      statBar('Buts (Total)', sp, sc, (sp + sc) ? Math.round(sp / (sp + sc) * 100) : 50) +
      (cfg.n === 2 ? statBar('Buts · 1re mi-temps', h1Us, h1Th, (h1Us + h1Th) ? Math.round(h1Us / (h1Us + h1Th) * 100) : 50) + statBar('Buts · 2e mi-temps', h2Us, h2Th, (h2Us + h2Th) ? Math.round(h2Us / (h2Us + h2Th) * 100) : 50) : '') +
      '<div class="row" style="justify-content:space-between;padding-top:8px;border-top:1px solid var(--line2)"><span class="mu">Jeu collectif (buts sur passe D)</span><b style="color:var(--win)">' + assisted + '/' + sp + ' (' + astPct + '%)</b></div></div>';
    /* Top contributeurs du match */
    const cnt = {};
    gs.forEach(g => {
      if (g.camp !== 'nous') return;
      if (g.buteur && player(g.buteur)) { (cnt[g.buteur] = cnt[g.buteur] || { b: 0, pd: 0 }).b++; }
      if (g.passeur && player(g.passeur)) { (cnt[g.passeur] = cnt[g.passeur] || { b: 0, pd: 0 }).pd++; }
    });
    const ks = Object.keys(cnt).sort((a, b) => (cnt[b].b + cnt[b].pd) - (cnt[a].b + cnt[a].pd) || cnt[b].b - cnt[a].b);
    h += '<div class="card" style="gap:6px"><p class="lbl">Contributeurs du match</p>' +
      (ks.length ? '<div class="tbl"><div class="tr th"><span style="flex:1">Joueur</span><span class="c">' + IC_BALL + '</span><span class="c">' + IC_BOOT + '</span><span class="c">' + IC_GA + '</span></div>' +
        ks.map(id => '<div class="tr"' + (id === kid ? ' style="background:var(--s2);border-radius:10px;margin:0 -8px;padding:0 8px"' : '') + '><span style="flex:1;font-weight:' + (id === kid ? 800 : 600) + (id === kid ? ';color:var(--c2)' : '') + '">' + esc(pname(id)) + '</span><span class="c">' + cnt[id].b + '</span><span class="c">' + cnt[id].pd + '</span><span class="c s-gold" style="color:var(--c2)">' + (cnt[id].b + cnt[id].pd) + '</span></div>').join('') + '</div>'
        : '<p class="mu">Aucun buteur pour l\'instant.</p>') + '</div>';
  } else if (t === 'compo') {
    const curGk = (m.compo && m.compo.places && m.compo.places[0]) || '', curF = formationOf(m);
    h += '<div class="card" style="flex-direction:row;align-items:center;justify-content:space-between;padding:10px 14px"><span style="font-weight:700">📐 Formation : <b style="color:var(--c2)">' + esc(curF) + '</b></span>' + (curGk && !done ? '<span style="font-weight:700">🧤 ' + esc(pname(curGk)) + '</span>' : '<span class="mu">à ' + esc(fmt) + '</span>') + '</div>';
    h += compoModeSeg();
    h += pitchHtml(m, false);
    const cp = m.compo || {}, placed = new Set(Object.values(cp.places || {}));
    const bench = (cp.joueurs || []).filter(x => !placed.has(x) && player(x));
    h += '<div class="card"><p class="lbl">Remplaçants actuels</p><p class="mu">' + (bench.length ? esc(bench.map(pname).join(', ')) : 'Aucun remplaçant.') + '</p></div>';
    h += compoChangesListHtml(m);
    h += compoPlayTimesHtml(m);
    h += compoGkSummaryHtml(m);
  } else if (t === 'day' && hasDay) {
    const ms = matchesOf(e.id), fin = ms.filter(isDone);
    const o = { mj: fin.length, v: 0, n: 0, d: 0, bp: 0, bc: 0 };
    fin.forEach(x => { const sx = score(x); o[result(x).toLowerCase()]++; o.bp += sx.p; o.bc += sx.c; });
    h += summaryBoard(o);
    h += '<div class="card" style="gap:6px"><p class="lbl">Matchs · ' + esc(evTitle(e)) + '</p>';
    ms.forEach((x, idx) => {
      const sx = score(x), isCur = x.id === m.id;
      h += '<button type="button" class="it' + (isCur ? ' live' : '') + '" data-a="openMatch" data-id="' + x.id + '" style="padding:10px 12px"><span class="bi" style="background:var(--s2);width:30px;height:30px;font-family:var(--cd);font-weight:800">' + (idx + 1) + '</span><div class="grow"><div class="t1">vs ' + esc(x.adversaire) + '</div><p class="mu">' + esc(isCur ? 'En direct maintenant' : isDone(x) ? (x.phase ? phLabel(x.phase) : 'Terminé') : 'À jouer') + '</p></div><span class="cd ' + (isDone(x) ? RCLS[result(x)] : '') + '" style="font-size:20px">' + sx.p + '–' + sx.c + '</span></button>';
    });
    h += '</div>';
  }

  h += '</div>';
  return { html: h, after: () => {
    let ticks = 0;
    LIVE_T = setInterval(() => {
      ticks++;
      const mm = demo ? (DEMO_LS && DEMO_LS.m) : DB.Matchs[p.mid];
      if (!mm) return;
      const cc = chronoOf(mm), el2 = elapsed(mm);
      const ck = $('#lsClock');
      if (ck && mm.statut === 'en_cours') ck.textContent = cc.mt ? 'MI-TEMPS' : fmtClock(el2);
      const ag = $('#lsAge');
      if (ag && !demo) ag.textContent = lsAgeTxt();
      const pr = $('#lsProg');
      if (pr && mm.statut === 'en_cours') {
        const bm = cc.half === 2 ? (cfg.min ? cfg.min * 60000 : cc.h1 || 0) : 0;
        pr.style.width = Math.min(100, Math.round((bm + el2) / (totalMin * 60000) * 100)) + '%';
      }
      if (ticks % 15 === 0) paintMomentums();
    }, 1000);
  } };
};
ACT.lsTab = (el, d) => { cur().p.t = d.t; render(); };
ACT.lsRefresh = () => { if (!API_URL || !CODE) return; PULL_AT = Date.now(); flush(); toast('Actualisation du direct…'); };
ACT.lsSound = () => {
  if (typeof setLiveFx !== 'function') return;
  const next = !liveFxOn(); setLiveFx(next);
  if (next && typeof fxCtx === 'function') fxCtx();
  toast(next ? 'Sons et animations activés' : 'Sons et animations coupés');
  render();
};
ACT.lsAudioUnlock = () => { if (typeof fxCtx === 'function') fxCtx(); render(); toast('Sons du direct prêts 🔊'); };
ACT.lsWake = async () => {
  const ok = await toggleWakeLock(!LS_WAKE);
  toast(ok ? 'Écran maintenu allumé' : 'Veille normale rétablie');
  render();
};

/* ---------- détail d'un match (V4 : héro, onglets à icônes, graphique de Momentum, compo FUT, Highlights, La Rédac, Fil commenté) ---------- */
SCREENS.match = p => {
  const m = DB.Matchs[p.mid]; if (!m) return SCREENS.home({});
  const e = DB.Rencontres[m.rencontre] || {}, S = curSeason() || {}, gs = goalsOf(m.id), s = score(m);
  const done = isDone(m), t = p.t || 'tl', fmt = m.format || e.format || '';
  let h = topBar(e.type === 'amical' ? 'Match amical' : (e.titre || ''), [fdate(e.date, true), m.phase, fmt ? 'à ' + fmt : '', LIEU_LBL[e.lieu]].filter(Boolean).join(' · '), { back: true, right: typeBadge(e.type) });
  h += '<div class="main"><div class="dhero">' + scoreBlock(m);
  const us = groupScorers(m.id, 'nous').map(x => '<span class="sci">' + IC_BALL + '&nbsp;' + esc(x) + '</span>').join(' ');
  const them = groupScorers(m.id, 'eux').map(x => '<span class="sci">' + IC_BALL + '&nbsp;' + esc(x) + '</span>').join(' ');
  if (us || them) h += '<div class="row msum" style="font-size:13px;color:rgba(244,247,252,.86);align-items:flex-start"><div style="flex:1;text-align:right">' + us + '</div><div style="width:1px;align-self:stretch;background:rgba(255,255,255,.2)"></div><div style="flex:1">' + them + '</div></div>';
  const r = result(m), tabTxt = m.tab && m.tab.nous != null ? ' · tirs au but ' + m.tab.nous + '-' + m.tab.eux : '';
  const rcls = RCLS[r];
  h += '<p style="margin:2px 0 0;text-align:center;font-weight:800;font-size:15px" class="' + rcls + '">' + (done ? { V: 'Victoire', N: 'Match nul', D: 'Défaite' }[r] : m.statut === 'prevu' ? 'À jouer' : 'En cours') + esc(tabTxt) + matchCatBadge(matchCatOf(m), e.saison) + '</p></div>';
  h += tabSummaryHtml(m);
  const mH2h = h2hBannerHtml(m.adversaire, m.id);
  if (mH2h) h += mH2h;
  if (done && typeof playMatchHighlights === 'function') {
    h += '<button type="button" class="hl-cta" data-a="playMatchHl" data-id="' + m.id + '">🎬 Voir les highlights du match</button>';
  }
  h += '<div class="seg" role="tablist"><button type="button" class="' + (t === 'tl' ? 'on' : '') + '" data-a="mTab" data-t="tl">📋 Déroulé</button><button type="button" class="' + (t === 'compo' ? 'on' : '') + '" data-a="mTab" data-t="compo">👕 Compo</button>' + (done ? '<button type="button" class="' + (t === 'recap' ? 'on' : '') + '" data-a="mTab" data-t="recap">🖼️ Compte rendu</button>' : '') + '</div>';
  if (t === 'tl') {
    if (gs.length) {
      h += '<div class="dmom"><div class="dmom-top"><b>📈 Momentum</b><span>' + esc(S.abrev || 'Nous') + ' en haut · ' + esc(advAbbr(m.adversaire)) + ' en bas</span></div><canvas class="mom-cv" data-mid="' + m.id + '" aria-label="Momentum du match"></canvas></div>';
    }
    if (typeof liveFeedHtml === 'function' && m.statut !== 'prevu') {
      h += liveFeedHtml(m, { reverse: false, title: 'Fil commenté du direct' });
    } else {
      h += '<div class="tl"><div class="tle"><span class="mid">Match à jouer</span></div></div>';
    }
    if (done && typeof redacSectionHtml === 'function') h += redacSectionHtml(e, m);
  } else if (t === 'compo') {
    h += '<div class="card" style="flex-direction:row;align-items:center;justify-content:space-between;padding:10px 14px"><span style="font-weight:700">📐 Formation</span><b style="color:var(--c2)">' + esc(formationOf(m)) + ' · à ' + esc(fmt || 8) + '</b></div>';
    h += compoModeSeg();
    h += pitchHtml(m, false);
    const c = m.compo || {}, placed = new Set(Object.values(c.places || {}));
    const bench = (c.joueurs || []).filter(x => !placed.has(x) && player(x));
    h += '<div class="card"><p class="lbl">Remplaçants</p><p class="mu">' + (bench.length ? esc(bench.map(pname).join(', ')) : 'Aucun remplaçant.') + '</p></div>';
    h += compoChangesListHtml(m);
    h += compoPlayTimesHtml(m);
    h += compoGkSummaryHtml(m);
    h += '<button type="button" class="btn2" data-a="shareCompo" data-id="' + m.id + '">' + ICON.share + 'Partager la compo en image</button>';
  } else if (t === 'recap' && done) {
    h += recapPreview(e.id, e.type === 'amical' ? '' : m.id);
    if (typeof liveFeedHtml === 'function') h += liveFeedHtml(m, { reverse: false, title: 'Fil commenté du direct' });
  }
  h += '<button type="button" class="btn2" data-a="editMatch">' + ICON.edit + 'Modifier le match (adversaire, ' + (e.type === 'tournoi' ? 'phase, ' : '') + 'format' + (e.type === 'amical' ? ', date' : '') + ')</button>';
  h += '<div class="row"><button type="button" class="btn2" data-a="go" data-s="live" data-p=\'{"mid":"' + m.id + '"}\'>' + ICON.edit + 'Corriger les buts</button><button type="button" class="btn2" data-a="go" data-s="tab" data-p=\'{"mid":"' + m.id + '"}\'>🎯 Tirs au but</button><button type="button" class="btn2 danger" data-a="delMatch" style="flex:none;width:auto">' + ICON.trash + '</button></div>';
  h += '</div>';
  return { html: h };
};
ACT.mTab = (el, d) => { cur().p.t = d.t; render(); };
ACT.delMatch = async () => {
  const m = DB.Matchs[cur().p.mid], e = DB.Rencontres[m.rencontre] || {};
  if (!await confirmBox('Supprimer ce match ?', 'Le match et ses buts seront supprimés.', 'Supprimer', true)) { render(); return; }
  const ops = goalsOf(m.id).map(g => del('Buts', g.id)); ops.push(del('Matchs', m.id));
  if (e.type === 'amical') ops.push(del('Rencontres', e.id));
  commit(ops); back();
};
