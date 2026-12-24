/* Dans la Lucarne : V6.7 — Page « 🧠 Analyse » (Coach adjoint, 100 % réservée Admin & Coach, invisible aux parents) */
'use strict';

const AN_STORE_KEY = 'lucarne_an_opts';
function anLoadOpts() {
  const saved = (typeof LS !== 'undefined' && LS.get(AN_STORE_KEY, null)) || {};
  return {
    sid: saved.sid || '', // '' = saison courante, '*' = toutes saisons
    cat: saved.cat || 'all',
    tab: saved.tab || 'synth', // synth | postes | tactique | scouting
    lineupMode: saved.lineupMode === 'dev' ? 'dev' : 'perf',
    lineupFmt: saved.lineupFmt || '5',
    weighted: saved.weighted !== false, // true = moyenne pondérée, false = +/- pur
    onlyLiveHist: saved.onlyLiveHist !== false, // true = garde-fou V4.6+ (uniquement matchs avec compo.hist)
    minMatches: [1, 2, 3, 5].includes(num(saved.minMatches)) ? num(saved.minMatches) : 2,
    scoutKey: saved.scoutKey || '',
    simFmt: saved.simFmt || '5',
    simForm: saved.simForm || '',
    simPlaces: saved.simPlaces && typeof saved.simPlaces === 'object' ? saved.simPlaces : null,
    simPick: null
  };
}
const AN = anLoadOpts();
function anSaveOpts() {
  try {
    LS.set(AN_STORE_KEY, {
      sid: AN.sid,
      cat: AN.cat,
      tab: AN.tab,
      lineupMode: AN.lineupMode,
      lineupFmt: AN.lineupFmt,
      weighted: AN.weighted,
      onlyLiveHist: AN.onlyLiveHist,
      minMatches: AN.minMatches,
      scoutKey: AN.scoutKey,
      simFmt: AN.simFmt,
      simForm: AN.simForm,
      simPlaces: AN.simPlaces
    });
  } catch (e) {}
}

