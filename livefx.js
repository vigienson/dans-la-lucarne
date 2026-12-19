/* Dans la Lucarne V4 : Live Score animé (sons + FX façon FUT 5V5), Highlights de match, Film de plateau/tournoi et La Rédac */
'use strict';

/* ---------- 1. Réglage & Sons synthétisés Web Audio (0 fichier externe, 100 % hors-ligne) ---------- */
const liveFxOn = () => LS.get('liveFx', '1') !== '0';
const setLiveFx = on => LS.set('liveFx', on ? '1' : '0');

let FX_AC = null, FX_PRIMED = false;
function fxCtx() {
  try {
    if (!FX_AC) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; FX_AC = new C(); }
    if (FX_AC.state === 'suspended') FX_AC.resume();
    return FX_AC;
  } catch (e) { return null; }
}
document.addEventListener('pointerdown', () => {
  if (!liveFxOn() || FX_PRIMED) return;
  const ac = fxCtx(); if (!ac) return;
  FX_PRIMED = true;
  try { const o = ac.createOscillator(), g = ac.createGain(); g.gain.value = .0001; o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + .15); } catch (e) {}
}, { passive: true });

function fxRun(forceSound) {
  if (!forceSound && !liveFxOn()) return null;
  const ac = fxCtx();
  return ac && ac.state !== 'closed' ? ac : null;
}
function fxNoise(ac, sec) {
  const b = ac.createBuffer(1, Math.max(1, Math.floor(ac.sampleRate * sec)), ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
function sfxKick(f) {
  const ac = fxRun(f); if (!ac) return;
  const t = ac.currentTime;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(46, t + .11);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.9, t + .004); g.gain.exponentialRampToValueAtTime(.001, t + .2);
  o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + .22);
  const n = ac.createBufferSource(); n.buffer = fxNoise(ac, .06);
  const fl = ac.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = 1800; fl.Q.value = .9;
  const gn = ac.createGain(); gn.gain.setValueAtTime(.65, t); gn.gain.exponentialRampToValueAtTime(.001, t + .05);
  n.connect(fl); fl.connect(gn); gn.connect(ac.destination); n.start(t);
}
function sfxNet(f) {
  const ac = fxRun(f); if (!ac) return;
  const t = ac.currentTime, n = ac.createBufferSource(); n.buffer = fxNoise(ac, .42);
  const fl = ac.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = 2600; fl.Q.value = 1.2;
  const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.22, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + .38);
  n.connect(fl); fl.connect(g); g.connect(ac.destination); n.start(t);
}
function sfxCrowd(kind, f) {
  const ac = fxRun(f); if (!ac) return;
  const t = ac.currentTime, ooh = kind === 'ooh', dur = ooh ? 1.8 : 2.8;
  const out = ac.createGain();
  out.gain.setValueAtTime(.0001, t); out.gain.exponentialRampToValueAtTime(ooh ? .36 : .48, t + (ooh ? .22 : .3));
  out.gain.setValueAtTime(ooh ? .36 : .48, t + dur * .45); out.gain.exponentialRampToValueAtTime(.001, t + dur);
  out.connect(ac.destination);
  const F = (ooh ? [[430, 6], [780, 7]] : [[760, 5], [1180, 6], [2400, 8]]).map(([fr, q]) => {
    const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = fr; b.Q.value = q; b.connect(out); return b;
  });
  for (let i = 0; i < 28; i++) {
    const base = Math.random() < .65 ? 110 + Math.random() * 80 : 195 + Math.random() * 115;
    const o = ac.createOscillator(), g = ac.createGain(), st = t + Math.random() * (ooh ? .14 : .25);
    o.type = 'sawtooth';
    if (ooh) { o.frequency.setValueAtTime(base * 1.2, st); o.frequency.exponentialRampToValueAtTime(base * .84, st + dur * .85); }
    else { o.frequency.setValueAtTime(base * .92, st); o.frequency.exponentialRampToValueAtTime(base * 1.12, st + .45); o.frequency.exponentialRampToValueAtTime(base, st + dur); }
    g.gain.setValueAtTime(.0001, st); g.gain.exponentialRampToValueAtTime(.035 + Math.random() * .025, st + .18); g.gain.exponentialRampToValueAtTime(.0001, t + dur * (.75 + Math.random() * .25));
    o.connect(g); F.forEach(x => g.connect(x)); o.start(st); o.stop(t + dur + .04);
  }
  const n = ac.createBufferSource(); n.buffer = fxNoise(ac, dur);
  const nf = ac.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = ooh ? 600 : 1100; nf.Q.value = .7;
  const ng = ac.createGain(); ng.gain.value = ooh ? .07 : .14;
  n.connect(nf); nf.connect(ng); ng.connect(out); n.start(t);
}
function sfxWhistle(parts, vol, f) {
  const ac = fxRun(f); if (!ac) return;
  let t = ac.currentTime + .02; vol = vol || 1;
  (parts || [.35]).forEach(d => {
    const f0 = 3020 + Math.random() * 120;
    const o = ac.createOscillator(), o2 = ac.createOscillator(), am = ac.createGain(), g = ac.createGain();
    const lf = ac.createOscillator(), lfg = ac.createGain(), la = ac.createOscillator(), lag = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f0 * .9, t); o.frequency.linearRampToValueAtTime(f0, t + .05);
    o2.type = 'sine'; o2.frequency.value = f0 * 2;
    lf.frequency.value = 34 + Math.random() * 8; lfg.gain.value = 105; lf.connect(lfg); lfg.connect(o.frequency);
    la.type = 'triangle'; la.frequency.value = lf.frequency.value; lag.gain.value = .28; am.gain.value = .7; la.connect(lag); lag.connect(am.gain);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.18 * vol, t + .035); g.gain.setValueAtTime(.18 * vol, t + d - .06); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    const g2 = ac.createGain(); g2.gain.value = .12; o.connect(am); o2.connect(g2); g2.connect(am); am.connect(g); g.connect(ac.destination);
    [o, o2, lf, la].forEach(x => { x.start(t); x.stop(t + d + .02); });
    t += d + .15;
  });
}
function sfxFanfare(f) {
  const ac = fxRun(f); if (!ac) return;
  let t = ac.currentTime + .02;
  [[523.25, .12], [659.25, .12], [783.99, .14], [1046.5, .36]].forEach(([fr, d]) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(fr, t);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.22, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d + .03);
    t += d * .88;
  });
}

/* ---------- 2. Animations Live Score plein écran (façon FUT 5V5) ---------- */
const FX_SPOTS = [
  [10, 12, 'lucarne gauche'], [90, 12, 'lucarne droite'],
  [90, 86, 'en bas à droite'], [10, 86, 'en bas à gauche'],
  [50, 13, 'sous la barre'], [50, 88, 'ras de terre'],
  [13, 50, 'à mi-hauteur'], [87, 50, 'à mi-hauteur'], [50, 50, 'plein centre']
];
let FX_LAST_SPOT = -1;
const FX_GOAL_SVG = '<svg class="fx-goalsvg" viewBox="0 0 320 230" aria-hidden="true"><defs><pattern id="fxNetP" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 0L12 12M12 0L0 12" stroke="rgba(255,255,255,.3)" stroke-width="1"/></pattern></defs><rect x="0" y="222" width="320" height="8" fill="rgba(255,255,255,.14)"/><g class="net"><rect x="22" y="22" width="276" height="200" fill="url(#fxNetP)"/></g><rect x="10" y="10" width="300" height="12" fill="#f5f7fc"/><rect x="10" y="10" width="12" height="212" fill="#f5f7fc"/><rect x="298" y="10" width="12" height="212" fill="#f5f7fc"/><circle class="hit" cx="0" cy="0" r="0" fill="none" stroke="#e9c76a" stroke-width="3"/></svg>';
const FX_WHISTLE = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 30a14 14 0 0 1 14-14h30l4 8-18 6a14 14 0 1 1-30 0z" fill="#e9c76a" stroke="#8a6a1f" stroke-width="2"/><circle cx="22" cy="31" r="5" fill="#0c1a3d"/><path d="M44 16v-6h8v6" fill="none" stroke="#8a6a1f" stroke-width="2"/></svg>';
function fxBallSvg(red) {
  const fill = red ? '#e24640' : '#f5f7fc', ink = red ? '#6b1210' : '#0c1a3d';
  return '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18.5" fill="' + fill + '" stroke="' + ink + '" stroke-width="2"/><path d="M20 12l6.5 4.7-2.5 7.6h-8l-2.5-7.6z" fill="' + ink + '"/><path d="M20 12V2.5M26.5 16.7l8.6-3.3M24.3 24.3l5.6 7.6M15.7 24.3l-5.6 7.6M13.5 16.7l-8.6-3.3" stroke="' + ink + '" stroke-width="2"/></svg>';
}
function fxBurst(parent, red) {
  const box = document.createElement('div'); box.className = 'fx-burst'; parent.appendChild(box);
  for (let i = 0; i < 16; i++) {
    const e = document.createElement('i'), an = Math.random() * Math.PI * 2, dist = 110 + Math.random() * 140, sz = 16 + Math.random() * 22;
    e.style.cssText = '--x:' + Math.round(Math.cos(an) * dist) + 'px;--y:' + Math.round(Math.sin(an) * dist + 40) + 'px;--r:' + Math.round(Math.random() * 720 - 360) + 'deg;width:' + sz + 'px;height:' + sz + 'px;animation-delay:' + (Math.random() * .16).toFixed(2) + 's';
    e.innerHTML = fxBallSvg(red);
    box.appendChild(e);
  }
}
function fxCardCanvas(pid, scale) {
  if (!pid || !player(pid) || typeof PFT_CARDS === 'undefined') return null;
  const cv = document.createElement('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.className = 'fx-card-pop';
  cv.style.width = Math.round(PFT_CARDS.W * scale) + 'px';
  cv.style.height = Math.round(PFT_CARDS.H * scale) + 'px';
  try { PFT_CARDS.drawCard(cv, cardData(pid, false), scale * dpr); } catch (e) {}
  return cv;
}
function pickSpot(seed) {
  let k = seed != null ? Math.abs(seed) % FX_SPOTS.length : Math.floor(Math.random() * FX_SPOTS.length);
  if (k === FX_LAST_SPOT) k = (k + 1) % FX_SPOTS.length;
  FX_LAST_SPOT = k;
  return FX_SPOTS[k];
}

const FX_Q = []; let FX_BUSY = false;
function fxPush(fn) { if (!liveFxOn()) return; FX_Q.push(fn); if (!FX_BUSY) fxNext(); }
function fxNext() {
  const fn = FX_Q.shift(); if (!fn) { FX_BUSY = false; return; }
  FX_BUSY = true;
  const o = document.createElement('div'); o.className = 'fx-ov'; document.body.appendChild(o);
  const ms = fn(o) || 2600;
  let done = false;
  const end = () => { if (done) return; done = true; o.classList.add('out'); setTimeout(() => { o.remove(); fxNext(); }, 250); };
  o.addEventListener('click', end);
  setTimeout(end, ms);
}
function fxStop() { FX_Q.length = 0; $$('.fx-ov').forEach(x => x.remove()); FX_BUSY = false; }

/* ---------- 2b. Commentaires TV enthousiastes, sobres & bienveillants (déterministes) ---------- */
function fxHash(str, len) {
  let h = 0; const s = String(str || '');
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h) % Math.max(1, len);
}
function fxPick(seed, arr) { return arr[fxHash(seed, arr.length)]; }
function fxClubName() { const S = curSeason() || {}; return S.abrev || S.club || 'Nous'; }
function fxPlayerName(id, customPlayers) {
  if (!id) return '';
  if (customPlayers && customPlayers[id]) return customPlayers[id].nom || '';
  return pname(id) || '';
}

