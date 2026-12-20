/* =====================================================================
   Dans la Lucarne : serveur (Google Apps Script rattaché au Google Sheet)
   ---------------------------------------------------------------------
   1. Choisir un code ADMINISTRATEUR ci-dessous (8 caractères ou plus). Il ne va jamais sur GitHub :
      on le tape une seule fois sur son téléphone. Les parents et coachs, eux, reçoivent un lien personnel.
   2. Lancer une fois la fonction « installer » (bouton Exécuter).
   3. (V5.0 Notifications) Dans Paramètres du projet > Propriétés du script, ajouter la propriété
      FCM_SERVICE_ACCOUNT contenant le JSON du compte de service Firebase (jamais sur GitHub).
   4. Déployer > Gérer les déploiements > Nouvelle version > Application Web
      (Exécuter en tant que : moi ; Qui peut accéder : Tout le monde).
   ===================================================================== */

const CODE_ACCES = 'A_CHANGER';   // ← Thomas : remplace A_CHANGER par TON code administrateur (8 caractères minimum, garde-le pour toi)

const APP = 'Dans la Lucarne';
const VERSION_SCRIPT = '5.3';
const DOSSIER_IMAGES = 'Dans la Lucarne - images';

/* Onglets du Google Sheet et leurs colonnes (la 1re colonne est toujours l'identifiant) */
const TABLES = {
  Reglages:     ['id', 'valeur', 'majLe'],
  Saisons:      ['id', 'libelle', 'club', 'abrev', 'categorie', 'couleur1', 'couleur2', 'logo', 'statut', 'debut', 'fin', 'bilan', 'effectif', 'majLe'],
  Joueurs:      ['id', 'nom', 'numero', 'poste', 'photo', 'photoCadre', 'actif', 'creeLe', 'majLe', 'carte'],
  Rencontres:   ['id', 'saison', 'type', 'titre', 'date', 'heure', 'lieu', 'format', 'duree', 'tab', 'statut', 'creeLe', 'majLe', 'mitemps', 'distinctions', 'orga', 'classement'],
  Matchs:       ['id', 'rencontre', 'ordre', 'adversaire', 'phase', 'format', 'statut', 'chrono', 'butsPour', 'butsContre', 'tab', 'compo', 'creeLe', 'majLe'],
  Buts:         ['id', 'match', 'camp', 'minute', 'buteur', 'passeur', 'special', 'creeLe', 'majLe'],
  Images:       ['id', 'fichier', 'type', 'majLe'],
  Supprimes:    ['id', 'table', 'supprimeLe'],
  Parents:      ['id', 'nom', 'jeton', 'enfants', 'admin', 'appareils', 'actif', 'creeLe', 'majLe'],   // admin: 'oui' (Admin) | 'coach' (Coach) | 'non' (Parent)
  Propositions: ['id', 'joueur', 'parent', 'image', 'cadre', 'statut', 'creeLe', 'majLe'],
  Push:         ['id', 'token', 'parent', 'role', 'enfants', 'prefs', 'appareil', 'dev', 'actif', 'majLe']
};
const PRIVES = ['Supprimes', 'Push'];
const JSON_COLS = {
  Rencontres: ['orga'],
  Saisons: ['bilan', 'effectif'],
  Joueurs: ['photoCadre'],
  Matchs: ['chrono', 'tab', 'compo'],
  Parents: ['enfants', 'appareils'],
  Propositions: ['cadre'],
  Push: ['enfants', 'prefs']
};
/* V4.0 / V5.0 : 3 rôles sécurisés côté serveur :
   - admin : accès total (code admin ou membre Parents avec admin = 'oui').
   - coach : gestion complète des rencontres, matchs, compos, buts, effectif et photos joueurs (Parents.admin = 'coach'),
             sans accès aux réglages de l'application, du club, des saisons (sauf effectif), ni à la gestion des accès.
   - parent : consultation seule + choix de son enfant + ajout/modification directe de la photo de son enfant + notifications push personnelles. */

function adminCode_() {
  let c = '';
  try { c = String(PropertiesService.getScriptProperties().getProperty('CODE_ACCES') || '').trim(); } catch (e) {}
  return c || String(CODE_ACCES || '').trim();
}
function installer() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(TABLES).forEach(function (t) { sheet_(t); });
  const def = ss.getSheetByName('Feuille 1') || ss.getSheetByName('Sheet1');
  if (def && ss.getSheets().length > 1 && def.getLastRow() === 0) ss.deleteSheet(def);
  dossier_();
  const fcm = !!fcmCfg_(), ac = adminCode_();
  Logger.log(ac === 'A_CHANGER' || ac.length < 8
    ? 'ATTENTION : renseigne la propriété de script CODE_ACCES (ou la ligne 13) avec 8 caractères minimum.'
    : 'Dans la Lucarne v' + VERSION_SCRIPT + ' est prêt. Notifications Firebase : ' + (fcm ? 'CONFIGURÉES' : 'en attente de FCM_SERVICE_ACCOUNT') + '.');
}

function doGet() {
  return json_({ ok: true, app: APP, version: VERSION_SCRIPT, pushReady: !!fcmCfg_(), message: 'Le serveur Dans la Lucarne répond.' });
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'Requête illisible.' }); }
  const fn = req.fn, args = req.args || [], dev = String(req.dev || '').slice(0, 64);
  try {
    const moi = qui_(String(args[0] || ''), dev);
    if (fn === 'ping') return json_({ ok: true, result: { app: APP, version: VERSION_SCRIPT, serverTime: Date.now(), pushReady: !!fcmCfg_(), moi: moiPublic_(moi) } });
    if (fn === 'sync') return json_({ ok: true, result: sync_(args[1] || [], moi, dev) });
    if (fn === 'image') return json_({ ok: true, result: image_(args[1]) });
    if (fn === 'acces') { if (moi.role !== 'admin') throw new Error('Réservé à l\'administrateur.'); return json_({ ok: true, result: acces_(String(args[1] || ''), String(args[2] || '')) }); }
    if (fn === 'registerPush') return json_({ ok: true, result: registerPush_(String(args[1] || ''), args[2] || {}, moi, dev) });
    if (fn === 'unregisterPush') return json_({ ok: true, result: unregisterPush_(String(args[1] || ''), moi, dev) });
    if (fn === 'testPush') return json_({ ok: true, result: testPush_(String(args[1] || ''), moi) });
    return json_({ ok: false, error: 'Fonction inconnue : ' + fn });
  } catch (err) {
    const m = msg_(err);
    if (m === 'BUSY') return json_({ ok: false, error: 'Le Google Sheet est occupé, nouvel essai.', code: 'BUSY' });
    if (m === 'CODE') return json_({ ok: false, error: 'Accès refusé.', code: 'CODE' });
    if (m === 'LIEN') return json_({ ok: false, error: 'Ce lien sert déjà sur 2 téléphones.', code: 'LIEN' });
    if (m === 'BLOQUE') return json_({ ok: false, error: 'Trop d\'essais : code bloqué 15 minutes.', code: 'BLOQUE' });
    return json_({ ok: false, error: m });
  }
}
function msg_(e) { return String(e && e.message || e); }

