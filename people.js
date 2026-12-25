/* Dans la Lucarne : effectif, fiches, photo, palmarès, réglages, configuration, installation */
'use strict';

/* ---------- effectif ---------- */
const SQ = { view: 'cards', poste: 'all', q: '' };
function squadList(all) {
  const q = SQ.q.trim().toLowerCase();
  return all.filter(p => (SQ.poste === 'all' || p.poste === SQ.poste) && (!q || String(p.nom || '').toLowerCase().includes(q) || String(p.numero || '').includes(q)));
}
function squadBodyHtml() {
  if (SQ.view === 'analyse' && canManage() && typeof analyseScreenHtml === 'function') {
    return analyseScreenHtml();
  }
  const pid = suiviId(), all = roster(), filtered = squadList(all);
  const filtering = SQ.poste !== 'all' || SQ.q.trim().length > 0;
  if (SQ.view === 'table') {
    const ids = new Set(filtered.map(p => p.id));
    return playersTable(PAL, { ids, sid: curSeason().id, noSeasonBar: true, noTitle: true });
  }
  let h = '';
  if (!filtering) {
    const R = all.filter(p => p.id !== pid);
    if (player(pid)) h += '<p class="lbl">' + (isParent() ? 'Mon fils' : 'Joueur suivi') + '</p><button type="button" class="hero-card" data-a="go" data-s="fiche" data-p=\'{"pid":"' + pid + '"}\'>' + cardCv(pid, .56, true) + '</button>';
    h += '<div class="lbl-row"><p class="lbl">' + (player(pid) ? 'Coéquipiers' : 'Effectif') + ' (' + R.length + ')</p><button type="button" class="chip" data-a="addPlayer">' + ICON.plus + 'Ajouter</button></div>';
    if (!R.length) h += '<div class="empty">Ajoute les coéquipiers pour les choisir dans les compositions.</div>';
    else h += '<div class="cards-grid">' + R.map(p => '<button type="button" data-a="go" data-s="fiche" data-p=\'{"pid":"' + p.id + '"}\'>' + cardCv(p.id, .29) + '</button>').join('') + '</div>';
  } else {
    h += '<div class="lbl-row"><p class="lbl">' + plural(filtered.length, 'joueur trouvé', 'joueurs trouvés') + '</p></div>';
    if (!filtered.length) h += '<div class="empty">Aucun joueur ne correspond à ce filtre.</div>';
    else h += '<div class="cards-grid">' + filtered.map(p => '<button type="button" data-a="go" data-s="fiche" data-p=\'{"pid":"' + p.id + '"}\'>' + cardCv(p.id, .29) + '</button>').join('') + '</div>';
  }
  h += '<p class="mu" style="text-align:center">Toucher une carte pour voir la fiche du joueur.</p>';
  return h;
}
SCREENS.squad = () => {
  const S = curSeason(), all = roster();
  if (SQ.view === 'analyse' && !canManage()) SQ.view = 'cards';
  let h = topBar('Effectif', all.length + ' joueurs · ' + [S.categorie, S.libelle].filter(Boolean).join(' · '), { right: '<button type="button" class="ib" style="background:var(--c2);color:var(--on2)" data-a="addPlayer" aria-label="Ajouter un joueur">' + ICON.plus + '</button>' });
  h += '<div class="main">';
  h += '<div class="seg" role="tablist"><button type="button" class="' + (SQ.view === 'cards' ? 'on' : '') + '" data-a="sqView" data-k="cards">🃏 Cartes</button><button type="button" class="' + (SQ.view === 'table' ? 'on' : '') + '" data-a="sqView" data-k="table">📋 Tableau</button>' + (canManage() ? '<button type="button" class="' + (SQ.view === 'analyse' ? 'on' : '') + '" data-a="sqView" data-k="analyse">🧠 Analyse</button>' : '') + '</div>';
  if (SQ.view !== 'analyse') {
    h += '<div class="scroll-x">' + [['all', 'Tous'], ['GB', 'Gardiens'], ['DEF', 'Défenseurs'], ['MIL', 'Milieux'], ['ATT', 'Attaquants']].map(([k, l]) => '<button type="button" class="chip' + (SQ.poste === k ? ' on' : '') + '" data-a="sqPoste" data-k="' + k + '">' + l + '</button>').join('') + '</div>';
    if (all.length >= 6) h += '<input id="sqSearch" class="inp" type="search" value="' + esc(SQ.q) + '" placeholder="Rechercher un joueur ou un numéro…" autocomplete="off">';
  }
  h += '<div id="sqBody" style="display:flex;flex-direction:column;gap:14px">' + squadBodyHtml() + '</div>';
  h += '</div>';
  return {
    html: h, tab: 'squad',
    after: () => {
      const inp = $('#sqSearch');
      if (inp) inp.oninput = () => {
        SQ.q = inp.value;
        const box = $('#sqBody');
        if (box) { box.innerHTML = squadBodyHtml(); paintCards(); }
      };
    }
  };
};
ACT.sqView = (el, d) => { if (d.k === 'analyse' && !canManage()) return; SQ.view = d.k; render(); };
ACT.sqPoste = (el, d) => { SQ.poste = d.k; render(); };
function playerForm(p, parentMode) {
  p = p || {};
  return '<div class="field"><label for="pfN">' + (parentMode ? 'Prénom' : 'Prénom ou nom') + '</label><input id="pfN" class="inp" value="' + esc(p.nom) + '" autocomplete="off"' + (parentMode ? ' maxlength="60"' : '') + '></div>' +
    '<div class="row"><div class="field" style="flex:1"><label for="pfNum">Numéro</label><input id="pfNum" class="inp" inputmode="numeric"' + (parentMode ? ' maxlength="3"' : '') + ' value="' + esc(p.numero) + '"></div>' +
    '<div class="field" style="flex:2"><label for="pfP">Poste</label><select id="pfP" class="inp">' + Object.keys(POSTES).map(k => '<option value="' + k + '"' + (p.poste === k ? ' selected' : '') + '>' + POSTES[k] + '</option>').join('') + '</select></div></div>';
}
ACT.addPlayer = () => {
  openSheet('<h2>Nouveau joueur</h2>' + playerForm({ poste: 'MIL' }) + '<div class="row"><button type="button" class="btn2" data-a="sheetClose">Annuler</button><button type="button" class="btn" id="pfOk">Ajouter</button></div>');
  $('#pfN').focus();
  $('#pfOk').onclick = () => {
    const nom = $('#pfN').value.trim(); if (!nom) return toast('Indique le prénom.');
    const p = { id: uid('J'), nom, numero: $('#pfNum').value.trim(), poste: $('#pfP').value, actif: true, creeLe: nowIso() };
    const S = curSeason();
    commit([put('Joueurs', p), put('Saisons', { id: S.id, effectif: (S.effectif || []).concat(p.id) })]);
    closeSheet(); toast(nom + ' ajouté à l\'effectif');
  };
};
ACT.editPlayer = () => {
  const p = player(cur().p.pid); if (!p) return;
  const mgr = canManage(), mine = isParent() && myKids().includes(p.id);
  if (!mgr && !mine) return;
  const me = p.id === reg('suivi'), adm = isAdmin();
  openSheet('<h2>' + (mgr ? 'Modifier la carte' : 'Modifier mon enfant') + '</h2>' + playerForm(p, !mgr) +
    (adm && !me ? '<button type="button" class="btn2" data-a="setSuivi">' + ICON.star.replace('<svg ', '<svg style="width:18px;height:18px;color:var(--c2)" ') + 'Choisir comme joueur suivi</button>' : '') +
    (mgr && !me ? '<button type="button" class="btn2 danger" id="pfDel">Retirer de l\'effectif de la saison</button>' : '') +
    '<div class="row"><button type="button" class="btn2" data-a="sheetClose">Annuler</button><button type="button" class="btn" id="pfOk">Enregistrer</button></div>');
  $('#pfOk').onclick = () => {
    const nom = $('#pfN').value.trim(); if (!nom) return toast(mgr ? 'Le nom est vide.' : 'Le prénom est vide.');
    const numero = $('#pfNum').value.trim(), poste = $('#pfP').value;
    if (!mgr && !/^\d{0,3}$/.test(numero)) return toast('Numéro invalide (chiffres uniquement).');
    if (!POSTES[poste]) return toast('Poste invalide.');
    commit([put('Joueurs', { id: p.id, nom, numero, poste })]); closeSheet();
    if (!mgr) toast('Fiche de ' + nom + ' mise à jour !');
  };
  const delBtn = $('#pfDel');
  if (mgr && !me && delBtn) delBtn.onclick = () => {
    const S = curSeason();
    commit([put('Saisons', { id: S.id, effectif: (S.effectif || []).filter(x => x !== p.id) })]);
    $('#sheet').hidden = true; toast(p.nom + ' retiré (ses stats restent dans les matchs joués)'); back();
  };
};

ACT.setSuivi = async () => {
  const p = player(cur().p.pid); $('#sheet').hidden = true; $('#sheet').innerHTML = '';
  if (!await confirmBox('Suivre ' + p.nom + ' ?', p.nom + ' devient le joueur suivi : carte « En forme », photo, statistiques sur l\'accueil. ' + pname(suiviId()) + ' repasse en carte or.', 'Choisir ' + p.nom)) { render(); return; }
  const S = curSeason(), ops = [put('Reglages', { id: 'suivi', valeur: p.id })];
  if (!(S.effectif || []).includes(p.id)) ops.push(put('Saisons', { id: S.id, effectif: (S.effectif || []).concat(p.id) }));
  commit(ops); render(); toast(p.nom + ' est maintenant le joueur suivi');
};
/* ---------- fiche joueur (V4 : 4 habillages de carte, forme récente, duo complice, médaillons, partage PNG) ---------- */
SCREENS.fiche = p => {
  const pl = player(p.pid); if (!pl) return SCREENS.squad({});
  const S = curSeason(), t = p.t || 'res', sid = p.sid || S.id, mgr = canManage(), adm = isAdmin(), kids = isParent() ? myKids() : [];
  const mine = kids.includes(pl.id);
  const rightBtns = '<div style="display:flex;gap:6px"><button type="button" class="ib" data-a="shareFiche" aria-label="Partager la fiche">' + ICON.share + '</button>' +
    ((mgr || mine) ? '<button type="button" class="ib" data-a="editPlayer" aria-label="Modifier la carte">' + ICON.edit + '</button>' : '') + '</div>';
  let h = topBar(pl.nom + (pl.numero ? ' · n°' + pl.numero : ''), posteLbl(pl.poste) + (mine ? ' · mon fils' : ''), { back: true, right: rightBtns });
  h += '<div class="main">';
  h += '<div style="align-self:center">' + cardCv(pl.id, .6, true) + '</div>';
  if (mgr || mine) {
    h += '<button type="button" class="btn2" style="min-height:44px" data-a="openPlayerBook" data-pid="' + esc(pl.id) + '" data-sid="' + esc(sid) + '">📘 Carnet souvenir</button>';
  }
  if (mgr) {
    h += '<div class="row"><button type="button" class="btn2" data-a="photoNew">' + ICON.cam + (pl.photo ? 'Changer la photo' : 'Ajouter une photo') + '</button>' + (pl.photo ? '<button type="button" class="btn2" data-a="photoEdit" style="flex:none;width:auto">Recadrer</button>' : '') + '</div>';
    const fond = ['or', 'forme', 'hof', 'marbre'].includes(pl.carte) ? pl.carte : (pl.id === reg('suivi') ? 'forme' : 'or');
    const fonds = [['or', 'Or'], ['forme', 'En forme'], ['hof', 'Bleu Roi'], ['marbre', 'Marbre']];
    h += '<div class="lbl-row"><p class="lbl">Habillage de la carte</p></div><div class="fonds4">' +
      fonds.map(([k, l]) => '<button type="button" class="fond-btn' + (fond === k ? ' on' : '') + '" data-a="setCarte" data-k="' + k + '"><i class="' + k + '"></i><span>' + l + '</span></button>').join('') + '</div>';
    if (adm && pl.id !== reg('suivi')) h += '<button type="button" class="btn2" data-a="setSuivi">' + ICON.star.replace('<svg ', '<svg style="width:18px;height:18px;color:var(--c2)" ') + 'Choisir comme joueur suivi</button>';
  } else if (mine) {
    h += '<div class="row"><button type="button" class="btn2" data-a="propPhoto">' + ICON.cam + (pl.photo ? 'Changer la photo' : 'Ajouter une photo') + '</button>' + (pl.photo ? '<button type="button" class="btn2" data-a="propEdit" style="flex:none;width:auto">Recadrer</button>' : '') + '</div>' +
      '<button type="button" class="btn2" data-a="editPlayer">' + ICON.edit + 'Modifier prénom, numéro ou poste</button>' +
      '<p class="mu" style="text-align:center">Les modifications s\'appliquent tout de suite sur la carte de ton enfant.</p>';
  } else if (isParent() && kids.length < 2) h += '<button type="button" class="chip" style="align-self:center" data-a="kidAdd">C\'est mon fils</button>';
  h += '<div class="seg" role="tablist"><button type="button" class="' + (t === 'res' ? 'on' : '') + '" data-a="fTab" data-t="res">Résumé</button><button type="button" class="' + (t === 'prog' ? 'on' : '') + '" data-a="fTab" data-t="prog">📈 Progression</button><button type="button" class="' + (t === 'det' ? 'on' : '') + '" data-a="fTab" data-t="det">Détail</button></div>';
  h += '<div class="scroll-x">' + seasons().map(x => '<button type="button" class="chip' + (x.id === sid ? ' on' : '') + '" data-a="fSeason" data-id="' + x.id + '">' + esc(x.libelle) + '</button>').join('') + '<button type="button" class="chip' + (sid === '*' ? ' on' : '') + '" data-a="fSeason" data-id="*">Carrière</button></div>';
  h += t === 'res' ? resumeStats(pl.id, sid) : t === 'prog' ? playerProgressionHtml(pl.id, sid) : detailStats(pl.id, sid);
  if (mine) h += '<button type="button" class="chip" style="align-self:center;margin-top:8px" data-a="kidDel">Ce n\'est pas mon fils</button>';
  h += '</div>';
  return { html: h };
};
const tl = (v, l, st) => '<div class="tile"><b' + (st ? ' style="' + st + '"' : '') + '>' + v + '</b><span>' + l + '</span></div>';
ACT.fTab = (el, d) => { cur().p.t = d.t; render(); };
let PROG_METRIC = 'bpd';
ACT.progMetric = (el, d) => { PROG_METRIC = ['bpd', 'ratio', 'min'].includes(d.k) ? d.k : 'bpd'; render(); };
function playerProgressionHtml(pid, sid) {
  const P = playerProgression(pid, sid);
  if (!P.mj) return '<div class="empty">Aucun match joué sur cette période.</div>';
  const ratioTxt = P.ratio.toFixed(2).replace('.', ',');
  let h = '<button type="button" class="btn wa" style="min-height:46px" data-a="sharePlayerProg" data-pid="' + esc(pid) + '" data-sid="' + esc(sid) + '">Partage via WhatsApp</button>';
  /* 4 KPIs */
  h += '<div class="card" style="gap:10px"><div class="lbl-row"><p class="lbl" style="margin:0">📊 Bilan de ' + esc(pname(pid)) + '</p><span class="mu" style="font-size:12px">' + plural(P.mj, 'match', 'matchs') + '</span></div>' +
    '<div class="st-grid">' +
    '<div class="st-kpi"><b>' + P.mj + '</b><span>Matchs joués</span></div>' +
    '<div class="st-kpi gold"><b>' + P.totalMin + '\'</b><span>Temps sur le terrain</span></div>' +
    '<div class="st-kpi"><b style="display:flex;align-items:center;gap:6px;white-space:nowrap;font-size:23px">' +
      '<span style="display:inline-flex;align-items:center;gap:3px;color:var(--win)">' + IC_BALL.replace('class="icx"', 'class="icx" style="width:20px;height:20px"') + P.b + '</span>' +
      '<span style="color:var(--mu);font-size:15px">·</span>' +
      '<span style="display:inline-flex;align-items:center;gap:3px;color:#38BDF8">' + IC_BOOT.replace('class="icx"', 'class="icx" style="width:20px;height:20px"') + P.pd + '</span>' +
    '</b><span>' + P.ga + ' G/A au total</span></div>' +
    '<div class="st-kpi win"><b>' + ratioTxt + '</b><span>G/A par match</span></div>' +
    '</div></div>';

  /* Évolution mois par mois */
  if (P.months.length) {
    const m = PROG_METRIC;
    const maxV = m === 'bpd' ? Math.max(1, ...P.months.map(x => Math.max(x.b, x.pd)))
      : m === 'ratio' ? Math.max(0.5, ...P.months.map(x => x.ratio))
      : Math.max(1, ...P.months.map(x => x.min));
    const sub = m === 'bpd' ? 'Buts (vert) · Passes D (bleu)' : m === 'ratio' ? 'G/A (buts + passes D) par match' : 'Minutes jouées chaque mois';
    h += '<div class="card" style="gap:10px"><div class="lbl-row"><p class="lbl" style="margin:0">📈 Évolution mois par mois</p></div>' +
      '<div class="seg" style="padding:3px">' +
      [['bpd', 'Buts / PD'], ['ratio', 'G/A / match'], ['min', 'Minutes']].map(([k, l]) =>
        '<button type="button" class="' + (m === k ? 'on' : '') + '" data-a="progMetric" data-k="' + k + '" style="min-height:36px;font-size:13px">' + l + '</button>'
      ).join('') + '</div>' +
      '<p class="mu" style="text-align:center;font-size:12px">' + sub + '</p>' +
      '<div class="prog-chart">' + P.months.map(mo => {
        if (m === 'bpd') {
          const hb = Math.max(4, Math.round(mo.b / maxV * 88)), hp = Math.max(4, Math.round(mo.pd / maxV * 88));
          return '<div class="prog-col"><div class="prog-pair">' +
            '<div class="prog-bar-wrap"><span class="prog-val" style="color:var(--win)">' + mo.b + '</span><i class="prog-bar b" style="height:' + hb + 'px"></i></div>' +
            '<div class="prog-bar-wrap"><span class="prog-val" style="color:#38BDF8">' + mo.pd + '</span><i class="prog-bar pd" style="height:' + hp + 'px"></i></div>' +
            '</div><span class="prog-mo">' + esc(mo.lbl) + '</span><span class="prog-mj">' + mo.mj + ' MJ</span></div>';
        }
        const val = m === 'ratio' ? mo.ratio : mo.min;
        const hBar = Math.max(6, Math.round(val / maxV * 88));
        const lbl = m === 'ratio' ? val.toFixed(2).replace('.', ',') : (val + '\'');
        return '<div class="prog-col"><div class="prog-pair">' +
          '<div class="prog-bar-wrap"><span class="prog-val">' + lbl + '</span><i class="prog-bar wide ' + (m === 'ratio' ? 'rat' : 'mn') + '" style="height:' + hBar + 'px"></i></div>' +
          '</div><span class="prog-mo">' + esc(mo.lbl) + '</span><span class="prog-mj">' + mo.mj + ' MJ</span></div>';
      }).join('') + '</div></div>';
  }

  /* Postes explorés (%) */
  if (P.posList.length) {
    h += '<div class="card" style="gap:9px"><div class="lbl-row"><p class="lbl" style="margin:0">🧩 Postes explorés</p><span class="mu" style="font-size:12px">' + plural(P.posList.length, 'poste', 'postes') + '</span></div>' +
      P.posList.map(po => '<div class="pos-row"><div class="pos-top"><b>' + esc(po.lbl) + '</b><span class="mu">' + po.min + '\' · <b style="color:var(--tx)">' + po.pct + '%</b></span></div>' +
        '<div class="pos-track"><div class="pos-fill ' + po.key + '" style="width:' + po.pct + '%"></div></div></div>').join('') +
      '</div>';
  }

  /* Temps de jeu cumulé */
  const maxT = Math.max(1, P.field + P.gk + P.bench);
  const fP = Math.round(P.field / maxT * 100), gP = Math.round(P.gk / maxT * 100), bP = Math.max(0, 100 - fP - gP);
  h += '<div class="card" style="gap:9px"><p class="lbl" style="margin:0">⏱️ Temps de jeu cumulé</p>' +
    '<div class="time-stack"><i class="f" style="width:' + fP + '%"></i><i class="g" style="width:' + gP + '%"></i><i class="b" style="width:' + bP + '%"></i></div>' +
    '<div class="row" style="flex-wrap:wrap;gap:12px;font-size:13px">' +
    '<span><b style="color:var(--win)">●</b> Champ : <b>' + P.field + '\'</b></span>' +
    '<span><b style="color:#38BDF8">●</b> Gardien : <b>' + P.gk + '\'</b></span>' +
    (P.bench ? '<span><b style="color:var(--mu)">●</b> Banc : <b>' + P.bench + '\'</b></span>' : '') +
    '</div>' +
    (P.note ? '<div class="st-tip">✨ ' + esc(P.note) + '</div>' : '') +
    '</div>';
  return h;
}
ACT.sharePlayerProg = async (el, d) => {
  const pid = (d && d.pid) || cur().p.pid, sid = (d && d.sid) || cur().p.sid || reg('saison');
  const pl = player(pid); if (!pl) return;
  const P = playerProgression(pid, sid); if (!P.mj) return toast('Aucun match à partager.');
  const S = (sid !== '*' && DB.Saisons[sid]) || curSeason() || {};
  const scope = sid === '*' ? 'Carrière' : ('Saison ' + (S.libelle || ''));
  let logo = null; try { if (S.logo && imgData(S.logo)) logo = await loadImage(imgData(S.logo)); } catch (e) {}
  let card = null;
  try {
    const cd = cardData(pid, true);
    card = document.createElement('canvas');
    PFT_CARDS.drawCard(card, cd, 1.4);
  } catch (e) { card = null; }
  const cv = document.createElement('canvas');
  DLL_RECAP.drawPlayerProg(cv, {
    club: { name: S.club || '', cat: S.categorie || '', c1: S.couleur1 || '#1E3F73', c2: S.couleur2 || '#F5C542', logo },
    scopeBadge: scope,
    name: pl.nom, numero: pl.numero || '', poste: posteLbl(pl.poste),
    card, P,
    appIcon: APP_ICON.complete && APP_ICON.naturalWidth ? APP_ICON : null
  });
  const txt = '📈 Progression de ' + pl.nom + ' (' + scope + ')\n' +
    P.mj + ' matchs · ' + P.totalMin + '\' sur le terrain\n' +
    '⚽ ' + P.b + ' · 👟 ' + P.pd + ' (' + P.ga + ' G/A · ' + P.ratio.toFixed(2).replace('.', ',') + '/m)\n' +
    '— ' + [S.club, S.categorie].filter(Boolean).join(' ');
  shareCanvas(cv, 'progression-' + String(pl.nom || 'joueur').replace(/[^a-z0-9]+/gi, '-').toLowerCase(), txt, 'Progression de ' + pl.nom);
};
ACT.fSeason = (el, d) => { cur().p.sid = d.id; render(); };
ACT.setCarte = (el, d) => { commit([put('Joueurs', { id: cur().p.pid, carte: d.k })]); render(); };
/* petites icônes du tableau de bord */
const SI = {
  pitch: '<svg viewBox="0 0 24 24" fill="none" stroke="#8FB4E8" stroke-width="1.8" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M12 5v14"/><circle cx="12" cy="12" r="2.6"/><path d="M2.5 9h3v6h-3M21.5 9h-3v6h3"/></svg>',
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z" fill="#4CD08A"/></svg>',
  target: '<svg viewBox="0 0 24 24" fill="none" stroke="#FFC46B" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="#FFC46B"/></svg>',
  flame: '<svg viewBox="0 0 24 24" fill="none" stroke="#FF8A70" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c1 3 4 4.5 4 8.5a4 4 0 0 1-8 0c0-2 1-3 1.5-4 .5 1.5 1.5 2 2.5 2 0-2.5-1-4.5 0-6.5z"/></svg>',
  cup: '<svg viewBox="0 0 24 24" fill="none" stroke="#FFC46B" stroke-width="1.8" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0zM12 13v4M9.5 17h5v4h-5zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4"/></svg>',
  starO: '<svg viewBox="0 0 24 24" fill="none" stroke="#E5D52B" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="#8FB4FF" stroke-width="1.8" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  amical: '<svg viewBox="0 0 24 24" fill="none" stroke="#8FB4FF" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5l4 3-1.5 4.5h-5L8 10.5z"/></svg>',
  plateau: '<svg viewBox="0 0 24 24" fill="none" stroke="#4CD08A" stroke-width="1.8" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>',
  tournoi: '<svg viewBox="0 0 24 24" fill="none" stroke="#FFC46B" stroke-width="1.8" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0zM12 13v4M9.5 17h5v4h-5z"/></svg>'
};
const TYPE_COL = { amical: '#8FB4FF', plateau: '#4CD08A', tournoi: '#FFC46B' };
/* matchs terminés d'un joueur, dans l'ordre chronologique (mémorisé par DBV) */
function playedMatches(pid, sid) {
  return memo('pm|' + sid + '|' + pid, () => {
    const evs = (sid === '*' ? rows('Rencontres').filter(e => DB.Saisons[e.saison] && TYPE_LBL[e.type]) : eventsOf(sid)).slice()
      .sort((a, b) => String(a.date + (a.heure || '')).localeCompare(String(b.date + (b.heure || ''))) || String(a.creeLe).localeCompare(String(b.creeLe)));
    const out = [];
    evs.forEach(e => matchesOf(e.id).filter(isDone).sort((a, b) => num(a.ordre) - num(b.ordre)).forEach(m => { if (inMatch(m, pid)) out.push({ e, m, x: playerLine(m, pid) }); }));
    return out;
  });
}
/* V4 / V4.5 : catalogue complet des badges 100 % positifs & calcul par joueur (mémorisé par DBV) */
const BADGE_CATS = [
  { id: 'leg', title: 'Les légendaires' },
  { id: 'eclat', title: 'Les coups d\'éclat' },
  { id: 'palier', title: 'Premières & paliers' }
];
const BADGE_DEFS = [
  { id: 'coupe', cat: 'leg', em: '🏆', t: 'Coupe gagnée', tier: 'leg', tip: 'Remporter un tournoi avec l\'équipe' },
  { id: 'soulier', cat: 'leg', em: '🥇', t: 'Soulier d\'or', tier: 'leg', tip: 'Être désigné meilleur buteur d\'un tournoi' },
  { id: 'mur', cat: 'leg', em: '🧱', t: 'Le Mur', tier: 'leg', tip: 'Réussir 3 clean sheets dans les cages (×1 tous les 3 clean sheets)' },
  { id: 'decisif', cat: 'leg', em: '🗝️', t: 'Le Décisif', tier: 'leg', tip: 'Marquer le but de la victoire après que l\'équipe ait été menée au score' },
  { id: 'remontada', cat: 'leg', em: '💪', t: 'Remontada', tier: 'leg', tip: 'Gagner un match après avoir été mené de 2 buts ou plus de retard' },
  { id: 'tab_win', cat: 'leg', em: '🏅', t: 'Rois du suspense', tier: 'leg', tip: 'Remporter une séance de tirs au but avec l\'équipe' },
  { id: 'tab_glace', cat: 'leg', em: '🧤', t: 'Gants d\'acier', tier: 'leg', tip: 'Réussir au moins 1 arrêt lors d\'une séance de tirs au but' },
  { id: 'totalfoot', cat: 'leg', em: '🧭', t: 'Total Football', tier: 'leg', tip: 'Jouer aux 4 postes différents (GB, DEF, MIL, ATT)' },
  { id: 'quad', cat: 'leg', em: '👑', t: 'Quadruplé', tier: 'leg', tip: 'Marquer 4 buts ou plus dans un même match' },
  { id: 'trip', cat: 'leg', em: '⚡', t: 'Triplé', tier: 'leg', tip: 'Marquer 3 buts ou plus dans un même match' },
  { id: 'supersub', cat: 'eclat', em: '🚀', t: 'Super Sub', tier: 'gold', tip: 'Entrer en jeu comme remplaçant et marquer ou délivrer une passe décisive' },
  { id: 'doub', cat: 'eclat', em: '🔥', t: 'Doublé', tier: 'gold', tip: 'Marquer au moins 2 buts dans un même match' },
  { id: 'dblp', cat: 'eclat', em: '👟', t: 'Double passeur', tier: 'gold', tip: 'Délivrer au moins 2 passes décisives dans un même match' },
  { id: 'altruiste', cat: 'eclat', em: '🎁', t: 'Altruiste', tier: 'gold', tip: 'Délivrer au moins 25 passes décisives sur la saison' },
  { id: 'comp', cat: 'eclat', em: '🌟', t: 'Match complet', tier: 'gold', tip: 'Réussir au moins 1 but et 1 passe décisive dans un même match' },
  { id: 'tab_but', cat: 'eclat', em: '🥅', t: 'Tireur de TAB', tier: 'gold', tip: 'Marquer son premier tir au but en séance officielle' },
  { id: 'sangfroid', cat: 'eclat', em: '🧊', t: 'Sang-froid', tier: 'gold', tip: 'Marquer un but décisif (victoire ou égalisation) dans les dernières minutes' },
  { id: 'eclair', cat: 'eclat', em: '💨', t: 'Éclair', tier: 'gold', tip: 'Marquer dès le début du match (dans les 2 premières minutes)' },
  { id: 'duo', cat: 'eclat', em: '🤝', t: 'Duo en or', tier: 'gold', tip: 'Combiner au moins 3 fois (but + passe D) avec le même coéquipier' },
  { id: 'serie', cat: 'eclat', em: '📈', t: 'Série de buts', tier: 'gold', tip: 'Marquer lors d\'au moins 2 matchs consécutifs' },
  { id: 'cs', cat: 'eclat', em: '🧤', t: 'Clean sheet', tier: 'gold', tip: 'Ne prendre aucun but lors d\'un passage dans les cages' },
  { id: 'couteau', cat: 'eclat', em: '🔄', t: 'Couteau suisse', tier: 'gold', tip: 'Jouer à au moins 3 postes différents (GB, DEF, MIL, ATT)' },
  { id: 'firstb', cat: 'palier', em: '⚽', t: '1er but', tier: 'up', tip: 'Marquer son premier but' },
  { id: 'firstp', cat: 'palier', em: '🎯', t: '1er caviar', tier: 'up', tip: 'Délivrer sa première passe décisive' },
  { id: 'bonheur', cat: 'palier', em: '🛡️', t: 'Porte-bonheur', tier: 'up', tip: 'Enchaîner au moins 3 victoires consécutives avec l\'équipe' },
  { id: 'fidele', cat: 'palier', em: '🏟️', t: 'Fidèle au poste', tier: 'up', tip: 'Disputer au moins 10 matchs avec l\'équipe' },
  { id: 'pilier', cat: 'palier', em: '🏟️', t: 'Pilier', tier: 'up', tip: 'Disputer au moins 35 matchs avec l\'équipe' },
  { id: 'serial', cat: 'palier', em: '💎', t: 'Serial buteur', tier: 'up', tip: 'Atteindre le cap des 10 buts marqués' },
  { id: 'cap30', cat: 'palier', em: '💎', t: 'Cap des 30 buts', tier: 'up', tip: 'Atteindre 30 buts marqués sur la saison' }
];