function commentKickoff(m) {
  const adv = (m && m.adversaire) || 'l\'adversaire', cl = fxClubName();
  return fxPick('ko_' + (m && m.id) + '_' + adv, [
    'C\'est parti face à ' + adv + ' ! Les enfants sont en place, bon match à toute l\'équipe !',
    'Coup d\'envoi donné contre ' + adv + ' ! Place au jeu et au plaisir sur le terrain !',
    'Le match face à ' + adv + ' est lancé ! Allez ' + cl + ', on joue ensemble avec le sourire !'
  ]);
}
function commentGoal(m, g, bpBefore, bcBefore, bpAfter, bcAfter, scorerCount, customPlayers) {
  const adv = (m && m.adversaire) || 'l\'adversaire', cl = fxClubName();
  const bNom = g.special === 'inconnu' ? 'un joueur de ' + cl : (fxPlayerName(g.buteur, customPlayers) || cl);
  const pNom = fxPlayerName(g.passeur, customPlayers);
  const seed = String(g.id || '') + '_' + num(g.minute) + '_' + bpAfter + '_' + bcAfter;

  if (g.camp === 'eux') {
    if (bpAfter > bcAfter) return fxPick(seed, [
      adv + ' réduit l\'écart, mais ' + cl + ' garde la main. On reste concentrés !',
      'But adverse, rien d\'inquiétant : les enfants gardent l\'avantage et le sourire !',
      adv + ' trouve la faille, mais ' + cl + ' reste devant. On continue de jouer simple !'
    ]);
    if (bpAfter === bcAfter) return fxPick(seed, [
      adv + ' revient à hauteur. Tout reste ouvert, allez les enfants !',
      'Égalisation de ' + adv + '. Belle occasion de montrer tout le collectif de l\'équipe !',
      'Score de parité ! Le match est disputé, on garde confiance !'
    ]);
    return fxPick(seed, [
      adv + ' marque, mais on ne baisse pas les bras : il reste du temps pour réagir !',
      'But pour ' + adv + '. Tête haute, on continue de jouer ensemble !',
      adv + ' prend l\'avantage, mais rien n\'est joué : courage les enfants !'
    ]);
  }
  if (g.special === 'csc') {
    return fxPick(seed, [
      'Le pressing de ' + cl + ' fait mouche : l\'adversaire pousse le ballon dans son propre but !',
      'Contre son camp adverse ! La pression collective de l\'équipe finit par payer.',
      'CSC adverse ! L\'envie mise sur le terrain provoque l\'erreur, bien joué l\'équipe !'
    ]);
  }
  if (scorerCount >= 4) {
    return bNom + ' inscrit son ' + scorerCount + 'e but !' + (pNom ? ' Encore un superbe service de ' + pNom + ' !' : ' Quelle performance incroyable !');
  }
  if (scorerCount === 3) {
    return bNom + ' signe un magnifique triplé !' + (pNom ? ' Superbe passe décisive de ' + pNom + ' pour conclure !' : ' Quelle réussite aujourd\'hui !');
  }
  if (scorerCount === 2) {
    return 'Et de deux pour ' + bNom + ' !' + (pNom ? ' Magnifique passe décisive de ' + pNom + ', quelle belle entente !' : ' Belle finition tout en maîtrise !');
  }
  if (bpBefore === 0 && bcBefore === 0) {
    return pNom
      ? 'Superbe entame ! ' + pNom + ' trouve parfaitement ' + bNom + ' qui ouvre le score !'
      : 'Quelle belle entrée en matière ! ' + bNom + ' lance idéalement l\'équipe !';
  }
  if (bpAfter === bcAfter) {
    return pNom
      ? 'Égalisation méritée ! Beau jeu collectif entre ' + pNom + ' et ' + bNom + ' !'
      : 'On revient à hauteur grâce à ' + bNom + ' ! Superbe réaction collective !';
  }
  if (bpBefore <= bcBefore && bpAfter > bcAfter) {
    return pNom
      ? cl + ' passe devant ! Service précis de ' + pNom + ' et belle conclusion de ' + bNom + ' !'
      : 'Quel caractère ! ' + bNom + ' permet à l\'équipe de prendre l\'avantage !';
  }
  if (pNom) {
    return fxPick(seed, [
      'Superbe action collective ! ' + pNom + ' offre un ballon parfait à ' + bNom + ' qui conclut !',
      'Joli duo : ' + pNom + ' à la passe décisive, ' + bNom + ' à la finition. Bravo les enfants !',
      'Magnifique une-deux avec ' + pNom + ' à la passe pour ' + bNom + ' ! Du très beau jeu !'
    ]);
  }
  return fxPick(seed, [
    'Jolie inspiration de ' + bNom + ' qui trouve le chemin des filets !',
    'Belle finition de ' + bNom + ' ! L\'équipe joue avec envie et justesse.',
    bNom + ' fait parler sa précision ! Bravo pour cet effort collectif !'
  ]);
}
function commentHalf(m, bp, bc) {
  const cl = fxClubName();
  if (bp > bc) return 'Belle première mi-temps de ' + cl + ' qui rentre à la pause devant (' + bp + '–' + bc + '). On s\'hydrate et on garde ce bel état d\'esprit !';
  if (bp === bc) return 'Score de parité à la pause (' + bp + '–' + bc + '). Match équilibré et disputé, tout reste à jouer en seconde période !';
  return 'Petite pause bien méritée (' + bp + '–' + bc + '). On souffle un coup et on repart encore plus forts en 2e mi-temps !';
}
function commentSecond(m) {
  return 'C\'est reparti pour la 2e mi-temps ! Allez ' + fxClubName() + ', on continue de se faire plaisir !';
}
function commentEnd(m, bp, bc) {
  const cl = fxClubName(), tab = m && m.tab && m.tab.nous != null ? m.tab : null;
  if (tab) {
    const won = num(tab.nous) > num(tab.eux);
    return won
      ? 'Victoire au bout du suspense aux tirs au but (' + tab.nous + '–' + tab.eux + ') ! Quel sang-froid de toute l\'équipe !'
      : 'Fin du match après les tirs au but (' + tab.nous + '–' + tab.eux + '). Immense bravo aux enfants pour leur courage jusqu\'au bout !';
  }
  if (bp > bc) return 'Victoire de ' + cl + ' (' + bp + '–' + bc + ') ! Bravo à toute l\'équipe pour ce superbe match et ce bel esprit collectif !';
  if (bp === bc) return 'Match nul (' + bp + '–' + bc + ') après une belle rencontre. Fier de l\'engagement de tous les enfants !';
  return 'Fin du match (' + bp + '–' + bc + '). Tête haute les enfants, on retient le positif et on continue de progresser ensemble !';
}

function commentKeeper(outId, inId, customPlayers) {
  const outN = fxPlayerName(outId, customPlayers), inN = fxPlayerName(inId, customPlayers) || 'Un joueur';
  return outN
    ? inN + ' enfile les gants pour protéger le but ! Merci ' + outN + ' pour ton super passage dans les cages !'
    : inN + ' prend place dans les cages pour défendre le but !';
}
function commentSub(outId, inId, customPlayers) {
  const outN = fxPlayerName(outId, customPlayers), inN = fxPlayerName(inId, customPlayers);
  if (inN && outN) return 'Sang neuf sur le terrain : ' + inN + ' fait son entrée à la place de ' + outN + '. Bravo ' + outN + ' pour tes efforts !';
  if (inN) return inN + ' entre en jeu pour apporter toute son énergie à l\'équipe !';
  if (outN) return outN + ' sort souffler un peu sur le banc. Beau travail sur le terrain !';
  return 'Changement effectué par l\'équipe.';
}
function commentPos(pid, fromP, toP, customPlayers) {
  const nom = fxPlayerName(pid, customPlayers) || 'Un joueur';
  const lbl = p => ({ GB: 'Gardien', DEF: 'Défenseur', MIL: 'Milieu', ATT: 'Attaquant' }[p] || p);
  return 'Petite rotation tactique : ' + nom + ' glisse au poste de ' + lbl(toP) + ' !';
}
function commentForm(fromF, toF) {
  return 'Ajustement tactique du coach ! L\'équipe passe en ' + toF + (fromF ? ' (depuis le ' + fromF + ')' : '') + ' pour la suite du match.';
}

/* Construit le fil commenté complet et déterministe d'un match (utilisé en direct ET après-match) */
function buildLiveFeed(m, opts) {
  opts = opts || {};
  const gs = opts.goals || goalsOf(m.id);
  const cfg = opts.cfg || mtCfg(m);
  const c = opts.chrono || chronoOf(m);
  const done = opts.done != null ? opts.done : isDone(m);
  const customPlayers = opts.players || null;
  const feed = [];

  if (m.statut !== 'prevu') {
    feed.push({ kind: 'kickoff', id: 'ko_' + m.id, min: 0, text: commentKickoff(m) });
  }
  const hasTwo = cfg.n === 2;
  const htMin = cfg.min || (c.h1 ? Math.max(1, Math.round(c.h1 / 60000)) : 0);
  const showHt = hasTwo && (c.mt || c.half === 2 || (done && (htMin > 0 || gs.some(g => num(g.minute) > 0))));
  const show2nd = hasTwo && (c.half === 2 || (done && showHt));
  let htInserted = false, bp = 0, bc = 0;
  const scCnt = {};

  const insertHalf = () => {
    if (htInserted || !showHt) return;
    htInserted = true;
    const hMin = htMin || Math.max(1, Math.round((gs.reduce((a, x) => Math.max(a, num(x.minute)), 0) || 20) / 2));
    feed.push({ kind: 'half', id: 'ht_' + m.id, min: hMin, sc: bp + '–' + bc, bp, bc, text: commentHalf(m, bp, bc) });
    if (show2nd) feed.push({ kind: 'second', id: 'h2_' + m.id, min: hMin, text: commentSecond(m) });
  };

  /* Fusion chronologique des buts et des changements de compo horodatés */
  const timeline = [];
  gs.forEach((g, idx) => timeline.push({ type: 'goal', min: num(g.minute), ord: idx * 2, g }));
  const hist = compoHistOf(m);
  for (let i = 1; i < hist.length; i++) {
    const h = hist[i], prev = hist[i - 1];
    const evs = Array.isArray(h.evs) ? h.evs : diffCompoEvents(prev.places, h.places, m.format, prev.formation, h.formation);
    evs.forEach((ev, j) => timeline.push({ type: 'compo', min: num(h.min), ord: i * 100 + j + 0.5, ev, hid: 'ch_' + i + '_' + j }));
  }
  timeline.sort((a, b) => a.min - b.min || a.ord - b.ord);

  timeline.forEach(item => {
    if (showHt && !htInserted && htMin && item.min > htMin) insertHalf();
    if (item.type === 'goal') {
      const g = item.g, b0 = bp, c0 = bc;
      if (g.camp === 'eux') bc++; else bp++;
      let cnt = 0;
      if (g.camp === 'nous' && g.buteur && !g.special) { scCnt[g.buteur] = (scCnt[g.buteur] || 0) + 1; cnt = scCnt[g.buteur]; }
      const txt = commentGoal(m, g, b0, c0, bp, bc, cnt, customPlayers);
      feed.push({ kind: 'goal', id: g.id, min: item.min, sc: bp + '–' + bc, bp, bc, goal: g, text: txt });
    } else {
      const ev = item.ev;
      if (ev.kind === 'form') feed.push({ kind: 'form', id: item.hid, min: item.min, ev, text: commentForm(ev.from, ev.to) });
      else if (ev.kind === 'gk') feed.push({ kind: 'gk', id: item.hid, min: item.min, ev, text: commentKeeper(ev.out, ev.in, customPlayers) });
      else if (ev.kind === 'sub') feed.push({ kind: 'sub', id: item.hid, min: item.min, ev, text: commentSub(ev.out, ev.in, customPlayers) });
      else if (ev.kind === 'pos') feed.push({ kind: 'pos', id: item.hid, min: item.min, ev, text: commentPos(ev.pid, ev.from, ev.to, customPlayers) });
    }
  });

  if (showHt && !htInserted) insertHalf();
  if (done) {
    const endMin = Math.max(cfg.min ? cfg.min * cfg.n : 0, gs.reduce((a, x) => Math.max(a, num(x.minute)), 0));
    const tab = m.tab && m.tab.nous != null ? ' · TAB ' + m.tab.nous + '–' + m.tab.eux : '';
    feed.push({ kind: 'end', id: 'end_' + m.id, min: endMin, sc: bp + '–' + bc + tab, bp, bc, text: commentEnd(m, bp, bc) });
  }
  return feed;
}