function qui_(code, dev) {
  const cache = CacheService.getScriptCache();
  if (code.length === 64 && /^[A-Za-z0-9]+$/.test(code)) {
    const sh = sheet_('Parents'), head = TABLES.Parents, n = sh.getLastRow() - 1;
    const rows = n > 0 ? sh.getRange(2, 1, n, head.length).getValues() : [];
    const H = function (h) { return head.indexOf(h); };
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (String(r[H('jeton')]) !== code) continue;
      if (String(r[H('actif')]) === 'non') break;
      let ap = []; try { ap = JSON.parse(r[H('appareils')] || '[]') || []; } catch (e) { ap = []; }
      if (dev && ap.indexOf(dev) < 0) {
        if (ap.length >= 2) throw new Error('LIEN');
        ap.push(dev);
        sh.getRange(i + 2, H('appareils') + 1, 1, 1).setNumberFormat('@').setValues([[JSON.stringify(ap)]]);
      }
      let enf = []; try { enf = JSON.parse(r[H('enfants')] || '[]') || []; } catch (e) { enf = []; }
      const admVal = String(r[H('admin')]);
      const role = admVal === 'oui' ? 'admin' : admVal === 'coach' ? 'coach' : 'parent';
      return { role: role, id: String(r[0]), nom: String(r[H('nom')]), enfants: enf };
    }
    throw new Error('CODE');
  }
  const ac = adminCode_();
  const ok = ac !== 'A_CHANGER' && ac.length >= 8 && code === ac;
  const echecs = +(cache.get('echecs') || 0);
  if (echecs >= 10) throw new Error('BLOQUE');
  if (!ok) { cache.put('echecs', String(echecs + 1), 900); throw new Error('CODE'); }
  return { role: 'admin', id: '', nom: 'Administrateur', enfants: [] };
}
function moiPublic_(moi) { return { role: moi.role, id: moi.id, nom: moi.nom, enfants: moi.enfants }; }
function jeton_() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 64); }

function acces_(pid, action) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(28000)) throw new Error('BUSY');
  try {
    const T = {}, X = load_('Parents', T), i = X.idx[pid];
    if (i === undefined) throw new Error('Personne inconnue (attends quelques secondes que la fiche soit enregistrée).');
    const H = function (h) { return X.head.indexOf(h); }, r = X.rows[i];
    if (action === 'lien' && !r[H('jeton')]) { r[H('jeton')] = jeton_(); r[H('appareils')] = '[]'; }
    else if (action === 'nouveau' || action === 'retablir') { r[H('jeton')] = jeton_(); r[H('appareils')] = '[]'; r[H('actif')] = 'oui'; }
    else if (action === 'couper') {
      r[H('jeton')] = ''; r[H('appareils')] = '[]'; r[H('actif')] = 'non';
      /* V5.0 : couper l'accès révoque aussi immédiatement ses notifications push */
      revokePushForParent_(pid, T);
    }
    else if (action !== 'lien') throw new Error('Action inconnue.');
    r[H('majLe')] = new Date().toISOString();
    X.dirty = true;
    Object.keys(T).forEach(function (t) { if (T[t].dirty) write_(T[t]); });
    return { jeton: action === 'couper' ? '' : r[H('jeton')] };
  } finally { lock.releaseLock(); }
}