function badgesFullOf(pid, sid) {
  return memo('bfull|' + sid + '|' + pid + '|' + (pid === reg('suivi') ? '1' : '0'), () => {
    const pm = playedMatches(pid, sid), st = stats(sid, pid);
    const out = {};

    const wins = [];
    new Set(pm.filter(r => r.e.type === 'tournoi').map(r => r.e)).forEach(e => { if (e.statut === 'termine' && eventResult(e).win) wins.push(e); });
    out.coupe = { ok: wins.length > 0, count: wins.length, badge: wins.length > 1 ? '×' + wins.length : '', t: wins.length > 1 ? 'Coupes gagnées' : 'Coupe gagnée', s: wins.map(e => e.titre).join(', '), tier: 'leg', ev: wins };

    const boots = [];
    if (pid === reg('suivi')) {
      new Set(pm.filter(r => r.e.type === 'tournoi').map(r => r.e)).forEach(e => { if (String(e.distinctions || '').includes('buteur')) boots.push(e); });
    }
    out.soulier = { ok: boots.length > 0, count: boots.length, badge: boots.length > 1 ? '×' + boots.length : '', s: boots.map(e => e.titre).join(', '), tier: 'leg', ev: boots };

    const quads = pm.filter(r => r.x.b >= 4);
    out.quad = { ok: quads.length > 0, count: quads.length, badge: quads.length > 1 ? '×' + quads.length : '', s: !quads.length ? '' : quads.length === 1 ? 'vs ' + (quads[0].m.adversaire || '?') : quads.length + ' matchs à 4+ buts', tier: 'leg', ms: quads };

    const trips = pm.filter(r => r.x.b >= 3);
    out.trip = { ok: trips.length > 0, count: trips.length, badge: trips.length > 1 ? '×' + trips.length : '', s: !trips.length ? '' : trips.length === 1 ? 'vs ' + (trips[0].m.adversaire || '?') : trips.length + ' matchs à 3+ buts', tier: 'leg', ms: trips };

    const doubs = pm.filter(r => r.x.b >= 2);
    out.doub = { ok: doubs.length > 0, count: doubs.length, badge: doubs.length > 1 ? '×' + doubs.length : '', s: !doubs.length ? '' : doubs.length === 1 ? 'vs ' + (doubs[0].m.adversaire || '?') : doubs.length + ' matchs à 2+ buts', tier: 'gold', ms: doubs };

    const dblP = pm.filter(r => r.x.pd >= 2);
    out.dblp = { ok: dblP.length > 0, count: dblP.length, badge: dblP.length > 1 ? '×' + dblP.length : '', s: !dblP.length ? '' : dblP.length === 1 ? 'vs ' + (dblP[0].m.adversaire || '?') : dblP.length + ' matchs à 2+ passes D', tier: 'gold', ms: dblP };

    const comp = pm.filter(r => r.x.b >= 1 && r.x.pd >= 1);
    out.comp = { ok: comp.length > 0, count: comp.length, badge: comp.length > 1 ? '×' + comp.length : '', s: !comp.length ? '' : comp.length === 1 ? 'vs ' + (comp[0].m.adversaire || '?') : comp.length + ' fois buteur & passeur', tier: 'gold', ms: comp };

    let run = [], top = [], runsCount = 0;
    pm.forEach(r => {
      if (r.x.b > 0) { run.push(r); if (run.length === 2) runsCount++; if (run.length > top.length) top = run.slice(); }
      else run = [];
    });
    out.serie = { ok: top.length >= 2, count: top.length >= 2 ? top.length : 0, badge: top.length >= 2 ? top.length + '×' : '', s: top.length >= 2 ? top.length + ' matchs de suite avec 1+ but' : (top.length ? top.length + ' / 2 matchs de suite' : ''), tier: top.length >= 3 ? 'leg' : 'gold', ms: top, isStreak: true, prog: { cur: Math.min(2, top.length), max: 2, lbl: top.length + ' / 2 matchs de suite' } };

    const gk = gkStats(sid, pid), cs = gk.csMatches;
    out.cs = { ok: cs.length > 0, count: cs.length, badge: cs.length > 1 ? '×' + cs.length : '', s: !cs.length ? '' : cs.length === 1 ? '0 but encaissé vs ' + (cs[0].m.adversaire || '?') : cs.length + ' passages sans but encaissé', tier: 'gold', ms: cs };

    const murN = Math.floor(gk.cs / 3);
    out.mur = { ok: murN > 0, count: murN, badge: murN > 1 ? '×' + murN : '', s: murN > 0 ? gk.cs + ' clean sheets au goal' : (gk.cs ? gk.cs + ' / 3 clean sheets' : ''), tier: 'leg', ms: cs, tip: 'Réussir 3 clean sheets dans les cages (' + gk.cs + '/3)', prog: { cur: Math.min(3, gk.cs), max: 3, lbl: gk.cs + ' / 3 clean sheets' } };

    const postes = playerPostes(pid, sid);
    out.couteau = { ok: postes.length >= 3, count: postes.length >= 3 ? 1 : 0, badge: postes.length >= 4 ? '4/4' : '', s: postes.length >= 3 ? postes.join(' · ') : (postes.length ? postes.length + ' / 3 postes' : ''), tier: postes.length >= 4 ? 'leg' : 'gold', ms: pm.slice(-8), tip: 'Jouer à 3 postes différents (' + postes.length + '/3)', prog: { cur: Math.min(3, postes.length), max: 3, lbl: postes.length + ' / 3 postes' } };
    out.totalfoot = { ok: postes.length >= 4, count: postes.length >= 4 ? 1 : 0, badge: postes.length >= 4 ? '4/4' : '', s: postes.length >= 4 ? postes.join(' · ') : (postes.length ? postes.length + ' / 4 postes' : ''), tier: 'leg', ms: pm.slice(-8), tip: 'Jouer aux 4 postes différents (GB, DEF, MIL, ATT) (' + postes.length + '/4)', prog: { cur: Math.min(4, postes.length), max: 4, lbl: postes.length + ' / 4 postes' } };

    /* V4.6 + V6.8 : nouveaux badges positifs (Super Sub, Le Décisif, Remontada 2+ buts, TAB, Sang-froid, Éclair, Duo en or, Porte-bonheur) */
    const superSubs = [], decisifs = [], remontadas = [], tabButs = [], tabGlaces = [], tabWins = [], sangFroids = [], eclairs = [];
    let tabButTot = 0, tabSaveTot = 0;
    pm.forEach(r => {
      const m = r.m, gs = goalsOf(m.id), sc = score(m), dur = matchDurationMin(m);
      const lateCut = Math.max(1, dur - Math.max(2, Math.round(dur * .2)));
      const hasCompoStart = !!(compoHistOf(m)[0] && Object.keys(compoHistOf(m)[0].places || {}).length);
      /* Super Sub : non titulaire au coup d'envoi et décisif (but ou passe D) dans le match */
      if (hasCompoStart && !isStarter(m, pid) && (r.x.b > 0 || r.x.pd > 0)) superSubs.push(r);
      /* Analyse du scénario de score but par but */
      let a = 0, b = 0, wasBehind = false, minDiff = 0, winGoal = null, lateHero = false, fastHero = false;
      gs.forEach(g => {
        const prevDiff = a - b;
        if (g.camp === 'eux') b++; else a++;
        const diff = a - b;
        if (diff < 0) wasBehind = true;
        if (diff < minDiff) minDiff = diff;
        if (diff <= 0) winGoal = null;
        else if (prevDiff <= 0 && diff > 0) winGoal = g;
        if (g.camp === 'nous' && g.buteur === pid && !g.special) {
          const gm = num(g.minute);
          if (gm > 0 && gm <= 2) fastHero = true;
          if (gm >= lateCut && (diff === 0 || (prevDiff <= 0 && diff > 0))) lateHero = true;
        }
      });
      if (sc.p > sc.c && wasBehind && winGoal && winGoal.camp === 'nous' && winGoal.buteur === pid && !winGoal.special) decisifs.push(r);
      if (result(m) === 'V' && minDiff <= -2) remontadas.push(r);
      if (lateHero) sangFroids.push(r);
      if (fastHero) eclairs.push(r);
      /* Tirs au but (V6.6 / V6.8) */
      const T = tabNormalize(m.tab, tabDefaultN(m));
      if (T) {
        if (T.nous > T.eux) tabWins.push(r);
        const myTabB = T.tirs.filter(x => x.camp === 'nous' && x.tireur === pid && x.ok).length;
        const myTabS = T.tirs.filter(x => x.camp === 'eux' && x.gardien === pid && !x.ok).length;
        if (myTabB > 0) { tabButTot += myTabB; tabButs.push(r); }
        if (myTabS > 0) { tabSaveTot += myTabS; tabGlaces.push(r); }
      }
    });
    out.supersub = { ok: superSubs.length > 0, count: superSubs.length, badge: superSubs.length > 1 ? '×' + superSubs.length : '', s: !superSubs.length ? '' : superSubs.length === 1 ? 'Décisif en entrant vs ' + (superSubs[0].m.adversaire || '?') : superSubs.length + ' entrées décisives', tier: 'gold', ms: superSubs };
    out.decisif = { ok: decisifs.length > 0, count: decisifs.length, badge: decisifs.length > 1 ? '×' + decisifs.length : '', s: !decisifs.length ? '' : decisifs.length === 1 ? 'Renversement vs ' + (decisifs[0].m.adversaire || '?') : decisifs.length + ' buts de la gagne après avoir été menés', tier: 'leg', ms: decisifs };
    out.remontada = { ok: remontadas.length > 0, count: remontadas.length, badge: remontadas.length > 1 ? '×' + remontadas.length : '', s: !remontadas.length ? '' : remontadas.length === 1 ? 'Menés de 2+ buts vs ' + (remontadas[0].m.adversaire || '?') : remontadas.length + ' remontadas collectives', tier: 'leg', ms: remontadas };
    out.tab_win = { ok: tabWins.length > 0, count: tabWins.length, badge: tabWins.length > 1 ? '×' + tabWins.length : '', s: !tabWins.length ? '' : tabWins.length === 1 ? 'Séance gagnée vs ' + (tabWins[0].m.adversaire || '?') : tabWins.length + ' séances gagnées aux TAB', tier: 'leg', ms: tabWins };
    out.tab_but = { ok: tabButTot > 0, count: tabButTot, badge: tabButTot > 1 ? '×' + tabButTot : '', s: !tabButTot ? '' : tabButTot === 1 ? 'TAB marqué vs ' + (tabButs[0].m.adversaire || '?') : tabButTot + ' tirs au but marqués', tier: 'gold', ms: tabButs };
    out.tab_glace = { ok: tabSaveTot > 0, count: tabSaveTot, badge: tabSaveTot > 1 ? '×' + tabSaveTot : '', s: !tabSaveTot ? '' : tabSaveTot === 1 ? 'Arrêt TAB vs ' + (tabGlaces[0].m.adversaire || '?') : tabSaveTot + ' arrêts aux TAB', tier: 'leg', ms: tabGlaces };
    out.sangfroid = { ok: sangFroids.length > 0, count: sangFroids.length, badge: sangFroids.length > 1 ? '×' + sangFroids.length : '', s: !sangFroids.length ? '' : sangFroids.length === 1 ? 'But décisif en fin de match vs ' + (sangFroids[0].m.adversaire || '?') : sangFroids.length + ' buts décisifs en fin de match', tier: 'gold', ms: sangFroids };
    out.eclair = { ok: eclairs.length > 0, count: eclairs.length, badge: eclairs.length > 1 ? '×' + eclairs.length : '', s: !eclairs.length ? '' : eclairs.length === 1 ? 'But éclair vs ' + (eclairs[0].m.adversaire || '?') : eclairs.length + ' buts dans les 2 premières min', tier: 'gold', ms: eclairs };

    const duo = playerComplice(pid, sid);
    out.duo = { ok: !!(duo && duo.total >= 3), count: duo && duo.total >= 3 ? duo.total : 0, badge: duo && duo.total >= 3 ? '×' + duo.total : '', s: duo && duo.total >= 3 ? 'Avec ' + pname(duo.id) + ' (' + duo.total + ' buts ensemble)' : (duo ? duo.total + ' / 3 avec ' + pname(duo.id) : ''), tier: duo && duo.total >= 5 ? 'leg' : 'gold', ms: pm.filter(r => r.x.b > 0 || r.x.pd > 0).slice(-8), isStreak: true, prog: { cur: Math.min(3, duo ? duo.total : 0), max: 3, lbl: (duo ? duo.total : 0) + ' / 3 ensemble' } };

    let wRun = [], wTop = [];
    pm.forEach(r => { if (result(r.m) === 'V') { wRun.push(r); if (wRun.length > wTop.length) wTop = wRun.slice(); } else wRun = []; });
    out.bonheur = { ok: wTop.length >= 3, count: wTop.length >= 3 ? wTop.length : 0, badge: wTop.length >= 3 ? wTop.length + '×' : '', s: wTop.length >= 3 ? wTop.length + ' victoires de suite' : (wTop.length ? wTop.length + ' / 3 victoires de suite' : ''), tier: wTop.length >= 5 ? 'leg' : wTop.length >= 4 ? 'gold' : 'up', ms: wTop, isStreak: true, prog: { cur: Math.min(3, wTop.length), max: 3, lbl: wTop.length + ' / 3 victoires de suite' } };

    const firstB = pm.find(r => r.x.b > 0);
    out.firstb = { ok: !!firstB, count: firstB ? 1 : 0, badge: '', t: sid === '*' ? '1er but' : '1er but saison', s: firstB ? fdate(firstB.e.date) + ' vs ' + (firstB.m.adversaire || '?') : '', tier: 'up', ms: firstB ? [firstB] : [] };

    const firstP = pm.find(r => r.x.pd > 0);
    out.firstp = { ok: !!firstP, count: firstP ? 1 : 0, badge: '', s: firstP ? fdate(firstP.e.date) + ' vs ' + (firstP.m.adversaire || '?') : '', tier: 'up', ms: firstP ? [firstP] : [] };

    const palM = st.mj >= 50 ? [50, 'leg'] : st.mj >= 25 ? [25, 'gold'] : st.mj >= 10 ? [10, 'up'] : null;
    out.fidele = { ok: !!palM, count: palM ? 1 : 0, badge: palM ? palM[0] + '+' : '', s: palM ? st.mj + ' matchs disputés' : st.mj + ' / 10 MJ', tier: palM ? palM[1] : 'up', ms: pm.slice(-10), tip: 'Disputer 10 matchs (' + st.mj + '/10)', prog: { cur: Math.min(10, st.mj), max: 10, lbl: st.mj + ' / 10 matchs' } };

    out.pilier = { ok: st.mj >= 35, count: st.mj >= 35 ? 1 : 0, badge: st.mj >= 35 ? '35+' : '', s: st.mj >= 35 ? st.mj + ' matchs disputés' : st.mj + ' / 35 matchs', tier: st.mj >= 50 ? 'leg' : 'up', ms: pm.slice(-10), tip: 'Disputer au moins 35 matchs avec l\'équipe (' + st.mj + '/35)', prog: { cur: Math.min(35, st.mj), max: 35, lbl: st.mj + ' / 35 matchs' } };

    const palB = st.b >= 50 ? [50, 'leg'] : st.b >= 25 ? [25, 'gold'] : st.b >= 10 ? [10, 'up'] : null;
    out.serial = { ok: !!palB, count: palB ? 1 : 0, badge: palB ? palB[0] + '+' : '', s: palB ? st.b + ' buts marqués' : st.b + ' / 10 buts', tier: palB ? palB[1] : 'up', ms: pm.filter(r => r.x.b > 0).slice(-10), tip: 'Atteindre le cap des 10 buts (' + st.b + '/10)', prog: { cur: Math.min(10, st.b), max: 10, lbl: st.b + ' / 10 buts' } };

    out.cap30 = { ok: st.b >= 30, count: st.b >= 30 ? 1 : 0, badge: st.b >= 30 ? '30+' : '', s: st.b >= 30 ? st.b + ' buts marqués' : st.b + ' / 30 buts', tier: st.b >= 40 ? 'leg' : 'up', ms: pm.filter(r => r.x.b > 0).slice(-10), tip: 'Atteindre 30 buts marqués sur la saison (' + st.b + '/30)', prog: { cur: Math.min(30, st.b), max: 30, lbl: st.b + ' / 30 buts' } };

    out.altruiste = { ok: st.pd >= 25, count: st.pd >= 25 ? 1 : 0, badge: st.pd >= 25 ? '25+' : '', s: st.pd >= 25 ? st.pd + ' passes décisives' : st.pd + ' / 25 passes D', tier: st.pd >= 35 ? 'leg' : 'gold', ms: pm.filter(r => r.x.pd > 0).slice(-10), tip: 'Délivrer au moins 25 passes décisives sur la saison (' + st.pd + '/25)', prog: { cur: Math.min(25, st.pd), max: 25, lbl: st.pd + ' / 25 passes D' } };

    return BADGE_DEFS.map(def => Object.assign({}, def, out[def.id]));
  });
}

function medProgHtml(m) {
  if (!m || !m.prog || !m.prog.max) return '';
  const pct = Math.max(0, Math.min(100, Math.round(m.prog.cur / m.prog.max * 100)));
  return '<div class="med-prog" aria-label="' + esc(m.prog.lbl || (m.prog.cur + '/' + m.prog.max)) + '"><i style="width:' + pct + '%"></i></div>';
}
function medLockedBtn(m) {
  const pr = m.prog && m.prog.max ? ' data-pcur="' + m.prog.cur + '" data-pmax="' + m.prog.max + '" data-plbl="' + esc(m.prog.lbl || '') + '"' : '';
  return '<button type="button" class="med-btn off" data-a="medOpen" data-id="' + esc(m.id || '') + '" data-t="' + esc(m.t) + '" data-s="' + esc(m.s || '') + '" data-tip="' + esc(m.tip || '') + '"' + pr + '><span class="rd-med off"><span class="em">' + m.em + '</span><span class="lk">🔒</span></span><b>' + esc(m.t) + '</b><small>' + esc(m.s || 'À débloquer') + '</small>' + medProgHtml(m) + '</button>';
}
function medalsOf(pid, sid) {
  return memo('med|' + sid + '|' + pid + '|' + (pid === reg('suivi') ? '1' : '0'), () => {
    const all = badgesFullOf(pid, sid), pl = player(pid) || {}, st = stats(sid, pid), gk = gkStats(sid, pid), pen = playerPenStats(pid, sid);
    const unlocked = all.filter(x => x.ok);
    const locked = all.filter(x => !x.ok
      && (x.id !== 'cs' || pl.poste === 'GB' || gk.gm > 0)
      && (x.id !== 'tab_glace' || pl.poste === 'GB' || pen.subis > 0)
      && !['mur', 'decisif', 'remontada', 'tab_win', 'soulier', 'quad', 'trip', 'dblp', 'serie', 'supersub', 'sangfroid', 'eclair', 'duo'].includes(x.id)
      && (x.id !== 'serial' || st.b > 0)
      && (x.id !== 'cap30' || st.b >= 10)
      && (x.id !== 'altruiste' || st.pd >= 5)
      && (x.id !== 'pilier' || st.mj >= 10)
      && (x.id !== 'totalfoot' || playerPostes(pid, sid).length >= 3)
    ).sort((a, b) => ((b.prog ? b.prog.cur / b.prog.max : 0) - (a.prog ? a.prog.cur / a.prog.max : 0)));
    return { unlocked, locked: locked.slice(0, 3) };
  });
}
let EXPL = [];
ACT.exploit = (el, d) => {
  const x = EXPL[+d.i]; if (!x) return;
  const def = BADGE_DEFS.find(b => b.id === x.id);
  const rule = (def && def.tip) || x.tip || '';
  const items = x.ev ? x.ev.map(e => '<button type="button" class="it" data-a="openEvent" data-id="' + e.id + '">' + typeIcon(e.type) + '<div class="grow"><div class="t1">' + esc(evTitle(e)) + '</div><p class="mu">' + esc(fdate(e.date)) + '</p></div></button>')
    : (x.ms || []).map(r => { const sc = score(r.m); return '<button type="button" class="it" data-a="openMatch" data-id="' + r.m.id + '">' + typeIcon(r.e.type) + '<div class="grow"><div class="t1">vs ' + esc(r.m.adversaire || '?') + '</div><p class="mu">' + esc(fdate(r.e.date) + (r.e.type !== 'amical' ? ' · ' + evTitle(r.e) : '')) + '</p></div><span class="sci">' + icBP(r.x.b, r.x.pd) + '</span><span class="cd ' + RCLS[result(r.m)] + '" style="font-size:20px;margin-left:8px">' + sc.p + '-' + sc.c + '</span></button>'; });
  openSheet('<div class="row" style="gap:12px"><span class="rd-med ' + (x.tier || 'gold') + '"><span class="em">' + (x.em || '🏅') + '</span>' + (x.badge ? '<span class="x">' + esc(x.badge) + '</span>' : '') + '</span>' +
    '<div style="flex:1;min-width:0"><h2 style="margin:0">' + esc(x.t) + '</h2>' + (x.s ? '<p class="mu" style="margin-top:2px">' + esc(x.s) + '</p>' : '') + '</div></div>' +
    (rule ? '<div class="bg-rule"><b>🎯 Comment le débloquer</b><span>' + esc(rule) + '</span></div>' : '') +
    (items.length ? '<div style="display:flex;flex-direction:column;gap:8px">' + items.join('') + '</div>' : '') +
    '<button type="button" class="btn2" data-a="sheetClose">Fermer</button>');
};
ACT.medOpen = (el, d) => {
  const def = BADGE_DEFS.find(b => b.id === d.id);
  const em = (def && def.em) || d.em || '🔒', ttl = (def && def.t) || d.t || 'Badge à débloquer', rule = d.tip || (def && def.tip) || '';
  if (!rule) return;
  const pmax = num(d.pmax), pcur = num(d.pcur), pct = pmax > 0 ? Math.max(0, Math.min(100, Math.round(pcur / pmax * 100))) : 0;
  const progSheet = pmax > 0
    ? '<div class="bg-prog-sheet"><div class="lbl-row" style="font-size:12.5px"><b>Progression</b><span>' + esc(d.plbl || (pcur + ' / ' + pmax)) + ' (' + pct + ' %)</span></div><div class="med-prog big"><i style="width:' + pct + '%"></i></div></div>'
    : '';
  openSheet('<div class="row" style="gap:12px"><span class="rd-med off"><span class="em">' + em + '</span><span class="lk">🔒</span></span>' +
    '<div style="flex:1;min-width:0"><h2 style="margin:0">' + esc(ttl) + '</h2><p class="mu" style="margin-top:2px">' + esc(d.s || 'Pas encore débloqué') + '</p></div></div>' +
    '<div class="bg-rule"><b>🎯 Comment le débloquer</b><span>' + esc(rule) + '</span></div>' + progSheet +
    '<button type="button" class="btn2" data-a="sheetClose">Fermer</button>');
};
function ring(pct, col, icon, val, lbl) {
  const p = Math.max(0, Math.min(100, Math.round(pct)));
  return '<div class="ring-w"><div class="ring" style="background:conic-gradient(' + col + ' 0 ' + p + '%, var(--s2) ' + p + '% 100%)"><div><span class="ri">' + icon + '</span><b>' + val + '</b></div></div><span>' + lbl + '</span></div>';
}
function resumeStats(pid, sid, opts) {
  opts = opts || {};
  const st = stats(sid, pid), team = stats(sid), pm = playedMatches(pid, sid), fr = n => String(n).replace('.', ',');
  let h = '<div class="tiles t3 icotiles">' +
    '<div class="tile"><span class="ti" style="background:#22304A">' + SI.pitch + '</span><b>' + st.mj + '</b><span>' + (st.mj > 1 ? 'matchs' : 'match') + '</span></div>' +
    '<div class="tile"><span class="ti big">' + IC_BALL + '</span><b style="color:var(--c2)">' + st.b + '</b><span>' + (st.b > 1 ? 'buts' : 'but') + '</span></div>' +
    '<div class="tile"><span class="ti big">' + IC_BOOT + '</span><b>' + st.pd + '</b><span>' + (st.pd > 1 ? 'passes D' : 'passe D') + '</span></div>' +
    '<div class="tile"><span class="ti" style="background:#173326">' + SI.star + '</span><b style="color:var(--win)">' + st.v + '</b><span>' + (st.v > 1 ? 'victoires' : 'victoire') + '</span></div>' +
    '<div class="tile"><span class="ti" style="background:#3A2A12">' + SI.target + '</span><b>' + (st.mj ? fr((st.b / st.mj).toFixed(1)) : '0') + '</b><span>but / match</span></div>' +
    '<div class="tile"><span class="ti big">' + IC_GA + '</span><b style="color:var(--c2)">' + (st.b + st.pd) + '</b><span>G/A</span></div></div>';
  h += '<div class="rings">' +
    ring(st.mj ? st.v / st.mj * 100 : 0, 'var(--win)', SI.star, (st.mj ? Math.round(st.v / st.mj * 100) : 0) + '%', 'victoires<br>quand il joue') +
    ring(st.bp ? st.b / st.bp * 100 : 0, 'var(--c2)', IC_BALL, (st.bp ? Math.round(st.b / st.bp * 100) : 0) + '%', 'des buts<br>de l\'équipe') +
    ring(team.mj ? st.mj / team.mj * 100 : 0, '#6FB3FF', SI.pitch, st.mj + '/' + team.mj, 'matchs joués<br>' + (sid === '*' ? 'en carrière' : 'sur la saison')) + '</div>';
  /* V4 : forme récente (5 derniers matchs) */
  const last5 = pm.slice(-5);
  if (last5.length) {
    const lb = last5.reduce((a, r) => a + r.x.b, 0), lpd = last5.reduce((a, r) => a + r.x.pd, 0);
    h += '<div class="card"><div class="lbl-row"><p class="lbl">Forme récente</p>' + bpIcons(lb, lpd) + '</div>' +
      '<div class="form-pills">' + last5.map(r => {
        const res = result(r.m), sc = score(r.m);
        return '<button type="button" class="fpill ' + res + '" data-a="openMatch" data-id="' + r.m.id + '" title="vs ' + esc(r.m.adversaire || '?') + '"><span>' + res + '</span><span style="opacity:.85">' + sc.p + '-' + sc.c + '</span>' + (r.x.b ? '<span>⚽' + (r.x.b > 1 ? r.x.b : '') + '</span>' : '') + (r.x.pd ? '<span>👟' + (r.x.pd > 1 ? r.x.pd : '') + '</span>' : '') + '</button>';
      }).join('') + '</div></div>';
  }
  /* V6.6 : encart Tirs au but (tireur et/ou gardien) */
  const pen = playerPenStats(pid, sid);
  if (pen.tirs > 0 || pen.subis > 0) {
    h += '<div class="card" style="gap:8px"><div class="lbl-row"><p class="lbl" style="margin:0">🎯 Tirs au but</p>' + (pen.tirs > 0 ? '<b style="color:var(--c2);font-size:13px">' + pen.pct + ' % réussite</b>' : '<b style="color:var(--win);font-size:13px">' + pen.pctArret + ' % arrêtés</b>') + '</div>';
    if (pen.tirs > 0) {
      h += '<div class="sgrid" style="grid-template-columns:repeat(4,minmax(0,1fr))">' +
        '<div class="si"><b style="font-size:22px">' + pen.tirs + '</b><span>tiré' + (pen.tirs > 1 ? 's' : '') + '</span></div>' +
        '<div class="si"><b style="font-size:22px;color:var(--win)">' + pen.marques + '</b><span>marqué' + (pen.marques > 1 ? 's' : '') + '</span></div>' +
        '<div class="si"><b style="font-size:22px;color:var(--loss)">' + pen.rates + '</b><span>raté' + (pen.rates > 1 ? 's' : '') + '</span></div>' +
        '<div class="si"><b style="font-size:22px;color:var(--c2)">' + pen.pct + '%</b><span>conv.</span></div></div>';
    }
    if (pen.subis > 0) {
      h += '<div class="st-cat-row" style="font-size:12.5px"><span>🧤 Aux cages (penaltys)</span><span><b class="win">' + pen.arrets + '</b>/' + pen.subis + ' arrêté' + (pen.arrets > 1 ? 's' : '') + ' (' + pen.pctArret + ' %)</span></div>';
    }
    h += '</div>';
  }
  /* V4.6 : encart Statistiques Gardien (si le joueur a gardé les cages au moins une fois) */
  const gk = gkStats(sid, pid);
  if (gk.gm > 0) {
    h += '<div class="card" style="gap:8px"><div class="lbl-row"><p class="lbl">🧤 Dans les cages</p><span class="mu">' + (gk.cs >= 3 ? '🧱 Le Mur ×' + Math.floor(gk.cs / 3) : plural(gk.cs, 'clean sheet', 'clean sheets')) + '</span></div>' +
      '<div class="sgrid" style="grid-template-columns:repeat(4,minmax(0,1fr))">' +
      '<div class="si"><b style="font-size:24px">' + gk.gm + '</b><span>match' + (gk.gm > 1 ? 's' : '') + '</span></div>' +
      '<div class="si"><b style="font-size:24px">' + gk.min + '\'</b><span>au goal</span></div>' +
      '<div class="si"><b style="font-size:24px;color:var(--win)">' + gk.cs + '</b><span>clean sh.</span></div>' +
      '<div class="si"><b style="font-size:24px;color:' + (gk.ga ? 'var(--loss)' : 'var(--win)') + '">' + gk.ga + '</b><span>encaissé' + (gk.ga > 1 ? 's' : '') + '</span></div></div></div>';
  }
  /* V4 : meilleur complice (duo décisif ≥ 2 combinaisons) */
  const duo = playerComplice(pid, sid);
  if (duo) {
    h += '<button type="button" class="it" data-a="go" data-s="fiche" data-p=\'{"pid":"' + duo.id + '"}\'><span class="icb" style="background:rgba(var(--c2-rgb),.18);color:var(--c2);font-size:20px">🤝</span><div class="grow"><div class="lbl" style="margin-bottom:2px">Meilleur complice</div><div class="t1">' + esc(pname(duo.id)) + ' · ' + plural(duo.total, 'but ensemble', 'buts ensemble') + '</div><p class="mu sci" style="gap:5px">' + IC_BOOT + ' ' + [duo.received ? duo.received + ' reçue' + (duo.received > 1 ? 's' : '') : '', duo.given ? duo.given + ' donnée' + (duo.given > 1 ? 's' : '') : ''].filter(Boolean).join(' · ') + '</p></div>' + ICON.chev + '</button>';
  }
  /* V4 : médaillons d'exploits (sauf si déjà affichés dans la salle des badges) */
  if (!opts.noMedals) {
    const M = medalsOf(pid, sid);
    EXPL = M.unlocked;
    if (M.unlocked.length || M.locked.length) {
      h += '<div class="lbl-row"><p class="lbl">Ses exploits</p><span class="mu">' + M.unlocked.length + ' débloqué' + (M.unlocked.length > 1 ? 's' : '') + '</span></div><div class="med-grid">';
      M.unlocked.forEach((m, i) => {
        h += '<button type="button" class="med-btn" data-a="exploit" data-i="' + i + '"><span class="rd-med ' + m.tier + '"><span class="em">' + m.em + '</span>' + (m.badge ? '<span class="x">' + esc(m.badge) + '</span>' : '') + '</span><b>' + esc(m.t) + '</b><small>' + esc(m.s) + '</small></button>';
      });
      M.locked.forEach(m => { h += medLockedBtn(m); });
      h += '</div>';
    }
  }
  return h;
}
ACT.shareFiche = () => {
  const p = cur().p, pl = player(p.pid); if (!pl) return;
  const S = curSeason() || {}, sid = p.sid || S.id;
  const st = stats(sid, pl.id), fr = n => String(n).replace('.', ',');
  const duo = playerComplice(pl.id, sid);
  const M = medalsOf(pl.id, sid);
  const cd = cardData(pl.id, true);
  const card = document.createElement('canvas');
  try { PFT_CARDS.drawCard(card, cd, 1.4); } catch (er) {}
  const scope = sid === '*' ? 'Carrière' : 'Saison ' + ((DB.Saisons[sid] || S).libelle || '');
  const F = {
    scope, name: pl.nom, numero: pl.numero, poste: posteLbl(pl.poste),
    starts: st.mj ? 'Ratio GA : ' + fr(((st.b + st.pd) / st.mj).toFixed(2)) + ' · ' + Math.round(st.v / st.mj * 100) + '% de victoires' : '',
    duo: duo ? pname(duo.id) + ' (' + plural(duo.total, 'but ensemble', 'buts ensemble') + ')' : '',
    st: { mj: st.mj, b: st.b, pd: st.pd, v: st.v, bm: st.mj ? fr((st.b / st.mj).toFixed(1)) : '0' },
    card, medals: M.unlocked.slice(0, 6),
    club: { name: S.club || '', abbr: S.abrev || '', cat: S.categorie || '', c1: S.couleur1 || '#2A4B71', c2: S.couleur2 || '#E5D52B', logoImg: imgEl(S.logo) },
    appIcon: APP_ICON.complete && APP_ICON.naturalWidth ? APP_ICON : null
  };
  const cv = document.createElement('canvas');
  DLL_RECAP.drawFiche(cv, F);
  const txt = '⚽ Fiche de ' + pl.nom + ' (' + scope + ') : ' + st.mj + ' MJ · ⚽' + st.b + ' 👟' + st.pd + ' (' + (st.b + st.pd) + ' G/A)\n— ' + [S.club, S.categorie].filter(Boolean).join(' ');
  shareCanvas(cv, 'fiche-' + String(pl.nom || 'joueur').replace(/[^a-z0-9]+/gi, '-').toLowerCase(), txt, 'Fiche de ' + pl.nom);
};
const HEAD_IC = '<span class="c" title="Matchs joués"><span class="hi">' + SI.pitch + '</span></span><span class="c" title="Buts"><span class="hi">' + IC_BALL + '</span></span><span class="c" title="Passes décisives"><span class="hi">' + IC_BOOT + '</span></span>';
function detailStats(pid, sid) {
  const ss = seasons(), st = stats(sid, pid), tot = st.b || 1;
  let h = '<div class="card" style="gap:0"><div class="tbl"><div class="tr th"><span style="flex:1">Où il marque</span>' + HEAD_IC + '</div>';
  ['amical', 'plateau', 'tournoi'].forEach(k => {
    const T = st.type[k];
    h += '<div class="tr"><div style="flex:1;display:flex;flex-direction:column;gap:6px;padding:8px 0;min-width:0"><div style="display:flex;align-items:center;gap:8px"><span class="hi">' + SI[k] + '</span><b style="font-size:15px">' + { amical: 'Amicaux', plateau: 'Plateaux', tournoi: 'Tournois' }[k] + '</b><span class="mu">· ' + T.ev + '</span></div><div class="bar2"><div style="width:' + Math.round(T.b / tot * 100) + '%;background:' + TYPE_COL[k] + '"></div></div></div><span class="c">' + T.mj + '</span><span class="c" style="color:var(--c2)">' + T.b + '</span><span class="c">' + T.pd + '</span></div>';
  });
  h += '<div class="tr"><span style="flex:1;font-weight:800">Total</span><span class="c">' + st.mj + '</span><span class="c" style="color:var(--c2)">' + st.b + '</span><span class="c">' + st.pd + '</span></div></div><p class="mu" style="padding-top:6px">Barre = part de ses buts</p></div>';
  h += '<div class="card" style="gap:0"><div class="tbl"><div class="tr th"><span style="flex:1">Par saison</span>' + HEAD_IC + '</div>';
  ss.forEach(s => {
    const x = stats(s.id, pid), lg = imgData(s.logo);
    h += '<div class="tr">' + (lg ? '<img src="' + lg + '" alt="" style="width:30px;height:30px;object-fit:contain">' : '<span class="sw" style="background:' + esc(s.couleur1) + '"></span>') + '<div style="flex:1;min-width:0"><div style="font-weight:700">' + esc(s.libelle) + '</div><p class="mu">' + esc([s.club, s.categorie].filter(Boolean).join(' · ')) + (s.statut === 'archivee' ? '' : ' · en cours') + '</p></div><span class="c">' + x.mj + '</span><span class="c" style="color:var(--c2)">' + x.b + '</span><span class="c">' + x.pd + '</span></div>';
  });
  return h + '</div></div>';
}