function anNormClub(name) {
  return String(name || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

function anSlotRole(fmt, formId, slotKey) {
  const k = String(slotKey);
  if (k === '0') return 'GB';
  const fDef = formationDef(fmt, formId);
  const idx = num(k);
  const s = fDef && fDef.slots && fDef.slots[idx];
  return (s && s[0]) || 'MIL';
}

/* Segmente un match en tranches de temps exactes à partir de compo.hist (ou compo de départ si absente) */
function anMatchSegments(m) {
  const dur = Math.max(1, num(matchDurationMin(m)) || 10);
  const hist = compoHistOf(m) || [];
  const mc = m.compo || { joueurs: [], places: {} };
  const fmt = String(m.format || (DB.Rencontres[m.rencontre] || {}).format || '5');
  if (!hist.length) {
    const places = mc.places || {};
    if (!Object.keys(places).length) return { dur, hasHist: false, segs: [] };
    return {
      dur,
      hasHist: false,
      segs: [{ start: 0, end: dur, min: dur, formation: formationOf(m), fmt, places }]
    };
  }
  const sorted = hist.slice().sort((a, b) => num(a.min) - num(b.min));
  const segs = [];
  for (let i = 0; i < sorted.length; i++) {
    const curS = sorted[i];
    const st = Math.max(0, Math.min(dur, num(curS.min)));
    const en = i + 1 < sorted.length ? Math.max(st, Math.min(dur, num(sorted[i + 1].min))) : dur;
    const len = en - st;
    if (len <= 0) continue;
    segs.push({
      start: st,
      end: en,
      min: len,
      formation: curS.formation || formationOf(m),
      fmt,
      places: curS.places || {}
    });
  }
  if (!segs.length && Object.keys(mc.places || {}).length) {
    segs.push({ start: 0, end: dur, min: dur, formation: formationOf(m), fmt, places: mc.places });
  }
  // V4.6+ : tout match suivi avec le système de compo en direct possède compo.hist (figé dès le coup d'envoi)
  const hasHist = Array.isArray(mc.hist) && mc.hist.length > 0;
  return { dur, hasHist, segs };
}

/* Moteur principal d'analyse Coach adjoint */
function computeCoachAnalysis(opts) {
  opts = opts || {};
  const sid = opts.sid || AN.sid || reg('saison');
  const cat = opts.cat || AN.cat || 'all';
  const minM = Math.max(1, num(opts.minMatches || AN.minMatches) || 2);
  const weighted = opts.weighted != null ? !!opts.weighted : !!AN.weighted;
  const onlyLiveHist = opts.onlyLiveHist != null ? !!opts.onlyLiveHist : !!AN.onlyLiveHist;

  const evs = sid === '*'
    ? Object.values(DB.Saisons).flatMap(s => eventsOf(s.id))
    : eventsOf(sid);

  const ms = [];
  let excludedOldCount = 0;
  evs.forEach(e => {
    if (!e || !TYPE_LBL[e.type]) return;
    matchesOf(e.id).filter(isDone).forEach(m => {
      if (cat && cat !== 'all') {
        const mc = matchCatOf(m);
        if (cat === 'noint' && mc === 'INT') return;
        if (cat !== 'noint' && mc !== cat) return;
      }
      const hasLiveCompo = Array.isArray(m.compo && m.compo.hist) && m.compo.hist.length > 0;
      if (onlyLiveHist && !hasLiveCompo) {
        excludedOldCount++;
        return;
      }
      ms.push({ m, e });
    });
  });

  let v = 0, n = 0, d = 0, gf = 0, ga = 0, assists = 0;
  let homeV = 0, homeN = 0, homeD = 0, homeGa = 0, homeM = 0;
  let awayV = 0, awayN = 0, awayD = 0, awayGa = 0, awayM = 0;
  let histCount = 0, startOnlyCount = 0;

  const roleMap = {}; // pid -> role -> stats
  const playerTotals = {}; // pid -> { id, mj, fieldMin, gkMin, benchMin, totalMin, recentMin }
  const formMap = {}; // formKey -> stats
  const duoAssists = {}; // "pass|but" -> n
  const pairMap = {}; // "a|b" -> { a, b, min, gf, ga, matchSet }
  const subImpacts = []; // { pid, mid, adv, deltaMin, kind }
  const oppMap = {}; // normKey -> { key, label, matches, v, n, d, gf, ga, forms, scorers, earlyGa, lateGa }
  const byCat = {}; // cat -> { v, n, d, m, gf, ga }
  const timing = [
    { lbl: "0–3'", lo: 0, hi: 3, p: 0, c: 0 },
    { lbl: "4–6'", lo: 4, hi: 6, p: 0, c: 0 },
    { lbl: "7–9'", lo: 7, hi: 9, p: 0, c: 0 },
    { lbl: "10'+", lo: 10, hi: 999, p: 0, c: 0 }
  ];
  const halves = { h1p: 0, h1c: 0, h2p: 0, h2c: 0, hCount: 0 };

  const recentSet = new Set(
    ms.slice()
      .sort((x, y) => String(y.e.date || '').localeCompare(String(x.e.date || '')) || num(y.m.ordre) - num(x.m.ordre))
      .slice(0, 5)
      .map(x => x.m.id)
  );

  function ensureRole(pid, role) {
    if (!roleMap[pid]) roleMap[pid] = {};
    if (!roleMap[pid][role]) {
      roleMap[pid][role] = {
        pid, role, min: 0, gf: 0, ga: 0, g: 0, a: 0, cs: 0,
        wins: 0, draws: 0, losses: 0, matchSet: new Set()
      };
    }
    return roleMap[pid][role];
  }
  function ensurePlayer(pid) {
    if (!playerTotals[pid]) {
      playerTotals[pid] = { id: pid, mj: 0, fieldMin: 0, gkMin: 0, benchMin: 0, totalMin: 0, recentMin: 0, g: 0, a: 0, roles: new Set() };
    }
    return playerTotals[pid];
  }

  ms.forEach(({ m, e }) => {
    const s = score(m);
    const r = result(m);
    const gs = goalsOf(m.id);
    const isHome = e.lieu === 'dom';
    const mc = matchCatOf(m) || 'U8';

    gf += s.p; ga += s.c;
    if (r === 'V') v++; else if (r === 'D') d++; else n++;
    if (isHome) { homeM++; homeGa += s.c; if (r === 'V') homeV++; else if (r === 'D') homeD++; else homeN++; }
    else { awayM++; awayGa += s.c; if (r === 'V') awayV++; else if (r === 'D') awayD++; else awayN++; }

    const bc = byCat[mc] || (byCat[mc] = { key: mc, m: 0, v: 0, n: 0, d: 0, gf: 0, ga: 0 });
    bc.m++; bc.gf += s.p; bc.ga += s.c;
    if (r === 'V') bc.v++; else if (r === 'D') bc.d++; else bc.n++;

    const { dur, hasHist, segs } = anMatchSegments(m);
    if (hasHist) histCount++; else startOnlyCount++;

    const cfg = mtCfg(m);
    const halfCut = cfg.n === 2 ? (cfg.min || Math.round(dur / 2)) : 999;
    if (cfg.n === 2) halves.hCount++;

    // Entrées en jeu (Super Subs)
    const entryMin = {};
    if (hasHist) {
      (compoHistOf(m) || []).forEach(h => {
        (h.evs || []).forEach(ev => {
          if ((ev.kind === 'sub' || ev.kind === 'gk') && ev.in) {
            entryMin[ev.in] = num(h.min);
          }
        });
      });
    }

    // Opponent scouting bucket
    const ok = anNormClub(m.adversaire);
    const isInt = mc === 'INT';
    const ob = (!isInt && ok) ? (oppMap[ok] || (oppMap[ok] = {
      key: ok, label: String(m.adversaire || '').trim(),
      matches: 0, v: 0, n: 0, d: 0, gf: 0, ga: 0,
      forms: {}, players: {}, earlyGa: 0, lateGa: 0, lastDate: ''
    })) : null;
    if (ob) {
      ob.matches++; ob.gf += s.p; ob.ga += s.c;
      if (r === 'V') ob.v++; else if (r === 'D') ob.d++; else ob.n++;
      const fKey = formationOf(m);
      const ofb = ob.forms[fKey] || (ob.forms[fKey] = { form: fKey, m: 0, v: 0, n: 0, d: 0, gf: 0, ga: 0 });
      ofb.m++; ofb.gf += s.p; ofb.ga += s.c;
      if (r === 'V') ofb.v++; else if (r === 'D') ofb.d++; else ofb.n++;
      if ((e.date || '') > ob.lastDate) ob.lastDate = e.date || '';
    }

    // Track temps de jeu match par joueur
    const squad = (m.compo && m.compo.joueurs) || [];
    const seenInMatch = new Set();
    const gkGaInMatch = {};
    const gkSeenInMatch = new Set();

    segs.forEach(seg => {
      const fKey = seg.formation || formationOf(m);
      const fb = formMap[fKey] || (formMap[fKey] = {
        form: fKey, fmt: seg.fmt, min: 0, gf: 0, ga: 0, assists: 0,
        matchSet: new Set(), v: 0, n: 0, d: 0, catRes: {}
      });
      fb.min += seg.min;
      if (!fb.matchSet.has(m.id)) {
        fb.matchSet.add(m.id);
        if (r === 'V') fb.v++; else if (r === 'D') fb.d++; else fb.n++;
        const fc = fb.catRes[mc] || (fb.catRes[mc] = { m: 0, v: 0, n: 0, d: 0 });
        fc.m++; if (r === 'V') fc.v++; else if (r === 'D') fc.d++; else fc.n++;
      }

      const onPitch = [];
      Object.entries(seg.places || {}).forEach(([slotK, pid]) => {
        if (!pid || !player(pid)) return;
        const role = anSlotRole(seg.fmt, seg.formation, slotK);
        const rs = ensureRole(pid, role);
        rs.min += seg.min;
        if (!rs.matchSet.has(m.id)) {
          rs.matchSet.add(m.id);
          if (r === 'V') rs.wins++; else if (r === 'D') rs.losses++; else rs.draws++;
        }
        const pt = ensurePlayer(pid);
        pt.totalMin += seg.min;
        if (recentSet.has(m.id)) pt.recentMin += seg.min;
        pt.roles.add(role);
        if (role === 'GB') { pt.gkMin += seg.min; gkSeenInMatch.add(pid); }
        else pt.fieldMin += seg.min;
        seenInMatch.add(pid);
        onPitch.push(pid);
      });

      // Paires simultanées sur le terrain
      const uniqPitch = Array.from(new Set(onPitch)).sort();
      for (let i = 0; i < uniqPitch.length; i++) {
        for (let j = i + 1; j < uniqPitch.length; j++) {
          const pk = uniqPitch[i] + '|' + uniqPitch[j];
          const pr = pairMap[pk] || (pairMap[pk] = { a: uniqPitch[i], b: uniqPitch[j], min: 0, gf: 0, ga: 0, matchSet: new Set() });
          pr.min += seg.min;
          pr.matchSet.add(m.id);
        }
      }
    });

    // Bench minutes
    squad.forEach(pid => {
      if (!pid || !player(pid)) return;
      const pt = ensurePlayer(pid);
      if (seenInMatch.has(pid)) pt.mj++;
      const played = segs.reduce((acc, sg) => acc + (Object.values(sg.places || {}).includes(pid) ? sg.min : 0), 0);
      const bMin = Math.max(0, dur - played);
      pt.benchMin += bMin;
    });

    // Goals mapped onto exact segment, timing buckets, halves, duos & opponent scouting
    gs.forEach(g => {
      const gm = Math.max(0, num(g.minute));
      const bkt = timing.find(b => gm >= b.lo && gm <= b.hi) || timing[timing.length - 1];
      if (g.camp === 'eux') bkt.c++; else bkt.p++;
      if (cfg.n === 2) {
        if (gm <= halfCut) { if (g.camp === 'eux') halves.h1c++; else halves.h1p++; }
        else { if (g.camp === 'eux') halves.h2c++; else halves.h2p++; }
      }
      if (ob && g.camp === 'eux') {
        if (gm <= 3) ob.earlyGa++;
        if (gm >= Math.max(4, dur - 3)) ob.lateGa++;
      }

      if (g.camp === 'nous' && g.passeur) {
        assists++;
        if (g.buteur && !g.special) {
          const dk = g.passeur + '|' + g.buteur;
          duoAssists[dk] = (duoAssists[dk] || 0) + 1;
        }
      }
      if (g.camp === 'nous' && g.buteur && !g.special) {
        const ptB = ensurePlayer(g.buteur); ptB.g++;
        if (ob) {
          const op = ob.players[g.buteur] || (ob.players[g.buteur] = { id: g.buteur, g: 0, a: 0 });
          op.g++;
        }
        if (entryMin[g.buteur] != null && gm >= entryMin[g.buteur] && gm - entryMin[g.buteur] <= 3) {
          subImpacts.push({ pid: g.buteur, mid: m.id, adv: m.adversaire, delta: gm - entryMin[g.buteur], kind: 'but' });
        }
      }
      if (g.camp === 'nous' && g.passeur) {
        const ptA = ensurePlayer(g.passeur); ptA.a++;
        if (ob) {
          const op = ob.players[g.passeur] || (ob.players[g.passeur] = { id: g.passeur, g: 0, a: 0 });
          op.a++;
        }
        if (entryMin[g.passeur] != null && gm >= entryMin[g.passeur] && gm - entryMin[g.passeur] <= 3) {
          subImpacts.push({ pid: g.passeur, mid: m.id, adv: m.adversaire, delta: gm - entryMin[g.passeur], kind: 'passe' });
        }
      }

      // Attribuer le but au segment actif
      let activeSeg = segs[segs.length - 1];
      for (let i = 0; i < segs.length; i++) {
        if (gm >= segs[i].start && gm <= segs[i].end) { activeSeg = segs[i]; break; }
      }
      if (activeSeg) {
        const fb = formMap[activeSeg.formation || formationOf(m)];
        if (fb) {
          if (g.camp === 'eux') fb.ga++;
          else { fb.gf++; if (g.passeur) fb.assists++; }
        }
        const pitchIds = [];
        Object.entries(activeSeg.places || {}).forEach(([slotK, pid]) => {
          if (!pid || !player(pid)) return;
          const role = anSlotRole(activeSeg.fmt, activeSeg.formation, slotK);
          const rs = ensureRole(pid, role);
          if (g.camp === 'eux') {
            rs.ga++;
            if (role === 'GB') gkGaInMatch[pid] = (gkGaInMatch[pid] || 0) + 1;
          } else {
            rs.gf++;
            if (g.buteur === pid && !g.special) rs.g++;
            if (g.passeur === pid) rs.a++;
          }
          pitchIds.push(pid);
        });
        const uniq = Array.from(new Set(pitchIds)).sort();
        for (let i = 0; i < uniq.length; i++) {
          for (let j = i + 1; j < uniq.length; j++) {
            const pr = pairMap[uniq[i] + '|' + uniq[j]];
            if (pr) { if (g.camp === 'eux') pr.ga++; else pr.gf++; }
          }
        }
      }
    });

    // Clean sheets par passage gardien
    gkSeenInMatch.forEach(gkId => {
      if (!gkGaInMatch[gkId]) {
        ensureRole(gkId, 'GB').cs++;
      }
    });
  });

  // Finalise rôle stats + score brut (+/- 10') & moyenne pondérée
  const allRoleRows = [];
  Object.values(roleMap).forEach(rolesObj => {
    Object.values(rolesObj).forEach(rs => {
      rs.matches = rs.matchSet.size;
      const m10 = rs.min > 0 ? rs.min / 10 : 0;
      rs.pm = rs.gf - rs.ga;
      rs.pm10 = m10 > 0 ? rs.pm / m10 : 0;
      rs.ga10 = m10 > 0 ? (rs.g + rs.a) / m10 : 0;
      rs.gc10 = m10 > 0 ? rs.ga / m10 : 0;
      rs.winPct = rs.matches > 0 ? Math.round(rs.wins / rs.matches * 100) : 0;
      rs.csRate = rs.matches > 0 ? Math.round(rs.cs / rs.matches * 100) : 0;
      allRoleRows.push(rs);
    });
  });

  // Normalisation 0..100 pour la moyenne pondérée
  const norm = (val, minV, maxV) => maxV <= minV ? 50 : Math.max(0, Math.min(100, (val - minV) / (maxV - minV) * 100));
  const outRows = allRoleRows.filter(r => r.role !== 'GB' && r.matches >= minM);
  const gkRows = allRoleRows.filter(r => r.role === 'GB' && r.matches >= minM);

  const pmMin = outRows.length ? Math.min(...outRows.map(r => r.pm10)) : -1;
  const pmMax = outRows.length ? Math.max(...outRows.map(r => r.pm10)) : 2;
  const gaMax = outRows.length ? Math.max(1, ...outRows.map(r => r.ga10)) : 1;
  const gcMax = gkRows.length ? Math.max(1, ...gkRows.map(r => r.gc10)) : 2;

  allRoleRows.forEach(rs => {
    if (rs.role === 'GB') {
      rs.rawScore = -rs.gc10;
      rs.weightedScore = Math.round(0.55 * norm(-rs.gc10, -gcMax, 0) + 0.25 * rs.csRate + 0.20 * rs.winPct);
    } else {
      rs.rawScore = rs.pm10;
      rs.weightedScore = Math.round(0.50 * norm(rs.pm10, pmMin, pmMax) + 0.30 * norm(rs.ga10, 0, gaMax) + 0.20 * rs.winPct);
    }
    rs.score = weighted ? rs.weightedScore : rs.rawScore;
  });

  // Formations triées
  const formations = Object.values(formMap).map(f => {
    const m10 = f.min > 0 ? f.min / 10 : 0;
    const mc = f.matchSet.size;
    return {
      ...f,
      matches: mc,
      gf10: m10 > 0 ? f.gf / m10 : 0,
      ga10: m10 > 0 ? f.ga / m10 : 0,
      diff10: m10 > 0 ? (f.gf - f.ga) / m10 : 0,
      assistPct: f.gf > 0 ? Math.round(f.assists / f.gf * 100) : 0,
      winPct: mc > 0 ? Math.round(f.v / mc * 100) : 0
    };
  }).sort((a, b) => b.min - a.min);

  // Duos décisifs & paires simultanées
  const duos = Object.entries(duoAssists)
    .map(([k, cnt]) => { const [pass, but] = k.split('|'); return { pass, but, n: cnt }; })
    .sort((a, b) => b.n - a.n).slice(0, 6);

  const pairs = Object.values(pairMap)
    .map(p => ({ ...p, matches: p.matchSet.size, diff10: p.min > 0 ? (p.gf - p.ga) / (p.min / 10) : 0 }))
    .filter(p => p.matches >= minM && p.min >= 10)
    .sort((a, b) => b.diff10 - a.diff10 || b.min - a.min)
    .slice(0, 6);

  // Équité temps de jeu
  const equity = roster(sid === '*' ? reg('saison') : sid).map(pl => {
    const pt = playerTotals[pl.id] || { id: pl.id, mj: 0, fieldMin: 0, gkMin: 0, benchMin: 0, totalMin: 0, recentMin: 0, g: 0, a: 0, roles: new Set() };
    const avail = pt.totalMin + pt.benchMin;
    return {
      ...pt,
      nom: pl.nom,
      numero: pl.numero,
      poste: pl.poste,
      pctPlayed: avail > 0 ? Math.round(pt.totalMin / avail * 100) : 0
    };
  }).sort((a, b) => b.totalMin - a.totalMin);

  // Synthèse Coach adjoint : forces & axes d'amélioration
  const forces = [];
  const axes = [];
  const totalM = ms.length;
  const assistPct = gf > 0 ? Math.round(assists / gf * 100) : 0;
  if (totalM > 0) {
    if (assistPct >= 40) forces.push(`Jeu collectif très fort : <b>${assistPct} %</b> de nos buts viennent d'une passe décisive (${assists}/${gf}).`);
    else if (gf > 0) axes.push(`Jeu collectif à encourager : <b>${assistPct} %</b> des buts sont sur passe D (${assists}/${gf}) — valoriser la dernière passe à l'entraînement.`);

    if (homeM >= 2 && awayM >= 2 && homeV / homeM > awayV / awayM + 0.12) {
      forces.push(`Très solides à domicile : <b>${homeV}V ${homeN}N ${homeD}D</b> (${(homeGa / homeM).toFixed(1).replace('.', ',')} encaissé/match).`);
    } else if (v / totalM >= 0.6) {
      forces.push(`Belle dynamique globale : <b>${Math.round(v / totalM * 100)} %</b> de victoires (${v}V ${n}N ${d}D).`);
    }

    const qForms = formations.filter(f => f.matches >= minM);
    if (qForms.length >= 2) {
      const topF = qForms.slice().sort((a, b) => b.diff10 - a.diff10)[0];
      const othF = qForms.slice().sort((a, b) => a.diff10 - b.diff10)[0];
      const gap = (topF.diff10 - othF.diff10);
      if (gap >= 0.25) {
        forces.push(`Schéma le plus prolifique : <b>${esc(topF.form)}</b> (<b>${topF.diff10 >= 0 ? '+' : ''}${topF.diff10.toFixed(1).replace('.', ',')}</b> diff./10' vs ${othF.diff10 >= 0 ? '+' : ''}${othF.diff10.toFixed(1).replace('.', ',')} en ${esc(othF.form)}).`);
      }
    }

    const peakC = timing.slice().sort((a, b) => b.c - a.c)[0];
    if (ga > 0 && peakC && peakC.c > 0) {
      const pctC = Math.round(peakC.c / ga * 100);
      if (peakC.lo === 0) axes.push(`Vigilance dès l'entame : <b>${pctC} %</b> des buts encaissés tombent entre <b>${peakC.lbl}</b> — échauffement tonique et concentration au coup d'envoi.`);
      else if (peakC.lo >= 10) axes.push(`Fin de match à sécuriser : <b>${pctC} %</b> des buts encaissés après <b>${peakC.lbl}</b> — penser à des rotations fraîches plus tôt.`);
      else axes.push(`Période sensible : <b>${pctC} %</b> des buts concédés entre <b>${peakC.lbl}</b>.`);
    }

    if (byCat.U9 && byCat.U9.m >= 2 && byCat.U8 && byCat.U8.m >= 2) {
      const u9Rate = Math.round(byCat.U9.v / byCat.U9.m * 100);
      const u8Rate = Math.round(byCat.U8.v / byCat.U8.m * 100);
      if (u8Rate - u9Rate >= 20) {
        axes.push(`Écart face aux <b>U9</b> : <b>${byCat.U9.v}V ${byCat.U9.n}N ${byCat.U9.d}D</b> (${u9Rate} %) vs <b>${u8Rate} %</b> contre U8 — tester un bloc plus compact face aux équipes plus physiques.`);
      }
    }

    const playedEq = equity.filter(p => p.mj > 0);
    if (playedEq.length >= 2) {
      const lowMin = playedEq.filter(p => p.pctPlayed < 45);
      if (lowMin.length) {
        axes.push(`Équilibrage temps de jeu : <b>${lowMin.slice(0, 3).map(p => esc(p.nom)).join(', ')}</b> sous 45 % des minutes jouées sur la période.`);
      }
    }

    if (subImpacts.length >= 1) {
      forces.push(`Banc décisif : <b>${subImpacts.length}</b> action${subImpacts.length > 1 ? 's' : ''} décisive${subImpacts.length > 1 ? 's' : ''} dans les 3 minutes suivant une entrée en jeu !`);
    }
    if (!forces.length) forces.push(`Belle régularité offensive : <b>${(gf / totalM).toFixed(1).replace('.', ',')}</b> buts marqués par match.`);
    if (!axes.length) axes.push(`Poursuivre les rotations multi-postes en amical pour renforcer la polyvalence de l'équipe.`);
  }

  const opponents = Object.values(oppMap).sort((a, b) => b.matches - a.matches || b.lastDate.localeCompare(a.lastDate));

  return {
    totalM, v, n, d, gf, ga, assists, assistPct,
    histCount, startOnlyCount, excludedOldCount, onlyLiveHist,
    roleMap, allRoleRows, formations, duos, pairs, subImpacts,
    timing, halves, equity, forces, axes, opponents, byCat,
    minM, weighted, sid, cat
  };
}

/* Construit la meilleure composition (mode 'perf' = rendement prouvé, 'dev' = développement & équité) */
function anBuildBestLineup(A, fmt, mode) {
  const fList = FORMATIONS[String(fmt)] || FORMATIONS['5'];
  const bestForm = A.formations.find(f => f.fmt === String(fmt) && fList.some(x => x.id === f.form));
  const formId = bestForm ? bestForm.form : fList[0].id;
  const fDef = formationDef(fmt, formId);
  const allPlayers = roster(A.sid === '*' ? reg('saison') : A.sid);
  const used = new Set();
  const picks = [];

  fDef.slots.forEach((slot, idx) => {
    const role = slot[0];
    let best = null, bestVal = -1e9;
    allPlayers.forEach(pl => {
      if (used.has(pl.id)) return;
      const rs = (A.roleMap[pl.id] && A.roleMap[pl.id][role]) || null;
      const eq = A.equity.find(x => x.id === pl.id);
      const qualified = rs && rs.matches >= A.minM;
      let val;
      if (mode === 'dev') {
        // Favorise les joueurs ayant peu joué récemment ou découvrant le poste
        const recPenalty = eq ? eq.recentMin : 0;
        const expPenalty = rs ? rs.min * 0.45 : -20;
        const posBonus = pl.poste === role ? 12 : 0;
        val = 100 - recPenalty - expPenalty + posBonus;
      } else {
        // Mode Performance : respecte le seuil minM, sinon repli sur poste naturel
        if (qualified) val = 1000 + rs.score;
        else if (rs && rs.matches > 0) val = 300 + (A.weighted ? rs.weightedScore : rs.rawScore);
        else val = (pl.poste === role ? 50 : 0) - (eq ? eq.totalMin * 0.01 : 0);
      }
      if (val > bestVal) { bestVal = val; best = { pl, rs, qualified, role }; }
    });
    if (best) {
      used.add(best.pl.id);
      picks.push({ idx, slot, ...best });
    }
  });
  return { formId, fDef, picks };
}

/* Évaluation 5 axes pour le Simulateur tactique pré-match */
function anEvalSimulation(A, fmt, formId, places) {
  const fDef = formationDef(fmt, formId);
  const entries = fDef.slots.map((slot, idx) => {
    const pid = places && places[idx];
    const pl = pid ? player(pid) : null;
    return { idx, slot, role: slot[0], pid, pl };
  }).filter(x => x.pl);

  if (!entries.length) return { atk: 0, def: 0, col: 0, gk: 0, fresh: 0, missing: fDef.slots.length };
  const avg = arr => arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 50;

  const outfield = entries.filter(x => x.role !== 'GB');
  const gkE = entries.find(x => x.role === 'GB');

  const maxGa = Math.max(1, ...A.allRoleRows.filter(r => r.role !== 'GB').map(r => r.ga10));
  const maxGc = Math.max(1, ...A.allRoleRows.filter(r => r.role === 'GB').map(r => r.gc10));
  const maxRec = Math.max(1, ...A.equity.map(e => e.recentMin));

  const atkVals = outfield.map(x => {
    const rs = A.roleMap[x.pid] && A.roleMap[x.pid][x.role];
    return rs && rs.min > 0 ? Math.min(100, Math.round(35 + (rs.ga10 / maxGa) * 65)) : (x.role === 'ATT' ? 58 : 45);
  });
  const defVals = outfield.map(x => {
    const rs = A.roleMap[x.pid] && A.roleMap[x.pid][x.role];
    return rs && rs.min > 0 ? Math.min(100, Math.round(50 + rs.pm10 * 12)) : (x.role === 'DEF' ? 58 : 45);
  });
  const colVals = outfield.map(x => {
    const rs = A.roleMap[x.pid] && A.roleMap[x.pid][x.role];
    const ratio = rs && rs.g + rs.a > 0 ? rs.a / (rs.g + rs.a) : 0.4;
    return Math.min(100, Math.round(40 + ratio * 60));
  });
  let gkScore = 50;
  if (gkE) {
    const rs = A.roleMap[gkE.pid] && A.roleMap[gkE.pid].GB;
    if (rs && rs.min > 0) gkScore = Math.min(100, Math.round(45 + (1 - rs.gc10 / maxGc) * 35 + rs.csRate * 0.2));
    else gkScore = gkE.pl.poste === 'GB' ? 68 : 45;
  }
  const freshVals = entries.map(x => {
    const eq = A.equity.find(e => e.id === x.pid);
    return eq ? Math.max(25, Math.round(100 - (eq.recentMin / maxRec) * 65)) : 80;
  });

  // Bonus synergie si une paire performante est alignée
  let pairBonus = 0;
  const ids = new Set(entries.map(e => e.pid));
  A.pairs.slice(0, 3).forEach(p => { if (ids.has(p.a) && ids.has(p.b) && p.diff10 > 0) pairBonus += 4; });

  return {
    atk: Math.min(100, avg(atkVals) + pairBonus),
    def: Math.min(100, avg(defVals) + Math.round(pairBonus / 2)),
    col: Math.min(100, avg(colVals) + pairBonus),
    gk: gkScore,
    fresh: avg(freshVals),
    missing: Math.max(0, fDef.slots.length - entries.length)
  };
}

function anFmtSigned(v) {
  const s = v.toFixed(1).replace('.', ',');
  return (v > 0 ? '+' : '') + s;
}

function anMiniPitchHtml(fDef, nodesHtml) {
  return '<div class="an-pitch">' +
    '<svg viewBox="0 0 300 220" preserveAspectRatio="none" class="an-pitch-svg" aria-hidden="true">' +
    '<line x1="0" y1="108" x2="300" y2="108" stroke="#fff" stroke-width="1.4"/>' +
    '<circle cx="150" cy="108" r="28" fill="none" stroke="#fff" stroke-width="1.4"/>' +
    '<rect x="85" y="168" width="130" height="52" fill="none" stroke="#fff" stroke-width="1.4"/>' +
    '<rect x="85" y="0" width="130" height="42" fill="none" stroke="#fff" stroke-width="1.4"/>' +
    '</svg>' + nodesHtml + '</div>';
}

/* ---------- Rendu HTML de la page Effectif › 🧠 Analyse ---------- */
function analyseScreenHtml() {
  if (!canManage()) return ''; // Sécurité absolue : invisible aux parents
  const curS = curSeason() || {};
  const sid = AN.sid || curS.id || reg('saison');
  const A = computeCoachAnalysis({ sid, cat: AN.cat, minMatches: AN.minMatches, weighted: AN.weighted, onlyLiveHist: AN.onlyLiveHist });
  const catOpts = matchCatOptions(sid === '*' ? reg('saison') : sid);

  let h = '<div class="card an-ctrl">';
  h += '<div class="row" style="gap:6px;flex-wrap:wrap">' +
    '<button type="button" class="chip' + (sid !== '*' ? ' on' : '') + '" data-a="anSid" data-v="">' + esc(curS.libelle || 'Saison') + '</button>' +
    '<button type="button" class="chip' + (sid === '*' ? ' on' : '') + '" data-a="anSid" data-v="*">Toutes</button>' +
    '<button type="button" class="chip' + (AN.weighted ? ' on' : '') + '" data-a="anWeight">⚖️ Pondérée : ' + (AN.weighted ? 'ON' : 'OFF') + '</button>' +
    '</div>';
  h += '<div class="row" style="gap:6px;flex-wrap:wrap">' +
    '<button type="button" class="chip' + (AN.onlyLiveHist ? ' on' : '') + '" data-a="anLiveOnly">' + (AN.onlyLiveHist ? '🔒 Compo live suivie uniquement' : '⚠️ Tous matchs (incl. anciens)') + '</button>' +
    '</div>';
  h += '<div class="scroll-x">' +
    [['all', 'Tous'], ['noint', 'Hors interne']].concat(catOpts.map(c => [c, matchCatLbl(c)])).map(([k, l]) =>
      '<button type="button" class="chip' + (AN.cat === k ? ' on' : '') + '" data-a="anCat" data-v="' + esc(k) + '">' + esc(l) + '</button>'
    ).join('') + '</div>';
  h += '<div class="row" style="gap:5px;align-items:center;font-size:12px">' +
    '<span class="mu" style="flex:none">Seuil :</span>' +
    [1, 2, 3, 5].map(k => '<button type="button" class="chip' + (AN.minMatches === k ? ' on' : '') + '" style="min-height:28px;padding:0 9px;font-size:11.5px" data-a="anMinM" data-v="' + k + '">≥ ' + k + ' m.</button>').join('') +
    '</div>';
  h += '<div class="an-fiab">' +
    (AN.onlyLiveHist
      ? '🔒 <b>' + plural(A.totalM, 'match fiable analysé', 'matchs fiables analysés') + '</b> · <span class="win">' + A.v + 'V</span> <span class="draw">' + A.n + 'N</span> <span class="loss">' + A.d + 'D</span>' +
        (A.excludedOldCount ? '<br><span class="mu">' + plural(A.excludedOldCount, 'ancien match écarté', 'anciens matchs écartés') + ' (avant le suivi live des changements).</span>' : '')
      : '⚠️ <b>' + plural(A.totalM, 'match analysé', 'matchs analysés') + '</b> · <span class="win">' + A.v + 'V</span> <span class="draw">' + A.n + 'N</span> <span class="loss">' + A.d + 'D</span>' +
        '<br><span class="mu">' + A.histCount + ' avec suivi live · ' + A.startOnlyCount + ' anciens (compo de départ seule).</span>') +
    '</div>';
  h += '</div>';

  // Sous-navigation des 4 vues
  h += '<div class="seg an-seg" role="tablist">' +
    [['synth', 'Synthèse'], ['postes', 'Postes'], ['tactique', 'Tactique'], ['scouting', 'Scouting']].map(([k, l]) =>
      '<button type="button" class="' + (AN.tab === k ? 'on' : '') + '" data-a="anTab" data-v="' + k + '">' + l + '</button>'
    ).join('') + '</div>';

  if (!A.totalM) {
    h += '<div class="empty">' + (AN.onlyLiveHist && A.excludedOldCount
      ? 'Aucun match avec suivi live de la composition sur ce filtre.<br><small class="mu">' + plural(A.excludedOldCount, 'ancien match est écarté', 'anciens matchs sont écartés') + ' pour éviter une analyse faussée. L\'analyse s\'enrichira dès les prochains matchs !</small>'
      : 'Aucun match terminé sur ce filtre pour lancer l\'analyse.') + '</div>';
    return h;
  }

  // -------------------- TAB 1 : SYNTHÈSE + MEILLEURE COMPO --------------------
  if (AN.tab === 'synth') {
    h += '<div class="card" style="gap:8px"><p class="lbl" style="margin:0">💪 Nos forces constatées</p>' +
      A.forces.map(t => '<div class="an-bullet ok">' + t + '</div>').join('') + '</div>';
    h += '<div class="card" style="gap:8px"><p class="lbl" style="margin:0">🎯 Axes d\'amélioration</p>' +
      A.axes.map(t => '<div class="an-bullet tip">' + t + '</div>').join('') + '</div>';

    // Meilleure composition interactive
    const line = anBuildBestLineup(A, AN.lineupFmt, AN.lineupMode);
    h += '<div class="card" style="gap:10px">' +
      '<div class="lbl-row"><p class="lbl" style="margin:0">🏟️ Meilleure composition (' + esc(line.formId) + ')</p>' +
      '<span class="mu" style="font-size:11px">' + (AN.weighted ? 'Moy. pondérée' : 'Diff. +/− pur') + '</span></div>' +
      '<div class="row" style="gap:6px;flex-wrap:wrap">' +
      '<button type="button" class="chip' + (AN.lineupMode === 'perf' ? ' on' : '') + '" data-a="anLMode" data-v="perf">🔥 Rendement prouvé</button>' +
      '<button type="button" class="chip' + (AN.lineupMode === 'dev' ? ' on' : '') + '" data-a="anLMode" data-v="dev">🌱 Développement</button>' +
      '<span style="display:flex;gap:4px;flex:none">' +
      ['5', '8', '11'].map(f => '<button type="button" class="chip' + (AN.lineupFmt === f ? ' on' : '') + '" style="min-height:28px;padding:0 9px;font-size:11.5px;white-space:nowrap;flex:none" data-a="anLFmt" data-v="' + f + '">à ' + f + '</button>').join('') +
      '</span></div>';

    const nodes = line.picks.map(pk => {
      const statTxt = pk.rs && pk.rs.min > 0
        ? (pk.role === 'GB'
          ? (AN.weighted ? pk.rs.weightedScore + ' pts' : pk.rs.gc10.toFixed(1).replace('.', ',') + ' enc./10\'')
          : (AN.weighted ? pk.rs.weightedScore + ' pts' : anFmtSigned(pk.rs.pm10) + '/10\''))
        : (pk.pl.poste === pk.role ? 'poste nat.' : 'à tester');
      return '<div class="an-node' + (pk.role === 'GB' ? ' gk' : '') + '" style="left:' + pk.slot[1] + '%;top:' + pk.slot[2] + '%">' +
        '<b>' + esc(pk.pl.nom) + '</b><small>' + esc(statTxt) + (pk.rs && pk.rs.min > 0 ? ' · ' + pk.rs.min + '\'' : '') + '</small></div>';
    }).join('');
    h += anMiniPitchHtml(line.fDef, nodes);
    h += '<p class="mu" style="margin:0;font-size:11.5px;text-align:center">' +
      (AN.lineupMode === 'perf'
        ? (AN.weighted ? 'Score pondéré : 50 % +/− · 30 % G/A · 20 % % victoires (seuil ≥ ' + A.minM + ' m.).' : 'Classement pur par différentiel buts (+/−) par 10 min (seuil ≥ ' + A.minM + ' m.).')
        : 'Priorité aux joueurs ayant moins joué récemment ou découvrant le poste.') + '</p></div>';
  }

  // -------------------- TAB 2 : MATRICE JOUEUR × POSTE --------------------
  if (AN.tab === 'postes') {
    const squad = roster(sid === '*' ? reg('saison') : sid);
    h += '<div class="card" style="gap:10px"><div class="lbl-row"><p class="lbl" style="margin:0">📊 Rendement par joueur &amp; par poste</p>' +
      '<span class="mu" style="font-size:11px">' + (AN.weighted ? 'Score /100' : '+/− par 10\'') + '</span></div>';
    squad.forEach(pl => {
      const rObj = A.roleMap[pl.id] || {};
      const rows = ['GB', 'DEF', 'MIL', 'ATT'].map(rl => rObj[rl]).filter(Boolean);
      const qRows = rows.filter(r => r.matches >= A.minM);
      const best = (qRows.length ? qRows : rows).slice().sort((a, b) => b.score - a.score)[0];
      const pt = A.equity.find(e => e.id === pl.id);
      const poly = pt && pt.roles && pt.roles.size >= 3;
      h += '<div class="an-pl-card">' +
        '<div class="an-pl-head"><b>' + (pl.numero ? '<span class="an-num">' + esc(pl.numero) + '</span>' : '') + esc(pl.nom) + '</b>' +
        '<span style="display:flex;gap:4px;align-items:center">' +
        (poly ? '<span class="an-tag poly">🔄 Polyvalent</span>' : '') +
        (best ? '<span class="an-tag best">Fort en ' + best.role + '</span>' : '') +
        '</span></div>';
      if (!rows.length) {
        h += '<p class="mu" style="margin:0;font-size:12px">Aucune minute enregistrée sur ce filtre.</p>';
      } else {
        h += '<div class="an-role-grid">' + rows.map(rs => {
          const isBest = best && best.role === rs.role;
          const isLow = rs.matches < A.minM;
          const mainVal = rs.role === 'GB'
            ? (AN.weighted ? rs.weightedScore + '/100' : rs.gc10.toFixed(1).replace('.', ',') + ' enc./10\'')
            : (AN.weighted ? rs.weightedScore + '/100' : anFmtSigned(rs.pm10) + '/10\'');
          const sub = rs.role === 'GB'
            ? rs.min + '\' · ' + rs.cs + ' CS · ' + rs.ga + ' enc.'
            : rs.min + '\' · ' + rs.g + 'B ' + rs.a + 'PD · ' + rs.winPct + '%V';
          return '<div class="an-role-pill' + (isBest ? ' best' : '') + (isLow ? ' low' : '') + '">' +
            '<span><b>' + rs.role + '</b> <small>' + (isLow ? '(' + rs.matches + 'm < ' + A.minM + ')' : rs.matches + ' m.') + '</small></span>' +
            '<b class="val">' + mainVal + '</b>' +
            '<small class="mu">' + sub + '</small></div>';
        }).join('') + '</div>';
      }
      h += '</div>';
    });
    h += '</div>';
  }

  // -------------------- TAB 3 : FORMATIONS, SYNERGIES & ÉQUITÉ --------------------
  if (AN.tab === 'tactique') {
    h += '<div class="card" style="gap:8px"><p class="lbl" style="margin:0">📐 Comparateur de formations</p>' +
      '<div class="an-table-wrap"><table class="an-tbl"><thead><tr><th>Schéma</th><th>Temps</th><th>V/N/D</th><th>Pour/10\'</th><th>Contre/10\'</th><th>Diff./10\'</th><th>% PD</th></tr></thead><tbody>' +
      A.formations.map(f => '<tr><td><b>' + esc(f.form) + '</b></td><td>' + f.min + '\'</td>' +
        '<td><span class="win">' + f.v + '</span>-<span class="draw">' + f.n + '</span>-<span class="loss">' + f.d + '</span></td>' +
        '<td>' + f.gf10.toFixed(1).replace('.', ',') + '</td><td>' + f.ga10.toFixed(1).replace('.', ',') + '</td>' +
        '<td class="' + (f.diff10 >= 0 ? 'win' : 'loss') + '"><b>' + anFmtSigned(f.diff10) + '</b></td>' +
        '<td>' + f.assistPct + '%</td></tr>').join('') +
      '</tbody></table></div></div>';

    if (A.pairs.length || A.duos.length) {
      h += '<div class="card" style="gap:10px"><p class="lbl" style="margin:0">🤝 Synergies &amp; duos</p>';
      if (A.pairs.length) {
        h += '<div style="display:flex;flex-direction:column;gap:5px"><small class="mu" style="font-weight:700">Ensemble sur le terrain (diff./10\' · ≥ ' + A.minM + ' m.)</small>' +
          A.pairs.map(p => '<div class="st-cat-row"><span style="flex:1"><b>' + esc(pname(p.a)) + '</b> &amp; <b>' + esc(pname(p.b)) + '</b> <span class="mu" style="font-size:11.5px">(' + p.min + '\')</span></span>' +
            '<b class="' + (p.diff10 >= 0 ? 'win' : 'loss') + '">' + anFmtSigned(p.diff10) + '/10\'</b></div>').join('') + '</div>';
      }
      if (A.duos.length) {
        h += '<div style="display:flex;flex-direction:column;gap:5px;border-top:1px solid var(--line);padding-top:8px"><small class="mu" style="font-weight:700">Connexions décisives (passe → but)</small>' +
          A.duos.map(d => '<div class="st-cat-row"><span style="flex:1">' + esc(pname(d.pass)) + ' <span class="mu">→</span> ' + esc(pname(d.but)) + '</span><b style="color:var(--c2)">' + d.n + '×</b></div>').join('') + '</div>';
      }
      h += '</div>';
    }

    // Moments clés MT1 / MT2 + 0-3' / 4-6' / 7-9' / 10+'
    const maxT = Math.max(1, ...A.timing.map(b => Math.max(b.p, b.c)));
    h += '<div class="card" style="gap:8px"><div class="lbl-row"><p class="lbl" style="margin:0">⏱️ Moments clés &amp; fatigue</p>' +
      (A.halves.hCount ? '<span class="mu" style="font-size:11px">MT1 ' + A.halves.h1p + '–' + A.halves.h1c + ' · MT2 ' + A.halves.h2p + '–' + A.halves.h2c + '</span>' : '') + '</div>' +
      '<div class="st-timing">' + A.timing.map(b => '<div class="tm-col">' +
        '<div class="tm-nums"><span class="p">' + b.p + '</span><span class="c">' + b.c + '</span></div>' +
        '<div class="tm-pair"><i class="tm-b p" style="height:' + Math.max(4, Math.round(b.p / maxT * 74)) + 'px"></i><i class="tm-b c" style="height:' + Math.max(4, Math.round(b.c / maxT * 74)) + 'px"></i></div>' +
        '<span class="tm-lbl">' + esc(b.lbl) + '</span></div>').join('') + '</div>';
    if (A.subImpacts.length) {
      h += '<p class="mu" style="margin:0;font-size:12px">🚀 <b>' + A.subImpacts.length + '</b> impact' + (A.subImpacts.length > 1 ? 's' : '') + ' de remplaçants dans les 3 minutes suivant leur entrée.</p>';
    }
    h += '</div>';

    // Équité des temps de jeu
    h += '<div class="card" style="gap:7px"><p class="lbl" style="margin:0">⚖️ Équité du temps de jeu (champ · GB · banc)</p>' +
      A.equity.map(e => {
        const tot = Math.max(1, e.totalMin + e.benchMin);
        const pf = Math.round(e.fieldMin / tot * 100);
        const pg = Math.round(e.gkMin / tot * 100);
        const pb = Math.max(0, 100 - pf - pg);
        return '<div class="an-eq-row"><div class="an-eq-top"><span><b>' + esc(e.nom) + '</b></span><span class="mu">' + e.totalMin + '\' jouées (' + e.pctPlayed + ' %)</span></div>' +
          '<div class="time-stack"><i class="f" style="width:' + pf + '%"></i><i class="g" style="width:' + pg + '%"></i><i class="b" style="width:' + pb + '%"></i></div></div>';
      }).join('') + '</div>';
  }

  // -------------------- TAB 4 : SCOUTING EXPRESS + SIMULATEUR PRÉ-MATCH --------------------
  if (AN.tab === 'scouting') {
    h += '<div class="card" style="gap:9px"><p class="lbl" style="margin:0">⚔️ Scouting express par adversaire</p>';
    if (!A.opponents.length) {
      h += '<p class="mu" style="margin:0">Aucun adversaire externe trouvé sur ce filtre.</p>';
    } else {
      const selKey = AN.scoutKey && A.opponents.some(o => o.key === AN.scoutKey) ? AN.scoutKey : A.opponents[0].key;
      const opp = A.opponents.find(o => o.key === selKey);
      h += '<div class="scroll-x">' + A.opponents.slice(0, 16).map(o =>
        '<button type="button" class="chip' + (o.key === selKey ? ' on' : '') + '" data-a="anScout" data-v="' + esc(o.key) + '">' + esc(o.label) + ' (' + o.matches + ')</button>'
      ).join('') + '</div>';
      if (opp) {
        const fList = Object.values(opp.forms).sort((a, b) => (b.v / b.m) - (a.v / a.m) || (b.gf - b.ga) - (a.gf - a.ga));
        const topPs = Object.values(opp.players).sort((a, b) => (b.g + b.a) - (a.g + a.a)).slice(0, 3);
        h += '<div class="an-scout-box">' +
          '<div class="lbl-row"><b style="font-size:15px">vs ' + esc(opp.label) + '</b><span class="h2h-pills"><b class="v">' + opp.v + 'V</b><b class="n">' + opp.n + 'N</b><b class="d">' + opp.d + 'D</b></span></div>' +
          '<p class="mu" style="margin:0;font-size:12.5px">Score cumulé : <b class="win">' + opp.gf + '</b> – <b class="loss">' + opp.ga + '</b> (' + plural(opp.matches, 'match', 'matchs') + ')</p>' +
          (fList.length ? '<p class="mu" style="margin:0;font-size:12.5px">📐 Schéma le plus efficace : <b>' + esc(fList[0].form) + '</b> (' + fList[0].v + 'V ' + fList[0].n + 'N ' + fList[0].d + 'D)</p>' : '') +
          (opp.earlyGa > 0 ? '<p class="mu" style="margin:0;font-size:12.5px">⚠️ <b>' + opp.earlyGa + '</b> but' + (opp.earlyGa > 1 ? 's' : '') + ' encaissé' + (opp.earlyGa > 1 ? 's' : '') + ' dans les 3 premières minutes.</p>' : '') +
          (opp.lateGa > 0 ? '<p class="mu" style="margin:0;font-size:12.5px">⚠️ <b>' + opp.lateGa + '</b> but' + (opp.lateGa > 1 ? 's' : '') + ' encaissé' + (opp.lateGa > 1 ? 's' : '') + ' en fin de match.</p>' : '') +
          (topPs.length ? '<p class="mu" style="margin:0;font-size:12.5px">⭐ À l\'aise face à eux : ' + topPs.map(x => '<b>' + esc(pname(x.id)) + '</b> (' + x.g + 'B ' + x.a + 'PD)').join(', ') + '</p>' : '') +
          '</div>';
      }
    }
    h += '</div>';

    // Simulateur tactique pré-match « Et si… »
    const simFmt = AN.simFmt || '5';
    const fOpts = FORMATIONS[simFmt] || FORMATIONS['5'];
    const simForm = fOpts.some(x => x.id === AN.simForm) ? AN.simForm : fOpts[0].id;
    const fDef = formationDef(simFmt, simForm);
    if (!AN.simPlaces || Object.keys(AN.simPlaces).length === 0) {
      const defLine = anBuildBestLineup(A, simFmt, 'perf');
      AN.simPlaces = {};
      defLine.picks.forEach(pk => { AN.simPlaces[pk.idx] = pk.pl.id; });
    }
    const ev = anEvalSimulation(A, simFmt, simForm, AN.simPlaces);
    const allRoster = roster(sid === '*' ? reg('saison') : sid);
    const placedSet = new Set(Object.values(AN.simPlaces || {}).filter(Boolean));
    const benchRoster = allRoster.filter(p => !placedSet.has(p.id));
    const lowFresh = benchRoster
      .map(p => ({ p, rec: (A.equity.find(e => e.id === p.id) || {}).recentMin || 0 }))
      .sort((a, b) => a.rec - b.rec).slice(0, 2);

    h += '<div class="card" style="gap:10px">' +
      '<div class="lbl-row" style="flex-wrap:wrap;gap:6px"><p class="lbl" style="margin:0">🧪 Simulateur « Et si… »</p>' +
      '<span style="display:flex;gap:4px;flex:none">' + ['5', '8', '11'].map(f => '<button type="button" class="chip' + (simFmt === f ? ' on' : '') + '" style="min-height:26px;padding:0 8px;font-size:11px;white-space:nowrap;flex:none" data-a="anSimFmt" data-v="' + f + '">à ' + f + '</button>').join('') + '</span></div>' +
      '<div class="scroll-x">' + fOpts.map(f => '<button type="button" class="chip' + (simForm === f.id ? ' on' : '') + '" style="min-height:28px;font-size:11.5px" data-a="anSimForm" data-v="' + f.id + '">' + f.label + '</button>').join('') + '</div>';

    const simNodes = fDef.slots.map((slot, idx) => {
      const pid = AN.simPlaces && AN.simPlaces[idx];
      const pl = pid ? player(pid) : null;
      const isSel = AN.simPick === String(idx);
      return '<button type="button" class="an-node btn' + (slot[0] === 'GB' ? ' gk' : '') + (isSel ? ' sel' : '') + '" style="left:' + slot[1] + '%;top:' + slot[2] + '%" data-a="anSimSlot" data-v="' + idx + '">' +
        '<b>' + esc(pl ? pl.nom : '+ ' + slot[0]) + '</b><small>' + esc(slot[3]) + '</small></button>';
    }).join('');
    h += anMiniPitchHtml(fDef, simNodes);

    if (AN.simPick !== null) {
      h += '<div class="an-scout-box"><small class="mu">Choisir le joueur pour le poste <b>' + esc((fDef.slots[num(AN.simPick)] || [])[3] || '') + '</b> :</small>' +
        '<div class="scroll-x">' + allRoster.map(p => '<button type="button" class="chip' + (AN.simPlaces[AN.simPick] === p.id ? ' on' : '') + '" data-a="anSimPick" data-v="' + p.id + '">' + esc(p.nom) + '</button>').join('') + '</div></div>';
    } else {
      h += '<p class="mu" style="margin:0;font-size:11.5px;text-align:center">Touche un poste sur le terrain pour changer le joueur.</p>';
    }

    // 5 axes d'équilibre
    const bar = (lbl, val, col) => '<div class="an-ax"><span>' + lbl + '</span><div class="an-ax-tr"><i style="width:' + val + '%;background:' + col + '"></i></div><b>' + val + '</b></div>';
    h += '<div class="an-axes">' +
      bar('Attaque', ev.atk, 'var(--win)') +
      bar('Défense', ev.def, '#38BDF8') +
      bar('Collectif', ev.col, 'var(--c2)') +
      bar('Gardien', ev.gk, '#A78BFA') +
      bar('Fraîcheur', ev.fresh, '#F59E0B') +
      '</div>';

    if (lowFresh.length) {
      h += '<p class="mu" style="margin:0;font-size:12px">🌱 Suggestions de rotation (banc frais) : <b>' + lowFresh.map(x => esc(x.p.nom)).join(', ') + '</b>.</p>';
    }
    h += '<button type="button" class="btn" data-a="anSimCreate">➕ Créer un match avec cette compo</button>';
    h += '</div>';
  }

  return h;
}

/* ---------- Actions (strictement protégées canManage() / hors RO_OK) ---------- */
ACT.anSid = (el, d) => { if (!canManage()) return; AN.sid = d.v || ''; anSaveOpts(); render(); };
ACT.anCat = (el, d) => { if (!canManage()) return; AN.cat = d.v || 'all'; anSaveOpts(); render(); };
ACT.anTab = (el, d) => { if (!canManage()) return; AN.tab = d.v || 'synth'; anSaveOpts(); render(); };
ACT.anWeight = () => { if (!canManage()) return; AN.weighted = !AN.weighted; anSaveOpts(); render(); };
ACT.anLiveOnly = () => { if (!canManage()) return; AN.onlyLiveHist = !AN.onlyLiveHist; anSaveOpts(); render(); };
ACT.anMinM = (el, d) => { if (!canManage()) return; AN.minMatches = num(d.v) || 2; anSaveOpts(); render(); };
ACT.anLMode = (el, d) => { if (!canManage()) return; AN.lineupMode = d.v === 'dev' ? 'dev' : 'perf'; anSaveOpts(); render(); };
ACT.anLFmt = (el, d) => { if (!canManage()) return; AN.lineupFmt = d.v || '5'; anSaveOpts(); render(); };
ACT.anScout = (el, d) => { if (!canManage()) return; AN.scoutKey = d.v || ''; anSaveOpts(); render(); };
ACT.anSimFmt = (el, d) => {
  if (!canManage()) return;
  AN.simFmt = d.v || '5';
  AN.simForm = defaultFormation(AN.simFmt);
  AN.simPlaces = null; AN.simPick = null;
  anSaveOpts(); render();
};
ACT.anSimForm = (el, d) => {
  if (!canManage()) return;
  const old = AN.simPlaces || {};
  const oldFormId = AN.simForm || defaultFormation(AN.simFmt);
  AN.simForm = d.v || defaultFormation(AN.simFmt);
  AN.simPlaces = remapPlacesToFormation(old, AN.simFmt, oldFormId, AN.simForm);
  AN.simPick = null;
  anSaveOpts(); render();
};
ACT.anSimSlot = (el, d) => {
  if (!canManage()) return;
  AN.simPick = AN.simPick === d.v ? null : d.v;
  render();
};
ACT.anSimPick = (el, d) => {
  if (!canManage() || AN.simPick === null) return;
  const pid = d.v;
  if (!AN.simPlaces) AN.simPlaces = {};
  // Si déjà sur un autre poste, échange les 2 joueurs
  const prevSlot = Object.entries(AN.simPlaces).find(([, v]) => v === pid)?.[0];
  const curPid = AN.simPlaces[AN.simPick];
  if (prevSlot != null && prevSlot !== AN.simPick) {
    if (curPid) AN.simPlaces[prevSlot] = curPid;
    else delete AN.simPlaces[prevSlot];
  }
  AN.simPlaces[AN.simPick] = pid;
  AN.simPick = null;
  anSaveOpts(); render();
};
ACT.anSimCreate = () => {
  if (!canManage()) return;
  const fDef = formationDef(AN.simFmt, AN.simForm || defaultFormation(AN.simFmt));
  const places = {};
  Object.entries(AN.simPlaces || {}).forEach(([k, v]) => { if (v) places[k] = v; });
  const joueurs = Array.from(new Set([...Object.values(places), ...roster().map(p => p.id)]));
  const evId = uid('R');
  const mId = uid('M');
  const fmt = AN.simFmt || '5';
  const formId = fDef.id;
  commit([
    put('Rencontres', {
      id: evId, saison: reg('saison'), type: 'amical', titre: 'Match amical (simu)',
      date: todayIso(), heure: '', lieu: 'dom', format: fmt, mitemps: '2x10',
      tab: false, statut: 'en_cours', creeLe: nowIso()
    }),
    put('Matchs', {
      id: mId, rencontre: evId, ordre: 1, adversaire: 'À définir', phase: '', format: fmt,
      statut: 'prevu', chrono: null, butsPour: 0, butsContre: 0, tab: null,
      compo: { joueurs, places, formation: formId, cat: 'U' + seasonAgeNum(reg('saison')) },
      creeLe: nowIso()
    })
  ]);
  toast('Match créé avec cette composition !');
  go('compo', { mid: mId });
};