/* Rendu HTML du fil commenté (réutilisé dans Score en direct ET en bas des fiches de match terminé) */
function liveFeedHtml(m, opts) {
  opts = opts || {};
  const feed = opts.feed || buildLiveFeed(m, opts);
  if (!feed.length) return '';
  const rev = opts.reverse !== false;
  const list = rev ? feed.slice().reverse() : feed;
  const kid = opts.kidId != null ? opts.kidId : suiviId();
  const customPlayers = opts.players || null;
  const adv = (m && m.adversaire) || 'Adversaire';
  const title = opts.title || 'Fil commenté du direct';
  const demo = !!opts.demo;

  let h = '<div class="card ls-feed-card"><div class="ls-feed-head"><p class="lbl">' + esc(title) + '</p>' +
    '<span class="mu" style="font-size:12px">▶ Revoir l\'animation</span></div><div class="ls-feed">';
  list.forEach(ev => {
    if (ev.kind === 'goal') {
      const g = ev.goal, opp = g.camp === 'eux', csc = g.special === 'csc';
      const bNom = g.special === 'inconnu' ? 'Buteur inconnu' : (fxPlayerName(g.buteur, customPlayers) || fxClubName());
      const pNom = fxPlayerName(g.passeur, customPlayers);
      const kidIn = !opp && !csc && kid && (g.buteur === kid || g.passeur === kid);
      const head = opp ? IC_BALL + ' But ' + esc(adv)
        : csc ? '🎯 CSC adverse'
          : IC_BALL + ' BUT ' + esc(bNom) + (kidIn ? ' <span class="ls-star" aria-label="Joueur suivi">★</span>' : '');
      const sub = !opp && !csc ? (pNom ? IC_BOOT + ' Passe décisive : ' + esc(pNom) : 'Sans passe décisive') : (csc ? 'Contre son camp adverse' : '');
      const replayAttr = demo ? 'data-a="demoReplay" data-id="' + esc(g.id) + '"' : 'data-a="lsReplay" data-mid="' + esc(m.id) + '" data-id="' + esc(g.id) + '"';
      h += '<div class="ls-ev' + (kidIn ? ' kid' : '') + '">' +
        '<span class="ls-min ' + (opp ? 'them' : 'us') + '">' + num(g.minute) + '\'</span>' +
        '<div class="ls-ev-body"><div class="ls-ev-top"><span class="ls-ev-ttl sci">' + head + '</span><span class="ls-ev-sc cd">' + esc(ev.sc) + '</span></div>' +
        (sub ? '<div class="ls-ev-sub sci' + (pNom ? ' has-p' : '') + '">' + sub + '</div>' : '') +
        '<p class="ls-ev-comm">' + esc(ev.text) + '</p></div>' +
        '<button type="button" class="ls-play" ' + replayAttr + ' aria-label="Revoir l\'animation du but">▶</button></div>';
    } else if (ev.kind === 'form' || ev.kind === 'gk' || ev.kind === 'sub' || ev.kind === 'pos') {
      const x = ev.ev || {};
      const kidIn = kid && (x.in === kid || x.out === kid || x.pid === kid);
      const outN = fxPlayerName(x.out, customPlayers), inN = fxPlayerName(x.in, customPlayers);
      const ttl = ev.kind === 'form'
        ? '📐 Changement de formation'
        : ev.kind === 'gk'
          ? '🧤 Changement de gardien' + (kidIn ? ' <span class="ls-star">★</span>' : '')
          : ev.kind === 'sub'
            ? '🔄 Remplacement' + (kidIn ? ' <span class="ls-star">★</span>' : '')
            : '🔁 Rotation de poste' + (kidIn ? ' <span class="ls-star">★</span>' : '');
      const sub = ev.kind === 'form'
        ? esc(x.from || '') + ' ➔ <b>' + esc(x.to || '') + '</b>'
        : ev.kind === 'gk'
          ? (outN ? esc(outN) + ' ➔ ' : '') + '<b>' + esc(inN || '?') + '</b> au goal'
          : ev.kind === 'sub'
            ? [inN ? '<span style="color:var(--win)">▲ ' + esc(inN) + '</span>' : '', outN ? '<span style="color:var(--loss)">▼ ' + esc(outN) + '</span>' : ''].filter(Boolean).join(' · ')
            : esc(fxPlayerName(x.pid, customPlayers) + ' : ' + posteLbl(x.from) + ' ➔ ' + posteLbl(x.to));
      h += '<div class="ls-ev' + (kidIn ? ' kid' : '') + '"><span class="ls-min chg">' + num(ev.min) + '\'</span>' +
        '<div class="ls-ev-body"><div class="ls-ev-ttl">' + ttl + '</div><div class="ls-ev-sub">' + sub + '</div>' +
        '<p class="ls-ev-comm">' + esc(ev.text) + '</p></div></div>';
    } else {
      const ic = ev.kind === 'kickoff' ? '🎺' : ev.kind === 'half' ? '⏸️' : ev.kind === 'second' ? '▶️' : ev.kind === 'var' ? '📺' : '🏁';
      const lbl = ev.kind === 'kickoff' ? 'Coup d\'envoi'
        : ev.kind === 'half' ? 'Mi-temps · ' + ev.sc
          : ev.kind === 'second' ? 'Coup d\'envoi de la 2e mi-temps'
            : ev.kind === 'var' ? 'VAR · But annulé'
              : 'Coup de sifflet final · ' + ev.sc;
      const mn = ev.kind === 'kickoff' ? '0\'' : (ev.min ? ev.min + '\'' : 'FIN');
      h += '<div class="ls-ev sys"><span class="ls-min sys">' + esc(mn) + '</span>' +
        '<div class="ls-ev-body"><div class="ls-ev-ttl">' + ic + ' ' + esc(lbl) + '</div>' +
        '<p class="ls-ev-comm">' + esc(ev.text) + '</p></div></div>';
    }
  });
  h += '</div></div>';
  return h;
}

function fxKickoff(m, customComm) {
  const S = curSeason() || {}, comm = customComm || commentKickoff(m);
  fxPush(o => {
    o.innerHTML = '<div class="fx-in"><span class="fx-wh">' + FX_WHISTLE + '</span><b class="big">C\'EST PARTI !</b><div class="sc">' + esc(S.abrev || 'NOUS') + ' <b>VS</b> ' + esc(advAbbr(m.adversaire)) + '</div><div class="fx-comm">' + esc(comm) + '</div><small>Coup d\'envoi · Touche pour continuer</small></div>';
    setTimeout(() => sfxWhistle([.55]), 180);
    return 2900;
  });
}
function fxGoal(m, g, sp, sc, opts) {
  opts = opts || {};
  const S = curSeason() || {}, opp = g.camp === 'eux', csc = g.special === 'csc';
  if (sp == null || sc == null) { const curSc = score(m); sp = curSc.p; sc = curSc.c; }
  const [px, py, where] = pickSpot(fxHash((g.id || '') + num(g.minute), FX_SPOTS.length));
  const L = (22 + px * 2.76) / 320 * 100, T = (22 + py * 2) / 230 * 100;
  const kid = opts.kidId != null ? opts.kidId : suiviId();
  const customPlayers = opts.players || null;
  const bNom = opp ? (m.adversaire || 'Adversaire') : csc ? 'Contre son camp adverse' : (g.special === 'inconnu' ? 'Buteur inconnu' : (fxPlayerName(g.buteur, customPlayers) || (S.abrev || 'Nous')));
  const pNom = fxPlayerName(g.passeur, customPlayers);
  const kidGoal = !opp && !csc && kid && g.buteur === kid;
  const kidAssist = !opp && !csc && kid && g.passeur === kid;
  const comm = opts.comment || commentGoal(m, g, opp ? sp : Math.max(0, sp - 1), opp ? Math.max(0, sc - 1) : sc, sp, sc, opts.scorerCount || 1, customPlayers);
  fxPush(o => {
    const title = opp ? 'BUT ADVERSE' : csc ? 'CSC !' : 'BUT !';
    const sub = opp ? (g.minute ? num(g.minute) + '\'' : '')
      : [pNom ? '👟 Passe de ' + pNom : (csc ? 'Pression collective' : ''), where, g.minute ? num(g.minute) + '\'' : ''].filter(Boolean).join(' · ');
    const kidPill = kidGoal ? '<div class="fx-kid-pill">⭐ BUT DE ' + esc(bNom.toUpperCase()) + ' !</div>'
      : kidAssist ? '<div class="fx-kid-pill">⭐ PASSE DÉCISIVE DE ' + esc(pNom.toUpperCase()) + ' !</div>' : '';
    o.innerHTML = '<div class="fx-stage"><div class="fx-gwrap">' + FX_GOAL_SVG + '<div class="fx-bpos" style="left:' + L.toFixed(1) + '%;top:' + T.toFixed(1) + '%"><div class="fx-bx"><div class="fx-by">' + fxBallSvg(opp) + '</div></div></div></div></div>' +
      '<div class="fx-in' + (opp ? ' opp' : '') + '" hidden>' + kidPill + '<b class="big">' + title + '</b><div class="fx-slot"></div><div class="who"><span>' + esc(bNom) + '</span></div>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '<div class="sc">' + esc(S.abrev || 'NOUS') + ' <b>' + sp + ' – ' + sc + '</b> ' + esc(advAbbr(m.adversaire)) + '</div><div class="fx-comm">' + esc(comm) + '</div></div>';
    const gw = o.querySelector('.fx-gwrap'), W = gw.clientWidth || 300, H = gw.clientHeight || 215, bp = o.querySelector('.fx-bpos');
    bp.style.setProperty('--sx', String(Math.round(W * .5 - W * L / 100)));
    bp.style.setProperty('--sy', String(Math.round(H * 1.45 - H * T / 100)));
    if (!opp && !csc && g.buteur) {
      const cv = fxCardCanvas(g.buteur, .34);
      if (cv) o.querySelector('.fx-slot').appendChild(cv);
    }
    sfxKick();
    setTimeout(() => {
      if (!o.isConnected) return;
      gw.classList.add('hit');
      const hc = o.querySelector('.hit'); if (hc) { hc.setAttribute('cx', String(22 + px * 2.76)); hc.setAttribute('cy', String(22 + py * 2)); }
      sfxNet();
      sfxCrowd(opp ? 'ooh' : 'cheer');
    }, 600);
    setTimeout(() => {
      if (!o.isConnected) return;
      o.querySelector('.fx-stage').classList.add('away');
      const card = o.querySelector('.fx-in');
      card.hidden = false;
      if (!opp) { fxBurst(o, false); sfxWhistle([.4], .42); }
    }, 1220);
    return opp ? 3700 : 4600;
  });
}
function fxVar(m, g) {
  const who = g && g.camp === 'eux' ? ('But ' + (m.adversaire || 'adverse')) : (g ? goalWho(g) : 'But');
  fxPush(o => {
    o.innerHTML = '<div class="fx-in fx-var"><svg class="scr" viewBox="0 0 120 80" aria-hidden="true"><rect x="6" y="6" width="108" height="68" rx="6"/></svg><b class="big">VAR</b><div class="who"><span>' + esc(who + (g && g.minute ? ' · ' + num(g.minute) + '\'' : '')) + '</span></div><small>But annulé</small><div class="fx-comm">Correction effectuée au bord du terrain.</div></div>';
    sfxWhistle([.18, .18]);
    setTimeout(() => sfxCrowd('ooh'), 420);
    return 2800;
  });
}
function fxHalf(m, customScore) {
  const S = curSeason() || {}, s = customScore || score(m), comm = commentHalf(m, s.p, s.c);
  fxPush(o => {
    o.innerHTML = '<div class="fx-in"><span class="fx-wh">' + FX_WHISTLE + '</span><b class="big">MI-TEMPS</b><div class="sc">' + esc(S.abrev || 'NOUS') + ' <b>' + s.p + ' – ' + s.c + '</b> ' + esc(advAbbr(m.adversaire)) + '</div><div class="fx-comm">' + esc(comm) + '</div></div>';
    sfxWhistle([.22, .45]);
    return 3200;
  });
}
function fx2nd(m) {
  const S = curSeason() || {}, comm = commentSecond(m);
  fxPush(o => {
    o.classList.add('lite');
    o.innerHTML = '<div class="fx-in"><span class="fx-wh">' + FX_WHISTLE + '</span><b class="big">2e MI-TEMPS</b><div class="sc">' + esc(S.abrev || 'NOUS') + ' <b>VS</b> ' + esc(advAbbr(m.adversaire)) + '</div><div class="fx-comm">' + esc(comm) + '</div></div>';
    sfxWhistle([.5]);
    return 2500;
  });
}
function fxEnd(m, customScore) {
  const S = curSeason() || {}, s = customScore || score(m);
  const r = customScore ? (s.p > s.c ? 'V' : s.p === s.c ? 'N' : 'D') : result(m);
  const tab = m && m.tab && m.tab.nous != null ? ' · TAB ' + m.tab.nous + '–' + m.tab.eux : '';
  const tag = r === 'V' ? '🏆 VICTOIRE !' : r === 'N' ? '🤝 MATCH NUL' : '💪 TÊTE HAUTE !';
  const comm = commentEnd(m, s.p, s.c);
  fxPush(o => {
    o.innerHTML = '<div class="fx-in"><span class="fx-wh">' + FX_WHISTLE + '</span><b class="big">FIN DU MATCH</b><div class="sc">' + esc(S.abrev || 'NOUS') + ' <b>' + s.p + ' – ' + s.c + '</b> ' + esc(advAbbr(m.adversaire)) + esc(tab) + '</div><div class="who" style="font-size:1.7rem;color:#E9C76A">' + tag + '</div><div class="fx-comm">' + esc(comm) + '</div></div>';
    sfxWhistle([.2, .2, .65]);
    if (r === 'V') { fxBurst(o, false); setTimeout(() => sfxFanfare(), 450); }
    return 4200;
  });
}