/* Contrôle des permissions côté serveur (admin / coach / parent) */
function droit_(op, moi, T) {
  if (!op || !op.op) return op;
  if (op.t === 'Push') throw new Error('Accès direct à Push refusé.');
  if (op.op === 'put' && op.t === 'Parents' && op.row) { op.row = Object.assign({}, op.row); delete op.row.jeton; delete op.row.appareils; }
  if (op.op === 'put' && op.t === 'Propositions' && moi.role === 'admin' && op.row) { op.row = { id: op.row.id, statut: op.row.statut }; }
  if (moi.role === 'admin') return op;

  if (moi.role === 'coach') {
    const admOnly = new Error('Réservé à l\'administrateur.');
    if ((op.op === 'put' || op.op === 'del') && ['Rencontres', 'Matchs', 'Buts', 'Joueurs'].indexOf(op.t) >= 0) return op;
    if (op.op === 'img') {
      if (op.type !== 'photo' || String(op.data || '').length > 4000000) throw admOnly;
      return op;
    }
    if (op.op === 'del' && op.t === 'Images') return op;
    if (op.op === 'put' && op.t === 'Saisons' && op.row && op.row.id && Array.isArray(op.row.effectif)) {
      if (load_('Saisons', T).idx[String(op.row.id)] === undefined) throw admOnly;
      return { op: 'put', t: 'Saisons', row: { id: String(op.row.id), effectif: op.row.effectif.map(String) } };
    }
    throw admOnly;
  }

  const lecture = new Error('Consultation seule : modification refusée.');
  if (op.op === 'put' && op.t === 'Parents') {
    if (!op.row || String(op.row.id) !== moi.id) throw lecture;
    const J = load_('Joueurs', T), enf = (Array.isArray(op.row.enfants) ? op.row.enfants : []).map(String).filter(function (j) { return J.idx[j] !== undefined; });
    if (enf.length > 2) throw new Error('2 enfants au maximum.');
    moi.enfants = enf;
    return { op: 'put', t: 'Parents', row: { id: moi.id, enfants: enf } };
  }
  if (op.op === 'img') {
    if ((op.type !== 'photo' && op.type !== 'proposition') || String(op.data || '').length > 4000000) throw lecture;
    return op;
  }
  /* V5.9.1 : un parent peut modifier la photo, le prénom, le numéro et le poste de SON enfant (sans validation admin) */
  if (op.op === 'put' && op.t === 'Joueurs') {
    const r = op.row || {}, pid = String(r.id || '');
    if (!pid || (moi.enfants || []).indexOf(pid) < 0) throw new Error('Modification réservée à ton enfant.');
    const safe = { id: pid };
    if ('photo' in r) safe.photo = r.photo;
    if ('photoCadre' in r) safe.photoCadre = r.photoCadre;
    if ('nom' in r) {
      const nom = String(r.nom == null ? '' : r.nom).trim();
      if (!nom || nom.length > 60) throw new Error('Prénom invalide.');
      safe.nom = nom;
    }
    if ('numero' in r) {
      const num = String(r.numero == null ? '' : r.numero).trim();
      if (!/^\d{0,3}$/.test(num)) throw new Error('Numéro invalide.');
      safe.numero = num;
    }
    if ('poste' in r) {
      const pos = String(r.poste == null ? '' : r.poste).trim();
      if (['GB', 'DEF', 'MIL', 'ATT'].indexOf(pos) < 0) throw new Error('Poste invalide.');
      safe.poste = pos;
    }
    if (Object.keys(safe).length <= 1) throw lecture;
    return { op: 'put', t: 'Joueurs', row: safe };
  }
  if (op.op === 'del' && op.t === 'Images') {
    const imgId = String(op.id || '');
    if (!imgId) throw lecture;
    const XJ = load_('Joueurs', T), phCol = XJ.head.indexOf('photo');
    const isKidPhoto = (moi.enfants || []).some(function (pid) {
      const idx = XJ.idx[String(pid)];
      return idx !== undefined && phCol >= 0 && String(XJ.rows[idx][phCol] || '') === imgId;
    });
    if (!isKidPhoto) throw lecture;
    return op;
  }
  if (op.op === 'put' && op.t === 'Propositions') {
    const r = op.row || {};
    if (!r.id || load_('Propositions', T).idx[String(r.id)] !== undefined) throw lecture;
    if (String(r.parent) !== moi.id || (moi.enfants || []).indexOf(String(r.joueur)) < 0) throw new Error('Photo seulement pour ton enfant.');
    return { op: 'put', t: 'Propositions', row: { id: r.id, joueur: r.joueur, parent: moi.id, image: r.image, cadre: r.cadre, statut: 'attente', creeLe: new Date().toISOString() } };
  }
  throw lecture;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function sync_(ops, moi, dev) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(28000)) throw new Error('BUSY');
  let pushPlan = null;
  let out = null;
  try {
    const T = {}, res = [];
    /* V5.0 : capture de l'état avant écriture pour détecter précisément les déclencheurs de notifications */
    const pre = snapshotForPush_(ops, T);
    ops.forEach(function (op, i) { try { applyOp_(droit_(op, moi, T), T); res[i] = ''; } catch (e) { res[i] = msg_(e); } });
    /* Si un parent vient de changer ses enfants, on met à jour ses jetons Push */
    ops.forEach(function (op, i) {
      if (!res[i] && op && op.op === 'put' && op.t === 'Parents' && op.row && op.row.id && Array.isArray(op.row.enfants)) {
        syncPushKidsForParent_(String(op.row.id), op.row.enfants.map(String), T);
      }
    });
    Object.keys(T).forEach(function (t) {
      if (!T[t].dirty) return;
      try { write_(T[t]); }
      catch (e) {
        const m = 'Écriture de l\'onglet ' + t + ' impossible : ' + msg_(e);
        ops.forEach(function (op, i) { if (!res[i] && op && (op.t === t || (op.op === 'img' && t === 'Images'))) res[i] = m; });
        delete T[t];
      }
    });
    /* Préparer les notifications à envoyer (envoyées juste après libération du verrou pour ne pas ralentir les autres appels) */
    try { pushPlan = buildPushPlan_(ops, res, pre, T, moi, dev); } catch (e) { pushPlan = null; }
    out = { tables: exportPour_(readAll_(T), moi, T), results: res, version: VERSION_SCRIPT, serverTime: Date.now(), moi: moiPublic_(moi) };
    if (moi.role === 'admin') {
      out.sheetUrl = SpreadsheetApp.getActive().getUrl();
      out.pushStats = pushStats_(T);
    }
  } finally {
    lock.releaseLock();
  }
  /* Envoi HTTP FCM hors verrou (rapide, en parallèle) + journal du dernier envoi + nettoyage des jetons expirés */
  if (pushPlan && pushPlan.length) {
    try {
      const r = sendPushBatch_(pushPlan, true);
      if (r.bad.length) cleanupBadTokens_(r.bad);
      try {
        CacheService.getScriptCache().put('push_last', JSON.stringify({
          at: Date.now(),
          kind: pushPlan[0].kind || '',
          title: String(pushPlan[0].title || '').slice(0, 80),
          sent: r.ok,
          total: pushPlan.length,
          err: r.err || ''
        }), 86400 * 7);
      } catch (e) {}
    } catch (e) {
      try {
        CacheService.getScriptCache().put('push_last', JSON.stringify({
          at: Date.now(),
          kind: pushPlan[0].kind || '',
          title: String(pushPlan[0].title || '').slice(0, 80),
          sent: 0,
          total: pushPlan.length,
          err: msg_(e).slice(0, 120)
        }), 86400 * 7);
      } catch (e2) {}
    }
  }
  return out;
}

function applyOp_(op, T) {
  if (!op || !op.op) return;
  if (op.op === 'put') return put_(op.t, op.row, T);
  if (op.op === 'del') return del_(op.t, op.id, T);
  if (op.op === 'img') return putImage_(op.id, op.data, op.type, T);
}

function load_(t, T) {
  if (!TABLES[t]) throw new Error('Onglet inconnu : ' + t);
  if (T[t]) return T[t];
  const sh = sheet_(t), head = TABLES[t];
  const n = Math.max(0, sh.getLastRow() - 1);
  const rows = n > 0 ? sh.getRange(2, 1, n, head.length).getValues().map(function (r) {
    return r.map(function (v) { return v instanceof Date ? v.toISOString() : (v === null || v === undefined ? '' : String(v)); });
  }).filter(function (r) { return r[0] !== ''; }) : [];
  const idx = {};
  rows.forEach(function (r, i) { idx[r[0]] = i; });
  T[t] = { t: t, sh: sh, head: head, rows: rows, idx: idx, n: n, dirty: false };
  return T[t];
}

function write_(X) {
  const w = X.head.length;
  if (X.rows.length) X.sh.getRange(2, 1, X.rows.length, w).setNumberFormat('@').setValues(X.rows);
  if (X.n > X.rows.length) X.sh.getRange(2 + X.rows.length, 1, X.n - X.rows.length, w).clearContent();
  X.n = X.rows.length; X.dirty = false;
}

function put_(t, row, T) {
  if (!row || !row.id) return;
  if (t !== 'Supprimes' && t !== 'Reglages' && t !== 'Push' && supprime_(t, row.id, T)) return;
  const X = load_(t, T), jc = JSON_COLS[t] || [], id = String(row.id);
  const i = X.idx[id];
  const cur = i === undefined ? X.head.map(function () { return ''; }) : X.rows[i].slice();
  X.head.forEach(function (h, k) {
    if (h === 'majLe') { cur[k] = new Date().toISOString(); return; }
    if (!(h in row)) return;
    let v = row[h];
    if (v === null || v === undefined) v = '';
    else if (jc.indexOf(h) >= 0) v = JSON.stringify(v);
    else if (typeof v === 'boolean') v = v ? 'oui' : 'non';
    v = String(v);
    if (v.length > 49000) throw new Error('Valeur trop longue pour une cellule (' + t + '.' + h + ')');
    cur[k] = v;
  });
  cur[0] = id;
  if (i === undefined) { X.idx[id] = X.rows.length; X.rows.push(cur); } else X.rows[i] = cur;
  X.dirty = true;
}