/* ---------- photo de la carte (comme dans FUT 5V5 : choisir, zoomer, déplacer) ---------- */
let PE = null;
ACT.photoNew = async () => {
  const f = await pickFile(); if (!f) return;
  try {
    const data = await shrinkPhoto(await readFile(f), 1100);
    PE = { pid: cur().p.pid, data, img: await loadImage(data), cadre: { zoom: 1, ox: 0, oy: 0 }, isNew: true };
    photoEditor();
  } catch (e) { toast('Impossible de lire cette image.'); }
};
/* V5.9 : un parent ajoute, change ou recadre directement la photo de SON enfant (sans validation préalable) */
ACT.propPhoto = async () => {
  const pid = cur().p.pid; if (!myKids().includes(pid)) return;
  const f = await pickFile(); if (!f) return;
  try {
    const data = await shrinkPhoto(await readFile(f), 1100);
    PE = { pid, data, img: await loadImage(data), cadre: { zoom: 1, ox: 0, oy: 0 }, isNew: true };
    photoEditor();
  } catch (e) { toast('Impossible de lire cette image.'); }
};
ACT.propEdit = async () => {
  const pid = cur().p.pid; if (!myKids().includes(pid)) return;
  const p = player(pid), d = imgData(p.photo); if (!d) return toast('Photo en cours de chargement…');
  PE = { pid: p.id, data: d, img: await loadImage(d), cadre: Object.assign({ zoom: 1, ox: 0, oy: 0 }, p.photoCadre || {}), isNew: false };
  photoEditor();
};
ACT.photoEdit = async () => {
  const p = player(cur().p.pid), d = imgData(p.photo); if (!d) return toast('Photo en cours de chargement…');
  PE = { pid: p.id, data: d, img: await loadImage(d), cadre: Object.assign({ zoom: 1, ox: 0, oy: 0 }, p.photoCadre || {}), isNew: false };
  photoEditor();
};
function photoEditor() {
  const s = Math.min(.78, (Math.min(window.innerWidth, 520) - 60) / PFT_CARDS.W);
  openSheet('<h2>' + (PE.prop ? 'Proposer une photo' : 'Photo de la carte') + '</h2><div class="photo-ed" style="display:flex;flex-direction:column;gap:12px"><canvas id="peCv" style="width:' + Math.round(PFT_CARDS.W * s) + 'px;height:' + Math.round(PFT_CARDS.H * s) + 'px"></canvas>' +
    '<label class="flab" for="peZ">Zoom</label><input id="peZ" class="range" type="range" min="1" max="3" step="0.01" value="' + PE.cadre.zoom + '"><p class="mu" style="text-align:center">Fais glisser la photo pour la placer.</p></div>' +
    '<div class="row">' + (PE.isNew ? '' : '<button type="button" class="btn2 danger" id="peDel" style="flex:none;width:auto">' + ICON.trash + '</button>') + '<button type="button" class="btn2" data-a="sheetClose">Annuler</button><button type="button" class="btn" id="peOk">Enregistrer</button></div>');
  const cv = $('#peCv'), dpr = Math.min(3, window.devicePixelRatio || 1);
  const draw = () => { const d = cardData(PE.pid, true, null, { noSeason: true }); d.photoImg = PE.img; d.cadre = PE.cadre; PFT_CARDS.drawCard(cv, d, s * dpr); };
  draw();
  $('#peZ').oninput = e => { PE.cadre.zoom = +e.target.value; draw(); };
  let drag = null;
  cv.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, ox: PE.cadre.ox, oy: PE.cadre.oy }; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (!drag) return; PE.cadre.ox = drag.ox + (e.clientX - drag.x) / s; PE.cadre.oy = drag.oy + (e.clientY - drag.y) / s; draw(); };
  cv.onpointerup = cv.onpointercancel = () => { drag = null; };
  $('#peOk').onclick = () => {
    if (PE.prop) {
      const c = { zoom: +PE.cadre.zoom.toFixed(3), ox: Math.round(PE.cadre.ox), oy: Math.round(PE.cadre.oy) }, img = uid('IMG');
      commit([{ op: 'img', id: img, data: PE.data, type: 'proposition' }, put('Propositions', { id: uid('PR'), joueur: PE.pid, parent: ME.id, image: img, cadre: c, statut: 'attente', creeLe: nowIso() })]);
      PE = null; closeSheet(); toast('Photo envoyée : l\'organisateur va la valider'); return;
    }
    const ops = [], p = player(PE.pid), c = { zoom: +PE.cadre.zoom.toFixed(3), ox: Math.round(PE.cadre.ox), oy: Math.round(PE.cadre.oy) };
    let photo = p.photo;
    if (PE.isNew) { photo = uid('IMG'); ops.push({ op: 'img', id: photo, data: PE.data, type: 'photo' }); if (p.photo) ops.push(del('Images', p.photo)); }
    ops.push(put('Joueurs', { id: p.id, photo, photoCadre: c }));
    commit(ops); PE = null; closeSheet(); toast('Photo enregistrée');
  };
  if (!PE.isNew) $('#peDel').onclick = () => { const p = player(PE.pid); commit([del('Images', p.photo), put('Joueurs', { id: p.id, photo: '', photoCadre: null })]); PE = null; closeSheet(); };
}

/* ---------- palmarès & salle des badges (V4.5, inspiré de FUT 5V5) ---------- */
function palPlayerIds(sid) {
  const ss = seasons(), pid = suiviId(), idSet = new Set();
  if (sid === '*') ss.forEach(s => (s.effectif || []).forEach(x => idSet.add(x)));
  else (DB.Saisons[sid] && DB.Saisons[sid].effectif || []).forEach(x => idSet.add(x));
  return Array.from(idSet).filter(player).sort((a, b) => {
    if (a === pid) return -1; if (b === pid) return 1;
    const sa = stats(sid, a), sb = stats(sid, b);
    return (sb.mj - sa.mj) || ((sb.b + sb.pd) - (sa.b + sa.pd)) || String(pname(a)).localeCompare(pname(b));
  });
}

function badgesAllSummary(pIds, sid) {
  const perBadge = {};
  BADGE_DEFS.forEach(d => { perBadge[d.id] = { def: d, holders: [], total: 0 }; });
  const playerTotals = {};
  pIds.forEach(id => {
    const list = badgesFullOf(id, sid);
    let pTot = 0;
    list.forEach(b => {
      if (!b.ok) return;
      const n = Math.max(1, b.count || 1);
      perBadge[b.id].holders.push({ id, nom: pname(id), count: n, isStreak: !!b.isStreak, badge: b.badge, s: b.s });
      perBadge[b.id].total += b.isStreak ? 1 : n;
      pTot += b.isStreak ? 1 : n;
    });
    if (pTot) playerTotals[id] = pTot;
  });
  Object.values(perBadge).forEach(o => {
    o.holders.sort((a, b) => (b.count - a.count) || String(a.nom).localeCompare(b.nom));
  });
  const totalDist = Object.values(perBadge).reduce((a, o) => a + o.total, 0);
  const unlockedTypes = Object.values(perBadge).filter(o => o.holders.length > 0).length;
  let topId = '', topN = 0;
  Object.keys(playerTotals).forEach(id => { if (playerTotals[id] > topN) { topN = playerTotals[id]; topId = id; } });
  return { perBadge, totalDist, unlockedTypes, totalTypes: BADGE_DEFS.length, topId, topN };
}

function badgesScreenHtml(palSid, pIds) {
  const ss = seasons(), kid = suiviId(), view = PAL.bview || 'player';
  const selPid = (PAL.pid && pIds.includes(PAL.pid)) ? PAL.pid : (pIds[0] || '');
  let h = '';
  /* Sélecteur de saison */
  h += '<div class="scroll-x">' + ss.map(s => '<button type="button" class="chip' + (s.id === palSid ? ' on' : '') + '" data-a="palTSeason" data-id="' + s.id + '">' + esc(s.libelle) + '</button>').join('') +
    '<button type="button" class="chip' + (palSid === '*' ? ' on' : '') + '" data-a="palTSeason" data-id="*">Toutes</button></div>';
  /* Double bouton Par joueur / Tous les badges (façon FUT 5V5) */
  h += '<div class="bg-seg" role="tablist">' +
    '<button type="button" class="' + (view === 'player' ? 'on' : '') + '" data-a="palBView" data-v="player">🎒 Par joueur</button>' +
    '<button type="button" class="' + (view === 'all' ? 'on' : '') + '" data-a="palBView" data-v="all">🏅 Tous les badges</button></div>';

  if (!pIds.length) return h + '<div class="empty">Aucun joueur dans cette saison.</div>';

  if (view === 'player') {
    const allB = badgesFullOf(selPid, palSid);
    const unlocked = allB.filter(x => x.ok);
    const pct = Math.round(unlocked.length / BADGE_DEFS.length * 100);
    const pl = player(selPid) || {}, pIdx = Math.max(0, pIds.indexOf(selPid));
    const multi = pIds.length > 1;
    EXPL = unlocked;
    const idxMap = {}; unlocked.forEach((b, i) => { idxMap[b.id] = i; });

    /* Sélecteur joueur sticky avec flèches ‹ › + swipe horizontal + prénom bien mis en avant */
    const dots = multi && pIds.length <= 14 ? '<div class="bg-dots">' + pIds.map((id, i) => '<i class="' + (i === pIdx ? 'on' : '') + '"></i>').join('') + '</div>' : '';
    h += '<div class="bg-pswitch">' +
      '<div class="bg-ps-row">' +
      '<button type="button" class="bg-arr" data-a="palBStep" data-d="-1"' + (multi ? '' : ' disabled') + ' aria-label="Joueur précédent">‹</button>' +
      '<button type="button" class="bg-ps-mid" data-a="palBList" aria-label="Choisir un joueur">' +
      '<div class="bg-ps-name">' + esc(pl.nom || '') + (pl.numero ? ' <span class="num">n°' + esc(pl.numero) + '</span>' : '') + (selPid === kid ? ' <span class="star">★</span>' : '') + '</div>' +
      '<div class="bg-ps-sub"><b>' + unlocked.length + '/' + BADGE_DEFS.length + '</b> badges' + (multi ? ' · ' + (pIdx + 1) + '/' + pIds.length + ' · ← glisser →' : '') + '</div>' +
      '</button>' +
      '<button type="button" class="bg-arr" data-a="palBStep" data-d="1"' + (multi ? '' : ' disabled') + ' aria-label="Joueur suivant">›</button>' +
      '</div>' +
      '<div class="bg-ps-foot"><div class="bg-prog" style="margin:0;flex:1"><i style="width:' + pct + '%"></i></div>' +
      '<button type="button" class="chip" style="min-height:30px;padding:0 10px;font-size:12px" data-a="go" data-s="fiche" data-p=\'{"pid":"' + esc(selPid) + '","sid":"' + esc(palSid) + '"}\'>Fiche ›</button></div>' +
      dots + '</div>';

    /* Zone swipeable pour changer de joueur en glissant gauche/droite */
    h += '<div id="palBadgesSwipe" class="bg-swipe-zone">';

    /* Grilles des badges par catégorie (débloqués + verrouillés façon FUT 5V5) */
    BADGE_CATS.forEach(cat => {
      const items = allB.filter(b => b.cat === cat.id);
      const got = items.filter(b => b.ok).length;
      h += '<div class="bg-cat-head"><span class="cf">' + esc(cat.title) + '</span><span>' + got + ' / ' + items.length + '</span></div>';
      h += '<div class="med-grid">';
      items.forEach(m => {
        if (m.ok) {
          h += '<button type="button" class="med-btn" data-a="exploit" data-i="' + idxMap[m.id] + '"><span class="rd-med ' + m.tier + '"><span class="em">' + m.em + '</span>' + (m.badge ? '<span class="x">' + esc(m.badge) + '</span>' : '') + '</span><b>' + esc(m.t) + '</b><small>' + esc(m.s || 'Débloqué') + '</small></button>';
        } else {
          h += medLockedBtn(m);
        }
      });
      h += '</div>';
    });

    /* Exploits détaillés du joueur (tuiles stats, anneaux, forme récente, meilleur complice) */
    h += '<div class="bg-cat-head" style="margin-top:6px"><span class="cf">Exploits &amp; forme de ' + esc(pname(selPid)) + '</span><span>' + esc(palSid === '*' ? 'Carrière' : ((DB.Saisons[palSid] || curSeason() || {}).libelle || 'Saison')) + '</span></div>';
    h += resumeStats(selPid, palSid, { noMedals: true });
    h += '</div>';
    return h;
  }

  /* Vue « Tous les badges » : qui les a débloqués et combien de fois, en petit prénom (sans encart de classement global) */
  const sum = badgesAllSummary(pIds, palSid);
  h += '<p class="mu" style="margin:-2px 2px 0;font-size:13px">Touche un badge pour son détail, un prénom pour voir sa collection.</p>';

  BADGE_CATS.forEach(cat => {
    const defs = BADGE_DEFS.filter(d => d.cat === cat.id);
    const outCnt = defs.filter(d => sum.perBadge[d.id].holders.length > 0).length;
    h += '<div class="bg-cat-head"><span class="cf">' + esc(cat.title) + '</span><span>' + outCnt + ' / ' + defs.length + ' sorti' + (outCnt > 1 ? 's' : '') + '</span></div>';
    defs.forEach(d => {
      const o = sum.perBadge[d.id], hs = o.holders, unlocked = hs.length > 0;
      const maxC = unlocked ? hs[0].count : 0;
      const meta = unlocked
        ? '×' + o.total + ' · ' + hs.length + ' joueur' + (hs.length > 1 ? 's' : '')
        : 'Pas encore débloqué · ' + d.tip;
      h += '<div class="card bg-card' + (unlocked ? '' : ' off') + '">' +
        '<button type="button" class="bg-card-top" data-a="palBInfo" data-id="' + esc(d.id) + '">' +
        '<span class="rd-med ' + (unlocked ? d.tier : 'off') + '"><span class="em">' + d.em + '</span>' + (unlocked ? '' : '<span class="lk">🔒</span>') + '</span>' +
        '<div class="bg-card-meta"><b>' + esc(d.t) + '</b><small>' + esc(meta) + '</small></div></button>';
      if (unlocked) {
        h += '<div class="bg-holders">' + hs.map(u => {
          const isLead = maxC > 1 && u.count === maxC;
          const isMe = u.id === kid;
          const cntTxt = u.isStreak ? ' ' + u.count + '×' : (u.count > 1 ? ' ×' + u.count : '');
          return '<button type="button" class="bg-pill' + (isLead ? ' lead' : '') + (isMe ? ' me' : '') + '" data-a="palBPick" data-id="' + esc(u.id) + '">' +
            (isLead ? '👑 ' : '') + esc(u.nom) + (cntTxt ? '<b>' + esc(cntTxt) + '</b>' : '') + '</button>';
        }).join('') + '</div>';
      }
      h += '</div>';
    });
  });
  return h;
}

