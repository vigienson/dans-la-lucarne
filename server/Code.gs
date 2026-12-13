/* =====================================================================
   Dans la Lucarne : serveur (Google Apps Script rattaché au Google Sheet)
   ---------------------------------------------------------------------
   1. Choisir un code ADMINISTRATEUR ci-dessous (8 caractères ou plus). Il ne va jamais sur GitHub :
      on le tape une seule fois sur son téléphone. Les parents et coachs, eux, reçoivent un lien personnel.
   2. Lancer une fois la fonction « installer » (bouton Exécuter).
   3. Déployer > Gérer les déploiements > Nouvelle version > Application Web
      (Exécuter en tant que : moi ; Qui peut accéder : Tout le monde).
   ===================================================================== */

const CODE_ACCES = 'A_CHANGER';   // ← Thomas : remplace A_CHANGER par TON code administrateur (8 caractères minimum, garde-le pour toi)

const APP = 'Dans la Lucarne';
const VERSION_SCRIPT = '4.0';
const DOSSIER_IMAGES = 'Dans la Lucarne - images';

/* Onglets du Google Sheet et leurs colonnes (la 1re colonne est toujours l'identifiant) */
const TABLES = {
  Reglages:   ['id', 'valeur', 'majLe'],
  Saisons:    ['id', 'libelle', 'club', 'abrev', 'categorie', 'couleur1', 'couleur2', 'logo', 'statut', 'debut', 'fin', 'bilan', 'effectif', 'majLe'],
  Joueurs:    ['id', 'nom', 'numero', 'poste', 'photo', 'photoCadre', 'actif', 'creeLe', 'majLe', 'carte'],
  Rencontres: ['id', 'saison', 'type', 'titre', 'date', 'heure', 'lieu', 'format', 'duree', 'tab', 'statut', 'creeLe', 'majLe', 'mitemps', 'distinctions', 'orga', 'classement'],
  Matchs:     ['id', 'rencontre', 'ordre', 'adversaire', 'phase', 'format', 'statut', 'chrono', 'butsPour', 'butsContre', 'tab', 'compo', 'creeLe', 'majLe'],
  Buts:       ['id', 'match', 'camp', 'minute', 'buteur', 'passeur', 'special', 'creeLe', 'majLe'],
  Images:     ['id', 'fichier', 'type', 'majLe'],
  Supprimes:  ['id', 'table', 'supprimeLe'],
  Parents:    ['id', 'nom', 'jeton', 'enfants', 'admin', 'appareils', 'actif', 'creeLe', 'majLe'],   // admin: 'oui' (Admin) | 'coach' (Coach) | 'non' (Parent)
  Propositions: ['id', 'joueur', 'parent', 'image', 'cadre', 'statut', 'creeLe', 'majLe']
};
const PRIVES = ['Supprimes'];
const JSON_COLS = { Rencontres: ['orga'], Saisons: ['bilan', 'effectif'], Joueurs: ['photoCadre'], Matchs: ['chrono', 'tab', 'compo'], Parents: ['enfants', 'appareils'], Propositions: ['cadre'] };
/* V4.0 : 3 rôles sécurisés côté serveur :
   - admin : accès total (code admin ou membre Parents avec admin = 'oui').
   - coach : gestion complète des rencontres, matchs, compos, buts, effectif et photos joueurs (Parents.admin = 'coach'),
             sans accès aux réglages de l'application, du club, des saisons (sauf effectif), ni à la gestion des accès.
   - parent : consultation seule + choix de son enfant + proposition de photo. */

function installer() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(TABLES).forEach(function (t) { sheet_(t); });
  const def = ss.getSheetByName('Feuille 1') || ss.getSheetByName('Sheet1');
  if (def && ss.getSheets().length > 1 && def.getLastRow() === 0) ss.deleteSheet(def);
  dossier_();
  Logger.log(CODE_ACCES === 'A_CHANGER' || String(CODE_ACCES).length < 8 ? 'ATTENTION : choisis ton code administrateur ligne 11 (8 caractères minimum).' : 'Dans la Lucarne est prêt.');
}

function doGet() {
  return json_({ ok: true, app: APP, version: VERSION_SCRIPT, message: 'Le serveur Dans la Lucarne répond.' });
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'Requête illisible.' }); }
  const fn = req.fn, args = req.args || [], dev = String(req.dev || '').slice(0, 64);
  try {
    const moi = qui_(String(args[0] || ''), dev);
    if (fn === 'ping') return json_({ ok: true, result: { app: APP, version: VERSION_SCRIPT, serverTime: Date.now(), moi: moiPublic_(moi) } });
    if (fn === 'sync') return json_({ ok: true, result: sync_(args[1] || [], moi) });
    if (fn === 'image') return json_({ ok: true, result: image_(args[1]) });
    if (fn === 'acces') { if (moi.role !== 'admin') throw new Error('Réservé à l\'administrateur.'); return json_({ ok: true, result: acces_(String(args[1] || ''), String(args[2] || '')) }); }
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
  const ok = CODE_ACCES !== 'A_CHANGER' && String(CODE_ACCES).length >= 8 && code === String(CODE_ACCES);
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
    else if (action === 'couper') { r[H('jeton')] = ''; r[H('appareils')] = '[]'; r[H('actif')] = 'non'; }
    else if (action !== 'lien') throw new Error('Action inconnue.');
    r[H('majLe')] = new Date().toISOString();
    X.dirty = true; write_(X);
    return { jeton: action === 'couper' ? '' : r[H('jeton')] };
  } finally { lock.releaseLock(); }
}

/* Contrôle des permissions côté serveur (admin / coach / parent) */
function droit_(op, moi, T) {
  if (!op || !op.op) return op;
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
    if (op.type !== 'proposition' || String(op.data || '').length > 4000000) throw lecture;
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

function sync_(ops, moi) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(28000)) throw new Error('BUSY');
  try {
    const T = {}, res = [];
    ops.forEach(function (op, i) { try { applyOp_(droit_(op, moi, T), T); res[i] = ''; } catch (e) { res[i] = msg_(e); } });
    Object.keys(T).forEach(function (t) {
      if (!T[t].dirty) return;
      try { write_(T[t]); }
      catch (e) {
        const m = 'Écriture de l\'onglet ' + t + ' impossible : ' + msg_(e);
        ops.forEach(function (op, i) { if (!res[i] && op && (op.t === t || (op.op === 'img' && t === 'Images'))) res[i] = m; });
        delete T[t];
      }
    });
    const out = { tables: exportPour_(readAll_(T), moi), results: res, version: VERSION_SCRIPT, serverTime: Date.now(), moi: moiPublic_(moi) };
    if (moi.role === 'admin') out.sheetUrl = SpreadsheetApp.getActive().getUrl();
    return out;
  } finally {
    lock.releaseLock();
  }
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
  if (t !== 'Supprimes' && t !== 'Reglages' && supprime_(t, row.id, T)) return;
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
  if (t !== 'Supprimes' && t !== 'Reglages' && !supprime_(t, id, T)) put_('Supprimes', { id: t + ':' + id, table: t, supprimeLe: new Date().toISOString() }, T);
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

function exportPour_(tabs, moi) {
  tabs.Parents = (tabs.Parents || []).filter(function (p) { return moi.role === 'admin' || p.id === moi.id; }).map(function (p) {
    const o = { id: p.id, nom: p.nom, enfants: p.enfants || [], admin: p.admin, actif: p.actif, creeLe: p.creeLe };
    if (moi.role === 'admin') { o.lien = p.jeton ? 'oui' : ''; o.appareils = (p.appareils || []).length; }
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