function del_(t, id, T) {
  if (!id) return;
  const X = load_(t, T), i = X.idx[String(id)];
  if (t !== 'Supprimes' && t !== 'Reglages' && t !== 'Push' && !supprime_(t, id, T)) put_('Supprimes', { id: t + ':' + id, table: t, supprimeLe: new Date().toISOString() }, T);
  if (i === undefined) return;
  if (t === 'Images' && X.rows[i][1]) { try { DriveApp.getFileById(String(X.rows[i][1])).setTrashed(true); } catch (e) {} }
  X.rows.splice(i, 1);
  X.idx = {}; X.rows.forEach(function (r, j) { X.idx[r[0]] = j; });
  X.dirty = true;
}

function supprime_(t, id, T) { return load_('Supprimes', T).idx[t + ':' + id] !== undefined; }

function putImage_(id, dataUrl, type, T) {
  if (!id || !dataUrl || supprime_('Images', id, T)) return;
  const X = load_('Images', T), i = X.idx[String(id)];
  if (i !== undefined && X.rows[i][1]) return;
  const m = /^data:([^;]+);base64,(.*)$/.exec(String(dataUrl));
  if (!m) throw new Error('Image illisible.');
  const file = dossier_().createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], id));
  put_('Images', { id: id, fichier: file.getId(), type: type || '' }, T);
}

function image_(id) {
  const X = load_('Images', {}), i = X.idx[String(id)];
  if (i === undefined || !X.rows[i][1]) return null;
  const blob = DriveApp.getFileById(String(X.rows[i][1])).getBlob();
  return 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
}

function dossier_() {
  const it = DriveApp.getFoldersByName(DOSSIER_IMAGES);
  return it.hasNext() ? it.next() : DriveApp.createFolder(DOSSIER_IMAGES);
}

function exportPour_(tabs, moi, T) {
  let pushByParent = null;
  if (moi.role === 'admin') {
    pushByParent = {};
    try {
      const XP = load_('Push', T || {}), HP = function (h) { return XP.head.indexOf(h); };
      XP.rows.forEach(function (r) {
        if (String(r[HP('actif')]) === 'non' || !r[HP('token')]) return;
        const pid = String(r[HP('parent')] || '');
        if (!pid) return;
        pushByParent[pid] = (pushByParent[pid] || 0) + 1;
      });
    } catch (e) {}
  }
  tabs.Parents = (tabs.Parents || []).filter(function (p) { return moi.role === 'admin' || p.id === moi.id; }).map(function (p) {
    const o = { id: p.id, nom: p.nom, enfants: p.enfants || [], admin: p.admin, actif: p.actif, creeLe: p.creeLe };
    if (moi.role === 'admin') {
      o.lien = p.jeton ? 'oui' : '';
      o.appareils = (p.appareils || []).length;
      o.pushCount = pushByParent && pushByParent[p.id] ? pushByParent[p.id] : 0;
    }
    return o;
  });
  if (moi.role !== 'admin') tabs.Propositions = (tabs.Propositions || []).filter(function (x) { return x.parent === moi.id; });
  return tabs;
}

function readAll_(T) {
  T = T || {};
  const out = {};
  Object.keys(TABLES).forEach(function (t) {
    if (PRIVES.indexOf(t) >= 0) return;
    const X = load_(t, T), jc = JSON_COLS[t] || [];
    out[t] = X.rows.map(function (r) {
      const o = {};
      X.head.forEach(function (h, k) {
        let v = r[k] === undefined ? '' : r[k];
        if (jc.indexOf(h) >= 0) { try { v = v ? JSON.parse(v) : null; } catch (e) { v = null; } }
        o[h] = v;
      });
      return o;
    });
  });
  return out;
}

function sheet_(t) {
  const ss = SpreadsheetApp.getActive();
  const head = TABLES[t];
  let sh = ss.getSheetByName(t);
  if (!sh) {
    sh = ss.insertSheet(t);
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange(1, 1, Math.max(sh.getMaxRows(), 2), head.length).setNumberFormat('@');
    return sh;
  }
  const lastCol = Math.max(sh.getLastColumn(), 1);
  const cur = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  if (cur.length < head.length || cur.slice(0, head.length).join('|') !== head.join('|')) {
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
  }
  return sh;
}

/* =====================================================================
   V5.0 : NOTIFICATIONS WEB PUSH (Firebase Cloud Messaging HTTP v1)
   ===================================================================== */

function rowObj_(X, i) {
  if (i === undefined || !X.rows[i]) return null;
  const r = X.rows[i], jc = JSON_COLS[X.t] || [], o = {};
  X.head.forEach(function (h, k) {
    let v = r[k] === undefined ? '' : r[k];
    if (jc.indexOf(h) >= 0) { try { v = v ? JSON.parse(v) : null; } catch (e) { v = null; } }
    o[h] = v;
  });
  return o;
}

function fcmCfg_() {
  const sp = PropertiesService.getScriptProperties();
  const raw = sp.getProperty('FCM_SERVICE_ACCOUNT') || '';
  let pid = '', email = '', key = '';
  if (raw) {
    try {
      const j = JSON.parse(raw);
      pid = String(j.project_id || '');
      email = String(j.client_email || '');
      key = String(j.private_key || '');
    } catch (e) {}
  }
  if (!pid) pid = String(sp.getProperty('FCM_PROJECT_ID') || '');
  if (!email) email = String(sp.getProperty('FCM_CLIENT_EMAIL') || '');
  if (!key) key = String(sp.getProperty('FCM_PRIVATE_KEY') || '');
  key = key.replace(/\\n/g, '\n').trim();
  if (!pid || !email || !key) return null;
  return { projectId: pid, clientEmail: email, privateKey: key };
}

function b64url_(bytes) {
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, '');
}

function fcmAccessToken_(cfg) {
  const cache = CacheService.getScriptCache();
  const cached = cache.get('fcm_at');
  if (cached) return cached;
  const now = Math.floor(Date.now() / 1000);
  const head = b64url_(Utilities.newBlob(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).getBytes());
  const claim = b64url_(Utilities.newBlob(JSON.stringify({
    iss: cfg.clientEmail,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600
  })).getBytes());
  const unsigned = head + '.' + claim;
  const sig = b64url_(Utilities.computeRsaSha256Signature(unsigned, cfg.privateKey));
  const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', {
    method: 'post',
    payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: unsigned + '.' + sig },
    muteHttpExceptions: true
  });
  const data = JSON.parse(res.getContentText() || '{}');
  if (!data.access_token) throw new Error('Jeton Firebase refusé : ' + (data.error_description || data.error || res.getResponseCode()));
  cache.put('fcm_at', data.access_token, 3000);
  return data.access_token;
}

function tokenId_(token) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(token));
  return 'P' + Utilities.base64EncodeWebSafe(digest).replace(/[^A-Za-z0-9]/g, '').slice(0, 20);
}