function teamStatsHtml(sid) {
  const ss = seasons(), catOpts = matchCatOptions(sid), stCat = PAL.stCat || 'all';
  const A = teamAnalytics(sid, stCat);
  let h = '<div class="scroll-x">' + ss.map(s => '<button type="button" class="chip' + (s.id === sid ? ' on' : '') + '" data-a="palTSeason" data-id="' + s.id + '">' + esc(s.libelle) + '</button>').join('') + '<button type="button" class="chip' + (sid === '*' ? ' on' : '') + '" data-a="palTSeason" data-id="*">Toutes</button></div>';
  h += '<div class="scroll-x">' + [['all', 'Tous'], ['NOINT', 'Hors interne']].concat(catOpts.map(k => [k, matchCatLbl(k)])).map(([k, l]) =>
    '<button type="button" class="chip' + (stCat === k ? ' on' : '') + '" data-a="stCat" data-k="' + k + '">' + esc(l) + '</button>'
  ).join('') + '</div>';
  const T = A.tot;
  if (!T.mj) return h + '<div class="empty">Aucun match terminé pour cette sélection.</div>';
  const pctV = Math.round(T.v / T.mj * 100), pctCs = Math.round(T.cs / T.mj * 100);
  const pdPct = T.bp ? Math.round(A.totalPd / T.bp * 100) : 0;
  const nClubs = knownClubs(sid, 'NOINT').length;
  const vndHtml = (v, n, d) => '<span class="win">' + v + 'V</span> <span style="color:var(--mu);font-size:.7em">·</span> <span style="color:var(--mu)">' + n + 'N</span> <span style="color:var(--mu);font-size:.7em">·</span> <span class="loss">' + d + 'D</span>';
  h += '<button type="button" class="btn wa" style="min-height:46px" data-a="shareTeamStats" data-sid="' + esc(sid) + '">Partage via WhatsApp</button>';
  h += '<button type="button" class="btn2" style="min-height:44px;border-color:rgba(var(--c2-rgb),.5);color:var(--c2);font-weight:700" data-a="openCapsule" data-sid="' + esc(sid) + '">🏆 Capsule de fin de saison (Poster A4 / PDF)</button>';
  /* KPIs + Records */
  h += '<div class="card" style="gap:10px"><div class="lbl-row"><p class="lbl" style="margin:0">📊 Bilan &amp; Records de l\'équipe</p><span class="mu" style="font-size:12px">' + T.mj + ' matchs</span></div>' +
    '<div class="st-grid">' +
    '<div class="st-kpi"><b style="font-size:25px;white-space:nowrap">' + vndHtml(T.v, T.n, T.d) + '</b><span>' + pctV + '% de victoires</span></div>' +
    '<div class="st-kpi"><b style="display:flex;align-items:center;gap:6px;white-space:nowrap;font-size:25px">' +
      '<span style="display:inline-flex;align-items:center;gap:4px;color:var(--win)">' + IC_BALL.replace('class="icx"', 'class="icx" style="width:22px;height:22px"') + T.bp + '</span>' +
      '<span class="mu" style="font-size:16px">·</span>' +
      '<span style="display:inline-flex;align-items:center;gap:4px;color:var(--loss)">' + IC_GOAL_RED.replace('class="icx"', 'class="icx" style="width:24px;height:20px"') + T.bc + '</span>' +
    '</b><span>Moy. ' + (T.bp / T.mj).toFixed(1).replace('.', ',') + ' – ' + (T.bc / T.mj).toFixed(1).replace('.', ',') + ' / match</span></div>' +
    '<div class="st-kpi win"><b>🔥 ' + A.streaks.maxW + '</b><span>Record victoires de suite</span></div>' +
    '<div class="st-kpi"><b>🛡️ ' + A.streaks.maxU + '</b><span>Record sans défaite</span></div>' +
    '<div class="st-kpi"><b>🧤 ' + T.cs + '</b><span>Clean sheets (' + pctCs + '%)</span></div>' +
    '<div class="st-kpi"><b>👟 ' + pdPct + '%</b><span>Buts sur passe D (' + A.totalPd + '/' + T.bp + ')</span></div>' +
    '</div>';
  if (A.streaks.bestWin) {
    const bw = A.streaks.bestWin;
    h += '<button type="button" class="adv-m" data-a="openMatch" data-id="' + bw.m.id + '"><span style="flex:1">🏆 Plus large victoire · <b>vs ' + esc(bw.m.adversaire) + '</b> <span class="mu">(' + esc(fdate(bw.e.date)) + ')</span></span><b class="cd win" style="font-size:18px">' + bw.sc.p + '–' + bw.sc.c + '</b></button>';
  }
  h += '<div class="row" style="gap:8px">' +
    '<div class="st-kpi" style="flex:1;padding:9px 11px"><b style="font-size:20px;white-space:nowrap">' + vndHtml(A.dom.v, A.dom.n, A.dom.d) + '</b><span>🏠 Domicile · ' + A.dom.bp + '–' + A.dom.bc + '</span></div>' +
    '<div class="st-kpi" style="flex:1;padding:9px 11px"><b style="font-size:20px;white-space:nowrap">' + vndHtml(A.ext.v, A.ext.n, A.ext.d) + '</b><span>✈️ Extérieur · ' + A.ext.bp + '–' + A.ext.bc + '</span></div>' +
    '</div>' +
    '<button type="button" class="btn2" style="min-height:44px;font-size:14.5px;border-color:rgba(var(--c2-rgb),.45)" data-a="openAdv" data-sid="' + esc(sid) + '">⚔️ Voir nos adversaires (' + nClubs + ' clubs) ›</button>' +
    '</div>';

  /* Évolution mois par mois */
  if (A.months.length) {
    const maxAvg = Math.max(1, ...A.months.map(mo => Math.max(mo.avgP, mo.avgC)));
    h += '<div class="card" style="gap:10px"><div class="lbl-row"><p class="lbl" style="margin:0">📈 Évolution mois par mois</p><span class="mu" style="font-size:11.5px">moy. marqués / encaissés</span></div><div class="st-months">' +
      A.months.map(mo => '<div class="st-mo"><b>' + esc(mo.lbl) + '</b>' +
        '<div class="st-mo-bars"><i class="p" style="width:' + Math.max(6, Math.round(mo.avgP / maxAvg * 100)) + '%"></i><i class="c" style="width:' + Math.max(6, Math.round(mo.avgC / maxAvg * 100)) + '%"></i></div>' +
        '<span style="text-align:right"><b class="win">' + mo.v + '</b>V <b class="mu">' + mo.n + '</b>N <b class="loss">' + mo.d + '</b>D<br><span class="mu" style="font-size:10.5px">' + mo.avgP.toFixed(1).replace('.', ',') + '–' + mo.avgC.toFixed(1).replace('.', ',') + '</span></span></div>'
      ).join('') + '</div></div>';
  }

  /* Répartition des buts par tranche de minutes */
  const maxT = Math.max(1, ...A.timing.map(b => Math.max(b.p, b.c)));
  const sumC = A.timing.reduce((a, b) => a + b.c, 0), sumP = A.timing.reduce((a, b) => a + b.p, 0);
  const peakC = A.timing.slice().sort((a, b) => b.c - a.c)[0];
  const peakP = A.timing.slice().sort((a, b) => b.p - a.p)[0];
  h += '<div class="card" style="gap:10px"><div class="lbl-row"><p class="lbl" style="margin:0">⏱️ Quand on marque &amp; encaisse</p><span class="mu" style="font-size:11.5px"><b class="win">●</b> Pour · <b class="loss">●</b> Contre</span></div>' +
    '<div class="st-timing">' + A.timing.map(b => '<div class="tm-col">' +
      '<div class="tm-nums"><span class="p">' + b.p + '</span><span class="c">' + b.c + '</span></div>' +
      '<div class="tm-pair"><i class="tm-b p" style="height:' + Math.max(4, Math.round(b.p / maxT * 88)) + 'px"></i><i class="tm-b c" style="height:' + Math.max(4, Math.round(b.c / maxT * 88)) + 'px"></i></div>' +
      '<span class="tm-lbl">' + esc(b.lbl) + '</span></div>').join('') + '</div>';
  if (sumC > 0 || sumP > 0) {
    const tips = [];
    if (sumC > 0 && peakC && peakC.c > 0) tips.push('⚠️ <b>' + Math.round(peakC.c / sumC * 100) + ' %</b> des buts encaissés tombent entre <b>' + peakC.lbl + '</b>' + (peakC.lo === 0 ? ' : vigilance dès le coup d\'envoi !' : '.'));
    if (sumP > 0 && peakP && peakP.p > 0) tips.push('🔥 Meilleure période offensive : <b>' + peakP.lbl + '</b> (' + Math.round(peakP.p / sumP * 100) + ' % de nos buts).');
    h += '<div class="st-tip">' + tips.join('<br>') + '</div>';
  }
  h += '</div>';

  /* Bilan par niveau (U7 / U8 / U9 / Mix / Interne) */
  if (A.cats.length > 1 || (A.cats.length === 1 && A.cats[0].key !== 'NONE')) {
    h += '<div class="card" style="gap:7px"><p class="lbl" style="margin:0">🏷️ Bilan par niveau adverse</p>' +
      A.cats.map(c => '<div class="st-cat-row"><span style="flex:1">' + (c.key === 'NONE' ? '<span class="mu">Non précisé</span>' : matchCatBadge(c.key, sid)) + ' <span class="mu" style="font-size:12px">(' + plural(c.mj, 'match', 'matchs') + ')</span></span>' +
        '<span class="h2h-pills"><b class="v">' + c.v + 'V</b><b class="n">' + c.n + 'N</b><b class="d">' + c.d + 'D</b><span class="mu" style="font-size:12.5px">' + c.bp + '–' + c.bc + '</span></span></div>').join('') + '</div>';
  }

  /* V6.6 : Tirs au but équipe & joueurs */
  const PS = penaltyStats(sid, PAL.stCat || 'all');
  if (PS.matches > 0) {
    h += '<div class="card" style="gap:9px"><div class="lbl-row"><p class="lbl" style="margin:0">🎯 Tirs au but</p><span class="mu" style="font-size:12px">' + plural(PS.matches, 'séance', 'séances') + ' · <b class="win">' + PS.gagnes + 'G</b> <b class="loss">' + PS.perdus + 'P</b></span></div>';
    if (PS.tirs > 0) {
      h += '<div class="sgrid" style="grid-template-columns:repeat(4,minmax(0,1fr))">' +
        '<div class="si"><b style="font-size:22px">' + PS.tirs + '</b><span>tiré' + (PS.tirs > 1 ? 's' : '') + '</span></div>' +
        '<div class="si"><b style="font-size:22px;color:var(--win)">' + PS.marques + '</b><span>marqué' + (PS.marques > 1 ? 's' : '') + '</span></div>' +
        '<div class="si"><b style="font-size:22px;color:var(--loss)">' + PS.rates + '</b><span>raté' + (PS.rates > 1 ? 's' : '') + '</span></div>' +
        '<div class="si"><b style="font-size:22px;color:var(--c2)">' + PS.pct + '%</b><span>conv.</span></div></div>';
      if (PS.list.length) {
        h += '<div style="display:flex;flex-direction:column;gap:4px">' + PS.list.map(j =>
          '<div class="st-cat-row"><span style="flex:1"><b>' + esc(pname(j.id)) + '</b></span><span class="mu" style="font-size:12.5px"><b class="win">' + j.marques + '</b>/' + j.tirs + ' (' + j.pct + ' %)</span></div>'
        ).join('') + '</div>';
      }
      if (PS.gkList && PS.gkList.length) {
        h += '<div style="display:flex;flex-direction:column;gap:4px;border-top:1px solid var(--line);padding-top:6px"><span class="mu" style="font-size:11.5px;font-weight:700">🧤 Arrêts gardiens (penaltys)</span>' + PS.gkList.map(g =>
          '<div class="st-cat-row"><span style="flex:1"><b>' + esc(pname(g.id)) + '</b></span><span class="mu" style="font-size:12.5px"><b class="win">' + g.arrets + '</b>/' + g.subis + ' (' + g.pct + ' %)</span></div>'
        ).join('') + '</div>';
      }
    } else {
      h += '<p class="mu" style="margin:0;font-size:12.5px">Détail des tireurs disponible à partir de la V6.6.</p>';
    }
    h += '</div>';
  }
  /* Top duos décisifs */
  if (A.duos.length) {
    h += '<div class="card" style="gap:7px"><p class="lbl" style="margin:0">🤝 Meilleurs duos (passe → but)</p>' +
      A.duos.map((d, i) => '<div class="st-cat-row"><span style="flex:1"><b>' + (i + 1) + '.</b> ' + esc(pname(d.pass)) + ' <span class="mu">→</span> ' + esc(pname(d.but)) + '</span><b class="cd" style="font-size:18px;color:var(--c2)">' + d.n + '×</b></div>').join('') + '</div>';
  }
  return h;
}
ACT.stCat = (el, d) => { PAL.stCat = d.k; render(); };
ACT.openAdv = (el, d) => { const sid = (d && d.sid) || PAL.sid || reg('saison'); go('list', { sid, f: 'adv' }); };
/* ---------- V6.3 : Capsule / Poster souvenir de fin de saison ---------- */
const CAP_DEF_NOTE = 'Quelle belle aventure ensemble cette saison ! Merci aux enfants pour leur sourire, leur esprit d\'équipe et leurs progrès, et merci aux parents et coachs !';
function capOpts() {
  return LS.get('capOpts', { fmt: 'a4', theme: 'dark', showStats: true, showSquad: true, showMoments: true, showNote: true, note: CAP_DEF_NOTE });
}
ACT.openCapsule = (el, d) => { go('capsule', { sid: (d && d.sid) || PAL.sid || reg('saison'), mode: (d && d.mode) || 'team', pid: (d && d.pid) || '' }); };
ACT.openPlayerBook = (el, d) => { go('capsule', { sid: (d && d.sid) || PAL.sid || reg('saison'), mode: 'player', pid: (d && d.pid) || suiviId() }); };
let CAP_CANVAS = null;
function capPlayerList(sid) {
  const all = palPlayerIds(sid);
  if (canManage()) return all;
  const kids = isParent() ? myKids().filter(id => all.includes(id)) : [];
  if (kids.length) return kids;
  const s = suiviId();
  return s && all.includes(s) ? [s] : all.slice(0, 1);
}
async function buildPlayerBookCanvas(pid, sid) {
  const opt = capOpts();
  const D = playerBookData(pid, sid);
  if (!D) throw new Error('Joueur introuvable');
  const S = D.season || {};
  let logo = null; try { if (S.logo && imgData(S.logo)) logo = await loadImage(imgData(S.logo)); } catch (e) {}
  let card = null;
  try {
    const cd = cardData(pid, true);
    cd.stats = [['MJ', D.st.mj], ['BUTS', D.st.b], ['PASSES D', D.st.pd]];
    card = document.createElement('canvas');
    PFT_CARDS.drawCard(card, cd, 1.4);
  } catch (e) {}
  const allB = badgesFullOf(pid, sid);
  const cv = document.createElement('canvas');
  DLL_RECAP.drawPlayerBook(cv, {
    fmt: opt.fmt, theme: opt.theme,
    club: { name: S.club || '', abrev: S.abrev || '', cat: S.categorie || '', c1: S.couleur1 || '#2A4B71', c2: S.couleur2 || '#E5D52B', logo },
    seasonLbl: sid === '*' ? 'CARRIÈRE' : ('SAISON ' + (S.libelle || '')),
    player: D.player, tag: D.tag, st: D.st, gk: D.gk, pen: D.pen,
    ratio: D.ratio, winPct: D.winPct, posList: D.posList,
    months: D.months, bestMonth: D.bestMonth,
    duo: D.duo, bestMatches: D.bestMatches,
    badges: allB.filter(b => b.ok), totalBadges: BADGE_DEFS.length,
    card,
    appIcon: APP_ICON.complete && APP_ICON.naturalWidth ? APP_ICON : null
  });
  CAP_CANVAS = cv;
  return cv;
}
async function buildCapsuleCanvas(sid) {
  const opt = capOpts();
  const D = seasonCapsuleData(sid);
  const S = D.season || {};
  let logo = null; try { if (S.logo && imgData(S.logo)) logo = await loadImage(imgData(S.logo)); } catch (e) {}
  const players = D.players.map(p => {
    let card = null;
    try {
      const cd = cardData(p.id, false);
      cd.stats = [['MJ', p.mj], ['B', p.b], ['PD', p.pd]];
      card = document.createElement('canvas');
      PFT_CARDS.drawCard(card, cd, .95);
    } catch (e) {}
    return Object.assign({}, p, { card });
  });
  const cv = document.createElement('canvas');
  DLL_RECAP.drawCapsule(cv, {
    fmt: opt.fmt, theme: opt.theme,
    showStats: opt.showStats !== false,
    showSquad: opt.showSquad !== false,
    showMoments: opt.showMoments !== false,
    showNote: opt.showNote !== false,
    note: opt.note || '',
    club: { name: S.club || '', abrev: S.abrev || '', cat: S.categorie || '', c1: S.couleur1 || '#2A4B71', c2: S.couleur2 || '#E5D52B', logo },
    seasonLbl: sid === '*' ? 'CARRIÈRE' : ('SAISON ' + (S.libelle || '')),
    title: [S.club || 'Club', S.categorie || ''].filter(Boolean).join(' · '),
    nEvents: D.nEvents, nClubs: D.nClubs,
    tot: D.tot, dom: D.dom, ext: D.ext, streaks: D.streaks,
    months: D.months, duos: D.duos, players, moments: D.moments, bestMonth: D.bestMonth,
    appIcon: APP_ICON.complete && APP_ICON.naturalWidth ? APP_ICON : null
  });
  CAP_CANVAS = cv;
  return cv;
}
async function refreshCapsulePreview(sid, mode, pid) {
  const wrap = $('#capPreview'); if (!wrap) return;
  try {
    const cv = mode === 'player' && pid ? await buildPlayerBookCanvas(pid, sid) : await buildCapsuleCanvas(sid);
    cv.style.width = '100%'; cv.style.height = 'auto'; cv.style.borderRadius = '16px'; cv.style.display = 'block';
    wrap.innerHTML = ''; wrap.appendChild(cv);
  } catch (e) {
    wrap.innerHTML = '<div class="empty">Impossible de générer l\'aperçu.</div>';
  }
}
SCREENS.capsule = p => {
  const sid = p.sid || PAL.sid || reg('saison'), opt = capOpts();
  const mode = p.mode === 'player' ? 'player' : 'team';
  const pList = capPlayerList(sid);
  const pid = (p.pid && pList.includes(p.pid)) ? p.pid : (pList.includes(suiviId()) ? suiviId() : (pList[0] || ''));
  p.mode = mode; p.pid = pid;
  const S = (sid !== '*' && DB.Saisons[sid]) || curSeason() || {};
  const minM = capsuleMinMatches();
  const sub = mode === 'player' && pid
    ? [pname(pid), S.club, sid === '*' ? 'Carrière' : S.libelle].filter(Boolean).join(' · ')
    : [S.club, S.categorie, sid === '*' ? 'Carrière' : S.libelle].filter(Boolean).join(' · ');
  let h = topBar(mode === 'player' ? 'Carnet souvenir' : 'Capsule souvenir', sub, { back: true });
  h += '<div class="main">';
  h += '<div class="seg" role="tablist" style="padding:3px">' +
    '<button type="button" class="' + (mode === 'team' ? 'on' : '') + '" data-a="capMode" data-m="team">🏆 Équipe</button>' +
    '<button type="button" class="' + (mode === 'player' ? 'on' : '') + '" data-a="capMode" data-m="player">📘 Par joueur</button></div>';
  if (mode === 'player' && pList.length > 1) {
    h += '<div class="scroll-x">' + pList.map(id => '<button type="button" class="chip' + (id === pid ? ' on' : '') + '" data-a="capPlayer" data-id="' + esc(id) + '">' + esc(pname(id)) + '</button>').join('') + '</div>';
  } else if (mode === 'team' && isAdmin()) {
    h += '<p class="mu" style="margin:0;font-size:12px;text-align:center">Seuil joueurs affichés : <b>≥ ' + minM + ' match' + (minM > 1 ? 's' : '') + '</b> (réglable dans <b>Réglages</b>).</p>';
  }
  h += '<div class="card" style="gap:10px">' +
    '<div class="seg" style="padding:3px">' +
    '<button type="button" class="' + (opt.fmt === 'a4' ? 'on' : '') + '" data-a="capOpt" data-k="fmt" data-v="a4">📄 Poster A4 (PDF)</button>' +
    '<button type="button" class="' + (opt.fmt === 'wa' ? 'on' : '') + '" data-a="capOpt" data-k="fmt" data-v="wa">📱 WhatsApp 9:16</button></div>' +
    '<div class="seg" style="padding:3px">' +
    '<button type="button" class="' + (opt.theme === 'dark' ? 'on' : '') + '" data-a="capOpt" data-k="theme" data-v="dark">🌙 Bleu nuit USDF</button>' +
    '<button type="button" class="' + (opt.theme === 'light' ? 'on' : '') + '" data-a="capOpt" data-k="theme" data-v="light">☀️ Clair (éco encre)</button></div>' +
    (mode === 'team'
      ? '<div class="chips">' +
        [['showSquad', 'Joueurs'], ['showStats', 'Records & Mois'], ['showMoments', 'Moments & Duos'], ['showNote', 'Mot final']].map(([k, l]) =>
          '<button type="button" class="chip' + (opt[k] !== false ? ' on' : '') + '" data-a="capOpt" data-k="' + k + '">' + (opt[k] !== false ? '✓ ' : '') + l + '</button>'
        ).join('') + '</div>' +
        '<div class="field"><label for="capNote">Mot de fin de saison</label><textarea id="capNote" class="inp" rows="2" style="resize:vertical">' + esc(opt.note || '') + '</textarea></div>'
      : '') +
    '<div class="row"><button type="button" class="btn2" data-a="capPrint" data-sid="' + esc(sid) + '" data-mode="' + esc(mode) + '" data-pid="' + esc(pid) + '">🖨️ Imprimer / PDF A4</button><button type="button" class="btn wa" data-a="capShare" data-sid="' + esc(sid) + '" data-mode="' + esc(mode) + '" data-pid="' + esc(pid) + '">Partage via WhatsApp</button></div>' +
    '</div>';
  h += '<div id="capPreview" class="card" style="padding:8px;align-items:center"><div class="spin"></div></div>';
  h += '</div>';
  return {
    html: h,
    after: () => {
      refreshCapsulePreview(sid, mode, pid);
      const ta = $('#capNote');
      if (ta) {
        let tm = 0;
        ta.oninput = () => {
          const o = capOpts(); o.note = ta.value; LS.set('capOpts', o);
          clearTimeout(tm); tm = setTimeout(() => refreshCapsulePreview(sid, mode, pid), 450);
        };
      }
    }
  };
};
ACT.capMode = (el, d) => { cur().p.mode = d.m === 'player' ? 'player' : 'team'; render(); };
ACT.capPlayer = (el, d) => { cur().p.pid = d.id; render(); };
ACT.capOpt = (el, d) => {
  const o = capOpts();
  if (d.k === 'fmt' || d.k === 'theme') o[d.k] = d.v;
  else o[d.k] = o[d.k] === false;
  LS.set('capOpts', o);
  render();
};
ACT.capShare = async (el, d) => {
  const sid = (d && d.sid) || cur().p.sid || reg('saison');
  const mode = (d && d.mode) || cur().p.mode || 'team';
  const pid = (d && d.pid) || cur().p.pid || '';
  const S = (sid !== '*' && DB.Saisons[sid]) || curSeason() || {};
  if (mode === 'player' && pid) {
    const cv = await buildPlayerBookCanvas(pid, sid);
    const txt = '📘 Carnet souvenir de ' + pname(pid) + ' (' + [S.club, S.categorie, sid === '*' ? 'Carrière' : S.libelle].filter(Boolean).join(' ') + ') — Bravo pour ta saison ! ⚽';
    shareCanvas(cv, 'carnet-' + String(pname(pid)).replace(/[^a-z0-9]+/gi, '-').toLowerCase(), txt, 'Carnet souvenir');
    return;
  }
  const cv = await buildCapsuleCanvas(sid);
  const txt = '🏆 Capsule souvenir ' + [S.club, S.categorie, sid === '*' ? 'Carrière' : S.libelle].filter(Boolean).join(' ') + ' — Merci à toute l\'équipe ! ⚽';
  shareCanvas(cv, 'capsule-' + String(S.club || 'equipe').replace(/[^a-z0-9]+/gi, '-').toLowerCase(), txt, 'Capsule souvenir');
};
ACT.capPrint = async (el, d) => {
  const sid = (d && d.sid) || cur().p.sid || reg('saison');
  const mode = (d && d.mode) || cur().p.mode || 'team';
  const pid = (d && d.pid) || cur().p.pid || '';
  const cv = mode === 'player' && pid ? await buildPlayerBookCanvas(pid, sid) : await buildCapsuleCanvas(sid);
  const title = mode === 'player' && pid ? ('Carnet souvenir - ' + pname(pid)) : 'Capsule souvenir';
  const dataUrl = cv.toDataURL('image/png');
  const w = window.open('', '_blank');
  if (!w) { shareCanvas(cv, 'souvenir-a4', title, title); return toast('Pop-up bloqué : image prête à partager.'); }
  w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>@page{size:A4 portrait;margin:0}html,body{margin:0;padding:0;background:#fff;text-align:center}img{width:100%;height:auto;max-height:100vh;object-fit:contain}</style></head><body><img src="' + dataUrl + '" onload="setTimeout(function(){window.print()},250)"></body></html>');
  w.document.close();
};
ACT.shareTeamStats = async (el, d) => {
  const sid = (d && d.sid) || PAL.sid || reg('saison'), stCat = PAL.stCat || 'all';
  const S = (sid !== '*' && DB.Saisons[sid]) || curSeason() || {};
  const A = teamAnalytics(sid, stCat);
  if (!A.tot.mj) return toast('Aucun match à partager pour ce filtre.');
  const catLbl = stCat === 'all' ? 'Tous niveaux' : stCat === 'NOINT' ? 'Hors interne' : matchCatLbl(stCat);
  const seasonLbl = sid === '*' ? 'Toutes saisons' : ('Saison ' + (S.libelle || ''));
  let logo = null; try { if (S.logo && imgData(S.logo)) logo = await loadImage(imgData(S.logo)); } catch (e) {}
  const bw = A.streaks.bestWin;
  const D = {
    club: { name: S.club || '', cat: S.categorie || '', c1: S.couleur1 || '#1E3F73', c2: S.couleur2 || '#F5C542', logo },
    scopeBadge: (sid === '*' ? 'CARRIÈRE' : (S.libelle || 'SAISON')) + ' · ' + catLbl,
    sub: [S.club, S.categorie, catLbl].filter(Boolean).join(' · '),
    tot: A.tot, dom: A.dom, ext: A.ext,
    streaks: A.streaks,
    bestWin: bw ? { adv: bw.m.adversaire || '?', date: fdate(bw.e.date), p: bw.sc.p, c: bw.sc.c } : null,
    months: A.months, timing: A.timing, cats: A.cats, totalPd: A.totalPd,
    duos: A.duos.map(x => ({ pass: pname(x.pass), but: pname(x.but), n: x.n })),
    appIcon: APP_ICON.complete && APP_ICON.naturalWidth ? APP_ICON : null
  };
  const cv = document.createElement('canvas');
  DLL_RECAP.drawTeamStats(cv, D);
  const txt = '📊 Stats ' + [S.club, S.categorie].filter(Boolean).join(' ') + ' (' + seasonLbl + ' · ' + catLbl + ')\n' +
    A.tot.v + 'V · ' + A.tot.n + 'N · ' + A.tot.d + 'D (' + A.tot.mj + ' matchs)\n' +
    '⚽ ' + A.tot.bp + ' marqués · ' + A.tot.bc + ' encaissés · Record : ' + A.streaks.maxW + 'V de suite';
  const fname = 'stats-' + String(S.club || 'equipe').replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '-' + stCat.toLowerCase();
  shareCanvas(cv, fname, txt, 'Stats de l\'équipe');
};

SCREENS.palmares = () => {
  const ss = seasons(), pid = suiviId(), cs = reg('saison');
  const palSid = PAL.sid || cs, pTab = PAL.tab || 'pal';
  let h = topBar('Palmarès', ss.length + ' saison' + (ss.length > 1 ? 's' : '') + ' · ' + new Set(ss.map(s => s.club)).size + ' club' + (new Set(ss.map(s => s.club)).size > 1 ? 's' : ''));
  h += '<div class="main">';
  /* Onglets de la salle des trophées : Palmarès | Équipe | Badges */
  h += '<div class="pal-tabs" role="tablist">' +
    '<button type="button" class="' + (pTab === 'pal' ? 'on' : '') + '" data-a="palTab" data-t="pal">🏆 Palmarès</button>' +
    '<button type="button" class="' + (pTab === 'team' ? 'on' : '') + '" data-a="palTab" data-t="team">📊 Équipe</button>' +
    '<button type="button" class="' + (pTab === 'badges' ? 'on' : '') + '" data-a="palTab" data-t="badges">🎖️ Badges</button></div>';

  if (pTab === 'badges') {
    const pIds = palPlayerIds(palSid);
    h += badgesScreenHtml(palSid, pIds);
  } else if (pTab === 'team') {
    h += teamStatsHtml(palSid);
  } else {
    ss.forEach(s => { h += seasonCardHtml(s); });
    const nAdvClubs = knownClubs(palSid, 'NOINT').length;
    h += '<button type="button" class="card" style="flex-direction:row;align-items:center;gap:10px;padding:12px 14px" data-a="openAdv" data-sid="' + esc(palSid) + '"><span style="font-size:20px">⚔️</span><div style="flex:1;text-align:left"><b style="font-size:15px">Adversaires affrontés</b><p class="mu">' + nAdvClubs + ' clubs hors interne · bilan V/N/D et scores</p></div>' + ICON.chev + '</button>';
    if (pid && player(pid)) {
      const car = stats('*', pid);
      h += '<div class="card" style="flex-direction:row;align-items:center"><div style="flex:1"><div style="font-weight:700">Carrière de ' + esc(pname(pid)) + '</div><p class="mu sci" style="gap:8px;margin-top:3px"><span>' + car.mj + ' matchs</span><span>·</span>' + bpIcons(car.b, car.pd, true) + '</p></div><button type="button" class="chip" data-a="go" data-s="fiche" data-p=\'{"pid":"' + esc(pid) + '","t":"det","sid":"*"}\'>Détail</button></div>';
    }
    h += playersTable(PAL);
  }
  h += '</div>';
  return {
    html: h, tab: 'palmares',
    after() {
      const sw = $('#palBadgesSwipe');
      if (sw) {
        let sx = 0, sy = 0, ok = false;
        sw.addEventListener('touchstart', e => {
          if (e.touches.length !== 1) return;
          sx = e.touches[0].clientX; sy = e.touches[0].clientY; ok = true;
        }, { passive: true });
        sw.addEventListener('touchend', e => {
          if (!ok || !e.changedTouches.length) return;
          ok = false;
          const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
          if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.35) stepBadgePlayer(dx < 0 ? 1 : -1);
        }, { passive: true });
      }
    }
  };
};
function stepBadgePlayer(delta) {
  const palSid = PAL.sid || reg('saison'), pIds = palPlayerIds(palSid);
  if (pIds.length < 2) return;
  const i = Math.max(0, pIds.indexOf(PAL.pid || pIds[0]));
  PAL.pid = pIds[(i + delta + pIds.length) % pIds.length];
  const y = window.scrollY;
  render();
  requestAnimationFrame(() => window.scrollTo(0, y));
}
/* tableau des joueurs, triable en touchant l'en-tête d'une colonne */
const PAL = { sid: '', k: 'mj', dir: -1, cat: 'gen', pid: '', tab: 'pal', bview: 'player', stCat: 'all' };
const PCOLS_ALL = {
  mj: ['mj', 'MJ', 'Matchs joués'],
  b: ['b', 'Buts', 'Buts marqués'],
  pd: ['pd', 'PD', 'Passes décisives'],
  dec: ['dec', 'G/A', 'Contribution totale (buts + passes décisives)'],
  rga: ['rga', 'Ratio GA', 'G/A par match (buts + passes D divisé par MJ)'],
  bm: ['bm', 'B/M', 'Buts par match'],
  pm: ['pm', 'PD/M', 'Passes D par match'],
  v: ['v', 'Vict.', 'Victoires'],
  pctv: ['pctv', '%V', 'Pourcentage de victoires'],
  am: ['am', 'Amic.', 'Matchs amicaux'],
  pl: ['pl', 'Plat.', 'Matchs en plateau'],
  to: ['to', 'Tourn.', 'Matchs en tournoi'],
  gkm: ['gkm', '🧤 M', 'Matchs au poste de gardien'],
  gkmin: ['gkmin', 'Min', 'Minutes passées au goal'],
  gkcs: ['gkcs', 'CS', 'Clean sheets (0 but encaissé au goal)'],
  gkga: ['gkga', 'Enc.', 'Buts encaissés au goal'],
  gkavg: ['gkavg', 'E/M', 'Buts encaissés par match au goal']
};
const PCATS = {
  gen: { lbl: 'Général', cols: ['mj', 'b', 'pd', 'dec', 'v', 'pctv'], def: 'mj' },
  eff: { lbl: 'Efficacité', cols: ['mj', 'b', 'bm', 'pd', 'pm', 'dec', 'rga', 'pctv'], def: 'rga' },
  gk: { lbl: '🧤 Gardiens', cols: ['gkm', 'gkmin', 'gkcs', 'gkga', 'gkavg'], def: 'gkcs' },
  comp: { lbl: 'Compétitions', cols: ['mj', 'am', 'pl', 'to', 'v'], def: 'mj' },
  all: { lbl: 'Tout', cols: ['mj', 'b', 'pd', 'dec', 'rga', 'bm', 'pm', 'v', 'pctv', 'gkcs', 'am', 'pl', 'to'], def: 'dec' }
};
function playersTable(P, opts) {
  opts = opts || {};
  const ss = seasons(), sid = opts.sid || P.sid || reg('saison');
  const ids = opts.ids ? opts.ids : new Set();
  if (!opts.ids) {
    if (sid === '*') { ss.forEach(s => (s.effectif || []).forEach(x => ids.add(x))); }
    else (DB.Saisons[sid] && DB.Saisons[sid].effectif || []).forEach(x => ids.add(x));
  }
  const cat = PCATS[P.cat] ? P.cat : 'gen';
  let list = Array.from(ids).filter(player).map(id => {
    const st = stats(sid, id), ga = st.b + st.pd, gk = gkStats(sid, id);
    return { id, nom: pname(id), mj: st.mj, b: st.b, pd: st.pd, dec: ga, rga: st.mj ? ga / st.mj : 0, am: st.type.amical.mj, pl: st.type.plateau.mj, to: st.type.tournoi.mj, bm: st.mj ? st.b / st.mj : 0, pm: st.mj ? st.pd / st.mj : 0, v: st.v, pctv: st.mj ? Math.round(st.v / st.mj * 100) : 0, gkm: gk.gm, gkmin: gk.min, gkcs: gk.cs, gkga: gk.ga, gkavg: gk.avg };
  });
  if (cat === 'gk' && list.some(r => r.gkm > 0)) list = list.filter(r => r.gkm > 0);
  const cols = PCATS[cat].cols.map(k => PCOLS_ALL[k]);
  const k = (P.k === 'nom' || PCOLS_ALL[P.k]) ? P.k : PCATS[cat].def, dir = P.dir;
  list.sort((a, b) => k === 'nom' ? dir * String(a.nom).localeCompare(b.nom) : dir * (a[k] - b[k]) || (b.gkcs - a.gkcs) || (b.dec - a.dec) || String(a.nom).localeCompare(b.nom));
  const f = (r, c) => c === 'bm' || c === 'pm' || c === 'rga' ? r[c].toFixed(2).replace('.', ',') : c === 'gkavg' ? (r.gkm ? r.gkavg.toFixed(1).replace('.', ',') : '—') : c === 'gkmin' ? (r.gkm ? r.gkmin + '\'' : '—') : c === 'pctv' ? (r.mj ? r.pctv + '%' : '—') : r[c];
  let h = opts.noTitle ? '' : '<div class="lbl-row" style="margin-top:6px"><p class="lbl">Statistiques des joueurs</p></div>';
  if (!opts.noSeasonBar) h += '<div class="scroll-x">' + ss.map(s => '<button type="button" class="chip' + (s.id === sid ? ' on' : '') + '" data-a="palTSeason" data-id="' + s.id + '">' + esc(s.libelle) + '</button>').join('') + '<button type="button" class="chip' + (sid === '*' ? ' on' : '') + '" data-a="palTSeason" data-id="*">Toutes</button></div>';
  h += '<div class="scroll-x">' + Object.keys(PCATS).map(ck => '<button type="button" class="chip' + (ck === cat ? ' on' : '') + '" data-a="palCat" data-k="' + ck + '">' + PCATS[ck].lbl + '</button>').join('') + '</div>';
  if (!list.length) return h + '<div class="empty">Aucun joueur pour cette sélection.</div>';
  const arrow = c => c === k ? (dir < 0 ? ' ▼' : ' ▲') : '';
  h += '<div class="ptable-wrap"><table class="ptable"><thead><tr><th class="pn"><button type="button" data-a="palSort" data-k="nom">Joueur' + arrow('nom') + '</button></th>' +
    cols.map(c => '<th><button type="button" data-a="palSort" data-k="' + c[0] + '" title="' + esc(c[2] || c[1]) + '"' + (c[0] === k ? ' class="on"' : '') + '>' + c[1] + arrow(c[0]) + '</button></th>').join('') + '</tr></thead><tbody>' +
    list.map(r => '<tr' + (r.id === suiviId() ? ' class="me"' : '') + '><th class="pn"><button type="button" data-a="go" data-s="fiche" data-p=\'{"pid":"' + r.id + '"}\'>' + esc(r.nom) + '</button></th>' + cols.map(c => '<td' + (c[0] === k ? ' class="on"' : '') + '>' + f(r, c[0]) + '</td>').join('') + '</tr>').join('') +
    '</tbody></table></div><p class="mu">Touche un titre de colonne pour trier · MJ = matchs joués · PD = passes décisives · G/A = buts + passes D (contribution totale) · Ratio GA = G/A par match · B/M et PD/M = moyennes par match · %V = victoires.</p>';
  return h;
}
ACT.palSort = (el, d) => { if (PAL.k === d.k) PAL.dir = -PAL.dir; else { PAL.k = d.k; PAL.dir = d.k === 'nom' ? 1 : -1; } render(); };
ACT.palTSeason = (el, d) => { PAL.sid = d.id; render(); };
ACT.palCat = (el, d) => { if (PCATS[d.k]) { PAL.cat = d.k; PAL.k = PCATS[d.k].def; PAL.dir = -1; render(); } };
ACT.palSeason = (el, d) => { go('list', { sid: d.id }); };
ACT.palTab = (el, d) => { PAL.tab = ['badges', 'team'].includes(d.t) ? d.t : 'pal'; render(); };
ACT.palBView = (el, d) => { PAL.bview = d.v === 'all' ? 'all' : 'player'; render(); };
ACT.palBPick = (el, d) => {
  if (!d.id || !player(d.id)) return;
  PAL.pid = d.id; PAL.tab = 'badges'; PAL.bview = 'player';
  closeSheet(); render(); window.scrollTo(0, 0);
};
ACT.palBStep = (el, d) => stepBadgePlayer(+d.d || 1);
ACT.palBList = () => {
  const palSid = PAL.sid || reg('saison'), pIds = palPlayerIds(palSid), kid = suiviId();
  const selPid = (PAL.pid && pIds.includes(PAL.pid)) ? PAL.pid : (pIds[0] || '');
  let h = '<h2>Choisir un joueur</h2><div style="display:flex;flex-direction:column;gap:8px">';
  pIds.forEach(id => {
    const pl = player(id), cnt = badgesFullOf(id, palSid).filter(b => b.ok).length;
    h += '<button type="button" class="it' + (id === selPid ? ' live' : '') + '" data-a="palBPick" data-id="' + esc(id) + '">' +
      '<span class="tok' + (id === kid ? ' me' : '') + '">' + esc(pl.numero || initials(pl.nom)) + '</span>' +
      '<div class="grow"><div class="t1">' + esc(pl.nom) + (id === kid ? ' ★' : '') + '</div><p class="mu">' + esc(posteLbl(pl.poste)) + '</p></div>' +
      '<span class="cd" style="font-size:18px;color:var(--c2)">' + cnt + '/' + BADGE_DEFS.length + '</span></button>';
  });
  h += '</div><button type="button" class="btn2" data-a="sheetClose">Fermer</button>';
  openSheet(h);
};
ACT.palBInfo = (el, d) => {
  const def = BADGE_DEFS.find(x => x.id === d.id); if (!def) return;
  const palSid = PAL.sid || reg('saison'), pIds = palPlayerIds(palSid);
  const sum = badgesAllSummary(pIds, palSid), o = sum.perBadge[def.id], hs = o ? o.holders : [];
  let h = '<div class="row" style="gap:12px"><span class="rd-med ' + (hs.length ? def.tier : 'off') + '"><span class="em">' + def.em + '</span></span>' +
    '<div style="flex:1"><h2 style="margin:0">' + esc(def.t) + '</h2><p class="mu" style="margin-top:2px">' + esc(def.tip) + '</p></div></div>';
  if (hs.length) {
    h += '<div style="display:flex;flex-direction:column;gap:6px">' + hs.map((u, i) => {
      const cnt = u.isStreak ? u.count + ' matchs de suite' : (u.count > 1 ? '×' + u.count : 'Débloqué');
      return '<button type="button" class="it" data-a="palBPick" data-id="' + esc(u.id) + '"><div class="grow"><div class="t1">' + (i === 0 && u.count > 1 ? '👑 ' : '') + esc(u.nom) + '</div><p class="mu">' + esc(u.s || cnt) + '</p></div><span class="cd" style="font-size:18px;color:var(--c2)">' + esc(u.isStreak ? u.count + '×' : '×' + u.count) + '</span></button>';
    }).join('') + '</div>';
  } else {
    h += '<div class="empty">Aucun joueur n\'a encore débloqué ce badge sur cette période.</div>';
  }
  h += '<button type="button" class="btn2" data-a="sheetClose">Fermer</button>';
  openSheet(h);
};