function fxKeeper(m, outId, inId, min) {
  const kid = suiviId(), inN = pname(inId) || 'Gardien', outN = pname(outId);
  const comm = commentKeeper(outId, inId);
  const kidPill = kid && inId === kid ? '<div class="fx-kid-pill">⭐ ' + esc(inN.toUpperCase()) + ' PASSE AU GOAL !</div>' : '';
  fxPush(o => {
    o.classList.add('lite');
    o.innerHTML = '<div class="fx-in">' + kidPill + '<div style="font-size:64px;line-height:1">🧤</div><b class="big">GARDIEN !</b><div class="fx-slot"></div><div class="who"><span>' + esc(inN) + '</span></div>' +
      '<small>' + (outN ? esc(outN) + ' ➔ ' + esc(inN) : esc(inN) + ' dans les cages') + (min ? ' · ' + num(min) + '\'' : '') + '</small><div class="fx-comm">' + esc(comm) + '</div></div>';
    const cv = fxCardCanvas(inId, .3);
    if (cv) o.querySelector('.fx-slot').appendChild(cv);
    sfxWhistle([.24], .55);
    return 3200;
  });
}
function fxSub(m, outId, inId, min) {
  const kid = suiviId(), inN = pname(inId), outN = pname(outId);
  const comm = commentSub(outId, inId);
  const kidPill = kid && inId === kid ? '<div class="fx-kid-pill">⭐ ' + esc(inN.toUpperCase()) + ' ENTRE EN JEU !</div>' : '';
  fxPush(o => {
    o.classList.add('lite');
    o.innerHTML = '<div class="fx-in">' + kidPill + '<div style="font-size:52px;line-height:1">🔄</div><b class="big" style="font-size:44px">REMPLACEMENT</b><div class="fx-slot"></div>' +
      '<div class="sc">' + (inN ? '<b style="color:#4CD08A">▲ ' + esc(inN) + '</b>' : '') + (inN && outN ? ' · ' : '') + (outN ? '<span style="color:#FF8A80">▼ ' + esc(outN) + '</span>' : '') + '</div>' +
      (min ? '<small>' + num(min) + '\' de jeu</small>' : '') + '<div class="fx-comm">' + esc(comm) + '</div></div>';
    if (inId) { const cv = fxCardCanvas(inId, .28); if (cv) o.querySelector('.fx-slot').appendChild(cv); }
    sfxWhistle([.18], .45);
    return 3000;
  });
}