function registerPush_(token, opts, moi, dev) {
  token = String(token || '').trim();
  if (token.length < 20) throw new Error('Jeton de notification invalide.');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(28000)) throw new Error('BUSY');
  try {
    const T = {}, X = load_('Push', T), H = function (h) { return X.head.indexOf(h); };
    const id = tokenId_(token);
    /* Supprime un éventuel ancien jeton du même appareil pour éviter les doublons */
    if (dev) {
      const toDel = [];
      X.rows.forEach(function (r) { if (String(r[0]) !== id && String(r[H('dev')]) === dev) toDel.push(String(r[0])); });
      toDel.forEach(function (oldId) { del_('Push', oldId, T); });
    }
    const prefs = (opts && typeof opts.prefs === 'object' && opts.prefs) ? opts.prefs : {};
    const appareil = String((opts && opts.appareil) || '').slice(0, 40);
    let kids = Array.isArray(moi.enfants) ? moi.enfants.slice(0, 2) : [];
    if (!kids.length && moi.role === 'admin') {
      const sv = regVal_(T, 'suivi');
      if (sv) kids = [sv];
    }
    put_('Push', {
      id: id,
      token: token,
      parent: moi.id || '',
      role: moi.role || 'parent',
      enfants: kids,
      prefs: prefs,
      appareil: appareil,
      dev: dev || '',
      actif: 'oui'
    }, T);
    if (T.Push && T.Push.dirty) write_(T.Push);
    return { registered: true, pushReady: !!fcmCfg_() };
  } finally { lock.releaseLock(); }
}

function unregisterPush_(token, moi, dev) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(28000)) throw new Error('BUSY');
  try {
    const T = {}, X = load_('Push', T), H = function (h) { return X.head.indexOf(h); };
    const id = token ? tokenId_(token) : '';
    const toDel = [];
    X.rows.forEach(function (r) {
      if ((id && String(r[0]) === id) || (dev && String(r[H('dev')]) === dev && String(r[H('parent')]) === String(moi.id || ''))) {
        toDel.push(String(r[0]));
      }
    });
    toDel.forEach(function (x) { del_('Push', x, T); });
    if (T.Push && T.Push.dirty) write_(T.Push);
    return { unregistered: true };
  } finally { lock.releaseLock(); }
}

function revokePushForParent_(pid, T) {
  if (!pid) return;
  const X = load_('Push', T), H = function (h) { return X.head.indexOf(h); };
  const toDel = [];
  X.rows.forEach(function (r) { if (String(r[H('parent')]) === String(pid)) toDel.push(String(r[0])); });
  toDel.forEach(function (id) { del_('Push', id, T); });
}

function syncPushKidsForParent_(pid, kids, T) {
  if (!pid) return;
  const X = load_('Push', T), H = function (h) { return X.head.indexOf(h); };
  const jKids = JSON.stringify(kids || []);
  X.rows.forEach(function (r) {
    if (String(r[H('parent')]) === String(pid) && String(r[H('enfants')]) !== jKids) {
      r[H('enfants')] = jKids;
      r[H('majLe')] = new Date().toISOString();
      X.dirty = true;
    }
  });
}

function pushStats_(T) {
  const X = load_('Push', T), H = function (h) { return X.head.indexOf(h); };
  let total = 0, parents = 0, coachs = 0, admins = 0;
  X.rows.forEach(function (r) {
    if (String(r[H('actif')]) === 'non' || !r[H('token')]) return;
    total++;
    const role = String(r[H('role')] || 'parent');
    if (role === 'admin') admins++;
    else if (role === 'coach') coachs++;
    else parents++;
  });
  let last = null;
  try { const raw = CacheService.getScriptCache().get('push_last'); if (raw) last = JSON.parse(raw); } catch (e) {}
  return { ready: !!fcmCfg_(), total: total, parents: parents, coachs: coachs, admins: admins, last: last };
}

function testPush_(token, moi) {
  token = String(token || '').trim();
  if (token.length < 20) throw new Error('Active d\'abord les notifications sur ce téléphone.');
  const cfg = fcmCfg_();
  if (!cfg) throw new Error('Clé Firebase manquante côté serveur (Propriété du script FCM_SERVICE_ACCOUNT).');
  const bad = sendPushBatch_([{
    token: token,
    title: '🔔 Test · Dans la Lucarne',
    body: 'Tout fonctionne' + (moi && moi.nom ? ' ' + moi.nom : '') + ' ! Tu recevras ici les coups d\'envoi et résultats.',
    url: '#home',
    tag: 'test-push',
    vibrate: 'kickoff',
    kind: 'test'
  }]);
  if (bad.length) {
    cleanupBadTokens_(bad);
    throw new Error('Jeton expiré : désactive puis réactive les notifications.');
  }
  return { sent: true };
}

function sendPushBatch_(messages, withStats) {
  if (!messages || !messages.length) return withStats ? { bad: [], ok: 0, err: '' } : [];
  const cfg = fcmCfg_();
  if (!cfg) return withStats ? { bad: [], ok: 0, err: 'FCM non configuré' } : [];
  const accessToken = fcmAccessToken_(cfg);
  const url = 'https://fcm.googleapis.com/v1/projects/' + encodeURIComponent(cfg.projectId) + '/messages:send';
  const reqs = messages.map(function (m) {
    return {
      url: url,
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + accessToken },
      muteHttpExceptions: true,
      payload: JSON.stringify({
        message: {
          token: m.token,
          data: {
            title: String(m.title || APP),
            body: String(m.body || ''),
            url: String(m.url || '#home'),
            tag: String(m.tag || ''),
            vibrate: String(m.vibrate || 'kickoff'),
            kind: String(m.kind || '')
          },
          webpush: {
            headers: { Urgency: 'high', TTL: '3600' }
          }
        }
      })
    };
  });
  const resps = UrlFetchApp.fetchAll(reqs);
  const bad = [];
  let ok = 0, err = '';
  resps.forEach(function (r, idx) {
    const code = r.getResponseCode();
    if (code >= 200 && code < 300) { ok++; return; }
    const txt = r.getContentText() || '';
    if (!err) err = 'HTTP ' + code + ' ' + txt.slice(0, 90);
    if (code === 404 || txt.indexOf('UNREGISTERED') >= 0 || txt.indexOf('INVALID_ARGUMENT') >= 0 || txt.indexOf('registration-token-not-registered') >= 0) {
      bad.push(messages[idx].token);
    }
  });
  return withStats ? { bad: bad, ok: ok, err: err } : bad;
}

function cleanupBadTokens_(badTokens) {
  if (!badTokens || !badTokens.length) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  try {
    const T = {}, X = load_('Push', T), H = function (h) { return X.head.indexOf(h); };
    const set = {};
    badTokens.forEach(function (t) { set[String(t)] = true; });
    const toDel = [];
    X.rows.forEach(function (r) { if (set[String(r[H('token')])]) toDel.push(String(r[0])); });
    toDel.forEach(function (id) { del_('Push', id, T); });
    if (T.Push && T.Push.dirty) write_(T.Push);
  } finally { lock.releaseLock(); }
}