/* ---------- réglages ---------- */
function displaySettingsCard(adm) {
  const dark = getTheme() !== 'light';
  const fx = typeof liveFxOn === 'function' ? liveFxOn() : true;
  const sraw = SEASON_RAW;
  const scfg = sraw ? (seasonCfg().find(x => x.k === sraw.k) || { ic: '✨', name: sraw.k }) : null;
  let h = '<div class="card"><p class="lbl">Affichage</p>';
  h += '<div class="rg-row"><div><b>Mode sombre</b><small>Thème nuit de stade (sinon thème clair haute lisibilité plein soleil)</small></div>' +
    '<label class="tgl"><input type="checkbox" id="rgDark"' + (dark ? ' checked' : '') + '><i></i></label></div>';
  h += '<div class="rg-row"><div><b>🎬 Animations et sons du direct</b><small>But, passe décisive, VAR, mi-temps et coup de sifflet final animés</small></div>' +
    '<label class="tgl"><input type="checkbox" id="rgLiveFx"' + (fx ? ' checked' : '') + '><i></i></label></div>';
  if (sraw && !sraw.preview) {
    h += '<div class="rg-row"><div><b>' + scfg.ic + ' Thème ' + esc(scfg.name) + '</b><small>Habillage temporaire actif (cartes, décor du terrain et ambiance)</small></div>' +
      '<label class="tgl"><input type="checkbox" id="rgSeason"' + (!sraw.optedOut ? ' checked' : '') + '><i></i></label></div>';
  }
  if (adm) {
    h += '<button type="button" class="btn2" data-a="go" data-s="themes">🎨 Thèmes de saison (dates & aperçu)</button>';
    h += '<button type="button" class="btn2" data-a="demoLive">🧪 Simuler un « Score en direct » (Démo)</button>';
  }
  h += '</div>';
  return h;
}
function bindDisplayToggles() {
  const d = $('#rgDark');
  if (d) d.onchange = () => setTheme(d.checked ? 'dark' : 'light');
  const fx = $('#rgLiveFx');
  if (fx && typeof setLiveFx === 'function') fx.onchange = () => { setLiveFx(fx.checked); if (fx.checked && typeof fxCtx === 'function') fxCtx(); };
  const s = $('#rgSeason');
  if (s && SEASON_RAW) s.onchange = () => {
    if (s.checked) LS.del('saisonOff'); else LS.set('saisonOff', SEASON_RAW.id);
    seasonChanged();
  };
  bindPushToggles();
}
function pushSettingsCard(adm) {
  const cfg = pushConfigured(), sup = pushSupported(), on = pushOn(), perm = pushPerm();
  const prefs = pushPrefs(), muted = pushMuted(), ps = SYNC.pushStats;
  const pill = !cfg
    ? '<span class="push-pill warn">À configurer</span>'
    : on
      ? '<span class="push-pill on">● Activées</span>'
      : perm === 'denied'
        ? '<span class="push-pill warn">Bloquées</span>'
        : '<span class="push-pill off">Désactivées</span>';
  let h = '<div class="card"><div class="lbl-row"><p class="lbl">🔔 Notifications</p>' + pill + '</div>';
  if (!cfg) {
    h += '<p class="mu">' + (adm
      ? 'Ajoute les identifiants publics Firebase dans <b>config.js</b> (et la clé serveur dans Apps Script) pour activer les alertes push pour tous les parents.'
      : 'Les notifications ne sont pas encore activées par l\'organisateur.') + '</p>';
  } else if (!sup) {
    h += '<div class="push-ios">' + (isIOSDevice()
      ? '<b>🍏 Mode d\'emploi iPhone</b><br>Apple impose d\'installer l\'appli pour activer les notifications : ouvre ce site dans <b>Safari</b>, touche <b>Partager</b> puis <b>Sur l\'écran d\'accueil</b>, et rouvre l\'appli depuis ton écran d\'accueil.'
      : 'Ce navigateur ne prend pas en charge les notifications Web Push. Utilise Chrome sur Android ou Safari installé sur iPhone.') + '</div>';
  } else {
    if (on) {
      h += '<p class="mu">Actives sur ce téléphone (' + esc(pushDeviceLabel()) + '). Choisis les alertes que tu veux recevoir :</p>';
      NOTIF_LIST.forEach(([k, lbl, desc, , adminOnly]) => {
        if (adminOnly && !adm) return;
        if (k === 'kid' && !isParent() && !suiviId()) return;
        const kidsLbl = isParent() ? myKids().map(pname).filter(Boolean) : (suiviId() ? [pname(suiviId())].filter(Boolean) : []);
        const kidSub = k === 'kid' && kidsLbl.length
          ? 'Quand ' + kidsLbl.join(' ou ') + ' marque, fait une passe D, entre en jeu ou passe gardien.'
          : desc;
        h += '<div class="rg-row"><div><b>' + esc(lbl) + '</b><small>' + esc(kidSub) + '</small></div>' +
          '<label class="tgl"><input type="checkbox" class="rg-push-pref" data-k="' + esc(k) + '"' + (prefs[k] ? ' checked' : '') + '><i></i></label></div>';
      });
      h += '<div class="row" style="gap:8px;margin-top:4px">' +
        '<button type="button" class="btn2" style="flex:1" data-a="pushTest">🔔 Envoyer un test</button>' +
        '<button type="button" class="btn2 danger" style="flex:none;width:auto;padding:0 14px" data-a="pushDisable">Couper</button></div>';
      if (!isIOSDevice()) {
        h += '<button type="button" class="btn2" style="min-height:38px;font-size:13px" data-a="pushXiaomi">📱 Les alertes n\'arrivent pas en veille ? (Xiaomi / Android)</button>';
      }
    } else {
      h += '<p class="mu">' + (perm === 'denied'
        ? 'Les notifications sont bloquées par ton téléphone. Autorise-les dans <b>Paramètres › Applications › Chrome / Dans la Lucarne › Notifications</b>, puis réessaie.'
        : 'Reçois une alerte automatique au coup d\'envoi pour suivre le Score en direct, au score final et lors des actions de ton enfant.') + '</p>';
      h += '<button type="button" class="btn" data-a="pushEnable">🔔 Activer les notifications</button>';
    }
  }
  if (adm) {
    h += '<div class="push-adm">';
    if (ps) {
      const det = [ps.parents ? ps.parents + ' parent' + (ps.parents > 1 ? 's' : '') : '', ps.coachs ? ps.coachs + ' coach' + (ps.coachs > 1 ? 's' : '') : '', ps.admins ? ps.admins + ' admin' + (ps.admins > 1 ? 's' : '') : ''].filter(Boolean).join(' · ');
      h += '<div class="push-adm-row"><span>Téléphones abonnés</span><b>' + ps.total + '</b></div>' +
        (det ? '<p class="mu" style="margin:-4px 0 2px">' + esc(det) + '</p>' : '') +
        '<p class="mu" style="margin:0">Serveur Firebase : <b style="color:' + (ps.ready ? 'var(--win)' : '#FFC46B') + '">' + (ps.ready ? 'Prêt' : 'Clé serveur à installer dans Apps Script') + '</b></p>';
      if (ps.last && ps.last.at) {
        const hh = new Date(ps.last.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        const okC = ps.last.sent >= ps.last.total && !ps.last.err;
        h += '<p class="mu" style="margin:2px 0 0">Dernier envoi auto (' + esc(hh) + ') : <b style="color:' + (okC ? 'var(--win)' : '#FFC46B') + '">' + ps.last.sent + '/' + ps.last.total + '</b> · ' + esc(ps.last.title || ps.last.kind || '') + (ps.last.err ? '<br><span style="color:#FF8F86">Erreur : ' + esc(ps.last.err) + '</span>' : '') + '</p>';
      }
    }
    h += '<div class="rg-row" style="border-top:' + (ps ? '1px solid var(--line2);padding-top:8px' : '0') + '"><div><b>🔕 Mode silencieux global</b><small>Coupe temporairement tous les envois (pratique pour un test ou un rattrapage)</small></div>' +
      '<label class="tgl"><input type="checkbox" id="rgPushMute"' + (muted ? ' checked' : '') + '><i></i></label></div>';
    h += '</div>';
  }
  h += '</div>';
  return h;
}
function bindPushToggles() {
  $$('.rg-push-pref').forEach(cb => {
    cb.onchange = () => { setPushPref(cb.dataset.k, cb.checked); toast('Préférence enregistrée'); };
  });
  const mt = $('#rgPushMute');
  if (mt) mt.onchange = () => {
    commit([put('Reglages', { id: 'push_mute', valeur: mt.checked ? 'oui' : 'non' })]);
    toast(mt.checked ? '🔕 Mode silencieux activé (aucune notif ne partira)' : '🔔 Envois automatiques réactivés');
  };
}
ACT.pushEnable = () => enablePush();
ACT.pushDisable = () => disablePush();
ACT.pushTest = () => testPush();
ACT.pushDismiss = () => { LS.set('pushDismiss', Date.now()); render(); };
ACT.pushXiaomi = () => {
  openSheet('<h2>📱 Astuce Xiaomi / Android</h2>' +
    '<div class="bg-rule"><b>Pourquoi le test marche mais pas en veille ?</b><span>Certains téléphones (surtout <b>Xiaomi MIUI / HyperOS</b>, Huawei, Oppo) coupent les notifications des applis fermées pour économiser la batterie.</span></div>' +
    '<div class="tbl">' +
    '<div class="tr"><span class="cd" style="width:28px;font-size:20px;color:var(--c2)">1</span><span style="flex:1">Va dans <b>Paramètres du téléphone › Applications › Chrome</b> (ou <i>Dans la Lucarne</i>).</span></div>' +
    '<div class="tr"><span class="cd" style="width:28px;font-size:20px;color:var(--c2)">2</span><span style="flex:1">Dans <b>Économiseur de batterie</b>, choisis <b>Aucune restriction</b>.</span></div>' +
    '<div class="tr"><span class="cd" style="width:28px;font-size:20px;color:var(--c2)">3</span><span style="flex:1">Active <b>Démarrage automatique</b> (et vérifie que <b>Notifications</b> est autorisé sur écran verrouillé).</span></div>' +
    '</div><button type="button" class="btn" data-a="sheetClose">Compris</button>');
};
ACT.pushGuide = () => {
  openSheet('<h2>🍏 Activer sur iPhone</h2>' +
    '<div class="bg-rule"><b>Pourquoi cette étape ?</b><span>Sur iPhone, Apple autorise les notifications uniquement pour les applications ajoutées à l\'écran d\'accueil.</span></div>' +
    '<div class="tbl">' +
    '<div class="tr"><span class="cd" style="width:28px;font-size:20px;color:var(--c2)">1</span><span style="flex:1">Ouvre ton lien personnel dans <b>Safari</b>.</span></div>' +
    '<div class="tr"><span class="cd" style="width:28px;font-size:20px;color:var(--c2)">2</span><span style="flex:1">Touche le bouton <b>Partager</b> (carré avec flèche vers le haut) en bas.</span></div>' +
    '<div class="tr"><span class="cd" style="width:28px;font-size:20px;color:var(--c2)">3</span><span style="flex:1">Choisis <b>Sur l\'écran d\'accueil</b> puis <b>Ajouter</b>.</span></div>' +
    '<div class="tr"><span class="cd" style="width:28px;font-size:20px;color:var(--c2)">4</span><span style="flex:1">Ouvre <b>Dans la Lucarne</b> depuis ton écran d\'accueil et touche <b>Activer les alertes</b> !</span></div>' +
    '</div><button type="button" class="btn" data-a="sheetClose">Compris</button>');
};
SCREENS.settings = () => {
  if (isParent()) return parentSettings();
  if (isCoach()) return coachSettings();
  const S = curSeason(), lg = imgData(S.logo), st = stats(S.id);
  let h = topBar('Réglages', 'Dans la Lucarne · version ' + VERSION_APP, { logo: false });
  h += '<div class="main">';
  if (!isStandalone()) h += installCard(false);
  h += displaySettingsCard(true);
  h += pushSettingsCard(true);
  h += '<div class="card"><p class="lbl">Club</p><div class="row">' + (lg ? '<img src="' + lg + '" alt="" style="width:50px;height:50px;object-fit:contain">' : '') + '<div style="flex:1"><div class="cd" style="font-size:20px">' + esc(S.club) + '</div><p class="mu">' + esc([S.abrev, S.categorie].filter(Boolean).join(' · ')) + '</p></div><span class="sw" style="background:var(--c1)"></span><span class="sw" style="background:var(--c2)"></span></div>' +
    '<button type="button" class="btn2" data-a="go" data-s="setup" data-p=\'{"edit":1}\'>Modifier ou changer de club</button><p class="mu">Logo, couleurs, nom et abréviation de la saison en cours. Les saisons passées gardent leur logo dans le Palmarès.</p></div>';
  const capMin = capsuleMinMatches();
  h += '<div class="card"><p class="lbl">Saison</p><div class="lbl-row"><span class="cd" style="font-size:22px">' + esc(S.libelle) + '</span><span style="font-size:13px;font-weight:700;color:var(--win)">En cours</span></div><p class="mu">' + st.mj + ' matchs · ' + eventsOf(S.id).length + ' rencontres</p><button type="button" class="btn" data-a="go" data-s="endSeason">Archiver et démarrer la saison suivante</button></div>';
  h += '<div class="card" style="gap:8px"><div class="lbl-row"><p class="lbl" style="margin:0">🏆 Capsule souvenir · seuil joueurs</p><b style="color:var(--c2);font-size:13px">≥ ' + capMin + ' m.</b></div>' +
    '<p class="mu" style="margin:0;font-size:12.5px">Nombre minimum de matchs joués pour apparaître sur le poster souvenir (partagé pour toute l\'équipe).</p>' +
    '<div class="row" style="gap:6px;flex-wrap:wrap">' +
    [0, 5, 10, 15, 20].map(k => '<button type="button" class="chip' + (capMin === k ? ' on' : '') + '" style="min-height:32px;padding:0 11px;font-size:12.5px" data-a="capMinSet" data-v="' + k + '">' + (k === 0 ? 'Tous' : '≥ ' + k) + '</button>').join('') +
    '<input id="rgCapMin" type="number" inputmode="numeric" min="0" max="100" value="' + capMin + '" class="inp" style="width:72px;height:34px;text-align:center;margin-left:auto" aria-label="Seuil personnalisé">' +
    '</div></div>';
  h += '<div class="card"><p class="lbl">Données</p><div class="row"><span id="syncDot" class="syncdot ' + syncState() + '"></span><div style="flex:1"><div style="font-weight:600">Google Sheet · enregistrement automatique</div><p class="mu" id="syncTxt">' + esc(syncText()) + '</p></div></div>' +
    (REJECTED.length ? '<div style="background:#2A1416;border:1px solid #5A2A2A;border-radius:12px;padding:10px 12px"><b style="color:#FF8F86">' + REJECTED.length + ' modification(s) refusée(s) par le Google Sheet</b><p class="mu">' + esc(REJECTED[REJECTED.length - 1].err) + '</p><div class="row" style="margin-top:8px"><button type="button" class="btn2" data-a="rejRetry">Réessayer</button><button type="button" class="btn2" data-a="rejDrop">Ignorer</button></div></div>' : '') +
    '<button type="button" class="btn2" data-a="diag">Tester la connexion</button>' +
    (SYNC.sheetUrl ? '<a class="btn2" href="' + esc(SYNC.sheetUrl) + '" target="_blank" rel="noopener">Ouvrir le Google Sheet</a>' : '') +
    '</div>';
  /* V2/V4 : parents, coachs et photos proposées */
  const P = rows('Parents'), nCoach = P.filter(x => x.admin === 'coach').length, nProp = rows('Propositions').filter(x => x.statut === 'attente').length;
  h += '<div class="card"><p class="lbl">Accès · Parents & Coachs</p><p class="mu">' + (P.length ? P.length + ' accès' + (nCoach ? ' dont ' + nCoach + ' coach' + (nCoach > 1 ? 's' : '') : '') + ' · ' + P.filter(x => x.appareils > 0 && x.actif !== 'non').length + ' connecté' + (P.filter(x => x.appareils > 0).length > 1 ? 's' : '') : 'Invite les parents (consultation) et les coachs (gestion des matchs et de l\'effectif) par lien personnel.') + '</p><button type="button" class="btn" data-a="go" data-s="parents">Gérer les accès</button>' +
    (nProp ? '<button type="button" class="btn2" data-a="go" data-s="props" style="color:#FFC46B">' + nProp + ' photo' + (nProp > 1 ? 's proposées' : ' proposée') + ' à valider</button>' : '') + '</div>';
  h += '<div class="card"><p class="lbl">Ce téléphone</p><p class="mu">Connecté en administrateur' + (ME && ME.nom && ME.id ? ' (' + esc(ME.nom) + ')' : '') + '.</p><button type="button" class="btn2" data-a="accOut">Se déconnecter de ce téléphone</button></div>';
  h += '</div>';
  return {
    html: h, tab: 'settings', after: () => {
      bindDisplayToggles();
      const ci = $('#rgCapMin');
      if (ci) ci.onchange = () => {
        const v = Math.max(0, Math.min(100, parseInt(ci.value, 10) || 0));
        ci.value = String(v);
        commit([put('Reglages', { id: 'capsule_min_m', valeur: String(v) })]);
        toast('Seuil Capsule enregistré : ≥ ' + v + ' match' + (v > 1 ? 's' : ''));
        render();
      };
    }
  };
};
ACT.capMinSet = (el, d) => {
  if (!isAdmin()) return;
  const v = Math.max(0, parseInt(d.v, 10) || 0);
  commit([put('Reglages', { id: 'capsule_min_m', valeur: String(v) })]);
  toast('Seuil Capsule enregistré : ' + (v === 0 ? 'tous les joueurs' : '≥ ' + v + ' matchs'));
  render();
};
/* V4 : écran admin des 4 thèmes saisonniers (repris de FUT 5V5) */
SCREENS.themes = () => {
  if (!isAdmin()) return isCoach() ? coachSettings() : parentSettings();
  const list = seasonCfg(), pv = LS.get('saisonPrev', ''), active = seasonAt(seasonNow());
  let h = topBar('Thèmes de saison', 'Habillages temporaires automatiques', { back: true });
  h += '<div class="main"><p class="mu">Chaque thème s\'active automatiquement aux dates choisies (format JJ/MM) pour toute l\'équipe. L\'aperçu n\'est visible que sur ton téléphone.</p>';
  list.forEach(s => {
    const isPv = pv === s.k, isLive = active && active.k === s.k;
    h += '<div class="sz-card"><div class="sz-h"><span>' + s.ic + '</span><span>' + esc(s.name) + '</span>' +
      (isPv ? '<span class="badge" style="background:var(--gold);color:#0C1A3D">Aperçu</span>' : isLive ? '<span class="badge" style="background:var(--win);color:#08311A">En cours</span>' : '') +
      '<button type="button" class="chip' + (isPv ? ' on' : '') + '" style="margin-left:auto" data-a="szPrev" data-k="' + s.k + '">' + (isPv ? 'Arrêter' : '👁️ Aperçu') + '</button></div>' +
      '<div class="sz-grid"><div class="field"><label for="szS_' + s.k + '">Début (JJ/MM)</label><input id="szS_' + s.k + '" class="inp" value="' + esc(mdToFr(s.start)) + '" placeholder="01/12"></div>' +
      '<div class="field"><label for="szE_' + s.k + '">Fin (JJ/MM)</label><input id="szE_' + s.k + '" class="inp" value="' + esc(mdToFr(s.end)) + '" placeholder="30/12"></div>' +
      '<div class="field"><label for="szH_' + s.k + '">Heure</label><input id="szH_' + s.k + '" class="inp" inputmode="numeric" value="' + esc(s.heure != null ? s.heure : 10) + '" placeholder="10"></div></div></div>';
  });
  h += '<button type="button" class="btn" data-a="szSave">Enregistrer les dates</button>';
  h += '<button type="button" class="btn2" data-a="szReset">Remettre les dates par défaut</button>';
  h += '</div>';
  return { html: h };
};
ACT.szPrev = (el, d) => {
  const curPv = LS.get('saisonPrev', '');
  if (curPv === d.k) LS.del('saisonPrev'); else LS.set('saisonPrev', d.k);
  seasonChanged();
};
ACT.szSave = () => {
  const seasons = {};
  for (const s of SEASONS_DEF) {
    const a = frToMd(($('#szS_' + s.k) || {}).value), b = frToMd(($('#szE_' + s.k) || {}).value);
    const hr = Math.max(0, Math.min(23, Math.floor(num(($('#szH_' + s.k) || {}).value))));
    if (!a || !b) return toast('Date invalide pour ' + s.name + ' (format JJ/MM).');
    seasons[s.k] = { start: a, end: b, heure: hr };
  }
  commit([put('Reglages', { id: 'themes', valeur: JSON.stringify({ seasons }) })]);
  seasonChanged();
  toast('Dates des thèmes enregistrées');
};
ACT.szReset = async () => {
  if (!await confirmBox('Dates par défaut ?', 'Les 4 thèmes reprendront leurs dates d\'origine (Halloween, Noël, Bonne année, Poisson d\'avril).', 'Réinitialiser')) { render(); return; }
  commit([put('Reglages', { id: 'themes', valeur: '' })]);
  seasonChanged();
  toast('Dates remises par défaut');
};
ACT.rejRetry = () => { REJECTED.forEach(r => OUTBOX.push(r.op)); REJECTED = []; LS.set('rejected', []); saveOutbox(); SYNC.since = Date.now(); flushSoon(100); render(); };
ACT.rejDrop = async () => { if (!await confirmBox('Ignorer ?', 'Ces modifications refusées ne seront pas enregistrées dans le Google Sheet.', 'Ignorer', true)) { render(); return; } REJECTED = []; LS.set('rejected', []); rebuildDb(); render(); };
/* test de connexion (diagnostic) : temps de réponse, version du script, code */
ACT.diag = async () => {
  openSheet('<h2>Test de connexion</h2><div class="card" style="align-items:center"><div class="spin"></div><p class="mu">Appel du script Google…</p></div>');
  const t0 = Date.now(); let ok = false, lines = [];
  try {
    const r = await api('ping', [CODE], 20000);
    ok = true;
    lines = [['Script Google', 'répond en ' + ((Date.now() - t0) / 1000).toFixed(1).replace('.', ',') + ' s'], ['Version du script', r.version || '1.0 / 1.1 (à mettre à jour)'], ['Code d\'accès', 'accepté'], ['Serveur notifications', r.pushReady ? 'Prêt (Firebase OK)' : 'En attente de clé Firebase']];
  } catch (e) { lines = [['Problème', e.message], ['Délai', ((Date.now() - t0) / 1000).toFixed(1).replace('.', ',') + ' s']]; }
  lines.push(['En attente d\'envoi', String(OUTBOX.length)], ['Refusées', String(REJECTED.length)], ['Dernier envoi réussi', SYNC.last ? new Date(SYNC.last).toLocaleString('fr-FR') : 'jamais'], ['Appli', 'version ' + VERSION_APP]);
  if (SYNC.error) lines.push(['Dernière erreur', SYNC.error]);
  openSheet('<h2>' + (ok ? 'Connexion OK' : 'Connexion impossible') + '</h2><div class="tbl">' + lines.map(l => '<div class="tr"><span class="mu" style="flex:1">' + esc(l[0]) + '</span><span style="font-weight:700;text-align:right;max-width:60%">' + esc(l[1]) + '</span></div>').join('') + '</div><button type="button" class="btn" data-a="sheetClose">Fermer</button>');
  if (ok && OUTBOX.length) flushSoon(50);
};
/* ---------- V4 : réglages d'un coach (pas d'accès club / saison / réglages app) ---------- */
function coachSettings() {
  const S = curSeason();
  let h = topBar('Réglages', 'Dans la Lucarne · Vue Coach · v' + VERSION_APP, { logo: false });
  h += '<div class="main">';
  if (!isStandalone()) h += installCard(false);
  h += displaySettingsCard(false);
  h += pushSettingsCard(false);
  h += '<div class="card"><div class="lbl-row"><p class="lbl">Accès Coach</p><span class="badge" style="background:var(--win);color:#08311A">Coach</span></div>' +
    '<p class="mu">Connecté en tant que coach de <b>' + esc([S.club, S.categorie].filter(Boolean).join(' · ') || 'l\'équipe') + '</b>' + (ME && ME.nom ? ' (' + esc(ME.nom) + ')' : '') + '.</p>' +
    '<p class="mu">Tu peux ajouter, modifier ou supprimer les rencontres et matchs, gérer les compositions, le direct et l\'effectif, et consulter tout le palmarès. Les réglages du club, des saisons et des accès restent réservés à l\'administrateur.</p></div>';
  h += '<div class="card"><p class="lbl">Données</p><div class="row"><span id="syncDot" class="syncdot ' + syncState() + '"></span><div style="flex:1"><div style="font-weight:600">Synchronisation automatique</div><p class="mu" id="syncTxt">' + esc(syncText()) + '</p></div></div>' +
    (REJECTED.length ? '<div style="background:#2A1416;border:1px solid #5A2A2A;border-radius:12px;padding:10px 12px"><b style="color:#FF8F86">' + REJECTED.length + ' modification(s) refusée(s)</b><p class="mu">' + esc(REJECTED[REJECTED.length - 1].err) + '</p><div class="row" style="margin-top:8px"><button type="button" class="btn2" data-a="rejRetry">Réessayer</button><button type="button" class="btn2" data-a="rejDrop">Ignorer</button></div></div>' : '') +
    '<button type="button" class="btn2" data-a="diag">Tester la connexion</button></div>';
  h += '<div class="card"><p class="lbl">Ce téléphone</p><button type="button" class="btn2" data-a="accOut">Se déconnecter de ce téléphone</button></div>';
  h += '</div>';
  return { html: h, tab: 'settings', after: bindDisplayToggles };
}
/* ---------- V2 : réglages d'un parent ---------- */
function parentSettings() {
  const S = curSeason(), kids = myKids();
  let h = topBar('Réglages', 'Dans la Lucarne · version ' + VERSION_APP, { logo: false });
  h += '<div class="main">';
  if (!isStandalone()) h += installCard(false);
  h += displaySettingsCard(false);
  h += pushSettingsCard(false);
  h += '<div class="card"><p class="lbl">' + (kids.length > 1 ? 'Mes enfants' : 'Mon enfant') + '</p>' + (kids.length ? kids.map(k => '<button type="button" class="it" data-a="kidSwitch" data-id="' + k + '"><span class="grow" style="font-weight:700">' + esc(pname(k)) + '</span>' + (k === suiviId() ? '<span style="color:var(--c2);font-weight:700">Affiché</span>' : '<span class="mu">Afficher</span>') + '</button>').join('') : '<p class="mu">Pas encore choisi.</p>') +
    '<button type="button" class="btn2" data-a="go" data-s="welcome">' + (kids.length ? 'Modifier' : 'Choisir mon enfant') + '</button></div>';
  h += '<div class="card"><p class="lbl">Accès</p><p class="mu">Tu consultes l\'appli de ' + esc(S.club || 'l\'équipe') + ' avec ton lien personnel' + (ME && ME.nom ? ' (' + esc(ME.nom) + ')' : '') + '. Ne le transfère pas : il ne marche que sur 2 téléphones.</p><div class="row"><span id="syncDot" class="syncdot ' + syncState() + '"></span><p class="mu" id="syncTxt" style="flex:1">' + esc(syncText()) + '</p></div><button type="button" class="btn2" data-a="diag">Tester la connexion</button></div>';
  h += '</div>';
  return { html: h, tab: 'settings', after: bindDisplayToggles };
}
ACT.kidSwitch = (el, d) => { LS.set('kid', d.id); render(); };
ACT.accOut = async () => {
  if (!await confirmBox('Se déconnecter ?', 'Ce téléphone oubliera le code d\'accès. Il faudra le retaper pour revenir.', 'Se déconnecter', true)) { render(); return; }
  try { const t = pushToken(); if (t && API_URL && CODE) await api('unregisterPush', [CODE, t], 6000); } catch (e) {}
  LS.del('pushToken');
  CODE = ''; LS.del('code'); ME = null; LS.del('me'); NAV = [{ s: 'acces', p: {} }]; render();
};

/* ---------- V2 : écran d'accès (gris neutre, rien du club n'est affiché) ---------- */
SCREENS.acces = () => {
  const msg = { lien: ['Lien déjà utilisé', 'Ce lien personnel sert déjà sur 2 téléphones. Demande ton propre lien à l\'organisateur.'], coupe: ['Accès coupé', 'Ton accès a été coupé par l\'organisateur. Les données ont été effacées de ce téléphone.'], code: ['Code refusé', 'Le code administrateur a changé ou n\'est pas le bon.'], bloque: ['Trop d\'essais', 'Le code administrateur est bloqué 15 minutes. Réessaie plus tard.'] }[ACCESS_MSG];
  let h = '<div class="main" style="padding-top:40px;gap:16px"><div style="display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center"><img src="icons/icon-192.png" alt="" style="width:84px;height:84px;border-radius:20px"><div class="cd" style="font-size:30px">Dans la Lucarne</div></div>';
  if (msg) h += '<div class="card" style="text-align:center;border:1px solid var(--line)"><b style="font-size:18px">' + msg[0] + '</b><p class="mu">' + msg[1] + '</p></div>';
  h += '<div class="card"><p class="lbl">Tu as reçu un lien ?</p><p class="mu">Ouvre simplement le lien reçu sur WhatsApp. Si l\'appli installée ne s\'ouvre pas avec ton accès (iPhone), copie le lien puis :</p><button type="button" class="btn" data-a="accPaste">Coller mon lien</button><div class="field"><label for="accL">ou colle-le ici</label><input id="accL" class="inp" autocomplete="off" placeholder="https://…#cle=…"></div><button type="button" class="btn2" data-a="accLink">Valider le lien</button></div>';
  h += '<div class="card"><p class="lbl">Organisateur</p><div class="field"><label for="accC">Code administrateur</label><div class="row"><input id="accC" class="inp" type="password" autocomplete="off" style="flex:1;color:#121315;background:#F1F1F2"><button type="button" class="btn2" data-a="accEye" style="flex:none;width:auto" aria-label="Afficher le code">👁</button></div></div><button type="button" class="btn2" data-a="accAdmin">Entrer</button></div>';
  h += '</div>';
  return { html: h, neutral: true };
};
function useLink(txt) {
  const m = /cle=([A-Za-z0-9]{64})/.exec(String(txt || ''));
  if (!m) return toast('Ce n\'est pas un lien d\'accès Dans la Lucarne.');
  wipeLocal(); CODE = m[1]; LS.set('code', CODE); ACCESS_MSG = ''; SYNC.first = false;
  NAV = [{ s: 'home', p: {} }]; render(); flush();
}
ACT.accPaste = async () => { try { useLink(await navigator.clipboard.readText()); } catch (e) { toast('Colle le lien dans la case en dessous.'); } };
ACT.accLink = () => useLink($('#accL').value);
ACT.accEye = () => { const i = $('#accC'); i.type = i.type === 'password' ? 'text' : 'password'; };
ACT.accAdmin = async () => {
  const c = $('#accC').value.trim(); if (!c) return toast('Tape le code administrateur.');
  try {
    const r = await api('ping', [c]);
    if (!r.moi || r.moi.role !== 'admin') return toast('Ce code n\'est pas un code administrateur.');
    CODE = c; LS.set('code', c); ME = r.moi; LS.set('me', ME); ACCESS_MSG = ''; SYNC.error = ''; SYNC.kind = ''; SYNC.first = false;
    NAV = [{ s: 'home', p: {} }]; render(); flush();
  } catch (e) { toast(e.acc === 'BLOQUE' ? 'Trop d\'essais : code bloqué 15 minutes.' : e.badCode ? 'Code refusé.' : e.message); }
};

/* ---------- V2 : « C'est mon fils » ---------- */
let KID = '';
SCREENS.welcome = () => {
  const R = roster(), kids = myKids();
  let h = '<div class="welcome-top"><div class="cd" style="font-size:30px">Bienvenue' + (ME && ME.nom ? ' ' + esc(ME.nom) : '') + ' !</div><p>' + (kids.length ? 'Touche la carte d\'un enfant pour l\'ajouter ou le retirer (2 au maximum).' : 'Touche la carte de ton enfant.') + '</p></div><div class="main">';
  h += '<div class="cards-grid">' + R.map(p => '<button type="button" data-a="kidPick" data-id="' + p.id + '" class="' + (KID === p.id ? 'kid-sel' : kids.includes(p.id) ? 'kid-on' : '') + '">' + cardCv(p.id, .29) + '</button>').join('') + '</div>';
  if (KID) {
    const has = kids.includes(KID);
    h += '<div class="card kid-panel"><b style="font-size:17px">' + esc(pname(KID)) + (has ? ' n\'est pas ton enfant ?' : ' est ton enfant ?') + '</b><button type="button" class="btn" data-a="kidOk">' + (has ? 'Ce n\'est pas mon fils' : 'C\'est mon fils') + '</button><p class="mu">L\'organisateur le voit et peut corriger si besoin.</p></div>';
  }
  if (kids.length) h += '<button type="button" class="btn2" data-a="home">Terminé</button>';
  if (!isStandalone()) h += installCard(false);
  h += '</div>';
  return { html: h };
};
ACT.kidPick = (el, d) => { KID = KID === d.id ? '' : d.id; render(); };
function setKids(list) {
  if (!ME || !ME.id) return toast('Accès en cours de vérification, réessaie dans un instant.');
  commit([put('Parents', { id: ME.id, enfants: list })]);
  ME.enfants = list; LS.set('me', ME);
  if (typeof syncPush === 'function') syncPush();
}
ACT.kidOk = () => {
  const k = myKids();
  if (k.includes(KID)) setKids(k.filter(x => x !== KID));
  else { if (k.length >= 2) return toast('2 enfants au maximum.'); setKids(k.concat(KID)); LS.set('kid', KID); }
  KID = ''; if (myKids().length) NAV = [{ s: 'home', p: {} }]; render();
};
ACT.kidAdd = () => { const k = myKids(), id = cur().p.pid; if (k.length >= 2 || k.includes(id)) return; setKids(k.concat(id)); LS.set('kid', id); toast(pname(id) + ' ajouté : c\'est ton fils'); render(); };
ACT.kidDel = async () => { const id = cur().p.pid; if (!await confirmBox('Ce n\'est pas ton fils ?', pname(id) + ' sera retiré de tes enfants.', 'Retirer')) { render(); return; } setKids(myKids().filter(x => x !== id)); render(); };

/* ---------- V2/V4 : accès parents & coachs (organisateur) ---------- */
SCREENS.parents = () => {
  const P = rows('Parents').sort((a, b) => String(a.nom).localeCompare(b.nom));
  const nCoach = P.filter(x => x.admin === 'coach').length;
  let h = topBar('Parents & Coachs', P.length + ' accès' + (nCoach ? ' · ' + nCoach + ' coach' + (nCoach > 1 ? 's' : '') : ''), { back: true });
  h += '<div class="main"><p class="mu">Chaque personne reçoit son propre lien (2 téléphones max). <b>Parent</b> : consultation + fiche de son enfant (photo, prénom, numéro, poste). <b>Coach</b> : gestion des matchs et de l\'effectif. <b>Admin</b> : contrôle total.</p>';
  /* V6.0 (D) : tableau de bord d'adoption des familles par joueur de la saison */
  const R = roster();
  if (R.length) {
    const linkedKids = new Set(), activeKids = new Set(), pushKids = new Set();
    const parByKid = {};
    P.filter(x => x.actif !== 'non' && x.admin !== 'coach').forEach(x => {
      (x.enfants || []).forEach(kid => {
        linkedKids.add(kid);
        (parByKid[kid] = parByKid[kid] || []).push(x);
        if (num(x.appareils) > 0) activeKids.add(kid);
        if (num(x.pushCount) > 0) pushKids.add(kid);
      });
    });
    const photoOk = R.filter(pl => !!pl.photo).length;
    h += '<div class="card" style="gap:9px"><div class="lbl-row"><p class="lbl" style="margin:0">📊 Adoption des familles</p><span class="mu" style="font-size:12px">' + R.length + ' joueurs</span></div>' +
      '<div class="ad-pills">' +
      '<span class="ad-pill' + (linkedKids.size === R.length ? ' ok' : ' warn') + '">🔗 ' + linkedKids.size + '/' + R.length + ' liés</span>' +
      '<span class="ad-pill' + (activeKids.size === R.length ? ' ok' : ' warn') + '">📱 ' + activeKids.size + '/' + R.length + ' connectés</span>' +
      '<span class="ad-pill' + (photoOk === R.length ? ' ok' : ' warn') + '">📸 ' + photoOk + '/' + R.length + ' photos</span>' +
      '<span class="ad-pill' + (pushKids.size === R.length ? ' ok' : ' warn') + '">🔔 ' + pushKids.size + '/' + R.length + ' alertes</span>' +
      '</div>';
    const S = curSeason() || {};
    R.forEach(pl => {
      const ps = parByKid[pl.id] || [];
      const hasLink = ps.some(x => x.lien);
      const hasDev = ps.some(x => num(x.appareils) > 0);
      const hasPush = ps.some(x => num(x.pushCount) > 0);
      const hasPhoto = !!pl.photo;
      const firstPar = ps[0] || null;
      const needPhoto = !hasPhoto;
      let waBtn = '';
      if (!firstPar) {
        waBtn = '<button type="button" class="chip" style="min-height:30px;font-size:11.5px" data-a="pAdd" data-name="Parent de ' + esc(pl.nom) + '">+ Lien</button>';
      } else if (!hasDev || needPhoto || !hasPush) {
        const todo = !hasDev ? 'd\'ouvrir ton lien personnel pour suivre les matchs' : needPhoto ? 'd\'ajouter une photo de ' + pl.nom + ' directement depuis sa fiche' : 'd\'activer les notifications dans Réglages';
        const txt = 'Salut ' + firstPar.nom + ' ! Petit rappel sympa sur Dans la Lucarne (' + [S.club, S.categorie].filter(Boolean).join(' ') + ') : n\'hésite pas à ' + todo + ' ⚽';
        waBtn = '<a class="chip" style="min-height:30px;font-size:11.5px;text-decoration:none;color:var(--win)" href="https://wa.me/?text=' + encodeURIComponent(txt) + '" target="_blank" rel="noopener">Relancer WA</a>';
      }
      h += '<div class="ad-row"><div class="ad-top"><b style="font-size:14.5px">' + esc(pl.nom) + (pl.numero ? ' <span class="mu" style="font-weight:600">#' + esc(pl.numero) + '</span>' : '') + '</b>' + waBtn + '</div>' +
        '<div class="ad-pills">' +
        '<span class="ad-pill' + (hasLink ? ' ok' : '') + '">' + (hasLink ? '✓ Lien' : '○ Lien') + '</span>' +
        '<span class="ad-pill' + (hasDev ? ' ok' : '') + '">' + (hasDev ? '✓ Connecté' : '○ Pas ouvert') + '</span>' +
        '<span class="ad-pill' + (hasPhoto ? ' ok' : ' warn') + '">' + (hasPhoto ? '✓ Photo' : '○ Photo') + '</span>' +
        '<span class="ad-pill' + (hasPush ? ' ok' : '') + '">' + (hasPush ? '✓ Notif' : '○ Notif') + '</span>' +
        '</div></div>';
    });
    h += '</div>';
  }
  P.forEach(x => {
    const kids = (x.enfants || []).map(pname).join(' et '), off = x.actif === 'non';
    const role = x.admin === 'oui' ? 'oui' : x.admin === 'coach' ? 'coach' : 'non';
    const badge = role === 'oui' ? ' <span class="badge" style="background:var(--c2);color:var(--on2)">Admin</span>' : role === 'coach' ? ' <span class="badge" style="background:var(--win);color:#08311A">Coach</span>' : '';
    const sub = role === 'coach' ? 'Accès Coach · matchs & effectif' : (kids ? 'Parent de <b style="color:var(--c2)">' + esc(kids) + '</b>' : 'Enfant pas encore choisi');
    const nDev = num(x.appareils), nPush = x.pushCount != null ? num(x.pushCount) : null;
    const stTxt = off
      ? '<span class="push-pill warn">Accès coupé</span>'
      : !x.lien
        ? '<span class="push-pill off">Pas de lien</span>'
        : nDev > 0
          ? '<span class="push-pill on">✅ ' + nDev + '/2 tél.</span>'
          : '<span class="push-pill off">⏳ Pas ouvert</span>';
    const pushPill = (!off && nDev > 0 && nPush != null)
      ? (nPush > 0
        ? ' · <span style="color:var(--win);font-weight:700">🔔 ' + (nPush > 1 ? nPush + ' alertes actives' : 'Alertes actives') + '</span>'
        : ' · <span class="mu">🔕 Alertes off</span>')
      : '';
    h += '<div class="card par' + (off ? ' off' : '') + '"><div class="lbl-row" style="align-items:flex-start;gap:8px"><div style="min-width:0"><b style="font-size:17px">' + esc(x.nom) + '</b>' + badge + '<p class="mu">' + sub + pushPill + '</p></div><div style="flex:none">' + stTxt + '</div></div>' +
      (off ? '<button type="button" class="btn2" data-a="pAcc" data-id="' + x.id + '" data-k="retablir">Rétablir (nouveau lien)</button>' :
        '<div class="row"><button type="button" class="btn wa" data-a="pSend" data-id="' + x.id + '">' + (x.lien ? 'Renvoyer son lien' : 'Envoyer son lien') + '</button><button type="button" class="btn2 danger" data-a="pAcc" data-id="' + x.id + '" data-k="couper" style="flex:none;width:auto">Couper</button></div>') +
      '<div class="row" style="flex-wrap:wrap">' +
      '<button type="button" class="chip' + (role === 'non' ? ' on' : '') + '" data-a="pRole" data-id="' + x.id + '" data-r="non">Parent</button>' +
      '<button type="button" class="chip' + (role === 'coach' ? ' on' : '') + '" data-a="pRole" data-id="' + x.id + '" data-r="coach">Coach</button>' +
      '<button type="button" class="chip' + (role === 'oui' ? ' on' : '') + '" data-a="pRole" data-id="' + x.id + '" data-r="oui">Admin</button>' +
      (role !== 'coach' ? '<button type="button" class="chip" data-a="pKids" data-id="' + x.id + '">Enfants</button>' : '') +
      '<button type="button" class="chip" data-a="pAcc" data-id="' + x.id + '" data-k="nouveau">Nouveau lien</button>' +
      '<button type="button" class="chip" data-a="pDel" data-id="' + x.id + '">' + ICON.trash + '</button></div></div>';
  });
  h += '<button type="button" class="btn2 dash" data-a="pAdd">' + ICON.plus + 'Ajouter un parent ou un coach</button></div>';
  return { html: h };
};
ACT.pAdd = (el, d) => {
  const preN = (d && d.name) ? d.name : '';
  openSheet('<h2>Nouvel accès</h2><div class="field"><label for="paN">Prénom</label><input id="paN" class="inp" value="' + esc(preN) + '" autocomplete="off"></div>' +
    '<div class="field"><label for="paR">Rôle</label><select id="paR" class="inp"><option value="non">Parent (consultation)</option><option value="coach">Coach (matchs & effectif)</option><option value="oui">Administrateur (accès total)</option></select></div>' +
    '<div class="row"><button type="button" class="btn2" data-a="sheetClose">Annuler</button><button type="button" class="btn" id="paOk">Ajouter</button></div>');
  $('#paN').focus();
  $('#paOk').onclick = () => {
    const n = $('#paN').value.trim(), r = ($('#paR') || {}).value || 'non';
    if (!n) return toast('Indique le prénom.');
    commit([put('Parents', { id: uid('PA'), nom: n, actif: 'oui', admin: r, enfants: [], creeLe: nowIso() })]);
    closeSheet(); toast(n + ' ajouté : envoie-lui son lien');
  };
};
async function parentApi(id, action) {
  if (OUTBOX.length) { await flush(); if (OUTBOX.length) await new Promise(r => setTimeout(r, 1500)); }
  return api('acces', [CODE, id, action]);
}
const appUrl = () => location.origin + location.pathname.replace(/index\.html$/, '');
ACT.pSend = async (el, d) => {
  const x = DB.Parents[d.id]; if (!x) return;
  openSheet('<h2>Lien de ' + esc(x.nom) + '</h2><div class="card" style="align-items:center"><div class="spin"></div><p class="mu">Préparation du lien…</p></div>');
  let r; try { r = await parentApi(x.id, 'lien'); } catch (e) { closeSheet(); return toast(e.message); }
  const S = curSeason() || {};
  const isC = x.admin === 'coach';
  const msg = 'Salut ' + x.nom + ' ! Voici ton accès' + (isC ? ' *Coach*' : '') + ' à *Dans la Lucarne*, l\'appli des matchs de l\'équipe ' + (S.club || '') + ' ' + (S.categorie || '') + '.' +
    (isC ? '\nTu pourras gérer les rencontres, les matchs en direct, les compositions et l\'effectif, et consulter toutes les statistiques.' : '') +
    '\nOuvre ce lien sur ton téléphone, puis appuie sur « Installer » :\n' + appUrl() + '#cle=' + r.jeton + '\n\nCe lien est personnel (il ne marche que sur 2 téléphones), ne le transfère pas.';
  openSheet('<h2>Lien de ' + esc(x.nom) + '</h2><div class="wa-msg">' + esc(msg).replace(/\n/g, '<br>') + '</div><a class="btn wa" href="https://wa.me/?text=' + encodeURIComponent(msg) + '" target="_blank" rel="noopener">Envoyer sur WhatsApp</a><button type="button" class="btn2" id="paCopy">Copier le message</button><button type="button" class="btn2" data-a="sheetClose">Fermer</button>');
  $('#paCopy').onclick = async () => { try { await navigator.clipboard.writeText(msg); toast('Message copié'); } catch (e) { toast('Copie impossible'); } };
};
ACT.pAcc = async (el, d) => {
  const x = DB.Parents[d.id]; if (!x) return;
  const txt = { couper: ['Couper l\'accès de ' + x.nom + ' ?', 'Son lien ne marchera plus et ses téléphones effaceront les données de l\'appli.', 'Couper l\'accès'], nouveau: ['Nouveau lien pour ' + x.nom + ' ?', 'L\'ancien lien ne marchera plus (téléphone perdu, lien transféré…). Il faudra lui envoyer le nouveau.', 'Nouveau lien'], retablir: ['Rétablir ' + x.nom + ' ?', 'Un nouveau lien sera créé : envoie-le-lui ensuite.', 'Rétablir'] }[d.k];
  if (!await confirmBox(txt[0], txt[1], txt[2], d.k === 'couper')) { render(); return; }
  try { await parentApi(x.id, d.k); toast(d.k === 'couper' ? 'Accès coupé' : 'Nouveau lien prêt : envoie-le'); flush(); } catch (e) { toast(e.message); }
};
ACT.pRole = async (el, d) => {
  const x = DB.Parents[d.id]; if (!x) return;
  const next = d.r === 'oui' ? 'oui' : d.r === 'coach' ? 'coach' : 'non';
  const curR = x.admin === 'oui' ? 'oui' : x.admin === 'coach' ? 'coach' : 'non';
  if (next === curR) return;
  if (next === 'oui' && !await confirmBox(x.nom + ' administrateur ?', x.nom + ' pourra tout modifier comme toi (rencontres, buts, effectif, club, saisons, accès).', 'Oui, administrateur')) { render(); return; }
  if (next === 'coach' && !await confirmBox(x.nom + ' en accès Coach ?', x.nom + ' pourra gérer les rencontres, matchs, compos et l\'effectif, sans toucher aux réglages du club ni des saisons.', 'Oui, passer en Coach')) { render(); return; }
  commit([put('Parents', { id: x.id, admin: next })]); render();
};
ACT.pAdm = (el, d) => ACT.pRole(el, { id: d.id, r: (DB.Parents[d.id] || {}).admin === 'oui' ? 'non' : 'oui' });
ACT.pDel = async (el, d) => {
  const x = DB.Parents[d.id]; if (!x) return;
  if (!await confirmBox('Supprimer ' + x.nom + ' ?', 'Son accès est coupé définitivement.', 'Supprimer', true)) { render(); return; }
  try { await parentApi(x.id, 'couper'); } catch (e) {}
  commit([del('Parents', x.id)]); render();
};
ACT.pKids = (el, d) => {
  const x = DB.Parents[d.id]; if (!x) return; const sel = new Set(x.enfants || []);
  openSheet('<h2>Enfants de ' + esc(x.nom) + '</h2><div style="display:flex;flex-direction:column;gap:6px">' + roster().map(p => '<label class="row" style="min-height:44px;font-weight:600"><input type="checkbox" value="' + p.id + '"' + (sel.has(p.id) ? ' checked' : '') + ' style="width:22px;height:22px;accent-color:var(--c2)">' + esc(p.nom) + '</label>').join('') + '</div><div class="row"><button type="button" class="btn2" data-a="sheetClose">Annuler</button><button type="button" class="btn" id="pkOk">Enregistrer</button></div>');
  $('#pkOk').onclick = () => { const l = $$('#sheet input:checked').map(i => i.value).slice(0, 2); commit([put('Parents', { id: x.id, enfants: l })]); closeSheet(); };
};

/* ---------- V2 : photos proposées par les parents ---------- */
SCREENS.props = () => {
  const L = rows('Propositions').filter(x => x.statut === 'attente').sort((a, b) => String(a.creeLe).localeCompare(b.creeLe));
  let h = topBar('Photos proposées', L.length ? L.length + ' à valider' : 'Rien à valider', { back: true }) + '<div class="main">';
  if (!L.length) h += '<div class="empty">Aucune photo en attente.</div>';
  L.forEach(x => {
    h += '<div class="card"><p class="mu">Par ' + esc((DB.Parents[x.parent] || {}).nom || 'un parent') + ' pour <b style="color:var(--c2)">' + esc(pname(x.joueur)) + '</b> · ' + esc(fdate(String(x.creeLe).slice(0, 10))) + '</p><div class="row" style="justify-content:center;align-items:flex-end;gap:14px"><div style="display:flex;flex-direction:column;align-items:center;gap:6px"><span class="mu">Actuelle</span>' + cardCv(x.joueur, .3) + '</div><div style="display:flex;flex-direction:column;align-items:center;gap:6px"><span style="color:var(--c2);font-weight:700;font-size:12px">PROPOSÉE</span><canvas class="prop-cv" data-id="' + x.id + '" style="width:' + Math.round(PFT_CARDS.W * .36) + 'px;height:' + Math.round(PFT_CARDS.H * .36) + 'px"></canvas></div></div>' +
      '<div class="row"><button type="button" class="btn" style="background:var(--win);color:#08311A" data-a="propOk" data-id="' + x.id + '">Accepter</button><button type="button" class="btn2 danger" data-a="propNo" data-id="' + x.id + '">Refuser</button></div></div>';
  });
  h += '</div>';
  return { html: h, after: paintProps };
};
function paintProps() {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  $$('canvas.prop-cv').forEach(cv => {
    const x = DB.Propositions[cv.dataset.id]; if (!x) return;
    const d = cardData(x.joueur, false), im = imgEl(x.image); d.photoImg = im; d.cadre = x.cadre;
    try { PFT_CARDS.drawCard(cv, d, .36 * dpr); } catch (e) {}
  });
}
ACT.propOk = (el, d) => {
  const x = DB.Propositions[d.id]; if (!x) return; const p = player(x.joueur);
  const ops = [put('Joueurs', { id: x.joueur, photo: x.image, photoCadre: x.cadre }), put('Propositions', { id: x.id, statut: 'acceptee' })];
  if (p && p.photo && p.photo !== x.image) ops.push(del('Images', p.photo));
  commit(ops); toast('Photo acceptée'); render();
};
ACT.propNo = (el, d) => { const x = DB.Propositions[d.id]; if (!x) return; commit([put('Propositions', { id: x.id, statut: 'refusee' }), del('Images', x.image)]); toast('Photo refusée'); render(); };

/* consultation : les boutons de modification sont cachés (et bloqués) chez les parents */
(function roStyle() {
  const hide = Object.keys(ACT).filter(k => !RO_OK.has(k) && k !== 'lEdit').map(k => '.ro [data-a="' + k + '"]');
  hide.push('.ro [data-s="setup"]', '.ro [data-s="endSeason"]', '.ro [data-s="compo"]', '.ro [data-s="new"]', '.ro [data-s="parents"]', '.ro [data-s="props"]', '.ro [data-s="themes"]');
  const st = document.createElement('style');
  st.textContent = hide.join(',') + '{display:none!important}.ro [data-a="lEdit"]{pointer-events:none}';
  document.head.appendChild(st);
})();

ACT.changeCode = () => {
  openSheet('<h2>Code d\'accès</h2><p class="mu">Le code choisi dans le script Google (CODE_ACCES).</p><div class="field"><label for="ccC">Code</label><input id="ccC" class="inp" inputmode="numeric" value="' + esc(CODE) + '"></div><div class="row"><button type="button" class="btn2" data-a="sheetClose">Annuler</button><button type="button" class="btn" id="ccOk">Enregistrer</button></div>');
  $('#ccOk').onclick = async () => { const c = $('#ccC').value.trim(); try { await api('ping', [c]); CODE = c; LS.set('code', c); SYNC.error = ''; closeSheet(); flush(); toast('Code enregistré'); } catch (e) { toast(e.badCode ? 'Code refusé.' : e.message); } };
};

/* ---------- installation sur le téléphone ---------- */
let INSTALL_EVT = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL_EVT = e; refresh(); });
window.addEventListener('appinstalled', () => { INSTALL_EVT = null; LS.set('installed', 1); toast('Dans la Lucarne est installée sur le téléphone'); refresh(); });
const isStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function installCard(neutral) {
  return '<div class="install"' + (neutral ? '' : ' style="background:var(--c2);color:var(--on2)"') + '><img src="icons/icon-192.png" alt="" style="width:48px;height:48px;border-radius:12px"><div style="flex:1"><b>Installer l\'appli</b><div style="font-size:13px">Une icône sur l\'écran d\'accueil, en plein écran.</div></div><button type="button" data-a="install"' + (neutral ? '' : ' style="background:var(--on2);color:var(--c2)"') + '>Installer</button></div>';
}
ACT.install = async () => {
  if (INSTALL_EVT) { INSTALL_EVT.prompt(); try { await INSTALL_EVT.userChoice; } catch (e) {} INSTALL_EVT = null; refresh(); return; }
  const ios = isIOS();
  openSheet('<h2>Installer Dans la Lucarne</h2>' + (ios ?
    '<ol style="margin:0;padding-left:20px;line-height:1.7;font-size:16px"><li>Ouvre cette page dans <b>Safari</b>.</li><li>Touche le bouton <b>Partager</b> (carré avec une flèche vers le haut).</li><li>Choisis <b>« Sur l\'écran d\'accueil »</b>, puis <b>Ajouter</b>.</li></ol>' :
    '<ol style="margin:0;padding-left:20px;line-height:1.7;font-size:16px"><li>Ouvre cette page dans <b>Chrome</b>.</li><li>Touche le menu <b>⋮</b> en haut à droite.</li><li>Choisis <b>« Installer l\'application »</b> (ou « Ajouter à l\'écran d\'accueil »).</li></ol>') +
    '<button type="button" class="btn" data-a="sheetClose">J\'ai compris</button>');
};