/* Surveillance en direct pour les spectateurs (parents, coachs, et admin en aperçu Score en direct) */
let FX_SNAP = null, LS_SCORE_POP = '';
function liveSnapNow() {
  const out = {};
  rows('Matchs').forEach(m => {
    if (m.statut !== 'en_cours') return;
    const c = chronoOf(m), hist = compoHistOf(m);
    out[m.id] = { mt: !!c.mt, half: c.half || 1, histLen: hist.length, gk: (m.compo && m.compo.places && m.compo.places[0]) || '', goals: goalsOf(m.id).map(g => Object.assign({}, g)) };
  });
  return out;
}
function dllLiveWatch() {
  const curSnap = liveSnapNow(), prev = FX_SNAP;
  FX_SNAP = curSnap;
  const onWatch = typeof cur === 'function' && cur().s === 'livescore' && !(cur().p || {}).demo;
  if (!prev || document.visibilityState !== 'visible' || !liveFxOn() || (isAdmin() && !onWatch)) return;
  Object.keys(curSnap).forEach(mid => {
    const m = DB.Matchs[mid]; if (!m) return;
    if (!prev[mid]) { fxKickoff(m); return; }
    const p = prev[mid], c = curSnap[mid];
    const pIds = new Set(p.goals.map(g => g.id)), cIds = new Set(c.goals.map(g => g.id));
    p.goals.filter(g => !cIds.has(g.id)).forEach(g => { LS_SCORE_POP = mid; fxVar(m, g); });
    const added = c.goals.filter(g => !pIds.has(g.id));
    if (added.length) {
      LS_SCORE_POP = mid;
      let sp = 0, sc = 0; const cnt = {};
      c.goals.forEach(g => {
        const b0 = sp, c0 = sc;
        if (g.camp === 'eux') sc++; else sp++;
        let scC = 0;
        if (g.camp === 'nous' && g.buteur && !g.special) { cnt[g.buteur] = (cnt[g.buteur] || 0) + 1; scC = cnt[g.buteur]; }
        if (!pIds.has(g.id)) fxGoal(m, g, sp, sc, { comment: commentGoal(m, g, b0, c0, sp, sc, scC), scorerCount: scC });
      });
    }
    if (c.histLen > p.histLen) {
      const hist = compoHistOf(m);
      for (let i = Math.max(1, p.histLen); i < hist.length; i++) {
        const h = hist[i], evs = Array.isArray(h.evs) ? h.evs : diffCompoEvents(hist[i - 1].places, h.places, m.format);
        evs.forEach(ev => {
          if (ev.kind === 'gk') fxKeeper(m, ev.out, ev.in, h.min);
          else if (ev.kind === 'sub') fxSub(m, ev.out, ev.in, h.min);
        });
      }
    } else if (p.gk && c.gk && p.gk !== c.gk) {
      fxKeeper(m, p.gk, c.gk, curMinute(m));
    }
    if (!p.mt && c.mt) fxHalf(m);
    if (p.half === 1 && c.half === 2) fx2nd(m);
  });
  Object.keys(prev).forEach(mid => {
    if (!curSnap[mid] && DB.Matchs[mid] && isDone(DB.Matchs[mid])) fxEnd(DB.Matchs[mid]);
  });
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') fxStop(); else FX_SNAP = liveSnapNow(); });

/* ---------- 2c. Mode Démo « Score en direct » (Admin uniquement, 100 % en mémoire, 0 écriture Sheet) ---------- */
let DEMO_LS = null, DEMO_TIMERS = [];
function stopDemoAuto() { DEMO_TIMERS.forEach(clearTimeout); DEMO_TIMERS = []; }
function resetDemoMatch() {
  stopDemoAuto(); fxStop();
  const ps = roster(), S = curSeason() || {};
  const kid = suiviId() || (ps[0] && ps[0].id) || '';
  const others = ps.filter(x => x.id !== kid);
  const p1 = kid || (ps[0] && ps[0].id) || '', p2 = (others[0] && others[0].id) || p1, p3 = (others[1] && others[1].id) || p2;
  const placed = {};
  const allIds = ps.slice(0, 5).map(x => x.id);
  allIds.forEach((id, i) => { placed[i] = id; });
  const now = Date.now();
  const m = {
    id: '_demo_match', rencontre: '_demo_ev', adversaire: 'ES Torcy', phase: 'Poule A', format: '5',
    statut: 'en_cours', compo: { joueurs: ps.slice(0, 8).map(x => x.id), places: placed, hist: [{ min: 0, places: Object.assign({}, placed) }] },
    chrono: { start: now - 490000, off: 0, paused: null, half: 1, mt: false, h1: 0 }, tab: null
  };
  const g1 = { id: 'dg1', match: m.id, camp: 'nous', minute: 4, buteur: p1, passeur: p2 !== p1 ? p2 : '', special: '' };
  const g2 = { id: 'dg2', match: m.id, camp: 'eux', minute: 7, buteur: '', passeur: '', special: '' };
  DEMO_LS = {
    m, e: { id: '_demo_ev', type: 'tournoi', titre: 'Tournoi Démo · ' + (S.club || 'Club'), date: todayIso(), lieu: 'dom', format: '8', mitemps: '2x15', statut: 'en_cours' },
    cfg: { n: 2, min: 15 }, goals: [g1, g2], p1, p2, p3, auto: false
  };
  return DEMO_LS;
}
function demoAdvance(sec) {
  if (!DEMO_LS) resetDemoMatch();
  const c = DEMO_LS.m.chrono;
  if (!c.start) c.start = Date.now();
  c.start -= (sec || 115) * 1000;
}
function demoScoreNow() {
  let p = 0, c = 0;
  (DEMO_LS ? DEMO_LS.goals : []).forEach(g => { if (g.camp === 'eux') c++; else p++; });
  return { p, c };
}
function demoSimAction(kind) {
  if (!DEMO_LS) resetDemoMatch();
  const D = DEMO_LS, m = D.m, c = m.chrono;
  if (kind === 'reset') { resetDemoMatch(); render(); return; }
  if (kind === 'auto') {
    if (D.auto) { stopDemoAuto(); D.auto = false; render(); return; }
    resetDemoMatch(); DEMO_LS.auto = true;
    const seq = [
      [0, 'kickoff'], [3500, 'goal_pass'], [8900, 'goal_opp'], [13600, 'half'],
      [17600, 'second'], [21100, 'goal_csc'], [26400, 'goal_assist_kid'], [31800, 'end']
    ];
    DEMO_TIMERS = seq.map(([ms, k], i) => setTimeout(() => {
      if (!DEMO_LS || cur().s !== 'livescore' || !cur().p.demo) { stopDemoAuto(); return; }
      demoSimAction(k);
      if (i === seq.length - 1) { DEMO_LS.auto = false; setTimeout(render, 4400); }
    }, ms));
    render(); return;
  }
  if (kind === 'kickoff') {
    m.statut = 'en_cours'; D.goals = [];
    Object.assign(c, { start: Date.now() - 10000, off: 0, paused: null, half: 1, mt: false, h1: 0, end: 0 });
    render(); fxKickoff(m); return;
  }
  if (kind === 'half') {
    m.statut = 'en_cours'; c.half = 1; c.mt = true; c.h1 = D.cfg.min * 60000; c.paused = Date.now();
    render(); fxHalf(m, demoScoreNow()); return;
  }
  if (kind === 'second') {
    m.statut = 'en_cours'; Object.assign(c, { half: 2, mt: false, start: Date.now() - 15000, off: 0, paused: null, end: 0 });
    render(); fx2nd(m); return;
  }
  if (kind === 'end') {
    m.statut = 'termine'; c.mt = false; c.end = Date.now();
    render(); fxEnd(m, demoScoreNow()); return;
  }
  if (kind === 'var') {
    const last = D.goals.pop(); if (!last) return toast('Aucun but à annuler.');
    LS_SCORE_POP = m.id; render(); fxVar(m, last); return;
  }
  if (kind === 'gk') {
    demoAdvance(70);
    const beforeMin = c.half === 2 ? D.cfg.min * 60000 : 0;
    const min = Math.max(1, Math.min(D.cfg.min * 2, Math.floor((beforeMin + Math.max(0, Date.now() - c.start)) / 60000) + 1));
    const prev = Object.assign({}, m.compo.places), curGk = prev[0] || '';
    const nextGk = curGk === D.p1 ? (D.p2 !== D.p1 ? D.p2 : curGk) : D.p1;
    if (!nextGk || nextGk === curGk) return toast('Ajoute au moins 2 joueurs dans l\'effectif.');
    const next = Object.assign({}, prev);
    const oldSlot = Object.keys(next).find(k => next[k] === nextGk);
    next[0] = nextGk;
    if (oldSlot != null && curGk) next[oldSlot] = curGk;
    m.compo.places = next;
    m.compo.hist.push({ min, places: Object.assign({}, next), evs: [{ kind: 'gk', out: curGk, in: nextGk }] });
    render(); fxKeeper(m, curGk, nextGk, min); return;
  }
  if (kind === 'sub') {
    demoAdvance(70);
    const beforeMin = c.half === 2 ? D.cfg.min * 60000 : 0;
    const min = Math.max(1, Math.min(D.cfg.min * 2, Math.floor((beforeMin + Math.max(0, Date.now() - c.start)) / 60000) + 1));
    const prev = Object.assign({}, m.compo.places), onPitch = new Set(Object.values(prev));
    const bench = (m.compo.joueurs || []).filter(x => !onPitch.has(x));
    if (!bench.length) return toast('Aucun remplaçant disponible pour la démo.');
    const inId = bench[0], outSlot = Object.keys(prev).find(k => k !== '0') || '0', outId = prev[outSlot];
    const next = Object.assign({}, prev); next[outSlot] = inId;
    m.compo.places = next;
    m.compo.hist.push({ min, places: Object.assign({}, next), evs: [{ kind: 'sub', out: outId, in: inId }] });
    render(); fxSub(m, outId, inId, min); return;
  }
  if (m.statut === 'termine' || c.mt) { m.statut = 'en_cours'; c.mt = false; c.paused = null; c.end = 0; }
  demoAdvance(105);
  const b0 = demoScoreNow(), beforeMin = c.half === 2 ? D.cfg.min * 60000 : 0;
  const min = Math.max(1, Math.min(D.cfg.min * 2, Math.floor((beforeMin + Math.max(0, Date.now() - c.start)) / 60000) + 1));
  const g = { id: 'dg_' + Date.now() + Math.floor(Math.random() * 99), match: m.id, camp: 'nous', minute: min, buteur: '', passeur: '', special: '' };
  if (kind === 'goal_pass') { g.buteur = D.p1; g.passeur = D.p2 !== D.p1 ? D.p2 : ''; }
  else if (kind === 'goal_solo') { g.buteur = D.p3 || D.p1; }
  else if (kind === 'goal_assist_kid') { g.buteur = D.p2 !== D.p1 ? D.p2 : D.p1; g.passeur = D.p1 !== g.buteur ? D.p1 : ''; }
  else if (kind === 'goal_csc') { g.special = 'csc'; }
  else if (kind === 'goal_opp') { g.camp = 'eux'; }
  D.goals.push(g);
  const a1 = demoScoreNow();
  const cnt = g.buteur ? D.goals.filter(x => x.camp === 'nous' && x.buteur === g.buteur && !x.special).length : 0;
  const comm = commentGoal(m, g, b0.p, b0.c, a1.p, a1.c, cnt);
  LS_SCORE_POP = m.id; render();
  fxGoal(m, g, a1.p, a1.c, { comment: comm, scorerCount: cnt });
}

/* ---------- 3. Analyse des faits marquants & « La Rédac » (100 % positive, personnalisée, zéro doublon) ---------- */
function eventPlayerStats(e, singleMatch) {
  const ms = singleMatch ? [singleMatch] : matchesOf(e.id).filter(isDone);
  const map = {};
  const ensure = id => {
    if (!player(id)) return null;
    return map[id] || (map[id] = {
      id, p: player(id), mj: 0, v: 0, n: 0, d: 0, b: 0, pd: 0, ga: 0,
      maxB: 0, maxPd: 0, doubs: 0, trips: 0, quads: 0, comp: 0,
      gkM: 0, cs: 0, bcM: 0, bpM: 0, decGoals: 0, duo: {}
    });
  };
  ms.forEach(m => {
    const s = score(m), res = result(m), gs = goalsOf(m.id);
    const present = new Set((m.compo && m.compo.joueurs) || []);
    gs.forEach(g => { if (g.camp === 'nous') { if (g.buteur && player(g.buteur)) present.add(g.buteur); if (g.passeur && player(g.passeur)) present.add(g.passeur); } });
    present.forEach(id => {
      const o = ensure(id); if (!o) return;
      o.mj++;
      if (res === 'V') o.v++; else if (res === 'N') o.n++; else o.d++;
      o.bcM += s.c; o.bpM += s.p;
      if (isGkMatch(m, id)) { o.gkM++; if (s.c === 0) o.cs++; }
      else if (s.c === 0) o.cs++;
      const ln = playerLine(m, id);
      o.b += ln.b; o.pd += ln.pd; o.ga += ln.b + ln.pd;
      if (ln.b > o.maxB) o.maxB = ln.b;
      if (ln.pd > o.maxPd) o.maxPd = ln.pd;
      if (ln.b >= 4) o.quads++; else if (ln.b === 3) o.trips++; else if (ln.b === 2) o.doubs++;
      if (ln.b >= 1 && ln.pd >= 1) o.comp++;
    });
    let a = 0, b = 0;
    gs.forEach(g => {
      const before = a - b;
      if (g.camp === 'eux') b++; else a++;
      const after = a - b;
      if (g.camp === 'nous') {
        if (g.buteur && map[g.buteur] && (before === 0 || after === 0 || (before < 0 && after >= 0))) map[g.buteur].decGoals++;
        if (g.buteur && g.passeur && g.buteur !== g.passeur && map[g.buteur] && map[g.passeur]) {
          map[g.buteur].duo[g.passeur] = (map[g.buteur].duo[g.passeur] || 0) + 1;
          map[g.passeur].duo[g.buteur] = (map[g.passeur].duo[g.buteur] || 0) + 1;
        }
      }
    });
  });
  const list = Object.values(map).sort((a, b) => b.ga - a.ga || b.b - a.b || b.pd - a.pd || b.mj - a.mj || a.p.nom.localeCompare(b.p.nom));
  list.forEach(o => {
    const dKeys = Object.keys(o.duo).sort((a, b) => o.duo[b] - o.duo[a]);
    o.bestDuo = dKeys[0] && o.duo[dKeys[0]] >= 2 ? { id: dKeys[0], n: o.duo[dKeys[0]] } : null;
    o.bcAvg = o.mj ? o.bcM / o.mj : 99;
  });
  return { ms, list };
}

function stableHash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/* Attribution d'un titre animé + texte Rédac unique (0 doublon dans la rencontre, 100 % positif) */
function buildHighlightsAndRedac(e, singleMatch) {
  return memo('redac|' + (e && e.id || '') + '|' + (singleMatch ? singleMatch.id : ''), () => buildHighlightsAndRedac_(e, singleMatch));
}
function buildHighlightsAndRedac_(e, singleMatch) {
  const { ms, list } = eventPlayerStats(e, singleMatch);
  if (!list.length) return [];
  const totalMs = ms.length || 1;
  const maxGA = Math.max(0, ...list.map(x => x.ga));
  const maxPd = Math.max(0, ...list.map(x => x.pd));
  const maxB = Math.max(0, ...list.map(x => x.b));
  const scopeNm = singleMatch ? ('vs ' + (singleMatch.adversaire || 'l\'adversaire')) : (evTitle(e));
  const seedBase = (singleMatch ? singleMatch.id : e.id) + '|';
  const usedTags = new Set();
  const usedLines = new Set();

  const pickLine = (key, variants, ctx) => {
    const h = stableHash(seedBase + ctx.id + '|' + key);
    for (let i = 0; i < variants.length; i++) {
      const idx = (h + i) % variants.length;
      const sig = key + '#' + idx;
      if (!usedLines.has(sig)) { usedLines.add(sig); return variants[idx]; }
    }
    return variants[h % variants.length];
  };

  return list.map(o => {
    const nm = o.p.nom;
    const isMulti = totalMs > 1;
    const gaTxt = o.ga ? (o.b ? o.b + ' but' + (o.b > 1 ? 's' : '') : '') + (o.b && o.pd ? ' et ' : '') + (o.pd ? o.pd + ' passe' + (o.pd > 1 ? 's' : '') + ' D' : '') : '';
    let role;

    if (o.maxB >= 4 || (isMulti && o.b >= 6)) {
      role = {
        k: 'quad', ic: '👑', anim: 'pulse', tag: o.maxB >= 4 ? 'Quadruplé royal !' : 'En feu absolu !',
        lines: [
          nm + ' a enflammé le terrain avec ' + o.b + ' buts' + (o.pd ? ' et ' + o.pd + ' caviar' + (o.pd > 1 ? 's' : '') : '') + ' ! Un vrai festival offensif devant les cages.',
          'Quelle tornade ! ' + nm + ' a fait trembler les filets ' + o.b + ' fois aujourd\'hui (' + o.ga + ' G/A). Impossible à arrêter !',
          'Showtime signé ' + nm + ' : ' + o.b + ' buts au compteur' + (isMulti ? ' sur l\'ensemble des matchs' : '') + ', avec le sourire et une efficacité bluffante !'
        ]
      };
    } else if (o.maxB >= 3 || (isMulti && o.b >= 3 && !usedTags.has('hat'))) {
      role = {
        k: 'hat', ic: '🎩', anim: 'hat', tag: 'Coup du chapeau !',
        lines: [
          'Chapeau l\'artiste ! ' + nm + ' sort le grand tour de magie avec ' + o.b + ' buts' + (o.pd ? ' et ' + o.pd + ' passe' + (o.pd > 1 ? 's' : '') + ' D' : '') + ' ' + scopeNm + '.',
          'Abracadabra ! ' + nm + ' claque ' + o.b + ' buts pleins de sang-froid et repart avec le ballon du match sous le bras.',
          'Le magicien du jour s\'appelle ' + nm + ' ! ' + o.b + ' frappes au fond des filets pour régaler toute l\'équipe.'
        ]
      };
    } else if ((o.pd >= 3 || (o.pd >= 2 && o.pd === maxPd)) && !usedTags.has('maestro')) {
      role = {
        k: 'maestro', ic: '🪄', anim: 'pulse', tag: 'Le Maestro !',
        lines: [
          'Chef d\'orchestre de l\'équipe, ' + nm + ' a distribué ' + o.pd + ' caviars' + (o.b ? ' et ajouté ' + o.b + ' but' + (o.b > 1 ? 's' : '') : '') + ' (' + o.ga + ' G/A) ! Quelle vision du jeu !',
          'Des passes millimétrées : ' + nm + ' a régalé ses coéquipiers avec ' + o.pd + ' passes décisives. Toujours la tête levée !',
          'Baguette magique au pied, ' + nm + ' a mis les copains sur orbite (' + o.pd + ' passes D' + (o.b ? ' + ' + o.b + ' but' + (o.b > 1 ? 's' : '') : '') + '). Quel sens du collectif !'
        ]
      };
    } else if (o.ga === maxGA && o.ga >= 3 && o.b >= 1 && o.pd >= 1 && !usedTags.has('ga')) {
      role = {
        k: 'ga', ic: '⚡', anim: 'pulse', tag: 'Monsieur G/A !',
        lines: [
          'Partout à la fois ! ' + nm + ' signe ' + gaTxt + ' (' + o.ga + ' G/A au total) : aussi précieux à la passe qu\'à la finition.',
          'Impact maximal pour ' + nm + ' avec ' + o.ga + ' G/A (' + gaTxt + '). Un moteur offensif qui tire tout le groupe vers le haut !',
          'Buteur et passeur, ' + nm + ' a illuminé ' + scopeNm + ' avec ' + o.ga + ' contributions décisives (' + gaTxt + '). Bravo !'
        ]
      };
    } else if (o.maxB === 2 || (o.b >= 2 && !usedTags.has('doub'))) {
      role = {
        k: 'doub', ic: '🔥', anim: 'pulse', tag: o.maxB >= 2 ? 'Doublé en feu !' : 'Buteur clinique !',
        lines: [
          'Deux fois dans la lucarne ! ' + nm + ' s\'offre ' + o.b + ' buts' + (o.pd ? ' et ' + o.pd + ' passe' + (o.pd > 1 ? 's' : '') + ' D' : '') + ' avec un sacré sens du but.',
          'Toujours au bon endroit au bon moment : ' + nm + ' plante ' + o.b + ' buts précieux pour l\'équipe !',
          'Belle réussite devant le but pour ' + nm + ' (' + gaTxt + '). De la détermination et de la précision !'
        ]
      };
    } else if (o.comp >= 1 && !usedTags.has('comp')) {
      role = {
        k: 'comp', ic: '🌟', anim: 'pulse', tag: 'Performance complète !',
        lines: [
          'Buteur et passeur ! ' + nm + ' réussit un beau bilan (' + gaTxt + ') en brillant aussi bien pour conclure que pour faire briller les copains.',
          'Tout en justesse : ' + nm + ' combine ' + gaTxt + ' et montre un superbe esprit d\'équipe du début à la fin.',
          'Superbe partition de ' + nm + ' (' + gaTxt + ') : disponible, généreux dans l\'effort et décisif !'
        ]
      };
    } else if (o.gkM >= 1 && (o.cs >= 1 || o.bcAvg <= 1.2)) {
      role = {
        k: 'mur', ic: '🧤', anim: 'pulse', tag: 'Le Mur dans les cages !',
        lines: [
          'Impérial sur sa ligne ! ' + nm + ' a rassuré toute l\'équipe' + (o.cs ? ' avec ' + plural(o.cs, 'match sans encaisser de but', 'matchs sans encaisser de but') : '') + '. Des gants en or !',
          'Solide comme un roc devant son but, ' + nm + ' a multiplié les belles interventions pour protéger l\'équipe !',
          'Quelle sérénité ! ' + nm + ' a gardé les cages avec courage et concentration' + (o.ga ? ' et a même contribué devant (' + gaTxt + ') !' : '.')
        ]
      };
    } else if (o.bestDuo && !usedTags.has('duo')) {
      role = {
        k: 'duo', ic: '🤝', anim: 'pulse', tag: 'Duo de feu !',
        lines: [
          'Connexion télépathique avec ' + pname(o.bestDuo.id) + ' (' + o.bestDuo.n + ' buts combinés) ! ' + nm + ' finit avec ' + gaTxt + ' et un super jeu en une-deux.',
          nm + ' et ' + pname(o.bestDuo.id) + ' se sont trouvés les yeux fermés aujourd\'hui ! Bilan solide pour ' + nm + ' : ' + gaTxt + '.',
          'Belle complicité sur le terrain : ' + nm + ' a fait vibrer l\'attaque avec ' + pname(o.bestDuo.id) + ' (' + gaTxt + ').'
        ]
      };
    } else if (o.pd >= 1 && o.b === 0) {
      role = {
        k: 'caviar', ic: '👟', anim: 'pulse', tag: o.pd > 1 ? 'Roi des caviars !' : 'Passeur en or !',
        lines: [
          'Généreux comme tout ! ' + nm + ' offre ' + plural(o.pd, 'passe décisive', 'passes décisives') + ' sur un plateau à ses coéquipiers. L\'esprit collectif incarné !',
          'Le jeu collectif avant tout : ' + nm + ' délivre ' + (o.pd > 1 ? o.pd + ' superbes caviars' : 'un superbe caviar') + ' et fluidifie tout le jeu de l\'équipe.',
          'Toujours tourné vers les autres, ' + nm + ' s\'illustre avec ' + (o.pd > 1 ? o.pd + ' passes décisives' : 'une passe décisive') + ' pleine de lucidité !'
        ]
      };
    } else if (o.b >= 1) {
      role = {
        k: 'buteur', ic: '🎯', anim: 'pulse', tag: o.decGoals ? 'Buteur décisif !' : 'Dans la lucarne !',
        lines: [
          'Plein de sang-froid ! ' + nm + ' trouve le chemin des filets (' + gaTxt + ') et récompense tous ses appels.',
          'Belle frappe récompensée pour ' + nm + ' (' + gaTxt + ') ! Toujours prêt à saisir la moindre occasion.',
          nm + ' a apporté sa pierre à l\'édifice avec ' + gaTxt + ' et une belle énergie sur tout le terrain !'
        ]
      };
    } else if ((o.p.poste === 'DEF' || o.p.poste === 'GB' || o.cs >= 1 || o.bcAvg <= 1.5) && !usedTags.has('patron')) {
      role = {
        k: 'patron', ic: '🛡️', anim: 'pulse', tag: 'Le Patron de la défense !',
        lines: [
          'Solide et attentif derrière ! ' + nm + ' a verrouillé les couloirs' + (o.cs ? ' (' + plural(o.cs, 'clean sheet', 'clean sheets') + ')' : '') + ' et permis à toute l\'équipe de jouer sereinement.',
          'Véritable rempart ! Même sans apparaître au tableau des buteurs, ' + nm + ' a coupé plein d\'actions adverses et lancé les contre-attaques.',
          'On ne passe pas ! ' + nm + ' a assuré la sécurité derrière pendant ' + (o.mj > 1 ? 'les ' + o.mj + ' matchs' : 'tout le match') + '. Un travail précieux pour toute l\'équipe !'
        ]
      };
    } else if (isMulti && o.mj === totalMs && !usedTags.has('moteur')) {
      role = {
        k: 'moteur', ic: '🚀', anim: 'pulse', tag: 'Moteur de l\'équipe !',
        lines: [
          'Infatigable du premier au dernier coup de sifflet ! Présent sur les ' + o.mj + ' matchs, ' + nm + ' n\'a jamais baissé les bras et a couru pour tout le monde.',
          'Pile électrique ! ' + nm + ' a enchaîné les ' + o.mj + ' matchs avec une belle combativité, en aidant autant en défense qu\'en attaque.',
          'Quelle endurance ! ' + nm + ' a été de tous les combats sur les ' + o.mj + ' rencontres. Le genre de coéquipier qu\'on adore avoir dans son équipe !'
        ]
      };
    } else {
      role = {
        k: 'guerrier', ic: '💪', anim: 'pulse', tag: ['Guerrier collectif !', 'Esprit d\'équipe !', 'Toujours présent !', 'Super battant !'][stableHash(seedBase + o.id) % 4],
        lines: [
          'Super engagement de ' + nm + ' aujourd\'hui ! Toujours disponible pour les copains, courageux dans les duels et souriant sur le terrain.',
          nm + ' a montré un magnifique esprit d\'équipe sur ' + (isMulti ? plural(o.mj, 'son match', 'ses ' + o.mj + ' matchs') : 'ce match') + ' : de la générosité, du pressing et de l\'entraide !',
          'Bravo à ' + nm + ' pour son sérieux et sa combativité ! Des efforts invisibles dans les chiffres mais essentiels pour faire avancer le collectif.',
          'Belle énergie signée ' + nm + ' ! Toujours impliqué pour récupérer les ballons et encourager les coéquipiers.'
        ]
      };
    }

    usedTags.add(role.k);
    const text = pickLine(role.k, role.lines, o).replace(/ ([!?:;])/g, '\u00A0$1');
    return {
      id: o.id, name: nm, poste: posteLbl(o.p.poste),
      ic: role.ic, anim: role.anim, tag: role.tag.replace(/ ([!?:;])/g, '\u00A0$1'), text,
      b: o.b, pd: o.pd, ga: o.ga, mj: o.mj, cs: o.cs
    };
  });
}

function redacSectionHtml(e, singleMatch) {
  const items = buildHighlightsAndRedac(e, singleMatch);
  if (!items.length) return '';
  const pid = suiviId();
  const keyAttr = singleMatch ? 'data-m="' + esc(singleMatch.id) + '"' : 'data-ev="' + esc(e.id) + '"';
  let h = '<div class="redac-card"><div class="redac-head"><b>📰 La Rédac</b><button type="button" class="chip" style="min-height:32px;padding:0 10px;font-size:12px" data-a="redacShare" ' + keyAttr + '>' + ICON.share + 'Partager</button></div>';
  h += '<p class="mu" style="margin-top:-4px">Le mot positif du journal pour chaque joueur du ' + (singleMatch ? 'match' : TYPE_LBL[e.type].toLowerCase()) + '.</p>';
  items.forEach(it => {
    const statPills = (it.b || it.pd) ? '<span class="sci" style="margin-left:auto">' + icBP(it.b, it.pd) + '</span>' : '';
    h += '<div class="redac-item' + (it.id === pid ? ' me' : '') + '"><span class="redac-ic" aria-hidden="true">' + it.ic + '</span><div class="redac-txt"><div class="redac-top"><b>' + esc(it.name) + '</b><span class="redac-tag">' + esc(it.tag) + '</span>' + statPills + '</div><p class="redac-p">' + esc(it.text) + '</p></div></div>';
  });
  h += '</div>';
  return h;
}

ACT.redacShare = async (el, d) => {
  const m = d.m ? DB.Matchs[d.m] : null;
  const e = m ? DB.Rencontres[m.rencontre] : DB.Rencontres[d.ev];
  if (!e) return;
  const S = DB.Saisons[e.saison] || curSeason() || {};
  const items = buildHighlightsAndRedac(e, m);
  if (!items.length) return;
  const head = '📰 LA RÉDAC — ' + (m ? ('vs ' + (m.adversaire || '?')) : evTitle(e)) + (e.date ? ' (' + fdate(e.date, true) + ')' : '');
  const body = items.map(it => it.ic + ' ' + it.name + ' — ' + it.tag + '\n' + it.text).join('\n\n');
  const sig = [S.club, S.categorie].filter(Boolean).join(' ');
  const txt = head + '\n\n' + body + (sig ? '\n\n— ' + sig : '');
  try { if (navigator.share) { await navigator.share({ text: txt }); return; } } catch (er) { if (er && er.name === 'AbortError') return; }
  openSheet('<h2>La Rédac à partager</h2><textarea class="inp" style="height:220px;padding:10px;white-space:pre-wrap" readonly>' + esc(txt) + '</textarea><div class="row"><button type="button" class="btn2" id="rdCopy">Copier</button><a class="btn" href="https://wa.me/?text=' + encodeURIComponent(txt) + '" target="_blank" rel="noopener">WhatsApp</a></div><button type="button" class="btn2" data-a="sheetClose">Fermer</button>');
  $('#rdCopy').onclick = async () => { try { await navigator.clipboard.writeText(txt); toast('Texte copié'); } catch (er) { toast('Copie impossible'); } };
};

/* ---------- 4. Lecteur vidéo cinématique (Highlights de match & Film de plateau / tournoi) ---------- */
let HL_ACTIVE = null;
function openHighlightsPlayer(title, slides) {
  if (!slides || !slides.length) return toast('Aucun temps fort disponible.');
  if (HL_ACTIVE) HL_ACTIVE.close();
  const ov = document.createElement('div');
  ov.className = 'hl-ov';
  ov.innerHTML =
    '<div class="hl-bars">' + slides.map(() => '<div class="hl-bar"><i></i></div>').join('') + '</div>' +
    '<div class="hl-top"><span class="ttl">' + esc(title) + '</span><button type="button" class="hl-ctl" id="hlSound" aria-label="Son"></button><button type="button" class="hl-ctl" id="hlPause" aria-label="Pause">❚❚</button><button type="button" class="hl-ctl" id="hlClose" aria-label="Fermer">✕</button></div>' +
    '<div class="hl-body" id="hlBody"></div>' +
    '<button type="button" class="hl-tap-l" id="hlTapL" aria-label="Scène précédente"></button>' +
    '<button type="button" class="hl-tap-r" id="hlTapR" aria-label="Scène suivante"></button>' +
    '<div class="hl-nav"><button type="button" id="hlPrev">‹ Précédent</button><span class="hl-cnt" id="hlCnt"></span><button type="button" id="hlNext">Suivant ›</button></div>';
  document.body.appendChild(ov);
  document.body.style.overflow = 'hidden';

  let idx = 0, paused = false, sound = liveFxOn(), elapsed = 0, raf = 0, lastT = 0, timers = [];
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  const addTimer = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
  const bars = $$('.hl-bar', ov);
  const body = $('#hlBody', ov), cnt = $('#hlCnt', ov), btnPause = $('#hlPause', ov), btnSound = $('#hlSound', ov);
  const syncSoundBtn = () => { btnSound.textContent = sound ? '🔊' : '🔇'; };
  syncSoundBtn();

  const close = () => {
    cancelAnimationFrame(raf); clearTimers();
    ov.remove(); document.body.style.overflow = '';
    if (HL_ACTIVE && HL_ACTIVE.ov === ov) HL_ACTIVE = null;
  };
  const show = i => {
    cancelAnimationFrame(raf); clearTimers();
    idx = Math.max(0, Math.min(slides.length - 1, i));
    elapsed = 0; lastT = performance.now();
    bars.forEach((b, j) => { b.classList.toggle('done', j < idx); b.firstChild.style.width = j < idx ? '100%' : '0%'; });
    cnt.textContent = (idx + 1) + ' / ' + slides.length;
    $('#hlPrev', ov).disabled = idx === 0;
    $('#hlNext', ov).textContent = idx === slides.length - 1 ? 'Revoir ↻' : 'Suivant ›';
    body.innerHTML = '';
    const sl = slides[idx];
    sl.render(body, { sound, addTimer });
    const dur = sl.dur || 3600;
    const step = now => {
      if (!ov.isConnected) return;
      const dt = now - lastT; lastT = now;
      if (!paused) {
        elapsed += dt;
        const pct = Math.min(100, elapsed / dur * 100);
        bars[idx].firstChild.style.width = pct.toFixed(1) + '%';
        if (elapsed >= dur) {
          if (idx < slides.length - 1) { show(idx + 1); return; }
          paused = true; btnPause.textContent = '▶';
          return;
        }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };

  $('#hlClose', ov).onclick = close;
  $('#hlPrev', ov).onclick = $('#hlTapL', ov).onclick = () => { if (idx > 0) { paused = false; btnPause.textContent = '❚❚'; show(idx - 1); } };
  $('#hlNext', ov).onclick = $('#hlTapR', ov).onclick = () => {
    paused = false; btnPause.textContent = '❚❚';
    if (idx < slides.length - 1) show(idx + 1); else show(0);
  };
  btnPause.onclick = () => { paused = !paused; btnPause.textContent = paused ? '▶' : '❚❚'; lastT = performance.now(); };
  btnSound.onclick = () => { sound = !sound; syncSoundBtn(); if (sound) fxCtx(); };

  HL_ACTIVE = { ov, close };
  show(0);
}

/* A) Highlights d'un match terminé (façon résumé YouTube) */
function playMatchHighlights(mid) {
  const m = DB.Matchs[mid]; if (!m) return;
  const e = DB.Rencontres[m.rencontre] || {}, S = curSeason() || {}, gs = goalsOf(m.id), s = score(m);
  const cfg = mtCfg(m), slides = [];
  const clubBadgeLg = imgData(S.logo) ? '<img src="' + imgData(S.logo) + '" alt="" style="width:76px;height:76px;object-fit:contain">' : clubBadge(72);

  /* Scène 1 : Coup d'envoi */
  slides.push({
    dur: 3000,
    render(box, ctx) {
      box.innerHTML = '<span class="hl-pill">🎬 Highlights du match</span><div class="fx-wh">' + FX_WHISTLE + '</div>' +
        '<div style="display:flex;align-items:center;gap:18px;margin:4px 0">' + clubBadgeLg + '<span class="hl-title" style="font-size:34px">VS</span>' + VS(64) + '</div>' +
        '<div class="hl-title">' + esc(S.abrev || 'NOUS') + ' – ' + esc(m.adversaire || '?') + '</div>' +
        '<p class="hl-sub">' + esc([fdate(e.date, true), m.phase, LIEU_LBL[e.lieu], 'à ' + (m.format || e.format || 8)].filter(Boolean).join(' · ')) + '</p>';
      if (ctx.sound) ctx.addTimer(() => sfxWhistle([.5], .9, true), 150);
    }
  });

  /* Scènes de buts (+ mi-temps si 2 mi-temps) */
  let a = 0, b = 0, halfInserted = false;
  const halfMin = cfg.n === 2 && cfg.min ? cfg.min : 0;
  gs.forEach((g, gi) => {
    if (halfMin && !halfInserted && num(g.minute) > halfMin && gi > 0) {
      halfInserted = true;
      const ha = a, hb = b;
      slides.push({
        dur: 2400,
        render(box, ctx) {
          box.innerHTML = '<span class="hl-pill">⏸ Mi-temps · ' + halfMin + '\'</span><div class="fx-wh">' + FX_WHISTLE + '</div><div class="hl-title">MI-TEMPS</div><div class="fx-in"><div class="sc">' + esc(S.abrev || 'NOUS') + ' <b>' + ha + ' – ' + hb + '</b> ' + esc(advAbbr(m.adversaire)) + '</div></div>';
          if (ctx.sound) sfxWhistle([.2, .4], .85, true);
        }
      });
    }
    if (g.camp === 'eux') b++; else a++;
    const sp = a, sc = b, opp = g.camp === 'eux', csc = g.special === 'csc';
    const [px, py, where] = pickSpot(stableHash(g.id || String(gi)));
    const L = (22 + px * 2.76) / 320 * 100, T = (22 + py * 2) / 230 * 100;
    slides.push({
      dur: opp ? 3000 : 3800,
      render(box, ctx) {
        const who = opp ? (m.adversaire || 'Adversaire') : csc ? 'Contre son camp' : (g.buteur ? pname(g.buteur) : (S.abrev || 'Nous'));
        const sub = opp ? 'But adverse · ' + num(g.minute) + '\'' : [g.passeur ? '👟 Passe de ' + pname(g.passeur) : '', where, num(g.minute) + '\''].filter(Boolean).join(' · ');
        box.innerHTML = '<span class="hl-pill">' + (opp ? '⚽ But adverse · ' : '⚽ BUT ! · ') + num(g.minute) + '\'</span>' +
          '<div class="fx-stage" style="width:min(76vw,290px)"><div class="fx-gwrap">' + FX_GOAL_SVG + '<div class="fx-bpos" style="left:' + L.toFixed(1) + '%;top:' + T.toFixed(1) + '%"><div class="fx-bx"><div class="fx-by">' + fxBallSvg(opp) + '</div></div></div></div></div>' +
          '<div class="fx-in' + (opp ? ' opp' : '') + '" style="gap:5px"><div class="hl-slot"></div><div class="who" style="font-size:1.8rem">' + esc(who) + '</div><small>' + esc(sub) + '</small><div class="sc">' + esc(S.abrev || 'NOUS') + ' <b>' + sp + ' – ' + sc + '</b> ' + esc(advAbbr(m.adversaire)) + '</div></div>';
        const gw = box.querySelector('.fx-gwrap'), W = gw.clientWidth || 270, H = gw.clientHeight || 195, bp = box.querySelector('.fx-bpos');
        bp.style.setProperty('--sx', String(Math.round(W * .5 - W * L / 100)));
        bp.style.setProperty('--sy', String(Math.round(H * 1.35 - H * T / 100)));
        if (!opp && !csc && g.buteur) {
          const cv = fxCardCanvas(g.buteur, .28);
          if (cv) box.querySelector('.hl-slot').appendChild(cv);
        }
        if (ctx.sound) sfxKick(true);
        ctx.addTimer(() => {
          if (!box.isConnected) return;
          gw.classList.add('hit');
          const hc = box.querySelector('.hit'); if (hc) { hc.setAttribute('cx', String(22 + px * 2.76)); hc.setAttribute('cy', String(22 + py * 2)); }
          if (ctx.sound) { sfxNet(true); sfxCrowd(opp ? 'ooh' : 'cheer', true); }
          if (!opp) fxBurst(box, false);
        }, 580);
      }
    });
  });

  /* Scène Momentum + Top contributeurs du match */
  if (gs.length) {
    slides.push({
      dur: 3800,
      render(box) {
        const st = eventPlayerStats(e, m).list.filter(x => x.ga > 0).slice(0, 3);
        box.innerHTML = '<span class="hl-pill">📈 Momentum du match</span><div class="dmom" style="width:100%;max-width:350px;background:rgba(255,255,255,.07)"><div class="dmom-top"><b>Intensité</b><span>' + esc(S.abrev || 'Nous') + ' en haut · ' + esc(advAbbr(m.adversaire)) + ' en bas</span></div><canvas id="hlMom" style="width:100%"></canvas></div>' +
          (st.length ? '<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:4px">' + st.map(x => '<span class="hl-pill" style="background:rgba(255,255,255,.1);color:#fff;border-color:rgba(255,255,255,.22)">' + esc(x.p.nom) + ' · ' + x.ga + ' G/A</span>').join('') + '</div>' : '');
        const cv = $('#hlMom', box);
        if (cv) drawMomentum(cv, m, false);
      }
    });
  }

  /* Scène finale */
  const res = result(m);
  slides.push({
    dur: 4200,
    render(box, ctx) {
      const head = res === 'V' ? 'VICTOIRE !' : res === 'N' ? 'MATCH NUL' : 'TÊTE HAUTE !';
      const sub = res === 'V' ? 'Super match de toute l\'équipe !' : res === 'N' ? 'Match accroché, beau combat collectif !' : 'On apprend ensemble et on revient encore plus forts !';
      box.innerHTML = '<span class="hl-pill">🏁 Coup de sifflet final</span><div class="fx-wh">' + FX_WHISTLE + '</div><div class="hl-title">' + head + '</div>' +
        '<div class="fx-in"><div class="sc" style="font-size:1.15rem">' + esc(S.abrev || 'NOUS') + ' <b style="font-size:1.8rem">' + s.p + ' – ' + s.c + '</b> ' + esc(advAbbr(m.adversaire)) + '</div></div>' +
        '<p class="hl-sub">' + sub + '</p>';
      if (ctx.sound) sfxWhistle([.2, .2, .65], .9, true);
      if (res === 'V') { fxBurst(box, false); if (ctx.sound) ctx.addTimer(() => sfxFanfare(true), 450); }
    }
  });

  openHighlightsPlayer('Highlights · vs ' + (m.adversaire || ''), slides);
}

/* B) Film des faits marquants d'un plateau / tournoi */
function playEventHighlights(eid) {
  const e = DB.Rencontres[eid]; if (!e) return;
  const S = DB.Saisons[e.saison] || curSeason() || {};
  const ms = matchesOf(e.id).filter(isDone);
  if (!ms.length) return toast('Aucun match terminé pour le film.');
  const items = buildHighlightsAndRedac(e, null);
  let v = 0, n = 0, d = 0, bp = 0, bc = 0, bestM = null, bestDiff = -99;
  ms.forEach(m => {
    const s = score(m), r = result(m);
    if (r === 'V') v++; else if (r === 'N') n++; else d++;
    bp += s.p; bc += s.c;
    if (s.p - s.c > bestDiff || (s.p - s.c === bestDiff && bestM && s.p > score(bestM).p)) { bestDiff = s.p - s.c; bestM = m; }
  });
  const clubBadgeLg = imgData(S.logo) ? '<img src="' + imgData(S.logo) + '" alt="" style="width:82px;height:82px;object-fit:contain">' : clubBadge(76);
  const slides = [];

  /* Scène 1 : Générique */
  slides.push({
    dur: 3400,
    render(box, ctx) {
      box.innerHTML = '<span class="hl-pill">🎬 Film du ' + esc(TYPE_LBL[e.type].toLowerCase()) + '</span>' + clubBadgeLg +
        '<div class="hl-title">' + esc(evTitle(e)) + '</div>' +
        '<p class="hl-sub">' + esc([fdate(e.date, true), S.club, S.categorie].filter(Boolean).join(' · ')) + '</p>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:4px">' +
        '<span class="hl-pill" style="background:rgba(76,208,138,.2);color:#6FF0A8;border-color:#4CD08A">' + v + 'V · ' + n + 'N · ' + d + 'D</span>' +
        '<span class="hl-pill">⚽ ' + bp + ' buts marqués</span></div>';
      if (ctx.sound) sfxFanfare(true);
    }
  });

  /* Scène 2 : Tableau des matchs + plus beau match */
  slides.push({
    dur: 4200,
    render(box) {
      const bmSc = bestM ? score(bestM) : null;
      const highlightTxt = bestM && bmSc.p > bmSc.c ? '✨ Plus beau succès : ' + bmSc.p + '-' + bmSc.c + ' contre ' + bestM.adversaire + ' !' : ms.length + ' matchs disputés ensemble !';
      box.innerHTML = '<span class="hl-pill">📋 Les résultats</span><div class="hl-scores">' +
        ms.slice(0, 6).map((m, i) => {
          const s = score(m), r = result(m);
          return '<div class="hl-srow ' + r + '" style="animation-delay:' + (i * .1).toFixed(2) + 's"><span class="opp">vs ' + esc(m.adversaire) + '</span><span class="scv ' + RCLS[r] + '">' + s.p + '-' + s.c + '</span></div>';
        }).join('') + '</div><p class="hl-sub" style="margin-top:4px;color:var(--c2);font-weight:700">' + esc(highlightTxt) + '</p>';
    }
  });

  /* Scènes 3..K : Un moment clé personnalisé pour CHAQUE enfant présent ! */
  items.forEach(it => {
    slides.push({
      dur: 4400,
      render(box, ctx) {
        const icCls = it.anim === 'hat' ? 'hl-anim-ic hat' : 'hl-anim-ic';
        const statsLine = (it.b || it.pd)
          ? '<span>' + IC_BALL + ' ' + it.b + '</span><span>' + IC_BOOT + ' ' + it.pd + '</span><span style="color:#FFE28A">' + IC_GA + ' ' + it.ga + ' G/A</span>'
          : '<span>🏟️ ' + plural(it.mj, 'match', 'matchs') + '</span>' + (it.cs ? '<span>🧤 ' + plural(it.cs, 'clean sheet', 'clean sheets') + '</span>' : '');
        box.innerHTML = '<span class="hl-pill">Moment clé · ' + esc(it.poste) + '</span>' +
          '<div class="' + icCls + '"><span>' + it.ic + '</span><i class="sp sp1">✨</i><i class="sp sp2">✨</i></div>' +
          '<div class="hl-title" style="font-size:clamp(30px,9.5vw,44px)">' + esc(it.tag) + '</div>' +
          '<div class="hl-cslot"></div>' +
          '<div class="hero-me-stats" style="justify-content:center;margin-top:0">' + statsLine + '</div>' +
          '<p class="hl-sub">' + esc(it.text) + '</p>';
        const cv = fxCardCanvas(it.id, .4);
        if (cv) box.querySelector('.hl-cslot').appendChild(cv);
        if (it.ga >= 3 || it.anim === 'hat') {
          fxBurst(box, false);
          if (ctx.sound) sfxCrowd('cheer', true);
        } else if (ctx.sound) {
          sfxKick(true);
        }
      }
    });
  });

  /* Scène finale : Photo de famille de toute l'équipe */
  slides.push({
    dur: 4600,
    render(box, ctx) {
      box.innerHTML = '<span class="hl-pill">👏 Bravo ' + esc([S.club, S.categorie].filter(Boolean).join(' ')) + ' !</span>' +
        '<div class="hl-title">MERCI L\'ÉQUIPE !</div>' +
        '<div class="hl-team-grid" id="hlTeamGrid"></div>' +
        '<p class="hl-sub">' + items.length + ' joueurs · ' + bp + ' buts marqués · Rendez-vous au prochain ' + esc(TYPE_LBL[e.type].toLowerCase()) + ' !</p>';
      const grid = $('#hlTeamGrid', box);
      items.slice(0, 10).forEach(it => {
        const cv = fxCardCanvas(it.id, .18);
        if (cv) grid.appendChild(cv);
      });
      fxBurst(box, false);
      if (ctx.sound) sfxFanfare(true);
    }
  });

  openHighlightsPlayer('Film · ' + evTitle(e), slides);
}

ACT.playMatchHl = (el, d) => playMatchHighlights(d.id || cur().p.mid);
ACT.playEventHl = (el, d) => playEventHighlights(d.id || cur().p.eid);
ACT.lsReplay = (el, d) => {
  const m = DB.Matchs[d.mid || cur().p.mid]; if (!m) return;
  const feed = buildLiveFeed(m);
  const ev = feed.find(x => x.kind === 'goal' && x.id === d.id);
  if (!ev) return;
  const gs = goalsOf(m.id);
  let cnt = 0;
  for (const g of gs) { if (g.camp === 'nous' && g.buteur && g.buteur === ev.goal.buteur && !g.special) cnt++; if (g.id === ev.id) break; }
  const wasOff = !liveFxOn(); if (wasOff) setLiveFx(true);
  fxGoal(m, ev.goal, ev.bp, ev.bc, { comment: ev.text, scorerCount: cnt });
  if (wasOff) setTimeout(() => setLiveFx(false), 100);
};
ACT.demoLive = () => { if (!isAdmin()) return; resetDemoMatch(); go('livescore', { demo: 1, t: 'direct' }); };
ACT.demoSim = (el, d) => { if (!isAdmin()) return; demoSimAction(d.k); };
ACT.demoReplay = (el, d) => {
  if (!DEMO_LS) return;
  const feed = buildLiveFeed(DEMO_LS.m, { goals: DEMO_LS.goals, cfg: DEMO_LS.cfg, chrono: DEMO_LS.m.chrono, done: DEMO_LS.m.statut === 'termine' });
  const ev = feed.find(x => x.kind === 'goal' && x.id === d.id);
  if (!ev) return;
  fxGoal(DEMO_LS.m, ev.goal, ev.bp, ev.bc, { comment: ev.text });
};

window.DLL_FX = { fxKickoff, fxGoal, fxVar, fxHalf, fx2nd, fxEnd, fxKeeper, fxSub, dllLiveWatch, buildLiveFeed, liveFeedHtml, playMatchHighlights, playEventHighlights, redacSectionHtml, liveFxOn, setLiveFx, resetDemoMatch, demoSimAction, stopDemoAuto };