/* ---------- Détection automatique des événements dans sync_() ---------- */

function snapshotForPush_(ops, T) {
  const pre = { match: {}, event: {}, goalExists: {}, propExists: {}, playerPhoto: {}, parentKids: {} };
  if (!ops || !ops.length || !fcmCfg_()) return pre;
  const need = {};
  ops.forEach(function (op) {
    if (!op || op.op !== 'put' || !op.row || !op.row.id) return;
    if (['Matchs', 'Rencontres', 'Buts', 'Propositions', 'Joueurs', 'Parents'].indexOf(op.t) >= 0) need[op.t] = true;
  });
  if (need.Matchs) {
    const XM = load_('Matchs', T);
    ops.forEach(function (op) {
      if (op && op.op === 'put' && op.t === 'Matchs' && op.row && op.row.id) {
        const id = String(op.row.id);
        if (!(id in pre.match)) pre.match[id] = rowObj_(XM, XM.idx[id]);
      }
    });
  }
  if (need.Rencontres) {
    const XE = load_('Rencontres', T);
    ops.forEach(function (op) {
      if (op && op.op === 'put' && op.t === 'Rencontres' && op.row && op.row.id) {
        const id = String(op.row.id);
        if (!(id in pre.event)) pre.event[id] = rowObj_(XE, XE.idx[id]);
      }
    });
  }
  if (need.Buts) {
    const XB = load_('Buts', T);
    ops.forEach(function (op) {
      if (op && op.op === 'put' && op.t === 'Buts' && op.row && op.row.id) {
        const id = String(op.row.id);
        if (!(id in pre.goalExists)) pre.goalExists[id] = XB.idx[id] !== undefined;
      }
    });
  }
  if (need.Propositions) {
    const XP = load_('Propositions', T);
    ops.forEach(function (op) {
      if (op && op.op === 'put' && op.t === 'Propositions' && op.row && op.row.id) {
        const id = String(op.row.id);
        if (!(id in pre.propExists)) pre.propExists[id] = XP.idx[id] !== undefined;
      }
    });
  }
  if (need.Joueurs) {
    const XJ = load_('Joueurs', T);
    ops.forEach(function (op) {
      if (op && op.op === 'put' && op.t === 'Joueurs' && op.row && op.row.id) {
        const id = String(op.row.id);
        if (!(id in pre.playerPhoto)) {
          const obj = rowObj_(XJ, XJ.idx[id]);
          pre.playerPhoto[id] = obj ? { photo: String(obj.photo || ''), photoCadre: JSON.stringify(obj.photoCadre || null) } : { photo: '', photoCadre: 'null' };
        }
      }
    });
  }
  if (need.Parents) {
    const XPa = load_('Parents', T);
    ops.forEach(function (op) {
      if (op && op.op === 'put' && op.t === 'Parents' && op.row && op.row.id) {
        const id = String(op.row.id);
        if (!(id in pre.parentKids)) {
          const obj = rowObj_(XPa, XPa.idx[id]);
          pre.parentKids[id] = obj && Array.isArray(obj.enfants) ? obj.enfants.map(String) : [];
        }
      }
    });
  }
  return pre;
}

function isRecentDate_(isoDate) {
  if (!isoDate) return true;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(isoDate));
  if (!m) return true;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0).getTime();
  return Math.abs(Date.now() - d) <= 36 * 3600 * 1000;
}

function regVal_(T, id) {
  const XR = load_('Reglages', T), i = XR.idx[id];
  return i === undefined ? '' : String(XR.rows[i][XR.head.indexOf('valeur')] || '');
}