/* ---------- configuration du club (premier lancement, ou changement de club) ---------- */
let SET = null;
SCREENS.setup = p => {
  const edit = !!p.edit && !!curSeason();
  const needCode = !edit && API_URL && !CODE;
  let h = '<div class="main" style="padding-top:calc(24px + var(--safe-t))">';
  h += '<div><p class="lbl">' + (edit ? 'Réglages' : 'Bienvenue dans Dans la Lucarne') + '</p><h1 class="cd" style="font-size:30px;margin:2px 0">' + (needCode ? 'Connexion' : edit ? 'Modifier le club' : 'Configurer le club') + '</h1><p class="mu">' + (edit ? 'Les changements s\'appliquent à la saison en cours.' : 'Modifiable plus tard dans Réglages (changement de club).') + '</p></div>';
  if (!isStandalone() && !edit) h += installCard(true);
  if (needCode) {
    h += '<div class="field"><label for="suCode">Code d\'accès</label><input id="suCode" class="inp" inputmode="numeric" autocomplete="off" placeholder="Code choisi dans le script Google"></div><button type="button" class="btn" data-a="suConnect">Continuer</button>';
    h += '<p class="mu">Le code se trouve en haut du script Google (ligne CODE_ACCES). Astuce : en l\'écrivant aussi dans config.js (ligne code), plus personne n\'aura à le saisir.</p></div>';
    return { html: h, neutral: true };
  }
  /* premier lancement : on regarde d'abord si le club est déjà configuré dans le Google Sheet */
  if (!edit && API_URL && CODE && !SYNC.first) {
    h += '<div class="card" style="align-items:center;text-align:center;padding:28px 16px"><div class="spin"></div><div style="font-weight:700">Connexion au Google Sheet…</div><p class="mu">Si le club est déjà configuré, l\'appli s\'ouvre directement.</p></div></div>';
    return { html: h, neutral: true };
  }
  if (!edit && SYNC.error && !curSeason()) h += '<div class="card" style="border:1px solid #5A2A2A"><b>Google Sheet injoignable</b><p class="mu">' + esc(SYNC.error) + ' Tu peux configurer quand même : tout sera envoyé dès que possible.</p></div>';
  if (!SET || SET.edit !== edit) SET = setupDraft(edit);
  const F = SET;
  h += '<div class="card"><div class="upl"><div class="pv">' + (F.logo ? '<img src="' + F.logo + '" alt="Logo du club">' : '<span class="mu" style="font-size:12px">Logo</span>') + '</div><div style="flex:1;display:flex;flex-direction:column;gap:6px"><p class="lbl">Logo du club</p><p class="mu">' + (F.logo ? 'Fond retiré automatiquement' : 'Une image du logo (PNG ou JPG)') + '</p><button type="button" class="btn2" style="min-height:40px" data-a="suLogo">' + (F.logo ? 'Changer le logo' : 'Importer le logo') + '</button></div></div></div>';
  h += '<div class="card"><div class="upl"><div class="pv">' + (F.maillot ? '<img src="' + F.maillot + '" alt="Maillot" style="object-fit:cover">' : '<span class="mu" style="font-size:12px">Maillot</span>') + '</div><div style="flex:1;display:flex;flex-direction:column;gap:6px"><p class="lbl">Photo du maillot <span style="text-transform:none;letter-spacing:0">(facultatif)</span></p><p class="mu">Pour proposer les couleurs portées par l\'équipe.</p><button type="button" class="btn2" style="min-height:40px" data-a="suJersey">' + (F.maillot ? 'Changer la photo' : 'Ajouter une photo') + '</button></div></div></div>';
  h += '<p class="lbl">Couleurs de l\'appli</p>';
  const opts = [];
  if (F.maillotCols) opts.push(['maillot', 'Couleurs du maillot', F.maillotCols]);
  if (F.logoCols) opts.push(['logo', 'Couleurs du logo', F.logoCols]);
  opts.push(['manuel', 'Mes couleurs', [F.c1m, F.c2m]]);
  opts.forEach(o => {
    const on = F.choice === o[0];
    h += '<button type="button" class="opt' + (on ? ' on' : '') + '" data-a="suChoice" data-k="' + o[0] + '"><span class="radio"></span><div style="flex:1;min-width:0"><div class="row" style="gap:8px"><span class="sw" style="background:' + o[2][0] + '"></span><span class="sw" style="background:' + o[2][1] + '"></span><span style="font-weight:700;flex:1">' + o[1] + '</span></div>' +
      '<div class="pbar" style="background:' + o[2][0] + ';color:' + onColor(o[2][0]) + '">' + (F.logo ? '<img src="' + F.logo + '" alt="">' : '') + '<b>' + esc(F.club || 'Mon club') + '</b><span style="background:' + o[2][1] + ';color:' + onColor(o[2][1]) + '">Nouveau match</span></div></div></button>';
  });
  if (F.choice === 'manuel') h += '<div class="row"><label class="row flab"><input type="color" id="suC1" value="' + F.c1m + '">Principale</label><label class="row flab"><input type="color" id="suC2" value="' + F.c2m + '">Secondaire</label><button type="button" class="chip" data-a="suSwap">Inverser</button></div>';
  h += '<div class="row"><div class="field" style="flex:2"><label for="suClub">Nom du club</label><input id="suClub" class="inp" value="' + esc(F.club) + '" placeholder="ex. US Ferrières"></div><div class="field" style="flex:1"><label for="suAbr">Abréviation</label><input id="suAbr" class="inp" maxlength="5" value="' + esc(F.abrev) + '" placeholder="USDF" style="text-transform:uppercase"></div></div>';
  h += '<div class="row"><div class="field" style="flex:1"><label for="suCat">Catégorie</label><input id="suCat" class="inp" value="' + esc(F.categorie) + '" placeholder="U11"></div><div class="field" style="flex:1"><label for="suLib">Saison</label><input id="suLib" class="inp" value="' + esc(F.libelle) + '"></div></div>';
  if (!edit) {
    h += '<p class="lbl">Joueur suivi</p><div class="row"><div class="field" style="flex:2"><label for="suJ">Prénom</label><input id="suJ" class="inp" value="' + esc(F.joueur) + '" placeholder="Paul"></div><div class="field" style="flex:1"><label for="suNum">Numéro</label><input id="suNum" class="inp" inputmode="numeric" value="' + esc(F.numero) + '"></div></div>' +
      '<div class="field"><label for="suPoste">Poste</label><select id="suPoste" class="inp">' + Object.keys(POSTES).map(k => '<option value="' + k + '"' + (F.poste === k ? ' selected' : '') + '>' + POSTES[k] + '</option>').join('') + '</select></div>';
  }
  h += '<button type="button" class="btn" data-a="suSave">' + (edit ? 'Enregistrer' : 'Ouvrir l\'appli') + '</button>';
  if (edit) h += '<button type="button" class="btn2" data-a="suCancel">Annuler</button>';
  h += '</div>';
  return { html: h, neutral: true };
};
function seasonLabel(d) { d = d || new Date(); const y = d.getFullYear(), m = d.getMonth() + 1; const a = m >= 7 ? y : y - 1; return a + '-' + (a + 1); }
function setupDraft(edit) {
  const S = edit ? curSeason() : null, me = edit ? player(suiviId()) || {} : {};
  return {
    edit, logo: S ? imgData(S.logo) : '', logoChanged: false, logoCols: null, maillot: '', maillotCols: null,
    choice: 'manuel', c1m: (S && S.couleur1) || '#2A4B71', c2m: (S && S.couleur2) || '#E5D52B',
    club: S ? S.club : '', abrev: S ? S.abrev : '', categorie: S ? S.categorie : '', libelle: S ? S.libelle : seasonLabel(),
    joueur: me.nom || '', numero: me.numero || '', poste: me.poste || 'ATT'
  };
}
function readSetup() {
  const v = id => { const e = $('#' + id); return e ? e.value.trim() : null; };
  const F = SET, map = { suClub: 'club', suAbr: 'abrev', suCat: 'categorie', suLib: 'libelle', suJ: 'joueur', suNum: 'numero', suPoste: 'poste', suC1: 'c1m', suC2: 'c2m' };
  Object.keys(map).forEach(k => { const x = v(k); if (x !== null) F[map[k]] = x; });
  F.abrev = String(F.abrev || '').toUpperCase();
}
ACT.suConnect = async () => {
  const c = $('#suCode').value.trim(); if (!c) return toast('Indique le code.');
  try {
    await api('ping', [c]);
    CODE = c; LS.set('code', c);
    toast('Connexion réussie');
    await flush();
    if (curSeason()) { SET = null; NAV = [{ s: 'home', p: {} }]; toast('Données récupérées depuis le Google Sheet'); }
    render();
  } catch (e) { toast(e.badCode ? 'Code refusé : vérifie CODE_ACCES dans le script.' : e.message); }
};
ACT.suChoice = (el, d) => { readSetup(); SET.choice = d.k; render(); };
ACT.suSwap = () => { readSetup(); const t = SET.c1m; SET.c1m = SET.c2m; SET.c2m = t; render(); };
ACT.suLogo = async () => {
  readSetup(); const f = await pickFile(); if (!f) return;
  try {
    const raw = await readFile(f), im = await loadImage(raw);
    SET.logo = cutoutLogo(im); SET.logoChanged = true;
    SET.logoCols = pickColors(await loadImage(SET.logo), false);
    if (!SET.maillotCols) { SET.choice = 'logo'; }
    render();
  } catch (e) { console.error(e); toast('Impossible de lire ce logo.'); }
};
ACT.suJersey = async () => {
  readSetup(); const f = await pickFile(); if (!f) return;
  try {
    const d = await shrinkPhoto(await readFile(f), 600);
    SET.maillot = d; SET.maillotCols = pickColors(await loadImage(d), true); SET.choice = 'maillot'; render();
  } catch (e) { toast('Impossible de lire cette photo.'); }
};
ACT.suCancel = () => { SET = null; back(); };
ACT.suSave = () => {
  readSetup(); const F = SET;
  if (!F.club) return toast('Indique le nom du club.');
  if (!F.edit && !F.joueur) return toast('Indique le prénom du joueur suivi.');
  const cols = F.choice === 'maillot' && F.maillotCols ? F.maillotCols : F.choice === 'logo' && F.logoCols ? F.logoCols : [F.c1m, F.c2m];
  const ops = [];
  const S = curSeason();
  const s = { id: S ? S.id : uid('S'), club: F.club, abrev: F.abrev || initials(F.club), categorie: F.categorie, libelle: F.libelle || seasonLabel(), couleur1: cols[0], couleur2: cols[1] };
  if (!S) { s.statut = 'en_cours'; s.debut = todayIso(); s.effectif = []; }
  if (F.logoChanged && F.logo) { const lid = uid('IMG'); ops.push({ op: 'img', id: lid, data: F.logo, type: 'logo' }); s.logo = lid; }
  if (!F.edit) {
    let pid = suiviId(); if (!pid || !player(pid)) pid = uid('J');
    ops.push(put('Joueurs', { id: pid, nom: F.joueur, numero: F.numero, poste: F.poste, actif: true, creeLe: nowIso() }));
    const eff = (S && S.effectif) || []; s.effectif = eff.includes(pid) ? eff : [pid].concat(eff);
    ops.push(put('Reglages', { id: 'suivi', valeur: pid }));
  }
  ops.push(put('Saisons', s));
  ops.push(put('Reglages', { id: 'saison', valeur: s.id }));
  commit(ops);
  SET = null;
  NAV = [{ s: F.edit ? 'settings' : 'home', p: {} }]; render();
};

/* détourage du logo : retire le fond uni (blanc ou autre) relié aux bords, puis recadre */
function cutoutLogo(im) {
  const max = 600, k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
  const w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.drawImage(im, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), a = d.data;
  const corners = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].map(([i, j]) => (j * w + i) * 4);
  const opaqueCorners = corners.filter(i => a[i + 3] > 200);
  if (opaqueCorners.length >= 3) {
    const bg = [0, 1, 2].map(ch => opaqueCorners.reduce((s, i) => s + a[i + ch], 0) / opaqueCorners.length);
    const dist = i => Math.hypot(a[i] - bg[0], a[i + 1] - bg[1], a[i + 2] - bg[2]);
    const seen = new Uint8Array(w * h), stack = [];
    for (let i = 0; i < w; i++) { stack.push(i, (h - 1) * w + i); }
    for (let j = 0; j < h; j++) { stack.push(j * w, j * w + w - 1); }
    while (stack.length) {
      const p = stack.pop(); if (seen[p]) continue; seen[p] = 1;
      const i = p * 4; if (dist(i) > 48) continue;
      a[i + 3] = 0;
      const px = p % w, py = (p - px) / w;
      if (px > 0) stack.push(p - 1); if (px < w - 1) stack.push(p + 1); if (py > 0) stack.push(p - w); if (py < h - 1) stack.push(p + w);
    }
    /* adoucit le bord : pixels opaques voisins du fond retiré et proches de sa couleur */
    for (let p = 0; p < w * h; p++) {
      const i = p * 4; if (!a[i + 3]) continue;
      const px = p % w, py = (p - px) / w;
      const nb = (px > 0 && !a[i - 1]) || (px < w - 1 && !a[i + 7]) || (py > 0 && !a[i - w * 4 + 3]) || (py < h - 1 && !a[i + w * 4 + 3]);
      if (nb) a[i + 3] = Math.min(255, Math.round(255 * Math.min(1, dist(i) / 120)));
    }
    x.putImageData(d, 0, 0);
  }
  /* recadrage sur la partie visible */
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (a[(j * w + i) * 4 + 3] > 24) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
  if (x1 < 0) return c.toDataURL('image/png');
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, side = Math.max(cw, ch);
  const o = document.createElement('canvas'); const out = Math.min(512, side); o.width = o.height = out;
  const sc = out / side;
  o.getContext('2d').drawImage(c, x0, y0, cw, ch, (out - cw * sc) / 2, (out - ch * sc) / 2, cw * sc, ch * sc);
  return o.toDataURL('image/png');
}
/* deux couleurs dominantes (la plus foncée devient la principale) */
function pickColors(im, photo) {
  const n = 72, c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d');
  if (photo) { const iw = im.naturalWidth, ih = im.naturalHeight; x.drawImage(im, iw * .15, ih * .12, iw * .7, ih * .76, 0, 0, n, n); }
  else x.drawImage(im, 0, 0, n, n);
  const a = x.getImageData(0, 0, n, n).data, bins = {};
  for (let i = 0; i < a.length; i += 4) {
    if (a[i + 3] < 200) continue;
    const r = a[i], g = a[i + 1], b = a[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (mn > 222) continue;                       // blanc
    if (photo && (mx < 30 || (mx - mn) / mx < .3)) continue; // gris, peau, ombres : on ne garde que les couleurs franches
    const k = (r >> 5) + ',' + (g >> 5) + ',' + (b >> 5);
    const o = bins[k] || (bins[k] = { n: 0, r: 0, g: 0, b: 0 });
    o.n++; o.r += r; o.g += g; o.b += b;
  }
  const list = Object.values(bins).map(o => { const c = [o.r / o.n, o.g / o.n, o.b / o.n], mx = Math.max(...c), sat = mx ? (mx - Math.min(...c)) / mx : 0; return { n: photo ? o.n * (.4 + sat) : o.n, c }; }).sort((p, q) => q.n - p.n);
  if (!list.length) return ['#2A4B71', '#E5D52B'];
  const first = list[0].c;
  const second = (list.find(o => Math.hypot(o.c[0] - first[0], o.c[1] - first[1], o.c[2] - first[2]) > 110) || { c: [229, 213, 43] }).c;
  /* une couleur de photo est souvent un peu terne : on la ravive légèrement */
  const boost = col => { if (!photo) return col; const m = Math.max(...col); const k = m > 0 ? Math.min(1.12, 235 / m) : 1; return col.map(v => v * k); };
  let h1 = rgb2hex(...boost(first)), h2 = rgb2hex(...boost(second));
  if (lum(h1) > lum(h2)) { const t = h1; h1 = h2; h2 = t; }
  return [h1, h2];
}

/* ---------- fin de saison ---------- */
SCREENS.endSeason = p => {
  const S = curSeason(), t = stats(S.id), me = stats(S.id, suiviId()), bt = bestTournament(S.id), lg = imgData(S.logo);
  const R = roster(), keep = p.keep || (p.keep = R.map(x => x.id));
  const next = p.lib || (p.lib = nextLabel(S.libelle)), cat = p.cat != null ? p.cat : (p.cat = nextCat(S.categorie));
  let h = topBar('Fin de saison', 'Archiver ' + S.libelle, { back: true });
  h += '<div class="main"><div class="card"><p class="lbl">1 · Bilan archivé</p><div class="row">' + (lg ? '<img src="' + lg + '" alt="" style="width:40px;height:40px;object-fit:contain">' : '') + '<div style="flex:1"><div class="cd" style="font-size:18px">' + esc(S.club + (S.categorie ? ' · ' + S.categorie : '')) + '</div><p class="mu">Logo et couleurs gardés avec la saison</p></div></div>' +
    '<div class="tiles t3" style="grid-template-columns:repeat(2,minmax(0,1fr))">' + tl(t.mj + ' matchs', vnd(t.v, t.n, t.d, ' · ')) + tl(t.bp + ' – ' + t.bc, 'buts pour – contre') + tl(esc(pname(suiviId())) + ' ' + me.b + ' B · ' + me.pd + ' PD', 'joueur suivi', 'color:var(--c2);font-size:18px') + tl(bt ? esc(seasonTourneyTxt(bt.r)) : '—', bt ? esc(bt.e.titre) : 'aucun tournoi', 'font-size:20px') + '</div></div>';
  h += '<div class="card"><p class="lbl">2 · Nouvelle saison</p><div class="row"><div class="field" style="flex:1"><label for="esL">Saison</label><input id="esL" class="inp" value="' + esc(next) + '"></div><div class="field" style="flex:1"><label for="esC">Catégorie</label><input id="esC" class="inp" value="' + esc(cat) + '"></div></div>' +
    '<div class="lbl-row"><span style="font-weight:700">Reconduire l\'effectif</span><span class="mu">' + keep.length + ' sur ' + R.length + '</span></div><div class="chips">' +
    R.map(x => { const on = keep.includes(x.id); return '<button type="button" class="pchip' + (on ? '' : ' off') + '" data-a="esKeep" data-id="' + x.id + '"' + (x.id === suiviId() ? ' disabled' : '') + '><span class="tok' + (x.id === suiviId() ? ' me' : '') + '">' + (on ? '✓' : '–') + '</span>' + esc(x.nom) + '</button>'; }).join('') + '</div>' +
    '<label class="row" style="font-weight:600"><input type="checkbox" id="esClub" ' + (p.club ? 'checked' : '') + ' style="width:22px;height:22px;accent-color:var(--c2)">Changer de club pour la nouvelle saison</label><p class="mu">Les nouveaux joueurs s\'ajoutent ensuite dans Effectif.</p></div>';
  h += '<button type="button" class="btn" data-a="esGo">Archiver et démarrer ' + esc(next) + '</button></div>';
  return { html: h };
};
function nextLabel(l) { const m = /^(\d{4})\D+(\d{4})$/.exec(String(l || '')); return m ? (+m[1] + 1) + '-' + (+m[2] + 1) : seasonLabel(new Date(Date.now() + 200 * 864e5)); }
function nextCat(c) { const m = /^U(\d+)$/i.exec(String(c || '').trim()); return m ? 'U' + (+m[1] + 1) : (c || ''); }
function readEs() { const p = cur().p; p.lib = $('#esL').value.trim(); p.cat = $('#esC').value.trim(); p.club = $('#esClub').checked; }
ACT.esKeep = (el, d) => { readEs(); const p = cur().p; p.keep = p.keep.includes(d.id) ? p.keep.filter(x => x !== d.id) : p.keep.concat(d.id); render(); };
ACT.esGo = async () => {
  readEs(); const p = cur().p, S = curSeason();
  if (!p.lib) return toast('Indique la nouvelle saison.');
  if (!await confirmBox('Archiver ' + S.libelle + ' ?', 'La saison passe dans le Palmarès et ' + p.lib + ' démarre avec ' + p.keep.length + ' joueurs.', 'Archiver')) { render(); return; }
  const t = stats(S.id), me = stats(S.id, suiviId()), bt = bestTournament(S.id);
  const ns = { id: uid('S'), libelle: p.lib, club: S.club, abrev: S.abrev, categorie: p.cat, couleur1: S.couleur1, couleur2: S.couleur2, logo: S.logo, statut: 'en_cours', debut: todayIso(), effectif: p.keep.includes(suiviId()) ? p.keep : [suiviId()].concat(p.keep) };
  commit([
    put('Saisons', { id: S.id, statut: 'archivee', fin: todayIso(), bilan: { mj: t.mj, v: t.v, n: t.n, d: t.d, bp: t.bp, bc: t.bc, suivi: { mj: me.mj, b: me.b, pd: me.pd }, tournoi: bt ? seasonTourneyTxt(bt.r) + ' · ' + bt.e.titre : '' } }),
    put('Saisons', ns), put('Reglages', { id: 'saison', valeur: ns.id })
  ]);
  if (p.club) { NAV = [{ s: 'setup', p: { edit: 1 } }]; SET = null; render(); toast('Saison archivée : configure le nouveau club'); }
  else { NAV = [{ s: 'palmares', p: {} }]; render(); toast('Saison archivée'); }
};

/* ---------- comptes rendus (image + texte à partager) : v1.2 ---------- */
const APP_ICON = new Image(); APP_ICON.onload = () => paintRecaps(); APP_ICON.src = 'icons/icon-192.png';
/* polices du compte rendu chargées avant de le dessiner (inclut les vrais italiques Barlow Condensed 800/900) */
if (document.fonts) Promise.all([
  'italic 900 40px "Barlow Condensed"', 'italic 800 40px "Barlow Condensed"',
  '900 40px "Barlow Condensed"', '800 40px "Barlow Condensed"', '700 40px "Barlow Condensed"', '600 40px "Barlow Condensed"',
  '800 40px "Barlow Semi Condensed"', '700 40px "Barlow Semi Condensed"', '600 40px "Barlow Semi Condensed"',
  '700 40px Barlow', '600 40px Barlow', '500 40px Barlow', '400 40px Barlow'
].map(f => document.fonts.load(f).catch(() => {})))
  .then(() => { RECAP_CACHE.clear(); $$('canvas.recap-cv').forEach(c => c._big = null); paintRecaps(); });
const PH_SHORT = { 'Quart de finale': 'Quart', 'Demi-finale': 'Demi', 'Match de classement': 'Classement', '32e de finale': '32e', '16e de finale': '16e', '8e de finale': '8e' };
const phShort = ph => { const b = phaseBase(ph), g = String(ph || '').split(' · ')[1]; if (b === 'Match de classement' && num(g)) return 'Place ' + num(g); return (PH_SHORT[b] || b) + (g ? ' ' + g : ''); };
const QUOTES_N = ['Un point de pris, on lâche rien.', 'Match serré, on reviendra plus forts.', 'Partage des points, la suite au prochain épisode.'];
const QUOTES_D = [['TÊTE HAUTE !', 'On apprend, et on revient plus forts.'], ['ON SE RELÈVE !', 'Les grandes équipes savent rebondir.'], ['ON REMET ÇA !', 'La prochaine sera la bonne.']];
const hash = s => { let h = 0; String(s).split('').forEach(c => h = (h * 31 + c.charCodeAt(0)) | 0); return Math.abs(h); };
function koRes(m) { const s = score(m); if (s.p === s.c && m.tab && m.tab.nous != null) return wonKO(m) ? 'V' : 'D'; return result(m); }
/* données du compte rendu d'une rencontre (ou d'un seul match si mid est donné) */
const SMALL_CARDS = new Map();   // petites cartes des comptes rendus, gardées en mémoire
const recapShowRedac = () => !!LS.get('recapRedac', false);
function recapData(e, mid) {
  const S = DB.Saisons[e.saison] || curSeason() || {}, pid = suiviId(), p = player(pid);
  const ms = mid ? [DB.Matchs[mid]].filter(Boolean) : matchesOf(e.id).filter(isDone);
  if (!ms.length) return null;
  const kind = mid && e.type !== 'amical' ? 'amical' : e.type;
  const R = {
    kind, title: evTitle(e), date: fdate(e.date, true), showRedac: recapShowRedac(),
    label: mid && e.type !== 'amical' ? (TYPE_LBL[e.type] + (ms[0].phase ? ' · ' + phShort(ms[0].phase) : '')).toUpperCase() : { amical: 'MATCH AMICAL', plateau: 'PLATEAU', tournoi: 'TOURNOI' }[e.type],
    club: { name: S.club || '', abbr: S.abrev || '', cat: S.categorie || '', c1: S.couleur1 || '#2A4B71', c2: S.couleur2 || '#E5D52B', logoImg: imgEl(S.logo) },
    appIcon: APP_ICON.complete && APP_ICON.naturalWidth ? APP_ICON : null,
    matches: ms.map(m => {
      const s = score(m), cm = {};
      goalsOf(m.id).forEach(g => {
        if (g.camp !== 'nous') return;
        if (g.buteur && g.special !== 'inconnu' && player(g.buteur)) (cm[g.buteur] = cm[g.buteur] || { id: g.buteur, name: pname(g.buteur).split(' ')[0], b: 0, pd: 0 }).b++;
        if (g.passeur && player(g.passeur)) (cm[g.passeur] = cm[g.passeur] || { id: g.passeur, name: pname(g.passeur).split(' ')[0], b: 0, pd: 0 }).pd++;
      });
      const contribs = Object.values(cm).sort((a, b) => (b.b + b.pd) - (a.b + a.pd) || b.b - a.b || a.name.localeCompare(b.name));
      return { phase: e.type === 'tournoi' ? phShort(m.phase) : '', opp: m.adversaire || '?', p: s.p, c: s.c, tab: m.tab && m.tab.nous != null ? m.tab.nous + '-' + m.tab.eux : '', res: koRes(m), contribs };
    })
  };
  const st = { mj: ms.length, v: 0, n: 0, d: 0, bp: 0, bc: 0 };
  R.matches.forEach(m => { st[m.res.toLowerCase()]++; st.bp += m.p; st.bc += m.c; });
  R.stats = st;
  /* buts du match (pour un seul match) */
  if (ms.length === 1) R.goals = goalsOf(ms[0].id).filter(g => g.camp === 'nous').map(g => ({ who: goalWho(g), pass: g.passeur ? pname(g.passeur) : '', min: num(g.minute), me: g.buteur === pid }));
  /* joueur suivi */
  const tally = {}; ms.forEach(m => goalsOf(m.id).forEach(g => { if (g.camp === 'nous' && g.buteur) tally[g.buteur] = (tally[g.buteur] || 0) + 1; }));
  const played = ms.filter(m => inMatch(m, pid)).length;
  if (p && (played || tally[pid])) {
    let b = 0, pd = 0; ms.forEach(m => { const x = playerLine(m, pid); b += x.b; pd += x.pd; });
    const max = Math.max(0, ...Object.values(tally));
    const official = e.type === 'tournoi' && !mid && String(e.distinctions || '').includes('buteur');
    const ribbon = official ? 'MEILLEUR BUTEUR DU TOURNOI' : (kind !== 'amical' && b > 0 && b === max ? 'MEILLEUR BUTEUR DE L\'ÉQUIPE' : '');
    let line = plural(b, 'but', 'buts') + ' · ' + plural(pd, 'passe D', 'passes D');
    if (kind === 'amical' && st.d && b && b === st.bp && st.bp === 1) line = '1 but · le but de l\'honneur';
    const card = document.createElement('canvas');
    const cd = cardData(pid, false); cd.stats = [['MJ', played], ['BUTS', b], ['PASSES D', pd]];
    try { PFT_CARDS.drawCard(card, cd, 1.4); } catch (er) {}
    R.me = { name: p.nom, b, pd, top: !!ribbon, ribbon, line, card, _k: cd._k, honneur: line.indexOf('honneur') > 0 };
  }
  /* V5.4 : calcul des postes cumulés les plus joués pour le terrain vert des bilans */
  const line = {}; const L = k => line[k] = line[k] || { b: 0, pd: 0 };
  ms.forEach(m => goalsOf(m.id).forEach(g => { if (g.camp !== 'nous') return; if (g.buteur && g.special !== 'inconnu') L(g.buteur).b++; if (g.passeur) L(g.passeur).pd++; }));
  const smallCard = k => {
    const cd = cardData(k, false); let cv = SMALL_CARDS.get(cd._k);
    if (!cv) { cv = document.createElement('canvas'); try { PFT_CARDS.drawCard(cv, cd, .85); } catch (er) {} SMALL_CARDS.set(cd._k, cv); if (SMALL_CARDS.size > 60) SMALL_CARDS.delete(SMALL_CARDS.keys().next().value); }
    const fond = (cd.fond === 'forme' || cd.fond === 'hof' || cd.fond === 'marbre') ? cd.fond : 'or';
    const sk = (!cd.noSeason && fond === 'or' && cd.season && (cd.season === 'halloween' || cd.season === 'noel' || cd.season === 'nouvelan')) ? cd.season : '';
    const dark = fond === 'forme' || fond === 'hof' || sk === 'halloween' || sk === 'nouvelan';
    return { cv, k: cd._k, dark };
  };
  const PO = { GB: 0, DEF: 1, MIL: 2, ATT: 3 };
  const officialButeur = e.type === 'tournoi' && !mid && String(e.distinctions || '').includes('buteur');
  let ids = Object.values(DB.Joueurs).filter(j => ms.some(m => inMatch(m, j.id)) || line[j.id]).map(j => j.id);
  if (!ids.length && Array.isArray(S.effectif)) ids = S.effectif.filter(k => player(k)).slice(0, num(ms[0].format || e.format) || 5);
  if (kind !== 'amical') {
    R.team = ids.slice().sort((a, b) => (PO[player(a).poste] ?? 9) - (PO[player(b).poste] ?? 9) || num(player(a).numero) - num(player(b).numero)).map(k => {
      const c = smallCard(k), x = line[k] || { b: 0, pd: 0 };
      return { id: k, name: pname(k), b: x.b, pd: x.pd, card: c.cv, _k: c.k, star: officialButeur && k === pid, ic: '' };
    });
  } else {
    const best = Object.keys(line).filter(k => player(k)).sort((a, b) => (line[b].b + line[b].pd) - (line[a].b + line[a].pd) || line[b].b - line[a].b)[0];
    if (best) { const c = smallCard(best); R.best = { name: pname(best), b: line[best].b, pd: line[best].pd, card: c.cv, _k: c.k, me: best === pid }; }
  }
  /* Compo sur le terrain : formation la plus utilisée en temps cumulé + postes les plus joués */
  const dom = dominantFormationOf(ms, e);
  R.formation = dom.formation;
  R.formationFmt = dom.format;
  R.pitchPlayers = computePitchPlayers(ms, e, ids, line, smallCard, officialButeur ? pid : '', dom);
  R.hasRotations = ms.some(m => Array.isArray(m.compo && m.compo.hist) && m.compo.hist.length > 1) || (R.pitchPlayers.length > dom.def.slots.length);

  /* V5.4 / V5.7 : La Rédac (icône attribuée à chaque enfant + petit mot positif) */
  const redacIcById = {};
  if (typeof buildHighlightsAndRedac === 'function') {
    const redacRaw = buildHighlightsAndRedac(e, mid ? ms[0] : (ms.length === 1 && kind === 'amical' ? ms[0] : null)) || [];
    redacRaw.forEach(it => { if (it.id && it.ic) redacIcById[it.id] = it.ic; });
    R.redac = redacRaw.slice(0, 8).map(it => ({ id: it.id, name: it.name, ic: it.ic, tag: it.tag, text: it.text }));
  } else R.redac = [];
  if (R.team) R.team.forEach(t => { t.ic = redacIcById[t.id] || ''; });
  if (R.pitchPlayers) R.pitchPlayers.forEach(pp => { pp.ic = redacIcById[pp.id] || ''; });

  /* V5.4 : détails match seul (buteurs groupés + passeurs + Momentum) */
  if (ms.length === 1) {
    const m0 = ms[0], gsAll = goalsOf(m0.id), gsNous = gsAll.filter(g => g.camp === 'nous');
    const scMap = new Map(), psMap = new Map();
    gsNous.forEach(g => {
      const who = goalWho(g), key = g.buteur || who;
      if (!scMap.has(key)) scMap.set(key, { name: who.split(' ')[0], full: who, count: 0, mins: [], csc: g.special === 'csc' });
      const o = scMap.get(key); o.count++; if (num(g.minute) > 0) o.mins.push(num(g.minute) + '\'');
      if (g.passeur && player(g.passeur)) {
        const pn = pname(g.passeur).split(' ')[0];
        if (!psMap.has(g.passeur)) psMap.set(g.passeur, { name: pn, count: 0 });
        psMap.get(g.passeur).count++;
      }
    });
    R.matchScorers = Array.from(scMap.values()).sort((a, b) => b.count - a.count);
    R.matchAssisters = Array.from(psMap.values()).sort((a, b) => b.count - a.count);
    const cfg = mtCfg(m0), lastMin = gsAll.reduce((a, g) => Math.max(a, num(g.minute)), 0);
    const len = Math.max(cfg.min ? cfg.min * cfg.n : Math.max(20, lastMin + 2), lastMin, 10);
    R.momentum = {
      vals: typeof momentumValues === 'function' ? momentumValues(gsAll, len) : [],
      len,
      ht: cfg.n === 2 ? (cfg.min || Math.round(len / 2)) : 0,
      goals: gsAll.map(g => ({ camp: g.camp, min: num(g.minute) }))
    };
  }

  /* résultat et textes */
  if (kind === 'amical') {
    R.outcome = R.matches[0].res;
    const q = hash(e.id + (mid || ''));
    R.quote = QUOTES_N[q % QUOTES_N.length]; R.quoteTitle = QUOTES_D[q % QUOTES_D.length][0]; if (R.outcome === 'D') R.quote = QUOTES_D[q % QUOTES_D.length][1];
  } else if (e.type === 'tournoi') {
    const r = eventResult(e), tr = r.tree;
    R.outcome = r.win ? 'champion' : 'mixed';
    R.headline = r.final ? 'FINALISTE' : r.pool ? 'BILAN DU TOURNOI' : r.win ? 'VAINQUEUR' : String(r.txt).replace(tr && tr.multi ? ' ' + tr.nom : '', '').toUpperCase();
    /* place exacte dans l'arbre après un match de classement (ex. 3e place de la Ligue Europa) */
    if (!r.win && !r.final && r.place && r.place.lo === r.place.hi && e.statut === 'termine' && matchesOf(e.id).some(m => phaseBase(m.phase) === 'Match de classement')) R.headline = ordinal(r.place.lo - (tr ? tr.lo - 1 : 0)).toUpperCase() + ' PLACE';
    /* V3 : arbre (Ligue Europa…) et classement final sur l'image */
    if (tr && (tr.multi || tr.i > 0)) { R.tree = tr.nom; R.treeCol = tr.col; }
    if (r.place && e.statut === 'termine') R.place = rankTxt(r.place) + (r.total ? ' sur ' + r.total + ' équipes' : '');
  } else { R.outcome = 'mixed'; R.headline = 'BILAN DU PLATEAU'; }

  /* V5.4 : 4 médaillons clés façon Salle des Badges en bas de l'image */
  const nScorers = Object.values(line).filter(x => x.b > 0).length;
  const totPd = Object.values(line).reduce((a, x) => a + (x.pd || 0), 0);
  const csCount = ms.filter(m => score(m).c === 0).length;
  if (kind !== 'amical') {
    const b1 = R.outcome === 'champion'
      ? { tier: 'leg', em: '🏆', title: 'Vainqueurs', sub: R.tree || R.place || (st.v + ' victoire' + (st.v > 1 ? 's' : '') + ' / ' + st.mj) }
      : (e.type === 'tournoi' && R.headline === 'FINALISTE')
        ? { tier: 'leg', em: '🥈', title: 'Finalistes', sub: R.place || (st.v + 'V · ' + st.n + 'N · ' + st.d + 'D') }
        : (st.d === 0 && st.v > 0)
          ? { tier: 'leg', em: '🏆', title: 'Invaincus', sub: st.v + ' victoire' + (st.v > 1 ? 's' : '') + ' / ' + st.mj }
          : (st.bc === 0 && st.mj > 0)
            ? { tier: 'leg', em: '🧱', title: 'Cage inviolée', sub: '0 but encaissé' }
            : (e.type === 'tournoi' && R.place)
              ? { tier: 'leg', em: '🏅', title: R.headline, sub: R.place }
              : { tier: 'leg', em: '💪', title: st.mj + ' match' + (st.mj > 1 ? 's' : ''), sub: st.v + 'V · ' + st.n + 'N · ' + st.d + 'D' };
    const avgBp = st.mj ? (st.bp / st.mj).toFixed(1).replace('.0', '').replace('.', ',') : '0';
    const b2 = { tier: 'gold', em: '🔥', title: st.bp + ' but' + (st.bp > 1 ? 's' : ''), sub: avgBp + ' but' + (st.bp / (st.mj || 1) >= 2 ? 's' : '') + ' / match' };
    const b3 = { tier: 'green', em: '🤝', title: 'Collectif', sub: nScorers >= 2 ? (nScorers + ' buteurs différents') : (R.pitchPlayers.length + ' joueurs engagés') };
    const b4 = totPd > 0
      ? { tier: 'blue', em: '🎯', title: totPd > 1 ? 'Caviars' : 'Caviar', sub: totPd + ' passe' + (totPd > 1 ? 's' : '') + ' décisive' + (totPd > 1 ? 's' : '') }
      : csCount > 0
        ? { tier: 'blue', em: '🧤', title: 'Solides', sub: csCount + ' clean sheet' + (csCount > 1 ? 's' : '') }
        : { tier: 'blue', em: '🛡️', title: 'Défense', sub: st.bc + ' but' + (st.bc > 1 ? 's' : '') + ' encaissé' + (st.bc > 1 ? 's' : '') };
    R.badges = [b1, b2, b3, b4];
  } else {
    const m0 = R.matches[0], scStr = m0.p + ' – ' + m0.c;
    const gsNous = goalsOf(ms[0].id).filter(g => g.camp === 'nous').map(g => num(g.minute)).filter(x => x > 0).sort((a, b) => a - b);
    const firstMin = gsNous.length ? gsNous[0] : null;
    const b1 = R.outcome === 'V'
      ? { tier: 'leg', em: '🏆', title: 'Victoire', sub: scStr }
      : R.outcome === 'N'
        ? { tier: 'leg', em: '🤝', title: 'Match nul', sub: scStr }
        : { tier: 'leg', em: '💪', title: 'Tête haute', sub: scStr };
    const b2 = nScorers >= 2
      ? { tier: 'gold', em: '🔥', title: nScorers + ' buteurs', sub: 'Jeu collectif' }
      : st.bp > 0
        ? { tier: 'gold', em: '⚽', title: st.bp + ' but' + (st.bp > 1 ? 's' : ''), sub: 'Devant la cage' }
        : { tier: 'gold', em: '⚡', title: 'Combativité', sub: R.pitchPlayers.length + ' joueurs' };
    const b3 = totPd > 0
      ? { tier: 'green', em: '🎯', title: totPd + (totPd > 1 ? ' caviars' : ' caviar'), sub: (st.bp ? Math.round(totPd / st.bp * 100) + ' % sur passe D' : 'Esprit d\'équipe') }
      : st.bc === 0
        ? { tier: 'green', em: '🧤', title: 'Clean sheet', sub: '0 but encaissé' }
        : { tier: 'green', em: '🤝', title: 'Collectif', sub: '100 % équipe' };
    const b4 = firstMin != null
      ? { tier: 'blue', em: firstMin <= 5 ? '💨' : '⏱️', title: firstMin <= 5 ? 'Éclair' : '1er but', sub: '1er but à la ' + firstMin + '\'' }
      : st.bc === 0
        ? { tier: 'blue', em: '🧱', title: 'Le Mur', sub: 'Cage inviolée' }
        : { tier: 'blue', em: '🚀', title: 'Prochain match', sub: 'On remet ça !' };
    R.badges = [b1, b2, b3, b4];
  }
  return R;
}
function computePitchPlayers(ms, e, ids, line, smallCard, starPid, dom) {
  if (!ids || !ids.length) return [];
  dom = dom || dominantFormationOf(ms, e);
  const fDef = dom.def, slots = fDef.slots, nSlots = slots.length;
  const roleMins = {}, slotMins = {}, totalMin = {};
  ids.forEach(k => {
    roleMins[k] = { GB: 0, DEF: 0, MIL: 0, ATT: 0 };
    slotMins[k] = new Array(nSlots).fill(0);
    totalMin[k] = 0;
  });
  ms.forEach(m => {
    const f = String(m.format || e.format || dom.format || '5');
    const hist = compoHistOf(m), dur = matchDurationMin(m);
    for (let i = 0; i < hist.length; i++) {
      const t0 = num(hist[i].min);
      const t1 = i + 1 < hist.length ? Math.max(t0, num(hist[i + 1].min)) : Math.max(t0, dur);
      const dt = Math.max(1, t1 - t0), pl = hist[i].places || {};
      const fId = formationDef(f, hist[i].formation).id;
      const curSlots = formSlotsOf(f, fId);
      const sameDom = (f === dom.format && fId === dom.formation);
      Object.keys(pl).forEach(sIdx => {
        const k = pl[sIdx]; if (!k || !roleMins[k]) return;
        const idx = +sIdx, role = curSlots[idx] || (player(k) && player(k).poste) || 'MIL';
        if (roleMins[k][role] != null) roleMins[k][role] += dt;
        if (sameDom && idx >= 0 && idx < nSlots) slotMins[k][idx] += dt;
        totalMin[k] += dt;
      });
    }
  });

  /* Attribution des joueurs aux postes exacts de la formation dominante */
  const assigned = new Array(nSlots).fill(null);
  const used = new Set();

  /* 1. Gardien principal (slot 0) */
  const gkCand = ids.slice().sort((a, b) =>
    (roleMins[b].GB - roleMins[a].GB) ||
    ((player(b).poste === 'GB') - (player(a).poste === 'GB')) ||
    (totalMin[b] - totalMin[a])
  )[0];
  if (gkCand && (roleMins[gkCand].GB > 0 || (player(gkCand) && player(gkCand).poste === 'GB') || ids.length >= nSlots)) {
    assigned[0] = gkCand; used.add(gkCand);
  }

  /* 2. Passe 1 : affinité exacte par emplacement dans la formation dominante */
  const pairs = [];
  for (let s = 1; s < nSlots; s++) {
    ids.forEach(k => { if (!used.has(k) && slotMins[k][s] > 0) pairs.push({ s, k, m: slotMins[k][s] }); });
  }
  pairs.sort((a, b) => b.m - a.m || (totalMin[b.k] - totalMin[a.k]));
  pairs.forEach(pr => {
    if (!assigned[pr.s] && !used.has(pr.k)) { assigned[pr.s] = pr.k; used.add(pr.k); }
  });

  /* 3. Passe 2 : meilleure affinité par rôle (DEF / MIL / ATT) pour les emplacements encore libres */
  for (let s = 1; s < nSlots; s++) {
    if (assigned[s]) continue;
    const r = slots[s][0];
    const cand = ids.filter(k => !used.has(k)).sort((a, b) =>
      (roleMins[b][r] - roleMins[a][r]) ||
      ((player(b).poste === r) - (player(a).poste === r)) ||
      (totalMin[b] - totalMin[a])
    )[0];
    if (cand) { assigned[s] = cand; used.add(cand); }
  }

  /* 4. Joueurs supplémentaires (remplaçants / rotations) intégrés dans la ligne de leur poste le plus joué */
  const extras = ids.filter(k => !used.has(k)).sort((a, b) => totalMin[b] - totalMin[a]);
  const bestFieldRole = k => {
    const nat = (player(k) && player(k).poste) || 'MIL';
    const r = ['ATT', 'MIL', 'DEF'].sort((a, b) => roleMins[k][b] - roleMins[k][a] || ((nat === b) - (nat === a)))[0];
    if (roleMins[k][r] > 0) return r;
    return nat === 'GB' ? 'DEF' : nat;
  };

  /* 5. Construction des lignes tactiques fidèles à la formation dominante (de l'attaque vers le gardien) */
  let rows;
  if (dom.format === '5' && dom.formation === '1-2-1') {
    /* Losange 1-2-1 en 3 rangées aérées : ATT en haut, [MIL G · DEF · MIL D] au centre (DEF légèrement en retrait), GB en bas */
    const attRow = assigned[4] ? [{ id: assigned[4], role: 'ATT', label: 'ATT', dy: 0 }] : [];
    const midRow = [];
    if (assigned[2]) midRow.push({ id: assigned[2], role: 'MIL', label: 'MIL G', dy: -2 });
    if (assigned[1]) midRow.push({ id: assigned[1], role: 'DEF', label: 'DEF', dy: 3 });
    if (assigned[3]) midRow.push({ id: assigned[3], role: 'MIL', label: 'MIL D', dy: -2 });
    const gbRow = assigned[0] ? [{ id: assigned[0], role: 'GB', label: '🧤 GB', dy: 0 }] : [];
    extras.forEach(k => {
      const r = bestFieldRole(k);
      if (r === 'ATT') attRow.push({ id: k, role: 'ATT', label: 'ATT / ROT', dy: 0 });
      else midRow.push({ id: k, role: r, label: r + ' / ROT', dy: 0 });
    });
    rows = [attRow, midRow, gbRow].filter(r => r.length);
  } else {
    /* Groupement générique par bandes verticales de la formation (fonctionne pour 2-2, 3-3-1, 3-2-2, 2-3-2, 2-4-1, 4-3-3, 4-4-2, 4-2-3-1, 3-5-2, 3-4-3) */
    const bands = [];
    slots.forEach((sl, idx) => {
      const pid = assigned[idx];
      if (!pid) return;
      const item = { id: pid, role: sl[0], label: sl[3] || sl[0], sx: sl[1], sy: sl[2], dy: 0 };
      let band = bands.find(b => Math.abs(b.sy - sl[2]) <= 8);
      if (!band) { band = { sy: sl[2], roles: new Set([sl[0]]), items: [] }; bands.push(band); }
      band.roles.add(sl[0]);
      band.items.push(item);
    });
    bands.sort((a, b) => a.sy - b.sy); // du haut (ATT) vers le bas (GB)
    bands.forEach(b => b.items.sort((a, c) => a.sx - c.sx));
    /* Insérer les remplaçants/rotations dans la bande correspondant à leur poste */
    extras.forEach(k => {
      const r = bestFieldRole(k);
      let band = bands.find(b => b.roles.has(r) && !b.roles.has('GB'));
      if (!band) band = bands.find(b => !b.roles.has('GB')) || bands[0];
      if (band) band.items.push({ id: k, role: r, label: r + ' / ROT', sx: 99, sy: band.sy, dy: 0 });
    });
    rows = bands.map(b => b.items).filter(r => r.length);
  }

  const ysByCount = { 1: [52], 2: [28, 75], 3: [19.5, 51, 83], 4: [14.5, 38.5, 62.5, 86], 5: [12, 31, 50, 69, 88] };
  const ys = ysByCount[rows.length] || Array.from({ length: rows.length }, (_, i) => 12 + i * (76 / Math.max(1, rows.length - 1)));
  const xsFor = n => n === 1 ? [50] : n === 2 ? [30, 70] : n === 3 ? [20, 50, 80] : n === 4 ? [15, 38.3, 61.7, 85] : Array.from({ length: n }, (_, i) => 12 + i * (76 / (n - 1)));
  const out = [];
  rows.forEach((row, ri) => {
    const xs = xsFor(row.length);
    row.forEach((it, ci) => {
      const c = smallCard(it.id), st = line[it.id] || { b: 0, pd: 0 };
      out.push({ id: it.id, name: pname(it.id), poste: it.role, label: it.label, x: xs[ci], y: ys[ri] + (it.dy || 0), b: st.b, pd: st.pd, card: c.cv, _k: c.k, dark: !!c.dark, star: !!(starPid && it.id === starPid) });
    });
  });
  return out;
}
function recapKey(R) {
  return JSON.stringify(Object.assign({}, R, {
    club: Object.assign({}, R.club, { logoImg: !!R.club.logoImg }),
    appIcon: !!R.appIcon,
    me: R.me ? Object.assign({}, R.me, { card: R.me._k }) : null,
    best: R.best ? Object.assign({}, R.best, { card: R.best._k }) : null,
    team: (R.team || []).map(t => Object.assign({}, t, { card: t._k })),
    pitchPlayers: (R.pitchPlayers || []).map(p => Object.assign({}, p, { card: p._k }))
  }));
}
const RECAP_CACHE = new Map();
function recapCanvas(R) {
  const k = recapKey(R); let c = RECAP_CACHE.get(k);
  if (!c) { c = document.createElement('canvas'); DLL_RECAP.drawRecap(c, R); RECAP_CACHE.set(k, c); if (RECAP_CACHE.size > 12) RECAP_CACHE.delete(RECAP_CACHE.keys().next().value); }
  return c;
}
/* aperçu dans l'appli : <canvas class="recap-cv" data-ev="…" data-m="…"> + interrupteur Avec / Sans La Rédac */
function recapPreview(eid, mid) {
  const on = recapShowRedac();
  return '<div class="recap-box"><canvas class="recap-cv" data-ev="' + esc(eid) + '"' + (mid ? ' data-m="' + esc(mid) + '"' : '') + ' aria-label="Compte rendu"></canvas>' +
    '<div class="seg" role="group" aria-label="Affichage de La Rédac" style="padding:3px">' +
      '<button type="button" class="' + (!on ? 'on' : '') + '" data-a="recapRedac" data-v="0" style="min-height:36px;padding:0 10px;font-size:13.5px">🖼️ Sans La Rédac</button>' +
      '<button type="button" class="' + (on ? 'on' : '') + '" data-a="recapRedac" data-v="1" style="min-height:36px;padding:0 10px;font-size:13.5px">📰 Avec La Rédac</button>' +
    '</div>' +
    '<div class="row"><button type="button" class="btn" data-a="shareImg" data-ev="' + esc(eid) + '"' + (mid ? ' data-m="' + esc(mid) + '"' : '') + '>' + ICON.share + 'Partager l\'image</button>' +
    '<button type="button" class="btn2" data-a="shareTxt" data-ev="' + esc(eid) + '"' + (mid ? ' data-m="' + esc(mid) + '"' : '') + ' style="flex:none;width:auto">Texte</button></div></div>';
}
ACT.recapRedac = (el, d) => {
  const on = d.v === '1';
  LS.set('recapRedac', on);
  $$('[data-a="recapRedac"]').forEach(b => b.classList.toggle('on', (b.dataset.v === '1') === on));
  paintRecaps();
};
function paintRecaps() {
  $$('canvas.recap-cv').forEach(cv => {
    const e = DB.Rencontres[cv.dataset.ev]; if (!e) return;
    const R = recapData(e, cv.dataset.m || ''); if (!R) { cv.parentNode.style.display = 'none'; return; }
    try {
      const big = recapCanvas(R), dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round((cv.clientWidth || 340) * dpr);
      if (cv._big === big && cv.width === w) return;
      cv.width = w; cv.height = Math.round(w * DLL_RECAP.H / DLL_RECAP.W);
      const x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(big, 0, 0, cv.width, cv.height); cv._big = big;
    } catch (er) { console.error(er); }
  });
}
function recapText(R) {
  const opp = R.matches[0] ? R.matches[0].opp : '', sc = R.matches[0] ? R.matches[0].p + '-' + R.matches[0].c : '';
  /* V5.7 : icône Rédac devant chaque enfant, sans virgule finale, chaque info sur sa ligne */
  const bpTxt = (b, pd) => [b ? '⚽' + (b > 1 ? '×' + b : '') : '', pd ? '👟' + (pd > 1 ? '×' + pd : '') : ''].filter(Boolean).join(' ');
  const bestLine = R.best ? '\n⭐ Meilleur contributeur : ' + R.best.name + ' (' + bpTxt(R.best.b, R.best.pd) + ')' : '';
  const teamArr = (R.team || []).filter(t => t.b || t.pd)
    .slice().sort((a, b) => (b.b + b.pd) - (a.b + a.pd) || b.b - a.b || a.name.localeCompare(b.name))
    .map(t => (t.ic ? t.ic + ' ' : '🔥 ') + t.name + ' ' + bpTxt(t.b, t.pd) + (t.star ? ' (🥇 meilleur buteur)' : ''));
  const teamBlock = teamArr.length ? '\n' + teamArr.join('\n') : '';
  const goalsTxt = '⚽ ' + R.stats.bp + ' marqué' + (R.stats.bp > 1 ? 's' : '') + ', ' + R.stats.bc + ' encaissé' + (R.stats.bc > 1 ? 's' : '');
  const vndTxt = R.stats.v + ' victoire' + (R.stats.v > 1 ? 's' : '') + ', ' + R.stats.n + ' nul' + (R.stats.n > 1 ? 's' : '') + ', ' + R.stats.d + ' défaite' + (R.stats.d > 1 ? 's' : '');
  let t;
  if (R.kind === 'amical') {
    const butsArr = (R.goals || []).map(g => g.who + ' ' + g.min + '\'' + (g.pass ? ' (👟 ' + g.pass + ')' : ''));
    const butsBlock = butsArr.length ? '\n⚽ ' + butsArr.join('\n') : '';
    if (R.outcome === 'V') t = '✅ VICTOIRE ' + sc + ' contre ' + opp + ' !' + butsBlock + bestLine;
    else if (R.outcome === 'N') t = '🤝 Match nul ' + sc + ' contre ' + opp + '\n' + R.quote + butsBlock + bestLine;
    else t = '💪 Défaite ' + sc + ' contre ' + opp + ', mais tête haute !' + butsBlock + '\nOn remet ça !';
  } else if (R.outcome === 'champion') {
    t = '🏆 VAINQUEURS ' + (R.tree ? 'de la ' + R.tree + ' au ' : 'du ') + R.title + ' !' +
      (R.place ? '\n🏅 ' + R.place : '') +
      '\n' + vndTxt +
      '\n' + goalsTxt +
      teamBlock +
      '\nQuelle journée ! 🎉';
  } else {
    const head = (R.headline === 'FINALISTE' ? '🥈 Finalistes ' + (R.tree ? 'de la ' + R.tree + ' au ' : 'du ') + R.title + ' !' : R.kind === 'tournoi' ? '🏟️ ' + R.title + ' : ' + R.headline.toLowerCase() + (R.tree ? ' (' + R.tree + ')' : '') : '📋 ' + R.title) + (R.place ? '\n🏅 Classement final : ' + R.place : '');
    t = head + '\n' + vndTxt + '\n' + goalsTxt + teamBlock;
  }
  const sig = [R.club.name, R.club.cat].filter(Boolean).join(' ');
  return t + (sig ? '\n— ' + sig : '');
}
function recapFor(d) { const e = DB.Rencontres[d.ev]; return e ? recapData(e, d.m || '') : null; }
ACT.shareImg = async (el, d) => {
  const R = recapFor(d); if (!R) return;
  const cv = recapCanvas(R);
  shareCanvas(cv, 'dans-la-lucarne-' + String(R.title).replace(/[^a-z0-9]+/gi, '-').toLowerCase(), recapText(R));
};
ACT.shareTxt = async (el, d) => {
  const R = recapFor(d); if (!R) return; const t = recapText(R);
  try { if (navigator.share) { await navigator.share({ text: t }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  openSheet('<h2>Texte à partager</h2><textarea class="inp" style="height:180px;padding:10px;white-space:pre-wrap" readonly>' + esc(t) + '</textarea><div class="row"><button type="button" class="btn2" id="txCopy">Copier</button><a class="btn" href="https://wa.me/?text=' + encodeURIComponent(t) + '" target="_blank" rel="noopener">WhatsApp</a></div><button type="button" class="btn2" data-a="sheetClose">Fermer</button>');
  $('#txCopy').onclick = async () => { try { await navigator.clipboard.writeText(t); toast('Texte copié'); } catch (e) { toast('Copie impossible'); } };
};
async function shareCanvas(cv, name, text, title) {
  const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'));
  const file = new File([blob], name + '.png', { type: 'image/png' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const url = URL.createObjectURL(blob);
  const ttl = title || 'Compte rendu';
  openSheet('<h2>' + esc(ttl) + '</h2><img src="' + url + '" alt="' + esc(ttl) + '" style="width:100%;border-radius:12px"><a class="btn" href="' + url + '" download="' + esc(name) + '.png">' + ICON.dl + 'Enregistrer l\'image</a><button type="button" class="btn2" data-a="sheetClose">Fermer</button>');
}
/* distinctions de fin de tournoi */
function distinctionSheet(e) {
  /* V3 : classement final (calculé, corrigeable) + distinction officielle */
  const p = player(suiviId()) || {}, r = eventResult(e), auto = autoRank(e), cur0 = num(e.classement) || (auto ? auto.lo : 0), tot = eventTeams(e);
  let val = cur0;
  const tr = myTree(e);
  const draw = () => {
    openSheet('<h2>Tournoi terminé !</h2>' + (r.txt && r.txt !== '—' ? '<div class="card" style="background:var(--s2)' + (tr ? ';border-top:4px solid ' + tr.col : '') + '"><b style="font-size:17px;color:#FFC46B">' + esc(r.txt) + '</b>' + (tr && !r.txt.includes(tr.nom) ? '<span class="mu" style="color:' + tr.col + ';font-weight:700">' + esc(tr.nom) + '</span>' : '') + '</div>' : '') +
      '<p class="mu">Classement final' + (auto ? ' (calculé tout seul : ' + rankTxt(auto) + ')' : '') + '</p>' +
      '<div class="row" style="align-items:center"><button type="button" class="btn2" id="dsM" style="flex:none;width:56px" aria-label="Une place de moins">–</button><div class="card" style="flex:1;align-items:center;flex-direction:row;justify-content:center;gap:6px;padding:10px"><b class="cd" style="font-size:40px;color:var(--c2)">' + (val ? ordinal(val) : '—') + '</b><span class="mu">sur</span><input id="dsTot" class="inp" inputmode="numeric" value="' + (tot || '') + '" placeholder="?" style="width:64px;text-align:center"><span class="mu">équipes</span></div><button type="button" class="btn2" id="dsP" style="flex:none;width:56px" aria-label="Une place de plus">+</button></div>' +
      '<p class="mu" style="margin-top:-4px">Corrige si le tournoi a classé autrement (égalités, organisation différente…).</p>' +
      '<label class="row" style="font-weight:700;font-size:16px;min-height:48px"><input type="checkbox" id="dsBut"' + (String(e.distinctions || '').includes('buteur') ? ' checked' : '') + ' style="width:24px;height:24px;accent-color:var(--c2)">' + esc(p.nom || 'Meilleur') + ' meilleur buteur du tournoi</label><button type="button" class="btn" id="dsOk">Voir le compte rendu</button>');
    const keepTot = () => { const t = num($('#dsTot').value); return t; };
    $('#dsM').onclick = () => { const t = keepTot(); val = Math.max(1, (val || 2) - 1); draw(); if (t) $('#dsTot').value = t; };
    $('#dsP').onclick = () => { const t = keepTot(); val = (val || 0) + 1; if (t) val = Math.min(t, val); draw(); if (t) $('#dsTot').value = t; };
    $('#dsOk').onclick = () => {
      const t = num($('#dsTot').value), row = { id: e.id, distinctions: $('#dsBut').checked ? 'buteur' : '', classement: val && (!auto || val !== auto.lo || auto.lo !== auto.hi || num(e.classement)) ? val : '' };
      if (t && t !== tot) row.orga = Object.assign({}, orgaOf(e) || { arbres: [{ nom: TREE_DEF[0], de: '', a: '', n: '', depart: 'Quart de finale' }] }, { equipes: t });
      commit([put('Rencontres', row)]); closeSheet(); window.scrollTo(0, 0);
    };
  };
  draw();
}
/* ---------- démarrage ---------- */
function openDeepLinkHash(hash) {
  const src = String(hash || '');
  const lv = /[#&?]live=([A-Za-z0-9_-]+)/.exec(src);
  if (lv) { INIT_LIVE_MID = lv[1]; INIT_LINK = { type: 'live', id: lv[1] }; }
  else {
    const ev = /[#&?]event=([A-Za-z0-9_-]+)/.exec(src);
    const fi = /[#&?]fiche=([A-Za-z0-9_-]+)/.exec(src);
    if (ev) INIT_LINK = { type: 'event', id: ev[1] };
    else if (fi) INIT_LINK = { type: 'fiche', id: fi[1] };
    else if (/[#&?]props(?:[&#?]|$)/.test(src)) INIT_LINK = { type: 'props', id: '' };
    else if (/[#&?]parents(?:[&#?]|$)/.test(src)) INIT_LINK = { type: 'parents', id: '' };
  }
  if (!openLiveDeepLink() && API_URL && CODE) flushSoon(50);
}
function openLiveDeepLink() {
  const lnk = (typeof INIT_LINK !== 'undefined' && INIT_LINK) ? INIT_LINK : (typeof INIT_LIVE_MID !== 'undefined' && INIT_LIVE_MID ? { type: 'live', id: INIT_LIVE_MID } : null);
  if (!lnk) return false;
  if (lnk.type === 'live') {
    const m = DB.Matchs[lnk.id];
    if (!m) return false;
    INIT_LIVE_MID = ''; INIT_LINK = null;
    NAV = [{ s: 'home', p: {} }, { s: m.statut === 'en_cours' ? 'livescore' : 'match', p: { mid: m.id, t: m.statut === 'en_cours' ? 'direct' : 'tl' } }];
    try { history.replaceState({ guard: 1 }, ''); history.pushState({ app: 1 }, ''); } catch (e) {}
    render();
    return true;
  }
  if (lnk.type === 'event') {
    const e = DB.Rencontres[lnk.id];
    if (!e) return false;
    INIT_LINK = null;
    NAV = [{ s: 'home', p: {} }, { s: 'event', p: { eid: e.id } }];
    try { history.replaceState({ guard: 1 }, ''); history.pushState({ app: 1 }, ''); } catch (e) {}
    render();
    return true;
  }
  if (lnk.type === 'fiche' && player(lnk.id)) {
    INIT_LINK = null;
    NAV = [{ s: 'home', p: {} }, { s: 'fiche', p: { pid: lnk.id } }];
    try { history.replaceState({ guard: 1 }, ''); history.pushState({ app: 1 }, ''); } catch (e) {}
    render();
    return true;
  }
  if (lnk.type === 'props' && isAdmin()) {
    INIT_LINK = null;
    NAV = [{ s: 'home', p: {} }, { s: 'props', p: {} }];
    try { history.replaceState({ guard: 1 }, ''); history.pushState({ app: 1 }, ''); } catch (e) {}
    render();
    return true;
  }
  if (lnk.type === 'parents' && isAdmin()) {
    INIT_LINK = null;
    NAV = [{ s: 'home', p: {} }, { s: 'settings', p: {} }, { s: 'parents', p: {} }];
    try { history.replaceState({ guard: 1 }, ''); history.pushState({ app: 1 }, ''); } catch (e) {}
    render();
    return true;
  }
  return false;
}
(function boot() {
  rebuildDb();
  try { history.replaceState({ guard: 1 }, ''); history.pushState({ app: 1 }, ''); } catch (e) {}
  if (!openLiveDeepLink()) render();
  if (API_URL && CODE) {
    flush();
    if (typeof syncPush === 'function' && pushOn()) setTimeout(syncPush, 2500);
  }
  let swReg = null;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (API_URL && CODE) flush();
    if (swReg) { try { swReg.update(); } catch (e) {} }
  });
  window.addEventListener('online', () => flushSoon(500));
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then(r => { swReg = r; try { r.update(); } catch (e) {} }).catch(() => {});
    /* V5.0 : message du Service Worker lors d'une notification push reçue ou cliquée */
    navigator.serviceWorker.addEventListener('message', ev => {
      const msg = ev && ev.data; if (!msg) return;
      if (msg.type === 'lucarne-push' && API_URL && CODE) flushSoon(150);
      else if (msg.type === 'lucarne-open' && msg.hash) openDeepLinkHash(msg.hash);
    });
    /* nouvelle version installée : on recharge une fois pour l'utiliser tout de suite */
    let done = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !done) { done = true; location.reload(); } });
  }
})();