function buildPushPlan_(ops, res, pre, T, moi, dev) {
  if (!ops || !ops.length || !fcmCfg_()) return [];
  if (regVal_(T, 'push_mute') === 'oui') return [];

  const XP = load_('Push', T);
  if (!XP.rows.length) return [];
  const subs = [];
  XP.rows.forEach(function (r, idx) {
    const o = rowObj_(XP, idx);
    if (!o || o.actif === 'non' || !o.token) return;
    /* Évite d'envoyer la notif sur le téléphone même qui vient de saisir l'action */
    if (dev && o.dev && String(o.dev) === String(dev)) return;
    o.prefs = (o.prefs && typeof o.prefs === 'object') ? o.prefs : {};
    o.enfants = Array.isArray(o.enfants) ? o.enfants.map(String) : [];
    subs.push(o);
  });
  if (!subs.length) return [];

  const cache = CacheService.getScriptCache();
  const once = function (key, ttl) {
    if (cache.get(key)) return false;
    cache.put(key, '1', ttl || 3600);
    return true;
  };
  const prefOn = function (sub, k, def) {
    return typeof sub.prefs[k] === 'boolean' ? sub.prefs[k] : def;
  };

  const XS = load_('Saisons', T), XJ = load_('Joueurs', T), XE = load_('Rencontres', T), XM = load_('Matchs', T), XB = load_('Buts', T);
  const pName = function (pid) {
    const o = rowObj_(XJ, XJ.idx[String(pid || '')]);
    return o && o.nom ? String(o.nom) : '';
  };
  const clubAbrev = function (ev) {
    const s = ev && ev.saison ? rowObj_(XS, XS.idx[String(ev.saison)]) : null;
    return (s && (s.abrev || s.club)) ? String(s.abrev || s.club) : 'NOUS';
  };
  const goalsOfMatch = function (mid) {
    const out = [];
    const H = function (h) { return XB.head.indexOf(h); };
    XB.rows.forEach(function (r, idx) { if (String(r[H('match')]) === String(mid)) out.push(rowObj_(XB, idx)); });
    return out;
  };
  const scoreOfMatch = function (m, gs) {
    if (gs && gs.length) {
      let p = 0, c = 0;
      gs.forEach(function (g) { if (g.camp === 'nous') p++; else if (g.camp === 'eux') c++; });
      return { p: p, c: c };
    }
    return { p: Number(m.butsPour || 0) || 0, c: Number(m.butsContre || 0) || 0 };
  };
  const scorersTxt = function (gs) {
    const cnt = {}, order = [];
    gs.forEach(function (g) {
      if (g.camp !== 'nous') return;
      const lbl = g.special === 'csc' ? 'CSC' : (pName(g.buteur) || 'But');
      if (!cnt[lbl]) { cnt[lbl] = 0; order.push(lbl); }
      cnt[lbl]++;
    });
    return order.map(function (n) { return cnt[n] > 1 ? n + ' ×' + cnt[n] : n; }).join(', ');
  };

  const plan = [];
  const seenM = {}, seenE = {}, seenG = {}, seenP = {}, seenJ = {}, seenPa = {};

  ops.forEach(function (op, i) {
    if (res[i] || !op || op.op !== 'put' || !op.row || !op.row.id) return;
    const id = String(op.row.id);

    /* --- 1. MATCHS : Coup d'envoi, Résultat final, Remplacement / Gardien --- */
    if (op.t === 'Matchs' && !seenM[id]) {
      seenM[id] = true;
      const m = rowObj_(XM, XM.idx[id]);
      if (!m) return;
      const ev = rowObj_(XE, XE.idx[String(m.rencontre || '')]);
      if (!ev || !isRecentDate_(ev.date)) return;
      const prev = pre.match[id] || null;
      const prevSt = prev ? String(prev.statut || '') : '';
      const curSt = String(m.statut || '');
      const ab = clubAbrev(ev), adv = String(m.adversaire || 'Adversaire');

      /* 1a. Coup d'envoi */
      if (curSt === 'en_cours' && prevSt !== 'en_cours' && once('pk:' + id, 3600)) {
        const ctx = ev.type === 'amical' ? 'Match amical' : (ev.titre || 'Rencontre');
        subs.forEach(function (sub) {
          if (!prefOn(sub, 'kickoff', true)) return;
          plan.push({
            token: sub.token,
            title: '🔴 Coup d\'envoi · ' + ab + ' vs ' + adv,
            body: ctx + ' · Le match démarre, suis le Score en direct !',
            url: '#live=' + id,
            tag: 'match-' + id,
            vibrate: 'kickoff',
            kind: 'kickoff'
          });
        });
      }

      /* 1b. Résultat final */
      if (curSt === 'termine' && prevSt !== 'termine' && once('pr:' + id, 3600)) {
        const gs = goalsOfMatch(id), sc = scoreOfMatch(m, gs);
        let tabStr = '', win = sc.p > sc.c, draw = sc.p === sc.c;
        if (draw && m.tab && (Number(m.tab.nous || 0) || Number(m.tab.eux || 0))) {
          const tn = Number(m.tab.nous || 0), te = Number(m.tab.eux || 0);
          tabStr = ' (' + tn + '–' + te + ' TAB)';
          win = tn > te; draw = tn === te;
        }
        const title = win
          ? '🏆 Victoire ' + sc.p + '–' + sc.c + tabStr + ' face à ' + adv + ' !'
          : draw
            ? '🤝 Match nul ' + sc.p + '–' + sc.c + ' face à ' + adv
            : '🏁 Fin du match · ' + sc.p + '–' + sc.c + tabStr + ' face à ' + adv;
        const scTxt = scorersTxt(gs);
        const body = (scTxt ? 'Buteurs : ' + scTxt + ' · ' : '') + 'Voir le résumé & les Highlights';
        subs.forEach(function (sub) {
          if (!prefOn(sub, 'result', true)) return;
          plan.push({
            token: sub.token,
            title: title,
            body: body,
            url: '#live=' + id,
            tag: 'match-' + id,
            vibrate: 'result',
            kind: 'result'
          });
        });
      }

      /* 1c. Changement en direct (entrée en jeu / passage gardien pour l'enfant du parent) */
      if (curSt === 'en_cours' && prevSt === 'en_cours') {
        const curH = m.compo && Array.isArray(m.compo.hist) ? m.compo.hist : [];
        const preH = prev && prev.compo && Array.isArray(prev.compo.hist) ? prev.compo.hist : [];
        if (curH.length > preH.length && curH.length >= 2) {
          const last = curH[curH.length - 1] || {}, before = curH[curH.length - 2] || {};
          const curP = last.places || {}, preP = before.places || {};
          const curGk = String(curP['0'] || ''), preGk = String(preP['0'] || '');
          const preSet = {}; Object.keys(preP).forEach(function (k) { if (preP[k]) preSet[String(preP[k])] = true; });
          const curSet = {}; Object.keys(curP).forEach(function (k) { if (curP[k]) curSet[String(curP[k])] = true; });
          const minTxt = last.min ? ' (' + last.min + 'e)' : '';
          subs.forEach(function (sub) {
            if (!prefOn(sub, 'kid', true) || !sub.enfants.length) return;
            sub.enfants.forEach(function (kid) {
              const kn = pName(kid); if (!kn) return;
              if (curGk === kid && preGk !== kid) {
                plan.push({
                  token: sub.token,
                  title: '🧤 ' + kn + ' passe dans les cages !',
                  body: ab + ' vs ' + adv + minTxt + ' · Allez ' + kn + ' !',
                  url: '#live=' + id,
                  tag: 'sub-' + id,
                  vibrate: 'kickoff',
                  kind: 'kid'
                });
              } else if (curSet[kid] && !preSet[kid]) {
                plan.push({
                  token: sub.token,
                  title: '🔄 ' + kn + ' entre en jeu !',
                  body: ab + ' vs ' + adv + minTxt + ' · Suis le Score en direct',
                  url: '#live=' + id,
                  tag: 'sub-' + id,
                  vibrate: 'kickoff',
                  kind: 'kid'
                });
              }
            });
          });
        }
      }
    }

    /* --- 2. BUTS : Actions de mon enfant / Tous les buts en direct --- */
    if (op.t === 'Buts' && !seenG[id] && !pre.goalExists[id]) {
      seenG[id] = true;
      const g = rowObj_(XB, XB.idx[id]);
      if (!g) return;
      const m = rowObj_(XM, XM.idx[String(g.match || '')]);
      if (!m || String(m.statut) !== 'en_cours') return;
      const ev = rowObj_(XE, XE.idx[String(m.rencontre || '')]);
      if (!ev || !isRecentDate_(ev.date)) return;
      if (!once('pg:' + id, 600)) return;
      const ab = clubAbrev(ev), adv = String(m.adversaire || 'Adversaire');
      const gs = goalsOfMatch(m.id), sc = scoreOfMatch(m, gs);
      const min = Number(g.minute || 0), minTxt = min ? ' (' + min + 'e)' : '';
      const scStr = ab + ' ' + sc.p + '–' + sc.c + ' ' + adv;
      const scorerId = String(g.buteur || ''), assistId = String(g.passeur || '');
      const scorerN = g.special === 'csc' ? 'CSC adverse' : (pName(scorerId) || 'Un joueur');
      const assistN = pName(assistId);

      subs.forEach(function (sub) {
        const isMyScorer = g.camp === 'nous' && scorerId && sub.enfants.indexOf(scorerId) >= 0;
        const isMyAssist = g.camp === 'nous' && assistId && sub.enfants.indexOf(assistId) >= 0;
        if (prefOn(sub, 'kid', true) && (isMyScorer || isMyAssist)) {
          if (isMyScorer) {
            plan.push({
              token: sub.token,
              title: '⭐ BUT DE ' + scorerN.toUpperCase() + ' !' + minTxt,
              body: scStr + (assistN ? ' · Passe décisive de ' + assistN : ' · Suis le Score en direct !'),
              url: '#live=' + m.id,
              tag: 'goal-' + m.id,
              vibrate: 'goal',
              kind: 'kid'
            });
          } else {
            plan.push({
              token: sub.token,
              title: '👟 Passe décisive de ' + assistN + ' !' + minTxt,
              body: 'But de ' + scorerN + ' · ' + scStr,
              url: '#live=' + m.id,
              tag: 'goal-' + m.id,
              vibrate: 'goal',
              kind: 'kid'
            });
          }
        } else if (prefOn(sub, 'goals', false)) {
          if (g.camp === 'nous') {
            plan.push({
              token: sub.token,
              title: '⚽ BUT ' + ab + ' !' + minTxt,
              body: scorerN + (assistN ? ' (passe ' + assistN + ')' : '') + ' · ' + scStr,
              url: '#live=' + m.id,
              tag: 'goal-' + m.id,
              vibrate: 'goal',
              kind: 'goals'
            });
          } else {
            plan.push({
              token: sub.token,
              title: '🔴 But ' + adv + minTxt,
              body: scStr + ' · Allez ' + ab + ' !',
              url: '#live=' + m.id,
              tag: 'goal-' + m.id,
              vibrate: 'kickoff',
              kind: 'goals'
            });
          }
        }
      });
    }

    /* --- 3. RENCONTRES : Fin de plateau / tournoi --- */
    if (op.t === 'Rencontres' && !seenE[id]) {
      seenE[id] = true;
      const ev = rowObj_(XE, XE.idx[id]);
      if (!ev || (ev.type !== 'plateau' && ev.type !== 'tournoi') || !isRecentDate_(ev.date)) return;
      const prev = pre.event[id] || null;
      if (String(ev.statut) === 'termine' && (!prev || String(prev.statut) !== 'termine') && once('pe:' + id, 3600)) {
        let v = 0, n = 0, d = 0;
        const HM = function (h) { return XM.head.indexOf(h); };
        XM.rows.forEach(function (r, idx) {
          if (String(r[HM('rencontre')]) !== id || String(r[HM('statut')]) !== 'termine') return;
          const mm = rowObj_(XM, idx), sc = scoreOfMatch(mm, goalsOfMatch(mm.id));
          if (sc.p > sc.c) v++; else if (sc.p < sc.c) d++; else n++;
        });
        const lbl = ev.type === 'tournoi' ? 'Tournoi' : 'Plateau';
        const rank = ev.classement ? ' · ' + ev.classement + (Number(ev.classement) === 1 ? 'er' : 'e') : '';
        subs.forEach(function (sub) {
          if (!prefOn(sub, 'event', true)) return;
          plan.push({
            token: sub.token,
            title: '🏆 Fin du ' + lbl + ' · ' + (ev.titre || lbl) + rank,
            body: 'Bilan : ' + v + 'V ' + n + 'N ' + d + 'D · Le compte rendu et le Film sont prêts !',
            url: '#event=' + id,
            tag: 'event-' + id,
            vibrate: 'result',
            kind: 'event'
          });
        });
      }
    }

    /* --- 4. PROPOSITIONS (anciens envois en attente) --- */
    if (op.t === 'Propositions' && !seenP[id] && !pre.propExists[id]) {
      seenP[id] = true;
      const pr = rowObj_(load_('Propositions', T), load_('Propositions', T).idx[id]);
      if (!pr || String(pr.statut) !== 'attente') return;
      if (!once('pp:' + id, 3600)) return;
      const kn = pName(pr.joueur) || 'un joueur';
      const parN = (moi && moi.nom) ? moi.nom : 'Un parent';
      subs.forEach(function (sub) {
        if (sub.role !== 'admin' || !prefOn(sub, 'a_photo', true)) return;
        plan.push({
          token: sub.token,
          title: '📸 Nouvelle photo à valider',
          body: parN + ' a proposé une photo pour ' + kn + '.',
          url: '#props',
          tag: 'prop-' + id,
          vibrate: 'kickoff',
          kind: 'a_photo'
        });
      });
    }

    /* --- 5. V5.9 : Photo ajoutée ou modifiée directement (Admin uniquement) --- */
    if (op.t === 'Joueurs' && !seenJ[id]) {
      const r = op.row || {};
      if (!('photo' in r) && !('photoCadre' in r)) return;
      const prevPh = pre.playerPhoto[id] || { photo: '', photoCadre: 'null' };
      const afterJ = rowObj_(load_('Joueurs', T), load_('Joueurs', T).idx[id]);
      if (!afterJ) return;
      const newPh = String(afterJ.photo || ''), newCad = JSON.stringify(afterJ.photoCadre || null);
      if (!newPh) return; // suppression de photo : pas d'alerte "nouvelle photo"
      if (newPh === prevPh.photo && newCad === prevPh.photoCadre) return;
      seenJ[id] = true;
      const isAdded = !prevPh.photo;
      if (!once('jp:' + id + ':' + newPh + ':' + newCad.length, 60)) return;
      const kn = pName(id) || String(afterJ.nom || 'un joueur');
      const actor = (moi && moi.nom) ? moi.nom : 'Un parent';
      subs.forEach(function (sub) {
        if (sub.role !== 'admin' || !prefOn(sub, 'a_photo', true)) return;
        if (moi && moi.role === 'admin' && sub.dev && dev && sub.dev === dev) return;
        plan.push({
          token: sub.token,
          title: isAdded ? '📸 Nouvelle photo ajoutée' : '📸 Photo modifiée',
          body: actor + (isAdded ? ' a ajouté une photo pour ' : ' a modifié la photo de ') + kn + '.',
          url: '#fiche=' + id,
          tag: 'photo-' + id,
          vibrate: 'kickoff',
          kind: 'a_photo'
        });
      });
    }

    /* --- 6. V5.9 : Premier choix d'enfant par un parent (Admin uniquement) --- */
    if (op.t === 'Parents' && !seenPa[id] && Array.isArray(op.row && op.row.enfants)) {
      const prevKids = pre.parentKids[id] || [];
      const afterPa = rowObj_(load_('Parents', T), load_('Parents', T).idx[id]);
      if (!afterPa) return;
      const newKids = Array.isArray(afterPa.enfants) ? afterPa.enfants.map(String) : [];
      if (prevKids.length > 0 || newKids.length === 0) return;
      seenPa[id] = true;
      if (!once('ap:' + id + ':' + newKids.join(','), 3600)) return;
      const parN = String(afterPa.nom || (moi && moi.nom) || 'Un parent');
      const kidNames = newKids.map(function (k) { return pName(k) || 'un joueur'; }).join(' et ');
      subs.forEach(function (sub) {
        if (sub.role !== 'admin' || !prefOn(sub, 'a_parent', true)) return;
        plan.push({
          token: sub.token,
          title: '👋 Nouveau parent connecté',
          body: parN + ' a ouvert l\'application et suit ' + kidNames + '.',
          url: '#parents',
          tag: 'parent-' + id,
          vibrate: 'kickoff',
          kind: 'a_parent'
        });
      });
    }
  });

  return plan;
}
