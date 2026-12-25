/* Dans la Lucarne (V5.4) : images de compte rendu 9:16 vertical (1080 × 1920, idéal smartphone / WhatsApp).
   Direction artistique inspirée de FUT 5V5 : typographie Barlow Condensed (vrais italiques 800/900) + Barlow,
   terrain vert avec compo aux postes les plus joués, La Rédac bienveillante et médaillons Salle des Badges. */
(function () {
  const W = 1080, H = 1920;
  const PAD = 40, CW = W - PAD * 2;
  const F9 = '"Barlow Condensed","Arial Narrow",sans-serif';
  const FS = '"Barlow Semi Condensed","Arial Narrow",sans-serif';
  const FB = '"Barlow",sans-serif';
  const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  const GOLD = ['#FFF6C9', '#F2C94C', '#C9920E'];

  function rr(x, a, b, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    x.beginPath(); x.moveTo(a + r, b);
    x.arcTo(a + w, b, a + w, b + h, r);
    x.arcTo(a + w, b + h, a, b + h, r);
    x.arcTo(a, b + h, a, b, r);
    x.arcTo(a, b, a + w, b, r);
    x.closePath();
  }
  function fit(x, t, max, size, weight, fam, italic) {
    let s = size;
    const pre = italic ? 'italic ' : '';
    x.font = pre + weight + ' ' + s + 'px ' + fam;
    while (x.measureText(t).width > max && s > 14) { s -= 1.5; x.font = pre + weight + ' ' + s + 'px ' + fam; }
    return s;
  }
  function trunc(x, t, max) {
    t = String(t || '');
    if (x.measureText(t).width <= max) return t;
    let lo = 0, hi = t.length;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (x.measureText(t.slice(0, mid) + '…').width <= max) lo = mid; else hi = mid - 1; }
    return t.slice(0, Math.max(1, lo)).trim() + '…';
  }
  function wrapLines(x, txt, maxW, maxLines) {
    if (maxLines <= 1) return [trunc(x, txt, maxW)];
    const words = String(txt || '').split(/\s+/).filter(Boolean);
    const lines = []; let cur = '';
    for (let i = 0; i < words.length; i++) {
      const test = cur ? cur + ' ' + words[i] : words[i];
      if (x.measureText(test).width <= maxW) { cur = test; continue; }
      if (cur) lines.push(cur);
      cur = words[i];
      if (lines.length === maxLines - 1) {
        const rest = [cur].concat(words.slice(i + 1)).join(' ');
        lines.push(trunc(x, rest, maxW));
        return lines;
      }
    }
    if (cur) lines.push(cur);
    return lines.slice(0, maxLines);
  }
  function goldFill(x, y0, y1) { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, GOLD[0]); g.addColorStop(.52, GOLD[1]); g.addColorStop(1, GOLD[2]); return g; }
  function hexA(h, a) {
    h = String(h || '#F2C94C').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16) || 0;
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function shade(h, k) {
    h = String(h || '#1E3F73').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16) || 0;
    const f = v => Math.max(0, Math.min(255, Math.round(v * k)));
    return 'rgb(' + f(n >> 16 & 255) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')';
  }
  function glow(x, cx, cy, r, col, a) {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, hexA(col, a)); g.addColorStop(1, hexA(col, 0));
    x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  function star(x, cx, cy, R) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R * .44 : R; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.closePath(); x.fill(); }

  /* ---------- fond & panneaux façon FUT 5V5 ---------- */
  function futBackground(x, R, mood) {
    const c1 = (R.club && R.club.c1) || '#1E3F73';
    const c2 = (R.club && R.club.c2) || '#F5C542';
    const g = x.createLinearGradient(0, 0, 0, H);
    if (mood === 'loss') {
      g.addColorStop(0, '#142140');
      g.addColorStop(.52, '#0c152d');
      g.addColorStop(1, '#070e20');
    } else {
      g.addColorStop(0, '#172957');
      g.addColorStop(.48, '#0e193a');
      g.addColorStop(1, '#081026');
    }
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    /* Halo subtil aux couleurs du club */
    glow(x, W * .82, 110, 560, mood === 'champion' ? '#F5C542' : c2, mood === 'champion' ? .14 : .07);
    glow(x, W * .15, 220, 520, '#3868D8', .14);
    glow(x, W * .5, H * .55, 680, c1, .08);
  }
  function panel(x, px, py, w, h, r, accentBorder) {
    x.save();
    x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = 22; x.shadowOffsetY = 8;
    x.fillStyle = 'rgba(24,41,82,.74)';
    rr(x, px, py, w, h, r || 24); x.fill();
    x.shadowColor = 'transparent';
    x.lineWidth = 1.5;
    x.strokeStyle = accentBorder || 'rgba(255,255,255,.11)';
    x.stroke();
    x.restore();
  }

  /* ---------- ballon & chaussure vectoriels façon FUT 5V5 ---------- */
  function drawBall(c, x, y, r) {
    const dark = '#1ed760';
    const pent = (cx, cy, R0) => { c.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; i ? c.lineTo(cx + Math.cos(a) * R0, cy + Math.sin(a) * R0) : c.moveTo(cx + Math.cos(a) * R0, cy + Math.sin(a) * R0); } c.closePath(); c.fill(); };
    c.save();
    c.shadowColor = 'rgba(0,0,0,.42)'; c.shadowBlur = r * .45; c.shadowOffsetY = r * .14;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = '#ffffff'; c.fill();
    c.shadowColor = 'transparent'; c.lineWidth = r * .13; c.strokeStyle = dark; c.stroke();
    c.beginPath(); c.arc(x, y, r * .94, 0, Math.PI * 2); c.clip();
    c.fillStyle = dark; pent(x, y, r * .36);
    for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * 2 * Math.PI / 5; pent(x + Math.cos(a) * r * .98, y + Math.sin(a) * r * .98, r * .3); }
    c.restore();
  }
  function drawBoot(c, x, y, r) {
    c.save();
    c.shadowColor = 'rgba(0,0,0,.42)'; c.shadowBlur = r * .45; c.shadowOffsetY = r * .14;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = '#ffffff'; c.fill();
    c.shadowColor = 'transparent'; c.lineWidth = r * .08; c.strokeStyle = 'rgba(0,0,0,.25)'; c.stroke();
    const k = r / 16.5; c.translate(x, y); c.rotate(.55); c.scale(k, k); c.translate(0, -1);
    c.fillStyle = '#1f8bff'; c.beginPath();
    c.moveTo(-11, -8); c.lineTo(-5.5, -9.5);
    c.quadraticCurveTo(-3.5, -4, 2.5, -3.2); c.quadraticCurveTo(10, -2.6, 12.6, 1.2); c.quadraticCurveTo(13.6, 4.2, 10.8, 4.6);
    c.lineTo(-10, 4.6); c.quadraticCurveTo(-13.2, 4, -12.6, -.5);
    c.closePath(); c.fill();
    c.fillRect(-11, 4.6, 22.5, 2);
    [[-9.2, 2.6], [-4.6, 2.4], [2.2, 2.4], [7.4, 2.4]].forEach(([sx, w]) => { c.beginPath(); c.moveTo(sx, 6.5); c.lineTo(sx + w, 6.5); c.lineTo(sx + w * .5, 9.6); c.closePath(); c.fill(); });
    c.strokeStyle = '#ffffff'; c.lineWidth = 1.1; c.lineCap = 'round';
    [[-3.6, -6.2], [-.9, -4.6], [1.9, -3.6]].forEach(([a, b]) => { c.beginPath(); c.moveTo(a - 1.3, b - 1.5); c.lineTo(a + 1.3, b + 1.5); c.stroke(); });
    c.beginPath(); c.moveTo(-11.5, -1.2); c.quadraticCurveTo(-4, -.4, 4, .4); c.lineWidth = .9; c.strokeStyle = 'rgba(255,255,255,.55)'; c.stroke();
    c.restore();
  }

  function drawGoalRed(c, cx, cy, sz) {
    const w = sz * 1.18, h = sz * .92, left = cx - w / 2, top = cy - h / 2;
    c.save();
    c.fillStyle = 'rgba(255,107,99,.20)';
    rr(c, left, top, w, h, 4); c.fill();
    /* Filet discret */
    c.strokeStyle = 'rgba(255,212,208,.48)'; c.lineWidth = 1.4;
    for (let i = 1; i < 4; i++) { const gx = left + w * (i / 4); c.beginPath(); c.moveTo(gx, top); c.lineTo(gx, top + h); c.stroke(); }
    for (let j = 1; j < 3; j++) { const gy = top + h * (j / 3); c.beginPath(); c.moveTo(left, gy); c.lineTo(left + w, gy); c.stroke(); }
    /* Poteaux + barre transversale rouges */
    c.strokeStyle = '#FF6B63'; c.lineWidth = Math.max(3, sz * .105); c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(left, top + h); c.lineTo(left, top); c.lineTo(left + w, top); c.lineTo(left + w, top + h); c.stroke();
    /* Ballon rouge au fond de la cage */
    const br = sz * .275, bx = cx + w * .10, by = cy + h * .10;
    c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 6; c.shadowOffsetY = 2;
    c.beginPath(); c.arc(bx, by, br, 0, Math.PI * 2); c.fillStyle = '#FFFFFF'; c.fill();
    c.shadowColor = 'transparent'; c.lineWidth = Math.max(1.8, br * .22); c.strokeStyle = '#E53935'; c.stroke();
    c.beginPath(); c.arc(bx, by, br * .40, 0, Math.PI * 2); c.fillStyle = '#E53935'; c.fill();
    c.restore();
  }

  /* ---------- barre supérieure FUT 5V5 (Logo + wordmark italique + type/date) ---------- */
  function topBar(x, R, rightTop) {
    const lx = PAD, ly = 32, ls = 58;
    x.save();
    x.shadowColor = 'rgba(0,0,0,.38)'; x.shadowBlur = 14; x.shadowOffsetY = 4;
    x.fillStyle = 'rgba(255,255,255,.22)'; x.beginPath(); x.arc(lx + ls / 2, ly + ls / 2, ls / 2, 0, Math.PI * 2); x.fill();
    x.shadowColor = 'transparent';
    x.beginPath(); x.arc(lx + ls / 2, ly + ls / 2, ls / 2 - 2.5, 0, Math.PI * 2); x.clip();
    if (R.club && R.club.logoImg) x.drawImage(R.club.logoImg, lx + 2.5, ly + 2.5, ls - 5, ls - 5);
    else { x.fillStyle = (R.club && R.club.c1) || '#1E3F73'; x.fillRect(lx, ly, ls, ls); }
    x.restore();

    /* Wordmark « DANS LA LUCARNE » en vrai italique 900 Barlow Condensed */
    x.save();
    x.textAlign = 'left'; x.textBaseline = 'middle';
    x.font = 'italic 900 46px ' + F9;
    const p1 = 'DANS LA ';
    x.fillStyle = '#FFFFFF';
    x.fillText(p1, lx + ls + 16, ly + ls / 2 + 2);
    const w1 = x.measureText(p1).width;
    x.fillStyle = '#6C9BFF';
    x.fillText('LUCARNE', lx + ls + 16 + w1, ly + ls / 2 + 2);

    /* Droite : catégorie + date */
    x.textAlign = 'right'; x.textBaseline = 'alphabetic';
    const topStr = [rightTop || R.label, R.club && R.club.cat].filter(Boolean).join(' · ').toUpperCase();
    x.fillStyle = '#F5C542'; x.font = '800 22px ' + F9;
    x.fillText(topStr, W - PAD, ly + 25);
    x.fillStyle = '#B6C7E8'; x.font = '500 23px ' + FB;
    const dStr = R.date ? R.date.charAt(0).toUpperCase() + R.date.slice(1) : '';
    x.fillText(dStr, W - PAD, ly + 53);
    x.restore();
  }

  /* ---------- terrain vert rayé + compo aux postes cumulés ---------- */
  function drawPitchCompo(x, R, py, ph, leftTag) {
    const px = PAD, pw = CW, rad = 24;
    x.save();
    x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 24; x.shadowOffsetY = 10;
    rr(x, px, py, pw, ph, rad); x.fillStyle = '#257d34'; x.fill();
    x.shadowColor = 'transparent';
    rr(x, px, py, pw, ph, rad); x.clip();

    /* 12 bandes de pelouse alternées */
    const nStripes = 12, sh = ph / nStripes;
    for (let i = 0; i < nStripes; i++) {
      x.fillStyle = i % 2 ? '#2c8b3c' : '#257d34';
      x.fillRect(px, py + i * sh, pw, sh + 1);
    }
    /* Légère vignette sur les bords du terrain */
    const vig = x.createRadialGradient(px + pw / 2, py + ph / 2, ph * .25, px + pw / 2, py + ph / 2, ph * .78);
    vig.addColorStop(0, 'rgba(255,255,255,.04)'); vig.addColorStop(1, 'rgba(0,0,0,.18)');
    x.fillStyle = vig; x.fillRect(px, py, pw, ph);

    /* Lignes blanches du terrain */
    const m = 18, lx = px + m, ly = py + m, lw = pw - m * 2, lh = ph - m * 2;
    x.strokeStyle = 'rgba(255,255,255,.72)'; x.lineWidth = 3;
    x.strokeRect(lx, ly, lw, lh);
    /* Ligne médiane & rond central */
    x.beginPath(); x.moveTo(lx, py + ph / 2); x.lineTo(lx + lw, py + ph / 2); x.stroke();
    x.beginPath(); x.arc(px + pw / 2, py + ph / 2, 74, 0, Math.PI * 2); x.stroke();
    x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.arc(px + pw / 2, py + ph / 2, 5, 0, Math.PI * 2); x.fill();
    /* Surfaces de réparation haut et bas */
    const boxW = lw * .48, boxH = Math.round(lh * .145);
    x.strokeRect(px + (pw - boxW) / 2, ly, boxW, boxH);
    x.strokeRect(px + (pw - boxW) / 2, ly + lh - boxH, boxW, boxH);

    /* Pilules discrètes en haut du terrain */
    x.font = '800 18px ' + F9;
    const tagL = '⚽  ' + (leftTag || 'COMPO (POSTES LES PLUS JOUÉS)');
    const wL = x.measureText(tagL).width + 26;
    x.fillStyle = 'rgba(8,18,40,.72)'; rr(x, lx + 10, ly + 10, wL, 32, 16); x.fill();
    x.fillStyle = '#F5C542'; x.textAlign = 'left'; x.textBaseline = 'middle';
    x.fillText(tagL, lx + 23, ly + 26.5);

    const ps = R.pitchPlayers || [];
    if (ps.length) {
      const tagR = ps.length + ' joueur' + (ps.length > 1 ? 's' : '') + (R.hasRotations ? ' · rotations incluses' : '');
      x.font = '600 17px ' + FB;
      const wR = x.measureText(tagR).width + 24;
      x.fillStyle = 'rgba(8,18,40,.66)'; rr(x, lx + lw - wR - 10, ly + 10, wR, 32, 16); x.fill();
      x.fillStyle = '#E6F0FF'; x.textAlign = 'right'; x.textBaseline = 'middle';
      x.fillText(tagR, lx + lw - 22, ly + 26.5);
    }

    /* Placement des cartes FUT avec badges ⚽ / 👟 flottants sur le bord droit (agrandies quand Sans La Rédac) */
    const bigMode = !R.showRedac;
    /* Regroupement des rangées tactiques (tolérance 10 % pour garder le losange 1-2-1 sur 3 rangées) */
    const rowCenters = [];
    ps.map(p => p.y).sort((a, b) => a - b).forEach(y => {
      const hit = rowCenters.find(rc => Math.abs(rc.avg - y) <= 10);
      if (hit) { hit.ys.push(y); hit.avg = hit.ys.reduce((a, b) => a + b, 0) / hit.ys.length; }
      else rowCenters.push({ ys: [y], avg: y });
    });
    const rowOf = y => rowCenters.findIndex(rc => rc.ys.includes(y));
    const nRows = Math.max(1, rowCenters.length);
    const maxPerRow = rowCenters.reduce((acc, rc) => Math.max(acc, rc.ys.length), 1);
    const ratio = 534 / 380;
    const tight3 = bigMode && nRows === 3 && ph < 1200;
    const pillReserve = bigMode ? (nRows >= 5 ? 30 : nRows === 4 ? 38 : (tight3 ? 44 : 48)) : (nRows >= 5 ? 24 : 34);
    const maxHByRows = ((ph - (bigMode ? (tight3 ? 74 : 96) : 92)) / nRows - pillReserve);
    /* V5.8 : plus aucun badge ne déborde à droite → cartes symétriques et plus larges ! */
    const maxWByCols = bigMode
      ? ((pw - 56) / Math.max(1, maxPerRow)) - (maxPerRow >= 4 ? 22 : 34)
      : ((pw - 76) / Math.max(1, maxPerRow)) - (maxPerRow >= 4 ? 20 : 28);
    const capW = bigMode
      ? (nRows >= 5 ? 144 : nRows === 4 ? 196 : 234)
      : (nRows >= 5 ? 104 : nRows === 4 ? 124 : 158);
    const cw = Math.max(bigMode ? 88 : 76, Math.min(capW, maxHByRows / ratio, maxWByCols));
    const ch = cw * ratio;

    /* Zone interne utile sous les pilules du haut */
    const innerTop = ly + (bigMode ? 48 : 46), innerH = lh - (bigMode ? 62 : 56);
    const lfsEst = bigMode ? Math.max(16, Math.min(23, Math.round(cw * .108))) : 17;
    const pillHEst = Math.round(lfsEst * 1.48) + 6;
    const cyTopTight = ly + 48 + ch / 2;
    const cyBotTight = ly + lh - 10 - pillHEst - ch / 2;
    ps.forEach(p => {
      const ri = rowOf(p.y);
      const rowCnt = ri >= 0 ? rowCenters[ri].ys.length : 1;
      let adjX = p.x;
      if (rowCnt === 3) {
        if (p.x <= 25) adjX = 18;
        else if (p.x >= 75) adjX = 82;
        else adjX = 50;
      }
      const cx = lx + lw * (adjX / 100);
      let cy = innerTop + innerH * (p.y / 100) - (bigMode ? (nRows <= 3 ? 16 : 10) : 8);
      if (tight3 && ri >= 0) {
        const dyDiamond = p.y - rowCenters[ri].avg; // conserve le léger décroché du losange 1-2-1
        const baseCy = ri === 0 ? cyTopTight : ri === 2 ? cyBotTight : (cyTopTight + cyBotTight) / 2;
        cy = baseCy + Math.max(-10, Math.min(10, dyDiamond * 2.5));
      }
      const cardX = cx - cw / 2, cardY = cy - ch / 2;

      /* Carte FUT avec ombre portée nette */
      x.save();
      x.shadowColor = 'rgba(0,0,0,.52)'; x.shadowBlur = bigMode ? 24 : 18; x.shadowOffsetY = bigMode ? 9 : 7;
      if (p.card && p.card.width) x.drawImage(p.card, cardX, cardY, cw, ch);
      x.restore();

      /* Étoile meilleur buteur officiel */
      if (p.star) {
        x.save();
        x.fillStyle = goldFill(x, cardY - 10, cardY + 24);
        const sr = bigMode ? Math.max(16, Math.round(cw * .1)) : 17;
        x.beginPath(); x.arc(cardX + (bigMode ? 12 : 10), cardY + (bigMode ? 14 : 12), sr, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#2A1C00'; star(x, cardX + (bigMode ? 12 : 10), cardY + (bigMode ? 14 : 12), Math.round(sr * .58));
        x.restore();
      }

      /* V5.8 : Buts et passes D centrés DANS la zone basse libre sous le prénom (tous résumés WhatsApp) */
      if (p.b || p.pd) {
        const entries = [];
        if (p.b) entries.push({ n: p.b, fn: drawBall });
        if (p.pd) entries.push({ n: p.pd, fn: drawBoot });
        const both = entries.length === 2;
        const zoneY = cardY + ch * .802; // centre exact entre la ligne sous le nom (y=391) et la courbe basse (y=470)
        const baseR = cw * (both ? .078 : .092);
        const br = Math.max(9.5, Math.min(both ? 17.5 : 21, baseR));
        const fs = Math.max(15, Math.round(br * 1.62));
        const iconTxtGap = Math.max(4, Math.round(br * .36));
        const pairGap = Math.max(8, Math.round(cw * (both ? .075 : 0)));
        x.save();
        x.font = '900 ' + fs + 'px ' + F9;
        const widths = entries.map(en => br * 2 + iconTxtGap + x.measureText(String(en.n)).width);
        let totalW = widths.reduce((a, b) => a + b, 0) + (both ? pairGap : 0);
        const maxZoneW = cw * .72;
        const sc = totalW > maxZoneW ? maxZoneW / totalW : 1;
        const rr0 = br * sc, fs0 = Math.max(13, Math.round(fs * sc));
        const g0 = iconTxtGap * sc, pg0 = pairGap * sc;
        x.font = '900 ' + fs0 + 'px ' + F9;
        const wScaled = entries.map(en => rr0 * 2 + g0 + x.measureText(String(en.n)).width);
        totalW = wScaled.reduce((a, b) => a + b, 0) + (both ? pg0 : 0);
        let sx = cx - totalW / 2;
        const ink = p.dark ? '#FFFFFF' : '#121A2B';
        entries.forEach((en, idx) => {
          en.fn(x, sx + rr0, zoneY, rr0);
          x.textAlign = 'left'; x.textBaseline = 'middle';
          x.fillStyle = ink;
          if (p.dark) { x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 4; x.shadowOffsetY = 1; }
          x.fillText(String(en.n), sx + rr0 * 2 + g0, zoneY + rr0 * .08);
          x.shadowColor = 'transparent';
          sx += wScaled[idx] + pg0;
        });
        x.restore();
      }

      /* V5.8.1 : pastille icône de La Rédac agrandie dans le coin haut droit de la carte FUT */
      if (p.ic) {
        x.save();
        const ir = Math.max(15, Math.min(28, Math.round(cw * .128)));
        const ix = cardX + cw - ir * .72, iy = cardY + ir * 1.15;
        x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 12; x.shadowOffsetY = 4;
        const ig = x.createRadialGradient(ix - ir * .3, iy - ir * .3, 2, ix, iy, ir);
        ig.addColorStop(0, '#2E4C88'); ig.addColorStop(1, '#0B1630');
        x.beginPath(); x.arc(ix, iy, ir, 0, Math.PI * 2); x.fillStyle = ig; x.fill();
        x.shadowColor = 'transparent';
        x.lineWidth = Math.max(2.2, ir * .11); x.strokeStyle = '#F5C542'; x.stroke();
        x.font = Math.round(ir * 1.14) + 'px ' + EMOJI; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText(p.ic, ix, iy + 1.5);
        x.restore();
      }

      /* Pilule de poste sous la carte */
      const lbl = p.label || p.poste || '';
      if (lbl) {
        x.save();
        const lfs = bigMode ? Math.max(16, Math.min(23, Math.round(cw * .108))) : (nRows <= 3 ? 17 : 15);
        x.font = '800 ' + lfs + 'px ' + F9;
        const lwPill = Math.max(bigMode ? 60 : 54, x.measureText(lbl).width + (bigMode ? 24 : 20));
        const lhPill = bigMode ? Math.round(lfs * 1.48) : (nRows <= 3 ? 25 : 22);
        const pillY = cardY + ch + (bigMode ? 5 : 3);
        x.fillStyle = 'rgba(7,14,30,.86)'; rr(x, cx - lwPill / 2, pillY, lwPill, lhPill, lhPill / 2); x.fill();
        x.lineWidth = bigMode ? 1.2 : 1; x.strokeStyle = 'rgba(255,255,255,.20)'; x.stroke();
        x.fillStyle = '#F2F6FF'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText(lbl, cx, pillY + lhPill / 2 + 1);
        x.restore();
      }
    });

    /* Bordure intérieure subtile du terrain */
    rr(x, px + 1, py + 1, pw - 2, ph - 2, rad - 1);
    x.lineWidth = 2; x.strokeStyle = 'rgba(255,255,255,.16)'; x.stroke();
    x.restore();
    return py + ph;
  }

  /* ---------- panneau La Rédac (sans sous-titre superflu) ---------- */
  function drawRedac(x, R, py, ph, title, maxItems) {
    panel(x, PAD, py, CW, ph, 24);
    x.save();
    /* Titre seul en italique doré, ultra propre */
    x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    x.font = '30px ' + EMOJI;
    x.fillText('📰', PAD + 26, py + 44);
    x.font = 'italic 900 34px ' + F9;
    x.fillStyle = '#F5C542';
    x.fillText(title || 'La Rédac', PAD + 68, py + 45);

    const items = (R.redac || []).slice(0, maxItems || 8);
    if (!items.length) {
      x.fillStyle = '#C8D8F2'; x.font = '500 22px ' + FB; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(R.quote || 'Belle énergie collective sur tout le terrain !', W / 2, py + ph / 2 + 12);
      x.restore();
      return py + ph;
    }

    const cols = items.length === 1 ? 1 : 2;
    const rows = Math.ceil(items.length / cols);
    const gx = PAD + 22, gy = py + 62, gw = CW - 44, gh = ph - 80;
    const gapX = 14, gapY = rows >= 4 ? 8 : rows === 3 ? 10 : 12;
    const cw = (gw - gapX * (cols - 1)) / cols;
    const ch = (gh - gapY * (rows - 1)) / rows;
    const tight = ch < 96;
    const ultraTight = ch < 82;

    items.forEach((it, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      const isLastOdd = cols === 2 && items.length % 2 === 1 && i === items.length - 1;
      const boxX = isLastOdd ? gx + (gw - cw) / 2 : gx + c * (cw + gapX);
      const boxY = gy + r * (ch + gapY);

      x.save();
      x.fillStyle = 'rgba(10,20,46,.62)'; rr(x, boxX, boxY, cw, ch, 14); x.fill();
      x.lineWidth = 1; x.strokeStyle = 'rgba(255,255,255,.08)'; x.stroke();

      /* Emoji à gauche */
      const icSize = ultraTight ? 21 : tight ? 24 : 26;
      x.font = icSize + 'px ' + EMOJI; x.textAlign = 'left'; x.textBaseline = 'middle';
      x.fillText(it.ic || '⭐', boxX + 14, boxY + (ultraTight ? 22 : 27));

      /* Prénom + pilule dorée */
      const tx = boxX + (ultraTight ? 44 : 50);
      const nameFs = ultraTight ? 20 : tight ? 22 : 24;
      x.font = '700 ' + nameFs + 'px ' + FB; x.fillStyle = '#FFFFFF'; x.textBaseline = 'middle';
      const maxNmW = cw * .42;
      const nm = trunc(x, it.name, maxNmW);
      x.fillText(nm, tx, boxY + (ultraTight ? 22 : 27));
      const nmW = x.measureText(nm).width;

      const tagStr = String(it.tag || '').replace(/\s*!$/, '').toUpperCase();
      if (tagStr) {
        const tFs = ultraTight ? 14 : 16;
        x.font = '800 ' + tFs + 'px ' + F9;
        const maxTagW = (boxX + cw - 12) - (tx + nmW + 10) - 16;
        if (maxTagW > 36) {
          const tFit = trunc(x, tagStr, maxTagW);
          const tw = x.measureText(tFit).width + 16, th = ultraTight ? 21 : 24;
          const tagX = tx + nmW + 10, tagY = boxY + (ultraTight ? 22 : 27) - th / 2;
          x.fillStyle = 'rgba(245,197,66,.16)'; rr(x, tagX, tagY, tw, th, 8); x.fill();
          x.fillStyle = '#F5C542'; x.textAlign = 'center'; x.textBaseline = 'middle';
          x.fillText(tFit, tagX + tw / 2, tagY + th / 2 + 1);
        }
      }

      /* Texte bienveillant (2 à 3 lignes propres) */
      const bodyFs = ultraTight ? 15.5 : tight ? 17.5 : 19;
      const lh = Math.round(bodyFs * 1.28);
      const bodyTop = boxY + (ultraTight ? 42 : tight ? 48 : 54);
      const maxLines = Math.max(1, Math.min(3, Math.floor((boxY + ch - 8 - bodyTop) / lh) + 1));
      x.font = '400 ' + bodyFs + 'px ' + FB; x.fillStyle = '#D0DCF2'; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
      const lines = wrapLines(x, it.text, boxX + cw - 14 - tx, maxLines);
      lines.forEach((ln, li) => x.fillText(ln, tx, bodyTop + li * lh + Math.round(bodyFs * .32)));
      x.restore();
    });
    x.restore();
    return py + ph;
  }

  /* ---------- 4 médaillons clés façon Salle des Badges ---------- */
  const TIER_GRAD = {
    leg: ['#8A4FFF', '#3D15A8'],
    gold: ['#FFE066', '#C97B0C'],
    green: ['#5EE69A', '#137A42'],
    blue: ['#5BC4FF', '#1365B8']
  };
  function drawBadgesBar(x, R, py) {
    const items = (R.badges || []).slice(0, 4);
    if (!items.length) return py;
    const h = 180, gap = 16, n = items.length, w = (CW - gap * (n - 1)) / n;
    items.forEach((b, i) => {
      const px = PAD + i * (w + gap);
      panel(x, px, py, w, h, 22);
      const cx = px + w / 2, cy = py + 58, r = 38;
      const cols = TIER_GRAD[b.tier] || TIER_GRAD.gold;
      x.save();
      /* Médaillon circulaire brillant cerclé d'or */
      x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 14; x.shadowOffsetY = 5;
      const g = x.createRadialGradient(cx - r * .32, cy - r * .32, r * .1, cx, cy, r);
      g.addColorStop(0, cols[0]); g.addColorStop(1, cols[1]);
      x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fillStyle = g; x.fill();
      x.shadowColor = 'transparent';
      /* Reflet supérieur doux */
      const gloss = x.createLinearGradient(cx, cy - r, cx, cy);
      gloss.addColorStop(0, 'rgba(255,255,255,.32)'); gloss.addColorStop(1, 'rgba(255,255,255,0)');
      x.beginPath(); x.arc(cx, cy, r - 2, Math.PI, Math.PI * 2); x.fillStyle = gloss; x.fill();
      x.lineWidth = 3.5; x.strokeStyle = '#F5C542';
      x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke();
      /* Emoji */
      x.font = '34px ' + EMOJI; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(b.em || '⭐', cx, cy + 2);
      /* Titre + sous-titre */
      x.textBaseline = 'alphabetic'; x.fillStyle = '#FFFFFF';
      fit(x, String(b.title || ''), w - 20, 27, '800', F9);
      x.fillText(String(b.title || ''), cx, py + 132);
      x.fillStyle = '#9EB4DD';
      fit(x, String(b.sub || ''), w - 18, 19, '500', FB);
      x.fillText(String(b.sub || ''), cx, py + 160);
      x.restore();
    });
    return py + h;
  }

  /* ---------- bandeau Plateau / Tournoi (avec gros V/N/D et strips matchs) ---------- */
  const RES_COL = { V: '#4CD08A', N: '#FFFFFF', D: '#FF786E' };
  function drawSeriesHeader(x, R, py, isChampion) {
    const ms = (R.matches || []).slice(0, 9);
    const cols = ms.length <= 3 ? Math.max(1, ms.length) : ms.length <= 6 ? Math.ceil(ms.length / 2) : 3;
    const rows = ms.length ? Math.ceil(ms.length / cols) : 0;
    const rowH = rows <= 1 ? 62 : rows === 2 ? 48 : 42;
    const rowGap = 8;
    const topBand = isChampion ? 160 : 148;
    const stripsH = rows ? (rows * rowH + (rows - 1) * rowGap) : 0;
    const ph = topBand + (stripsH ? stripsH + 22 : 12);

    panel(x, PAD, py, CW, ph, 24, isChampion ? 'rgba(245,197,66,.42)' : null);

    /* Légère lueur dorée en cas de victoire de tournoi */
    if (isChampion) {
      x.save(); rr(x, PAD, py, CW, ph, 24); x.clip();
      glow(x, PAD + 180, py + 40, 320, '#F5C542', .18);
      x.restore();
    }

    /* 3 compteurs V / N / D bien visibles à droite (agrandis à la demande) */
    const bw = 110, bh = 108, bgap = 10;
    const boxStart = PAD + CW - 24 - (bw * 3 + bgap * 2);
    const boxY = py + Math.round((topBand - bh) / 2);
    const kpis = [
      [R.stats.v, R.stats.v > 1 ? 'VICTOIRES' : 'VICTOIRE', '#4CD08A', 'rgba(76,208,138,.45)', 'rgba(13,44,35,.68)'],
      [R.stats.n, R.stats.n > 1 ? 'NULS' : 'NUL', '#FFFFFF', 'rgba(255,255,255,.18)', 'rgba(14,25,52,.72)'],
      [R.stats.d, R.stats.d > 1 ? 'DÉFAITES' : 'DÉFAITE', '#FF786E', 'rgba(255,120,110,.38)', 'rgba(46,19,28,.65)']
    ];
    kpis.forEach((it, i) => {
      const bx = boxStart + i * (bw + bgap);
      x.save();
      x.fillStyle = it[4]; rr(x, bx, boxY, bw, bh, 18); x.fill();
      x.lineWidth = 1.5; x.strokeStyle = it[3]; x.stroke();
      x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      x.fillStyle = it[2]; x.font = '900 58px ' + F9;
      x.fillText(String(it[0]), bx + bw / 2, boxY + 66);
      x.fillStyle = '#C4D4EE'; x.font = '700 17px ' + F9;
      x.fillText(it[1], bx + bw / 2, boxY + 94);
      x.restore();
    });

    /* Gauche : titre + gros compteurs visuels (ballon vert marqués / cage rouge encaissés) */
    const maxTitleW = boxStart - (PAD + 28) - 22;
    const drawGoalCounters = (x0, cy) => {
      let cx = x0;
      const pillH = 48;
      /* Pilule Buts marqués */
      x.font = '900 34px ' + F9;
      const bpStr = String(R.stats.bp || 0);
      const bpW = x.measureText(bpStr).width;
      const bpLbl = R.stats.bp > 1 ? 'marqués' : 'marqué';
      x.font = '600 18px ' + FB;
      const bpLblW = x.measureText(bpLbl).width;
      const w1 = 44 + bpW + 8 + bpLblW + 18;
      x.fillStyle = 'rgba(13,44,35,.68)'; rr(x, cx, cy - pillH / 2, w1, pillH, 14); x.fill();
      x.lineWidth = 1.5; x.strokeStyle = 'rgba(76,208,138,.42)'; x.stroke();
      drawBall(x, cx + 25, cy, 15);
      x.textAlign = 'left'; x.textBaseline = 'middle';
      x.fillStyle = '#4CD08A'; x.font = '900 34px ' + F9; x.fillText(bpStr, cx + 48, cy + 2);
      x.fillStyle = '#C4DFD2'; x.font = '600 18px ' + FB; x.fillText(bpLbl, cx + 48 + bpW + 7, cy + 2);
      cx += w1 + 12;

      /* Pilule Buts encaissés (cage de but rouge + ballon rouge) */
      x.font = '900 34px ' + F9;
      const bcStr = String(R.stats.bc || 0);
      const bcW = x.measureText(bcStr).width;
      const bcLbl = R.stats.bc > 1 ? 'encaissés' : 'encaissé';
      x.font = '600 18px ' + FB;
      const bcLblW = x.measureText(bcLbl).width;
      const w2 = 50 + bcW + 8 + bcLblW + 18;
      x.fillStyle = 'rgba(46,19,28,.68)'; rr(x, cx, cy - pillH / 2, w2, pillH, 14); x.fill();
      x.lineWidth = 1.5; x.strokeStyle = 'rgba(255,120,110,.38)'; x.stroke();
      drawGoalRed(x, cx + 28, cy, 30);
      x.textAlign = 'left'; x.textBaseline = 'middle';
      x.fillStyle = '#FF786E'; x.font = '900 34px ' + F9; x.fillText(bcStr, cx + 54, cy + 2);
      x.fillStyle = '#E6C2BF'; x.font = '600 18px ' + FB; x.fillText(bcLbl, cx + 54 + bcW + 7, cy + 2);
      cx += w2 + 12;

      /* Pastille discrète Invaincus / Classement s'il reste de la place */
      const extraTag = R.place || (R.stats.mj > 0 && R.stats.d === 0 && R.stats.v > 0 ? '✨ Invaincus' : '');
      if (extraTag && cx + 100 <= boxStart - 16) {
        x.font = '800 18px ' + F9;
        const ew = Math.min(boxStart - 16 - cx, x.measureText(extraTag).width + 24);
        if (ew >= 84) {
          x.fillStyle = 'rgba(245,197,66,.16)'; rr(x, cx, cy - 19, ew, 38, 19); x.fill();
          x.lineWidth = 1.2; x.strokeStyle = 'rgba(245,197,66,.45)'; x.stroke();
          x.fillStyle = '#F5C542'; x.textAlign = 'center'; x.textBaseline = 'middle';
          x.fillText(trunc(x, extraTag, ew - 16), cx + ew / 2, cy + 1);
        }
      }
    };
    x.save(); x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    if (isChampion) {
      const crownTxt = '🏆  VAINQUEUR' + (R.tree ? ' · ' + R.tree.toUpperCase() : '');
      x.fillStyle = '#F5C542'; fit(x, crownTxt, maxTitleW, 25, '900', F9, true);
      x.fillText(crownTxt, PAD + 28, py + 40);
      x.fillStyle = '#FFFFFF'; fit(x, R.title, maxTitleW, 44, '800', F9);
      x.fillText(R.title, PAD + 28, py + 84);
      drawGoalCounters(PAD + 28, py + 123);
    } else {
      const isTournoiBadge = R.kind === 'tournoi' && R.headline && R.headline !== 'BILAN DU TOURNOI';
      if (isTournoiBadge) {
        const ey = (R.headline === 'FINALISTE' ? '🥈 ' : '🏅 ') + R.headline + (R.tree ? ' · ' + R.tree.toUpperCase() : '');
        x.fillStyle = '#F5C542'; fit(x, ey, maxTitleW, 22, '800', F9, true);
        x.fillText(ey, PAD + 28, py + 36);
      }
      x.fillStyle = '#FFFFFF'; fit(x, R.title, maxTitleW, 46, '800', F9);
      x.fillText(R.title, PAD + 28, py + (isTournoiBadge ? 78 : 66));
      drawGoalCounters(PAD + 28, py + (isTournoiBadge ? 114 : 108));
    }
    x.restore();

    /* Strips compacts des matchs */
    if (rows) {
      const sx = PAD + 24, sw = CW - 48, sy0 = py + topBand;
      const gapX = 12;
      ms.forEach((m, i) => {
        const r = Math.floor(i / cols), c = i % cols;
        const inRow = Math.min(cols, ms.length - r * cols);
        const cw = (sw - gapX * (inRow - 1)) / inRow;
        const mx = sx + c * (cw + gapX), my = sy0 + r * (rowH + rowGap);
        const rc = RES_COL[m.res] || '#4CD08A';
        x.save();
        x.fillStyle = 'rgba(10,20,46,.68)'; rr(x, mx, my, cw, rowH, 14); x.fill();
        x.lineWidth = 1; x.strokeStyle = 'rgba(255,255,255,.09)'; x.stroke();
        /* Barre latérale couleur résultat */
        x.fillStyle = rc; rr(x, mx, my, 6, rowH, 3); x.fill();
        /* Score à droite */
        const sc = m.p + '-' + m.c + (m.tab ? '*' : '');
        const scFs = rows <= 1 ? 34 : rows === 2 ? 28 : 25;
        x.font = '800 ' + scFs + 'px ' + F9; x.fillStyle = rc; x.textAlign = 'right'; x.textBaseline = 'middle';
        x.fillText(sc, mx + cw - 16, my + rowH / 2 + 1);
        const scW = x.measureText(sc).width;
        /* Adversaire à gauche */
        const oppLbl = (m.phase && cols <= 2 ? m.phase + ' · ' : '') + 'vs ' + m.opp;
        const oppFs = rows <= 1 ? 25 : rows === 2 ? 21 : 19;
        x.font = '700 ' + oppFs + 'px ' + F9; x.fillStyle = '#F2F6FF'; x.textAlign = 'left';
        const avail = cw - scW - 44;
        x.fillText(trunc(x, oppLbl, Math.max(60, avail)), mx + 20, my + rowH / 2 + 1);
        x.restore();
      });
    }
    return py + ph;
  }

  /* ---------- panneau Score + Buteurs & Passes D en 2 colonnes ultra lisibles (Match seul) ---------- */
  function drawMatchScoreboard(x, R, py, compact) {
    const m = R.matches[0];
    const scorers = (R.matchScorers || []).slice(0, 5);
    const assisters = (R.matchAssisters || []).slice(0, 5);
    const totB = scorers.reduce((a, it) => a + it.count, 0);
    const totPd = assisters.reduce((a, it) => a + it.count, 0);
    const hasGoals = scorers.length > 0;
    const hasAssists = assisters.length > 0;
    const nRows = hasGoals || hasAssists ? Math.max(scorers.length, assisters.length, 1) : 1;
    const rowH = compact ? (nRows >= 5 ? 24 : 27) : (nRows >= 5 ? 28 : 31);
    const hdrH = compact ? 148 : 186;
    const colHdrH = (hasGoals || hasAssists) ? (compact ? 30 : 34) : 0;
    const ph = hdrH + colHdrH + nRows * rowH + (compact ? 14 : 18);

    panel(x, PAD, py, CW, ph, 24);
    x.save();

    /* Équipes & gros scores */
    const clubName = String((R.club && (R.club.abbr || R.club.name)) || 'NOUS').toUpperCase();
    const oppName = String(m.opp || 'ADVERSAIRE').toUpperCase();
    const leftX = PAD + CW * .26, rightX = PAD + CW * .74;

    x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.fillStyle = '#F5C542'; fit(x, clubName, CW * .42, compact ? 28 : 32, '800', F9);
    x.fillText(clubName, leftX, py + (compact ? 40 : 52));
    x.fillStyle = '#FF786E'; fit(x, oppName, CW * .42, compact ? 28 : 32, '800', F9);
    x.fillText(oppName, rightX, py + (compact ? 40 : 52));

    x.font = '900 ' + (compact ? 98 : 116) + 'px ' + F9;
    x.fillStyle = '#FFFFFF'; x.fillText(String(m.p), leftX, py + (compact ? 125 : 158));
    x.fillStyle = m.c > 0 ? '#FF786E' : '#FFFFFF'; x.fillText(String(m.c), rightX, py + (compact ? 125 : 158));
    x.fillStyle = 'rgba(200,214,240,.52)'; x.font = '800 ' + (compact ? 58 : 66) + 'px ' + F9; x.fillText('–', W / 2, py + (compact ? 110 : 138));
    if (m.tab) {
      x.fillStyle = '#F5C542'; x.font = '800 ' + (compact ? 19 : 21) + 'px ' + F9;
      x.fillText('TAB ' + m.tab, W / 2, py + (compact ? 134 : 168));
    }

    /* Séparateur doux */
    const sepY = py + (compact ? 140 : 178);
    x.strokeStyle = 'rgba(255,255,255,.09)'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(PAD + 34, sepY); x.lineTo(PAD + CW - 34, sepY); x.stroke();

    const listTop = py + (compact ? 150 : 192);
    if (!hasGoals && !hasAssists) {
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#C4D4EE'; x.font = '500 22px ' + FB;
      x.fillText(R.quote || 'Match disputé, on garde le sourire et on continue !', W / 2, listTop + rowH / 2);
      x.restore();
      return py + ph;
    }

    /* V5.8 : 2 colonnes nettes (Buteurs à gauche · Passes décisives à droite avec compteur exact par joueur) */
    const innerPad = 36;
    const midCol = W / 2;
    const colGap = 28;
    const lX0 = PAD + innerPad, lX1 = hasAssists ? midCol - colGap : PAD + CW - innerPad;
    const rX0 = midCol + colGap, rX1 = PAD + CW - innerPad;

    if (hasAssists) {
      x.strokeStyle = 'rgba(255,255,255,.10)'; x.lineWidth = 1.5;
      x.beginPath(); x.moveTo(midCol, listTop + 2); x.lineTo(midCol, py + ph - 14); x.stroke();
    }

    /* En-tête & lignes Buteurs */
    const hY = listTop + (compact ? 13 : 15);
    const bStartX = hasAssists ? lX0 : (W / 2 - 220);
    const bEndX = hasAssists ? lX1 : (W / 2 + 220);
    drawBall(x, bStartX + 12, hY, compact ? 11 : 12);
    x.textAlign = 'left'; x.textBaseline = 'middle';
    x.fillStyle = '#4CD08A'; x.font = '800 ' + (compact ? 17 : 18) + 'px ' + F9;
    x.fillText('BUTEURS' + (totB ? ' (' + totB + ')' : ''), bStartX + 30, hY + 1);

    const rowsY = listTop + colHdrH;
    scorers.forEach((sc, i) => {
      const y = rowsY + i * rowH + rowH / 2;
      const nm = sc.name + (sc.csc ? ' (CSC)' : '') + (sc.count > 1 ? ' ×' + sc.count : '');
      const rightTxt = sc.mins.length ? sc.mins.join(' · ') : (sc.count > 1 ? sc.count + ' buts' : '1 but');
      x.textBaseline = 'middle';
      x.textAlign = 'left'; x.fillStyle = '#F4F7FC'; x.font = '700 ' + (compact ? 20 : 21) + 'px ' + FB;
      x.fillText(trunc(x, nm, (bEndX - bStartX) * .56), bStartX + 2, y);
      x.textAlign = 'right'; x.fillStyle = '#9EB4DD'; x.font = '500 ' + (compact ? 18.5 : 19.5) + 'px ' + FB;
      x.fillText(rightTxt, bEndX, y);
    });

    /* En-tête & lignes Passes décisives (chaque passeur sur sa ligne + pastille ×N claire) */
    if (hasAssists) {
      drawBoot(x, rX0 + 12, hY, compact ? 11 : 12);
      x.textAlign = 'left'; x.textBaseline = 'middle';
      x.fillStyle = '#6FB3FF'; x.font = '800 ' + (compact ? 17 : 18) + 'px ' + F9;
      x.fillText('PASSES DÉCISIVES' + (totPd ? ' (' + totPd + ')' : ''), rX0 + 30, hY + 1);

      assisters.forEach((a, i) => {
        const y = rowsY + i * rowH + rowH / 2;
        x.textBaseline = 'middle';
        x.textAlign = 'left'; x.fillStyle = '#F4F7FC'; x.font = '700 ' + (compact ? 20 : 21) + 'px ' + FB;
        x.fillText(trunc(x, a.name, (rX1 - rX0) - 66), rX0 + 2, y);
        const badgeTxt = '×' + a.count;
        const bw = 44, bh = compact ? 21 : 23;
        x.fillStyle = 'rgba(31,139,255,.22)'; rr(x, rX1 - bw, y - bh / 2, bw, bh, 8); x.fill();
        x.lineWidth = 1; x.strokeStyle = 'rgba(111,179,255,.45)'; x.stroke();
        x.textAlign = 'center'; x.fillStyle = '#9ED0FF'; x.font = '900 ' + (compact ? 16.5 : 17.5) + 'px ' + F9;
        x.fillText(badgeTxt, rX1 - bw / 2, y + 1);
      });
    }
    x.restore();
    return py + ph;
  }

  /* ---------- panneau Momentum (Match seul, fidèle à FUT 5V5) ---------- */
  function drawMomentumPanel(x, R, py, compact) {
    const ph = compact ? 116 : 148;
    panel(x, PAD, py, CW, ph, 22);
    const mom = R.momentum || { vals: [], len: 20, ht: 0, goals: [] };
    const m = R.matches[0] || {};
    const clubName = String((R.club && (R.club.abbr || R.club.name)) || 'NOUS').toUpperCase();
    const oppName = String(m.opp || 'ADVERSAIRE').toUpperCase();

    x.save();
    x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    x.font = 'italic 900 ' + (compact ? 25 : 28) + 'px ' + F9; x.fillStyle = '#FFFFFF';
    x.fillText('Momentum', PAD + 26, py + (compact ? 31 : 38));
    x.textAlign = 'right'; x.font = '500 ' + (compact ? 17.5 : 19) + 'px ' + FB; x.fillStyle = '#9EB4DD';
    x.fillText(clubName + ' en haut · ' + oppName + ' en bas', PAD + CW - 26, py + (compact ? 30 : 36));

    const L = PAD + 28, R0 = PAD + CW - 28, top = py + (compact ? 45 : 58), bot = py + ph - (compact ? 16 : 22);
    const mid = (top + bot) / 2, halfH = (bot - top) / 2 - 4;
    const len = Math.max(10, mom.len || 20);
    const X = t => L + (R0 - L) * (t / len);

    /* Bandes haut/bas très subtiles */
    x.fillStyle = 'rgba(255,255,255,.04)'; x.fillRect(L, top, R0 - L, mid - top);
    x.fillStyle = 'rgba(255,107,99,.07)'; x.fillRect(L, mid, R0 - L, bot - mid);

    /* Mi-temps en pointillé */
    if (mom.ht > 0 && mom.ht < len) {
      x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = 1.5; x.setLineDash([4, 5]);
      x.beginPath(); x.moveTo(X(mom.ht), top); x.lineTo(X(mom.ht), bot); x.stroke(); x.setLineDash([]);
    }

    /* Barres de momentum */
    const vals = mom.vals && mom.vals.length ? mom.vals : new Array(len + 1).fill(0);
    const mx = Math.max(1.2, ...vals.map(Math.abs));
    const nBars = Math.min(28, vals.length);
    const step = (vals.length - 1) / Math.max(1, nBars - 1);
    const bw = Math.max(8, (R0 - L) / nBars * .76);
    for (let i = 0; i < nBars; i++) {
      const idx = Math.round(i * step);
      const val = vals[idx] || 0;
      const bx = L + (i + .5) * ((R0 - L) / nBars) - bw / 2;
      const h = (Math.abs(val) / mx) * halfH;
      if (h < 2) {
        x.fillStyle = 'rgba(255,255,255,.16)';
        x.fillRect(bx, mid - 1.5, bw, 3);
      } else if (val > 0) {
        x.fillStyle = '#F5C542';
        rr(x, bx, mid - h, bw, h, 3); x.fill();
      } else {
        x.fillStyle = '#FF6B63';
        rr(x, bx, mid, bw, h, 3); x.fill();
      }
    }

    /* Ligne centrale */
    x.strokeStyle = 'rgba(255,255,255,.24)'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(L, mid); x.lineTo(R0, mid); x.stroke();

    /* Pastilles de buts */
    (mom.goals || []).forEach(g => {
      const gx = X(Math.max(0, Math.min(len, g.min || 0)));
      const gy = g.camp === 'nous' ? top - 1 : bot + 1;
      x.beginPath(); x.arc(gx, gy, 5.5, 0, Math.PI * 2);
      x.fillStyle = '#FFFFFF'; x.fill();
      x.lineWidth = 2.5; x.strokeStyle = g.camp === 'nous' ? '#4CD08A' : '#FF6B63'; x.stroke();
    });
    x.restore();
    return py + ph;
  }

  /* ---------- modèles de comptes rendus 9:16 (V5.4 FUT 5V5) ---------- */
  const T = {};

  function drawSeriesLayout(x, R, isChampion) {
    const good = isChampion || R.stats.v >= R.stats.d;
    futBackground(x, R, isChampion ? 'champion' : good ? 'win' : 'loss');
    topBar(x, R, isChampion ? '🏆 TOURNOI' : R.label);

    const hdrBot = drawSeriesHeader(x, R, 112, isChampion);

    /* Budget vertical : Avec La Rédac ou Sans La Rédac (grand terrain + grandes cartes FUT) */
    const badgesY = H - 36 - 180; // 1704
    const fTag = R.formation ? ' · ' + R.formation : '';
    const pitchTag = (R.kind === 'tournoi' ? 'COMPO TYPE DU TOURNOI' : 'COMPO TYPE DU PLATEAU') + fTag;
    if (R.showRedac) {
      const nRedac = (R.redac || []).length;
      const redacRows = Math.max(1, Math.ceil(Math.min(8, nRedac) / 2));
      const redacH = redacRows <= 2 ? 320 : redacRows === 3 ? 448 : 496;
      const redacY = badgesY - 22 - redacH;
      const pitchY = hdrBot + 20;
      const pitchH = Math.max(660, redacY - 20 - pitchY);
      drawPitchCompo(x, R, pitchY, pitchH, pitchTag);
      const redacTitle = R.kind === 'tournoi' ? 'La Rédac du tournoi' : 'La Rédac du plateau';
      drawRedac(x, R, redacY, redacH, redacTitle);
    } else {
      const pitchY = hdrBot + 22;
      const pitchH = Math.max(920, badgesY - 22 - pitchY);
      drawPitchCompo(x, R, pitchY, pitchH, pitchTag);
    }
    drawBadgesBar(x, R, badgesY);
  }

  function drawMatchLayout(x, R, mood) {
    futBackground(x, R, mood);
    topBar(x, R, R.label);

    const compactHdr = !R.showRedac;
    const scBot = drawMatchScoreboard(x, R, compactHdr ? 104 : 112, compactHdr);
    const momBot = drawMomentumPanel(x, R, scBot + (compactHdr ? 14 : 16), compactHdr);

    /* Budget vertical : Avec La Rédac ou Sans La Rédac (grand terrain + grandes cartes FUT identiques au plateau) */
    const badgesY = H - 36 - 180; // 1704
    const pitchTag = 'COMPO DU MATCH' + (R.formation ? ' · ' + R.formation : '');
    if (R.showRedac) {
      const nRedac = (R.redac || []).length;
      const redacRows = Math.max(1, Math.ceil(Math.min(6, nRedac) / 2));
      const redacH = redacRows <= 2 ? 290 : 344;
      const redacY = badgesY - 20 - redacH;
      const pitchY = momBot + 16;
      const pitchH = Math.max(620, redacY - 18 - pitchY);
      drawPitchCompo(x, R, pitchY, pitchH, pitchTag);
      drawRedac(x, R, redacY, redacH, 'La Rédac du match', 6);
    } else {
      const pitchY = momBot + 14;
      const pitchH = Math.max(920, badgesY - 18 - pitchY);
      drawPitchCompo(x, R, pitchY, pitchH, pitchTag);
    }
    drawBadgesBar(x, R, badgesY);
  }

  T.champion = (x, R) => drawSeriesLayout(x, R, true);
  T.series = (x, R) => drawSeriesLayout(x, R, false);
  T.win = (x, R) => drawMatchLayout(x, R, 'win');
  T.draw = (x, R) => drawMatchLayout(x, R, 'draw');
  T.loss = (x, R) => drawMatchLayout(x, R, 'loss');

  function pick(R) {
    if (R.kind === 'tournoi' && R.outcome === 'champion') return 'champion';
    if (R.kind !== 'amical') return 'series';
    return R.outcome === 'V' ? 'win' : R.outcome === 'N' ? 'draw' : 'loss';
  }
  function drawRecap(canvas, R) {
    canvas.width = W; canvas.height = H;
    const x = canvas.getContext('2d');
    T[R.template || pick(R)](x, R);
    return canvas;
  }

  /* ---------- helpers conservés pour drawCompo & drawFiche ---------- */
  function statTiles(x, items, y, h) {
    const n = items.length, gap = 16, w = (CW - gap * (n - 1)) / n;
    items.forEach((it, i) => {
      const px = PAD + i * (w + gap);
      panel(x, px, y, w, h, 20, it[2] ? hexA(it[2], .42) : null);
      x.save();
      x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      x.fillStyle = it[2] || '#FFFFFF'; x.font = '900 ' + Math.round(h * .56) + 'px ' + F9;
      x.fillText(String(it[0]), px + w / 2, y + h * .58);
      x.fillStyle = 'rgba(216,229,250,.8)'; x.font = '800 22px ' + FS;
      x.fillText(it[1].toUpperCase(), px + w / 2, y + h * .86);
      x.restore();
    });
  }
  function footer(x, R) {
    x.save();
    x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(70, H - 62); x.lineTo(W / 2 - 205, H - 62); x.stroke();
    x.beginPath(); x.moveTo(W / 2 + 205, H - 62); x.lineTo(W - 70, H - 62); x.stroke();
    x.globalAlpha = .9; x.fillStyle = '#D7E3F7'; x.font = 'italic 900 28px ' + F9; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (R.appIcon) {
      x.save(); rr(x, W / 2 - 158, H - 84, 44, 44, 10); x.clip(); x.drawImage(R.appIcon, W / 2 - 158, H - 84, 44, 44); x.restore();
    }
    x.fillText('DANS LA LUCARNE', W / 2 + 22, H - 61);
    x.restore();
  }

  /* V4 / V5.4 : image de composition à partager (1080 × 1920) avec grand terrain et mini-cartes FUT */
  function drawCompo(canvas, C) {
    canvas.width = W; canvas.height = H;
    const x = canvas.getContext('2d');
    futBackground(x, C, 'win');
    topBar(x, C, ('À ' + (C.format || '8') + (C.formation ? ' · ' + C.formation : '')).toUpperCase());
    const sub = [C.phase, C.lieu].filter(Boolean).join(' · ');
    x.save(); x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.fillStyle = '#F5C542'; fit(x, 'VS ' + String(C.opp || '?').toUpperCase(), W - 100, 86, '900', F9, true);
    x.fillText('VS ' + String(C.opp || '?').toUpperCase(), W / 2, 214);
    if (sub) { x.fillStyle = '#B8CBE8'; fit(x, sub, W - 120, 28, '600', FB); x.fillText(sub, W / 2, 254); }
    x.restore();
    const px = 62, py = sub ? 284 : 254, pw = W - 124, ph = 1360;
    x.save(); rr(x, px, py, pw, ph, 26); x.clip();
    x.fillStyle = '#257d34'; x.fillRect(px, py, pw, ph);
    for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? '#2c8b3c' : '#257d34'; x.fillRect(px + 18, py + 18 + (ph - 36) * i / 12, pw - 36, (ph - 36) / 12 + 1); }
    x.strokeStyle = 'rgba(255,255,255,.82)'; x.lineWidth = 4;
    x.strokeRect(px + 18, py + 18, pw - 36, ph - 36);
    x.beginPath(); x.moveTo(px + 18, py + ph / 2); x.lineTo(px + pw - 18, py + ph / 2); x.stroke();
    x.beginPath(); x.arc(px + pw / 2, py + ph / 2, 86, 0, Math.PI * 2); x.stroke();
    x.strokeRect(px + pw * .24, py + 18, pw * .52, 118);
    x.strokeRect(px + pw * .24, py + ph - 136, pw * .52, 118);
    if (C.season && typeof paintPitchDeco === 'function') { x.save(); x.translate(px, py); paintPitchDeco(x, pw, ph, C.season); x.restore(); }
    x.restore();
    const cw = C.format === '11' ? 108 : C.format === '5' ? 156 : 126, ch = cw * 534 / 380;
    (C.slots || []).forEach(sl => {
      const cx = px + pw * sl.x / 100, cy = py + ph * sl.y / 100;
      if (sl.card && sl.card.width) {
        x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 18; x.shadowOffsetY = 8;
        x.drawImage(sl.card, cx - cw / 2, cy - ch / 2, cw, ch); x.restore();
      } else {
        x.save(); x.fillStyle = 'rgba(255,255,255,.16)'; x.strokeStyle = 'rgba(255,255,255,.72)'; x.lineWidth = 3; x.setLineDash([8, 6]);
        rr(x, cx - cw * .36, cy - ch * .36, cw * .72, ch * .72, 12); x.fill(); x.stroke(); x.setLineDash([]);
        x.fillStyle = '#FFFFFF'; x.font = '800 26px ' + FS; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(sl.poste, cx, cy); x.restore();
      }
    });
    const by = py + ph + 24;
    panel(x, PAD, by, CW, 92, 20);
    x.fillStyle = '#F5C542'; x.font = '800 21px ' + F9; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillText('REMPLAÇANTS', PAD + 26, by + 35);
    const bTxt = (C.bench && C.bench.length) ? C.bench.join(' · ') : 'Aucun remplaçant';
    x.fillStyle = '#FFFFFF'; fit(x, bTxt, CW - 52, 28, '600', FB); x.fillText(bTxt, PAD + 26, by + 72);
    footer(x, C);
    return canvas;
  }

  /* V4 / V5.4 : image de fiche joueur à partager (1080 × 1920) */
  function drawFiche(canvas, F) {
    canvas.width = W; canvas.height = H;
    const x = canvas.getContext('2d');
    futBackground(x, F, 'win');
    topBar(x, F, String(F.scope || '').toUpperCase());
    if (F.card && F.card.width) {
      x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 32; x.shadowOffsetY = 14;
      x.drawImage(F.card, 56, 176, 380, Math.round(380 * 534 / 380)); x.restore();
    }
    x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    x.fillStyle = '#FFFFFF'; fit(x, String(F.name || '').toUpperCase(), 540, 108, '900', F9, true); x.fillText(String(F.name || '').toUpperCase(), 474, 314);
    x.fillStyle = '#F5C542'; x.font = '800 40px ' + FS;
    x.fillText([F.numero ? 'N°' + F.numero : '', F.poste].filter(Boolean).join(' · ').toUpperCase(), 474, 376);
    if (F.starts) { x.fillStyle = '#C8D8F2'; x.font = '500 30px ' + FB; x.fillText(F.starts, 474, 432); }
    if (F.duo) {
      panel(x, 474, 474, 566, 108, 20, 'rgba(245,197,66,.38)');
      x.fillStyle = '#F5C542'; x.font = '800 22px ' + F9; x.fillText('🤝 MEILLEUR COMPLICE', 502, 514);
      x.fillStyle = '#FFFFFF'; fit(x, F.duo, 510, 34, '800', FS); x.fillText(F.duo, 502, 560);
    }
    statTiles(x, [[F.st.mj, 'matchs'], [F.st.b, 'buts', '#F5C542'], [F.st.pd, 'passes D', '#6FB3FF']], 790, 168);
    statTiles(x, [[F.st.v, 'victoires', '#4CD08A'], [F.st.bm, 'but / match'], [F.st.b + F.st.pd, 'G/A', '#FFC46B']], 982, 168);
    const meds = (F.medals || []).slice(0, 6);
    if (meds.length) {
      x.fillStyle = '#F5C542'; x.font = 'italic 900 32px ' + F9; x.textAlign = 'left'; x.fillText('★  SES EXPLOITS', PAD + 8, 1236);
      const cols = Math.min(meds.length, 3), rows = Math.ceil(meds.length / cols), gap = 18;
      const tw = (CW - gap * (cols - 1)) / cols, th = rows > 1 ? 216 : 246;
      meds.forEach((m, i) => {
        const c = i % cols, r = Math.floor(i / cols);
        const px = PAD + c * (tw + gap), py = 1266 + r * (th + gap);
        panel(x, px, py, tw, th, 22, 'rgba(245,197,66,.32)');
        const cx = px + tw / 2, cy = py + 76, rad = 44;
        const colsG = TIER_GRAD[m.tier] || TIER_GRAD.green;
        const g = x.createRadialGradient(cx - 14, cy - 14, 5, cx, cy, rad);
        g.addColorStop(0, colsG[0]); g.addColorStop(1, colsG[1]);
        x.beginPath(); x.arc(cx, cy, rad, 0, Math.PI * 2); x.fillStyle = g; x.fill();
        x.lineWidth = 3.5; x.strokeStyle = '#F5C542'; x.stroke();
        x.font = '42px ' + EMOJI; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(m.em, cx, cy + 2);
        x.textBaseline = 'alphabetic'; x.fillStyle = '#FFFFFF'; fit(x, m.t, tw - 18, 26, '800', FS); x.fillText(m.t, cx, py + 158);
        if (m.badge) { x.fillStyle = '#F5C542'; x.font = '800 24px ' + FS; x.fillText(m.badge, cx, py + 194); }
      });
    }
    footer(x, F);
    return canvas;
  }

  /* V6.1 : image entière de la page Statistiques de l'équipe (hauteur auto, idéale WhatsApp) */
  function drawTeamStats(canvas, D) {
    const T = D.tot || { mj: 0, v: 0, n: 0, d: 0, bp: 0, bc: 0, cs: 0 };
    const months = D.months || [];
    const timing = D.timing || [];
    const cats = D.cats || [];
    const duos = D.duos || [];
    const showCats = cats.length > 1 || (cats.length === 1 && cats[0].key !== 'NONE');

    /* Calcul EXACT de la hauteur totale pour tout afficher avec marge parfaite */
    const gapG = 16, kw = (CW - 44 - gapG) / 2, kh = 122;
    const bilH = 66 + kh * 3 + gapG * 2 + (D.bestWin ? 84 : 0) + 114;
    const mh = months.length ? (78 + months.length * 64) : 0;
    const th = 340;
    const ch = showCats ? (82 + cats.length * 64) : 0;
    const dh = duos.length ? (82 + duos.length * 58) : 0;
    const CH = 252 + bilH + 26 + (mh ? mh + 26 : 0) + th + 26 + (ch ? ch + 26 : 0) + (dh ? dh + 26 : 0) + 98;

    canvas.width = W; canvas.height = CH;
    const x = canvas.getContext('2d');
    const c1 = (D.club && D.club.c1) || '#1E3F73';
    const c2 = (D.club && D.club.c2) || '#F5C542';
    const bg = x.createLinearGradient(0, 0, 0, CH);
    bg.addColorStop(0, shade(c1, .68)); bg.addColorStop(.32, '#0D1C3A'); bg.addColorStop(1, '#091224');
    x.fillStyle = bg; x.fillRect(0, 0, W, CH);
    glow(x, W * .82, 120, 560, c2, .11);
    glow(x, W * .15, 280, 520, '#3868D8', .14);
    glow(x, W * .5, CH * .55, 760, c1, .09);

    topBar(x, D, String(D.scopeBadge || 'SAISON').toUpperCase());

    /* Titre */
    let y = 166;
    x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.fillStyle = goldFill(x, y - 64, y + 6);
    fit(x, 'STATS DE L\'ÉQUIPE', CW - 40, 72, '900', F9, true);
    x.fillText('STATS DE L\'ÉQUIPE', W / 2, y);
    x.fillStyle = '#C8D8F2'; x.font = '600 28px ' + FB;
    x.fillText([D.sub || '', T.mj + ' match' + (T.mj > 1 ? 's' : '')].filter(Boolean).join(' · '), W / 2, y + 42);
    y += 86;

    const vndDraw = (cx, cy, v, n, d, sz, gap) => {
      const parts = [[v + 'V', '#4CD08A'], ['·', '#7C93B8', .7], [n + 'N', '#B6C5DC'], ['·', '#7C93B8', .7], [d + 'D', '#FF786E']];
      let totW = 0;
      parts.forEach((p, idx) => {
        x.font = '900 ' + Math.round(sz * (p[2] || 1)) + 'px ' + F9;
        totW += x.measureText(p[0]).width + (idx < parts.length - 1 ? gap : 0);
      });
      let px = cx - totW / 2;
      x.textAlign = 'left'; x.textBaseline = 'middle';
      parts.forEach((p, idx) => {
        x.font = '900 ' + Math.round(sz * (p[2] || 1)) + 'px ' + F9;
        x.fillStyle = p[1];
        x.fillText(p[0], px, cy);
        px += x.measureText(p[0]).width + gap;
      });
    };

    /* 1. Bloc Bilan & Records */
    panel(x, PAD, y, CW, bilH, 28, 'rgba(245,197,66,.35)');
    x.textAlign = 'left'; x.textBaseline = 'middle';
    x.fillStyle = '#F5C542'; x.font = 'italic 900 28px ' + F9;
    x.fillText('📊 BILAN & RECORDS', PAD + 26, y + 36);
    x.textAlign = 'right'; x.fillStyle = '#9EB3D4'; x.font = '600 24px ' + FB;
    x.fillText(T.mj + ' matchs', PAD + CW - 26, y + 36);

    const kpiBox = (col, row, drawVal, lbl) => {
      const bx = PAD + 22 + col * (kw + gapG), by = y + 66 + row * (kh + gapG);
      x.fillStyle = 'rgba(13,26,54,.68)'; rr(x, bx, by, kw, kh, 18); x.fill();
      x.lineWidth = 1.5; x.strokeStyle = 'rgba(255,255,255,.10)'; x.stroke();
      drawVal(bx + kw / 2, by + 48);
      x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      x.fillStyle = '#9EB3D4'; x.font = '600 22px ' + FB;
      x.fillText(lbl, bx + kw / 2, by + kh - 20);
    };

    const pctV = T.mj ? Math.round(T.v / T.mj * 100) : 0;
    const pctCs = T.mj ? Math.round(T.cs / T.mj * 100) : 0;
    const pdPct = T.bp ? Math.round((D.totalPd || 0) / T.bp * 100) : 0;
    const avgP = T.mj ? (T.bp / T.mj).toFixed(1).replace('.', ',') : '0,0';
    const avgC = T.mj ? (T.bc / T.mj).toFixed(1).replace('.', ',') : '0,0';

    kpiBox(0, 0, (cx, cy) => vndDraw(cx, cy, T.v, T.n, T.d, 50, 10), pctV + '% de victoires');
    kpiBox(1, 0, (cx, cy) => {
      const bpS = String(T.bp), bcS = String(T.bc);
      x.font = '900 50px ' + F9;
      const w1 = x.measureText(bpS).width, w2 = x.measureText(bcS).width;
      const tw = 38 + 10 + w1 + 26 + 44 + 10 + w2;
      let px = cx - tw / 2;
      drawBall(x, px + 19, cy, 18); px += 48;
      x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#4CD08A'; x.fillText(bpS, px, cy + 2); px += w1 + 26;
      drawGoalRed(x, px + 22, cy, 34); px += 54;
      x.fillStyle = '#FF786E'; x.fillText(bcS, px, cy + 2);
    }, 'Moy. ' + avgP + ' – ' + avgC + ' / match');
    kpiBox(0, 1, (cx, cy) => {
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '44px ' + EMOJI;
      const t = ' ' + D.streaks.maxW; x.font = '900 52px ' + F9; const nw = x.measureText(t).width;
      x.font = '40px ' + EMOJI; x.fillText('🔥', cx - nw / 2 - 14, cy);
      x.font = '900 54px ' + F9; x.fillStyle = '#4CD08A'; x.fillText(String(D.streaks.maxW), cx + 18, cy + 2);
    }, 'Record victoires de suite');
    kpiBox(1, 1, (cx, cy) => {
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '40px ' + EMOJI;
      x.fillText('🛡️', cx - 34, cy);
      x.font = '900 54px ' + F9; x.fillStyle = '#FFFFFF'; x.fillText(String(D.streaks.maxU), cx + 22, cy + 2);
    }, 'Record sans défaite');
    kpiBox(0, 2, (cx, cy) => {
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '38px ' + EMOJI;
      x.fillText('🧤', cx - 34, cy);
      x.font = '900 52px ' + F9; x.fillStyle = '#FFFFFF'; x.fillText(String(T.cs), cx + 22, cy + 2);
    }, 'Clean sheets (' + pctCs + '%)');
    kpiBox(1, 2, (cx, cy) => {
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '36px ' + EMOJI;
      x.fillText('👟', cx - 50, cy);
      x.font = '900 50px ' + F9; x.fillStyle = '#FFFFFF'; x.fillText(pdPct + '%', cx + 26, cy + 2);
    }, 'Buts sur passe D (' + (D.totalPd || 0) + '/' + T.bp + ')');

    let by = y + 66 + kh * 3 + gapG * 2 + 18;
    if (D.bestWin) {
      const bw = D.bestWin;
      x.fillStyle = 'rgba(20,40,76,.85)'; rr(x, PAD + 22, by, CW - 44, 66, 16); x.fill();
      x.lineWidth = 1.5; x.strokeStyle = 'rgba(245,197,66,.3)'; x.stroke();
      x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#FFFFFF';
      fit(x, '🏆 Plus large victoire · vs ' + bw.adv + (bw.date ? ' (' + bw.date + ')' : ''), CW - 190, 25, '700', FB);
      x.fillText('🏆 Plus large victoire · vs ' + bw.adv + (bw.date ? ' (' + bw.date + ')' : ''), PAD + 42, by + 33);
      x.textAlign = 'right'; x.fillStyle = '#4CD08A'; x.font = 'italic 900 38px ' + F9;
      x.fillText(bw.p + '–' + bw.c, PAD + CW - 44, by + 34);
      by += 84;
    }
    /* Domicile / Extérieur */
    [D.dom, D.ext].forEach((L, idx) => {
      const bx = PAD + 22 + idx * (kw + gapG), bh = 86;
      x.fillStyle = 'rgba(13,26,54,.68)'; rr(x, bx, by, kw, bh, 16); x.fill();
      x.lineWidth = 1.5; x.strokeStyle = 'rgba(255,255,255,.10)'; x.stroke();
      vndDraw(bx + kw / 2, by + 32, L.v, L.n, L.d, 38, 8);
      x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#9EB3D4'; x.font = '600 21px ' + FB;
      x.fillText((idx === 0 ? '🏠 Domicile' : '✈️ Extérieur') + ' · ' + L.bp + '–' + L.bc, bx + kw / 2, by + 70);
    });
    y += bilH + 26;

    /* 2. Évolution mois par mois */
    if (months.length) {
      panel(x, PAD, y, CW, mh, 28, 'rgba(255,255,255,.14)');
      x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#F5C542'; x.font = 'italic 900 28px ' + F9;
      x.fillText('📈 ÉVOLUTION MOIS PAR MOIS', PAD + 26, y + 36);
      x.textAlign = 'right'; x.fillStyle = '#9EB3D4'; x.font = '600 22px ' + FB;
      x.fillText('moy. marqués / encaissés', PAD + CW - 26, y + 36);
      const maxAvg = Math.max(1, ...months.map(mo => Math.max(mo.avgP, mo.avgC)));
      const barX = PAD + 132, barMaxW = CW - 390;
      months.forEach((mo, i) => {
        const my = y + 92 + i * 64;
        x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#FFFFFF'; x.font = '800 27px ' + FS;
        x.fillText(mo.lbl, PAD + 28, my + 8);
        const wP = Math.max(12, Math.round(mo.avgP / maxAvg * barMaxW));
        const wC = Math.max(12, Math.round(mo.avgC / maxAvg * barMaxW));
        x.fillStyle = '#4CD08A'; rr(x, barX, my - 9, wP, 14, 7); x.fill();
        x.fillStyle = '#FF786E'; rr(x, barX, my + 11, wC, 14, 7); x.fill();
        vndDraw(PAD + CW - 108, my - 2, mo.v, mo.n, mo.d, 28, 6);
        x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#9EB3D4'; x.font = '600 20px ' + FB;
        x.fillText(mo.avgP.toFixed(1).replace('.', ',') + ' – ' + mo.avgC.toFixed(1).replace('.', ','), PAD + CW - 108, my + 24);
      });
      y += mh + 26;
    }

    /* 3. Timing des buts */
    panel(x, PAD, y, CW, th, 28, 'rgba(255,255,255,.14)');
    x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#F5C542'; x.font = 'italic 900 28px ' + F9;
    x.fillText('⏱️ QUAND ON MARQUE & ENCAISSE', PAD + 26, y + 36);
    x.textAlign = 'right'; x.font = '700 22px ' + FB;
    x.fillStyle = '#FF786E'; x.fillText('● Contre', PAD + CW - 26, y + 36);
    const wContre = x.measureText('● Contre').width;
    x.fillStyle = '#4CD08A'; x.fillText('● Pour', PAD + CW - 26 - wContre - 24, y + 36);

    const maxT = Math.max(1, ...timing.map(b => Math.max(b.p, b.c)));
    const colW = (CW - 80) / Math.max(1, timing.length);
    const baseY = y + 220, maxBarH = 122;
    timing.forEach((b, i) => {
      const cx = PAD + 40 + colW * (i + .5);
      const hp = Math.max(8, Math.round(b.p / maxT * maxBarH));
      const hc = Math.max(8, Math.round(b.c / maxT * maxBarH));
      x.fillStyle = '#4CD08A'; rr(x, cx - 32, baseY - hp, 26, hp, 8); x.fill();
      x.fillStyle = '#FF786E'; rr(x, cx + 6, baseY - hc, 26, hc, 8); x.fill();
      x.textAlign = 'center'; x.textBaseline = 'bottom'; x.font = '900 26px ' + F9;
      x.fillStyle = '#4CD08A'; x.fillText(String(b.p), cx - 19, baseY - hp - 6);
      x.fillStyle = '#FF786E'; x.fillText(String(b.c), cx + 19, baseY - hc - 6);
      x.textBaseline = 'top'; x.fillStyle = '#DCE6F5'; x.font = '800 24px ' + FS;
      x.fillText(b.lbl, cx, baseY + 10);
    });
    const sumC = timing.reduce((a, b) => a + b.c, 0), sumP = timing.reduce((a, b) => a + b.p, 0);
    const peakC = timing.slice().sort((a, b) => b.c - a.c)[0];
    const peakP = timing.slice().sort((a, b) => b.p - a.p)[0];
    const tipTxt = (sumC && peakC && peakC.c ? '⚠️ ' + Math.round(peakC.c / sumC * 100) + '% des buts encaissés entre ' + peakC.lbl + (peakC.lo === 0 ? ' : vigilance dès l\'entame !' : '') : '') +
      (sumP && peakP && peakP.p ? '   ·   🔥 Pic offensif : ' + peakP.lbl + ' (' + Math.round(peakP.p / sumP * 100) + '%)' : '');
    if (tipTxt.trim()) {
      x.fillStyle = 'rgba(245,197,66,.12)'; rr(x, PAD + 26, y + 266, CW - 52, 54, 14); x.fill();
      x.lineWidth = 1.4; x.strokeStyle = 'rgba(245,197,66,.35)'; x.stroke();
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#F7E7B8';
      fit(x, tipTxt.replace(/^\s*·\s*/, ''), CW - 86, 22, '600', FB);
      x.fillText(tipTxt.replace(/^\s*·\s*/, ''), W / 2, y + 294);
    }
    y += th + 26;

    /* 4. Bilan par niveau adverse */
    if (showCats) {
      panel(x, PAD, y, CW, ch, 28, 'rgba(255,255,255,.14)');
      x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#F5C542'; x.font = 'italic 900 28px ' + F9;
      x.fillText('🏷️ BILAN PAR NIVEAU ADVERSE', PAD + 26, y + 36);
      cats.forEach((c, i) => {
        const cy = y + 72 + i * 64;
        x.fillStyle = 'rgba(13,26,54,.68)'; rr(x, PAD + 24, cy, CW - 48, 52, 14); x.fill();
        x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#FFFFFF'; x.font = '800 25px ' + FS;
        x.fillText(c.lbl + '  (' + c.mj + ' match' + (c.mj > 1 ? 's' : '') + ')', PAD + 44, cy + 26);
        vndDraw(PAD + CW - 226, cy + 26, c.v, c.n, c.d, 30, 7);
        x.textAlign = 'right'; x.fillStyle = '#9EB3D4'; x.font = '700 24px ' + FS;
        x.fillText(c.bp + '–' + c.bc, PAD + CW - 44, cy + 26);
      });
      y += ch + 26;
    }

    /* 5. Top duos décisifs */
    if (duos.length) {
      panel(x, PAD, y, CW, dh, 28, 'rgba(255,255,255,.14)');
      x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#F5C542'; x.font = 'italic 900 28px ' + F9;
      x.fillText('🤝 MEILLEURS DUOS (PASSE → BUT)', PAD + 26, y + 36);
      duos.forEach((d, i) => {
        const dy = y + 72 + i * 58;
        x.fillStyle = 'rgba(13,26,54,.68)'; rr(x, PAD + 24, dy, CW - 48, 48, 12); x.fill();
        x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#FFFFFF'; x.font = '700 24px ' + FB;
        x.fillText((i + 1) + '.  ' + d.pass + '  →  ' + d.but, PAD + 44, dy + 24);
        x.textAlign = 'right'; x.fillStyle = '#F5C542'; x.font = 'italic 900 30px ' + F9;
        x.fillText(d.n + '×', PAD + CW - 44, dy + 25);
      });
      y += dh + 26;
    }

    /* Footer à la hauteur réelle CH */
    x.save();
    x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(70, CH - 62); x.lineTo(W / 2 - 205, CH - 62); x.stroke();
    x.beginPath(); x.moveTo(W / 2 + 205, CH - 62); x.lineTo(W - 70, CH - 62); x.stroke();
    x.globalAlpha = .9; x.fillStyle = '#D7E3F7'; x.font = 'italic 900 28px ' + F9; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (D.appIcon) {
      x.save(); rr(x, W / 2 - 158, CH - 84, 44, 44, 10); x.clip(); x.drawImage(D.appIcon, W / 2 - 158, CH - 84, 44, 44); x.restore();
    }
    x.fillText('DANS LA LUCARNE', W / 2 + 22, CH - 61);
    x.restore();
    return canvas;
  }

  /* V6.2 : image WhatsApp individuelle « Progression de [Prénom] » (1080 × 1920) */
  function drawPlayerProg(canvas, D) {
    const P = D.P || { mj: 0, b: 0, pd: 0, ga: 0, ratio: 0, field: 0, gk: 0, bench: 0, totalMin: 0, months: [], posList: [], note: '' };
    canvas.width = W; canvas.height = H;
    const x = canvas.getContext('2d');
    const c1 = (D.club && D.club.c1) || '#1E3F73';
    const c2 = (D.club && D.club.c2) || '#F5C542';
    futBackground(x, D, 'win');
    topBar(x, D, String(D.scopeBadge || 'SAISON').toUpperCase());

    /* En-tête joueur + carte FUT */
    if (D.card && D.card.width) {
      x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 32; x.shadowOffsetY = 14;
      x.drawImage(D.card, 56, 152, 310, Math.round(310 * 534 / 380)); x.restore();
    }
    x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    x.fillStyle = '#F5C542'; x.font = 'italic 900 28px ' + F9;
    x.fillText('📈 PROGRESSION INDIVIDUELLE', 404, 214);
    x.fillStyle = '#FFFFFF'; fit(x, String(D.name || '').toUpperCase(), 620, 96, '900', F9, true);
    x.fillText(String(D.name || '').toUpperCase(), 404, 304);
    x.fillStyle = '#F5C542'; x.font = '800 34px ' + FS;
    x.fillText([D.numero ? 'N°' + D.numero : '', D.poste].filter(Boolean).join(' · ').toUpperCase(), 404, 356);

    /* 4 KPIs à droite de la carte */
    const kpiData = [
      [String(P.mj), 'matchs joués', '#FFFFFF'],
      [P.totalMin + '\'', 'sur le terrain', '#F5C542'],
      [P.b + ' B · ' + P.pd + ' PD', P.ga + ' G/A total', '#4CD08A'],
      [P.ratio.toFixed(2).replace('.', ','), 'G/A / match', '#6FB3FF']
    ];
    kpiData.forEach((it, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const bx = 404 + col * 318, by = 392 + row * 102, bw = 300, bh = 88;
      panel(x, bx, by, bw, bh, 18, 'rgba(255,255,255,.14)');
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = it[2]; x.font = '900 40px ' + F9; x.fillText(it[0], bx + bw / 2, by + 35);
      x.fillStyle = '#9EB3D4'; x.font = '600 19px ' + FB; x.fillText(it[1], bx + bw / 2, by + 68);
    });

    /* Évolution mois par mois (barres Buts vert / Passes D bleu) */
    let y = 636;
    const ms = P.months || [];
    panel(x, PAD, y, CW, 420, 28, 'rgba(245,197,66,.28)');
    x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#F5C542'; x.font = 'italic 900 30px ' + F9;
    x.fillText('📈 ÉVOLUTION MOIS PAR MOIS', PAD + 28, y + 40);
    x.textAlign = 'right'; x.font = '700 22px ' + FB;
    x.fillStyle = '#38BDF8'; x.fillText('● Passes D', PAD + CW - 28, y + 40);
    const wPd = x.measureText('● Passes D').width;
    x.fillStyle = '#4CD08A'; x.fillText('● Buts', PAD + CW - 28 - wPd - 24, y + 40);
    if (ms.length) {
      const maxV = Math.max(1, ...ms.map(m => Math.max(m.b, m.pd)));
      const colW = (CW - 80) / ms.length, baseY = y + 322, maxH = 196;
      ms.forEach((m, i) => {
        const cx = PAD + 40 + colW * (i + .5);
        const hb = Math.max(8, Math.round(m.b / maxV * maxH));
        const hp = Math.max(8, Math.round(m.pd / maxV * maxH));
        x.fillStyle = '#4CD08A'; rr(x, cx - 36, baseY - hb, 30, hb, 9); x.fill();
        x.fillStyle = '#38BDF8'; rr(x, cx + 6, baseY - hp, 30, hp, 9); x.fill();
        x.textAlign = 'center'; x.textBaseline = 'bottom'; x.font = '900 30px ' + F9;
        x.fillStyle = '#4CD08A'; x.fillText(String(m.b), cx - 21, baseY - hb - 8);
        x.fillStyle = '#38BDF8'; x.fillText(String(m.pd), cx + 21, baseY - hp - 8);
        x.textBaseline = 'top'; x.fillStyle = '#FFFFFF'; x.font = '800 26px ' + FS;
        x.fillText(m.lbl, cx, baseY + 12);
        x.fillStyle = '#9EB3D4'; x.font = '600 20px ' + FB;
        x.fillText(m.mj + ' MJ · ' + m.min + '\'', cx, baseY + 46);
      });
    }
    y += 450;

    /* Postes explorés */
    const pos = P.posList || [];
    const posH = Math.max(220, 88 + pos.length * 76);
    const POS_COL = { ATT: '#4CD08A', MIL: '#F5C542', DEF: '#F59E0B', GB: '#38BDF8' };
    panel(x, PAD, y, CW, posH, 28, 'rgba(255,255,255,.14)');
    x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#F5C542'; x.font = 'italic 900 30px ' + F9;
    x.fillText('🧩 POSTES EXPLORÉS', PAD + 28, y + 40);
    x.textAlign = 'right'; x.fillStyle = '#9EB3D4'; x.font = '600 22px ' + FB;
    x.fillText(pos.length + ' poste' + (pos.length > 1 ? 's' : ''), PAD + CW - 28, y + 40);
    pos.forEach((po, i) => {
      const py = y + 86 + i * 76;
      x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = '#FFFFFF'; x.font = '800 27px ' + FS;
      x.fillText(po.lbl, PAD + 30, py + 20);
      x.textAlign = 'right'; x.fillStyle = '#C8D8F2'; x.font = '700 24px ' + FB;
      x.fillText(po.min + '\'  ·  ' + po.pct + '%', PAD + CW - 30, py + 20);
      x.fillStyle = 'rgba(13,26,54,.8)'; rr(x, PAD + 30, py + 32, CW - 60, 22, 11); x.fill();
      const fw = Math.max(16, Math.round((CW - 60) * po.pct / 100));
      x.fillStyle = POS_COL[po.key] || c2; rr(x, PAD + 30, py + 32, fw, 22, 11); x.fill();
    });
    y += posH + 30;

    /* Temps de jeu cumulé + note positive */
    const th = 260;
    panel(x, PAD, y, CW, th, 28, 'rgba(255,255,255,.14)');
    x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#F5C542'; x.font = 'italic 900 30px ' + F9;
    x.fillText('⏱️ TEMPS DE JEU CUMULÉ', PAD + 28, y + 40);
    const maxT = Math.max(1, P.field + P.gk + P.bench);
    const fW = Math.round((CW - 60) * P.field / maxT);
    const gW = Math.round((CW - 60) * P.gk / maxT);
    const bW = Math.max(0, (CW - 60) - fW - gW);
    x.save(); rr(x, PAD + 30, y + 78, CW - 60, 32, 16); x.clip();
    x.fillStyle = '#4CD08A'; x.fillRect(PAD + 30, y + 78, fW, 32);
    x.fillStyle = '#38BDF8'; x.fillRect(PAD + 30 + fW, y + 78, gW, 32);
    x.fillStyle = 'rgba(148,163,184,.5)'; x.fillRect(PAD + 30 + fW + gW, y + 78, bW, 32);
    x.restore();
    x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = '700 25px ' + FB;
    x.fillStyle = '#4CD08A'; x.fillText('● Champ : ' + P.field + '\'', PAD + 30, y + 144);
    x.fillStyle = '#38BDF8'; x.fillText('● Gardien : ' + P.gk + '\'', PAD + 300, y + 144);
    if (P.bench) { x.fillStyle = '#9EB3D4'; x.fillText('● Banc : ' + P.bench + '\'', PAD + 570, y + 144); }
    if (P.note) {
      x.fillStyle = 'rgba(245,197,66,.12)'; rr(x, PAD + 28, y + 182, CW - 56, 56, 16); x.fill();
      x.lineWidth = 1.4; x.strokeStyle = 'rgba(245,197,66,.35)'; x.stroke();
      x.textAlign = 'center'; x.fillStyle = '#F7E7B8';
      fit(x, '✨ ' + P.note, CW - 92, 23, '600', FB);
      x.fillText('✨ ' + P.note, W / 2, y + 211);
    }

    footer(x, D);
    return canvas;
  }

  /* V6.3 : Capsule / Poster souvenir de fin de saison (police moderne Barlow sans-serif droite façon maquette) */
  function drawCapsule(canvas, D) {
    const isWa = D.fmt === 'wa';
    const light = D.theme === 'light';
    const FM = '"Barlow",-apple-system,"Segoe UI",Roboto,sans-serif';
    const CW_ALL = isWa ? 1080 : 1240;
    const PADX = isWa ? 36 : 48;
    const INNER = CW_ALL - PADX * 2;
    const players = D.players || [];
    const showStats = D.showStats !== false;
    const showSquad = D.showSquad !== false && players.length > 0;
    const showMoments = D.showMoments !== false;
    const showNote = D.showNote !== false && !!String(D.note || '').trim();

    /* Palette sombre (Bleu nuit USDF) ou claire (économie d'encre) */
    const c1 = (D.club && D.club.c1) || '#2A4B71';
    const c2 = (D.club && D.club.c2) || '#E5D52B';
    const C = light ? {
      bg0: '#FFFFFF', bg1: '#F3F6FA', tx: '#132540', mut: '#51657F',
      gold: '#1E3F73', win: '#128547', loss: '#C62828',
      box: '#FFFFFF', boxBd: '#CBD6E4', accentBd: '#2A4B71',
      barTrack: '#E3EAF3', chipBg: '#EAF0F7', div: 'rgba(19,37,64,.16)'
    } : {
      bg0: shade(c1, .68), bg1: '#091326', tx: '#F4F7FC', mut: '#9EB3D4',
      gold: '#F5C542', win: '#4CD08A', loss: '#FF786E',
      box: 'rgba(17,33,64,.78)', boxBd: 'rgba(255,255,255,.12)', accentBd: 'rgba(245,197,66,.42)',
      barTrack: 'rgba(255,255,255,.08)', chipBg: 'rgba(255,255,255,.09)', div: 'rgba(255,255,255,.14)'
    };

    /* Calcul de hauteur précis (A4 exact si possible, WhatsApp dynamique pour zéro coupure) */
    const cols = isWa ? 3 : 4;
    const rows = Math.ceil(players.length / cols);
    const gapC = isWa ? 14 : 18;
    const cardW = (INNER - gapC * (cols - 1)) / cols;
    const drawW = Math.round(cardW * (isWa ? .64 : .56));
    const drawH = Math.round(drawW * 534 / 380);
    const cardBoxH = drawH + 54;

    const headerH = isWa ? 168 : 172;
    const statsH = showStats ? (isWa ? 268 : 262) : 0;
    const squadH = showSquad ? (58 + rows * (cardBoxH + gapC) - gapC + 10) : 0;
    const momH = showMoments ? (isWa ? 290 : 210) : 0;
    const noteH = showNote ? (isWa ? 132 : 122) : 0;
    const footH = 82;
    const gapS = 22;
    const contentH = PADX + headerH + gapS +
      (statsH ? statsH + gapS : 0) +
      (squadH ? squadH + gapS : 0) +
      (momH ? momH + gapS : 0) +
      (noteH ? noteH + gapS : 0) + footH;
    const CH_ALL = isWa ? Math.max(1920, contentH) : Math.max(1754, contentH);

    canvas.width = CW_ALL; canvas.height = CH_ALL;
    const x = canvas.getContext('2d');

    /* Fond */
    const bg = x.createLinearGradient(0, 0, 0, CH_ALL);
    bg.addColorStop(0, C.bg0);
    if (!light) bg.addColorStop(.4, '#0F2340');
    bg.addColorStop(1, C.bg1);
    x.fillStyle = bg; x.fillRect(0, 0, CW_ALL, CH_ALL);
    if (!light) {
      glow(x, CW_ALL * .82, 140, 560, c2, .12);
      glow(x, CW_ALL * .16, 300, 500, '#3868D8', .14);
      glow(x, CW_ALL * .5, CH_ALL * .62, 760, c1, .09);
    } else {
      x.strokeStyle = c1; x.lineWidth = 6; rr(x, 16, 16, CW_ALL - 32, CH_ALL - 32, 26); x.stroke();
    }

    const box = (bx, by, bw, bh, rad, bd) => {
      x.save();
      if (!light) { x.shadowColor = 'rgba(0,0,0,.24)'; x.shadowBlur = 18; x.shadowOffsetY = 6; }
      x.fillStyle = C.box; rr(x, bx, by, bw, bh, rad || 22); x.fill();
      x.shadowColor = 'transparent';
      x.lineWidth = 1.6; x.strokeStyle = bd || C.boxBd; x.stroke();
      x.restore();
    };
    const vndInline = (cx, cy, v, n, d, sz, gap, alignRight) => {
      const parts = [[v + 'V', C.win], ['·', C.mut, .72], [n + 'N', C.mut], ['·', C.mut, .72], [d + 'D', C.loss]];
      let tw = 0;
      parts.forEach((p, i) => { x.font = '800 ' + Math.round(sz * (p[2] || 1)) + 'px ' + FM; tw += x.measureText(p[0]).width + (i < parts.length - 1 ? gap : 0); });
      let px = alignRight ? cx - tw : cx - tw / 2;
      x.textAlign = 'left'; x.textBaseline = 'middle';
      parts.forEach((p, i) => { x.font = '800 ' + Math.round(sz * (p[2] || 1)) + 'px ' + FM; x.fillStyle = p[1]; x.fillText(p[0], px, cy); px += x.measureText(p[0]).width + gap; });
    };

    /* 1. En-tête poster */
    let y = PADX + 4;
    const lgS = isWa ? 96 : 108;
    if (D.club && D.club.logo) {
      x.save(); x.beginPath(); x.arc(PADX + lgS / 2, y + lgS / 2 + 8, lgS / 2, 0, Math.PI * 2); x.clip();
      x.drawImage(D.club.logo, PADX, y + 8, lgS, lgS); x.restore();
      x.beginPath(); x.arc(PADX + lgS / 2, y + lgS / 2 + 8, lgS / 2, 0, Math.PI * 2);
      x.lineWidth = 3; x.strokeStyle = light ? c1 : c2; x.stroke();
    } else {
      x.beginPath(); x.arc(PADX + lgS / 2, y + lgS / 2 + 8, lgS / 2, 0, Math.PI * 2);
      x.fillStyle = c1; x.fill(); x.lineWidth = 3; x.strokeStyle = c2; x.stroke();
      x.fillStyle = c2; x.font = '800 24px ' + FM; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText((D.club && D.club.abrev) || 'CLUB', PADX + lgS / 2, y + lgS / 2 + 9);
    }

    const txL = PADX + lgS + 24;
    x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    x.fillStyle = C.gold; x.font = '700 ' + (isWa ? 20 : 21) + 'px ' + FM;
    x.fillText('🏆 CAPSULE SOUVENIR · ' + String(D.seasonLbl || '').toUpperCase(), txL, y + 36);
    x.fillStyle = C.tx;
    fit(x, String(D.title || '').toUpperCase(), INNER - lgS - 320, isWa ? 50 : 60, '800', FM, false);
    x.fillText(String(D.title || '').toUpperCase(), txL, y + (isWa ? 94 : 102));
    x.fillStyle = C.mut; x.font = '500 ' + (isWa ? 21 : 22) + 'px ' + FM;
    x.fillText(D.nEvents + ' rencontres · ' + D.tot.mj + ' matchs · ' + D.nClubs + ' clubs · ' + players.length + ' joueurs', txL, y + (isWa ? 132 : 140));

    /* Score global à droite */
    vndInline(CW_ALL - PADX, y + 60, D.tot.v, D.tot.n, D.tot.d, isWa ? 34 : 42, 8, true);
    const bpS = String(D.tot.bp), bcS = String(D.tot.bc);
    x.font = '700 ' + (isWa ? 28 : 34) + 'px ' + FM;
    const wBc = x.measureText(bcS).width, wBp = x.measureText(bpS).width;
    let gx = CW_ALL - PADX - wBc;
    x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = C.loss; x.fillText(bcS, gx, y + 114);
    gx -= 46; drawGoalRed(x, gx + 18, y + 113, 28);
    gx -= 24 + wBp; x.fillStyle = C.win; x.fillText(bpS, gx, y + 114);
    gx -= 36; drawBall(x, gx + 15, y + 113, 14);

    y += headerH - 6;
    x.strokeStyle = C.div; x.lineWidth = 2; x.beginPath(); x.moveTo(PADX, y); x.lineTo(CW_ALL - PADX, y); x.stroke();
    y += gapS;

    /* 2. Records & Évolution mensuelle */
    if (showStats) {
      const kw = (INNER - 14 * 3) / 4, kh = 98;
      const recs = [
        ['🔥 ' + D.streaks.maxW, 'Victoires de suite', C.win],
        ['🛡️ ' + D.streaks.maxU, 'Sans défaite', C.tx],
        ['🧤 ' + D.tot.cs, 'Clean sheets (' + Math.round(D.tot.cs / Math.max(1, D.tot.mj) * 100) + '%)', C.tx],
        [D.dom.v + 'V–' + D.dom.d + 'D', '🏠 Domicile', C.gold]
      ];
      recs.forEach((r, i) => {
        const bx = PADX + i * (kw + 14);
        box(bx, y, kw, kh, 18);
        x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillStyle = r[2]; fit(x, r[0], kw - 20, isWa ? 30 : 35, '800', FM); x.fillText(r[0], bx + kw / 2, y + 38);
        x.fillStyle = C.mut; x.font = '600 ' + (isWa ? 17 : 18) + 'px ' + FM; x.fillText(r[1], bx + kw / 2, y + 74);
      });
      const my = y + kh + 14, mh = statsH - kh - 14;
      box(PADX, my, INNER, mh, 20);
      x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = C.gold; x.font = '700 20px ' + FM;
      x.fillText('📈 L\'AVENTURE MOIS PAR MOIS', PADX + 24, my + 28);
      if (D.bestMonth) {
        x.textAlign = 'right'; x.fillStyle = C.mut; x.font = '500 18px ' + FM;
        x.fillText('Meilleur mois : ' + D.bestMonth.lbl + ' (' + D.bestMonth.v + 'V · ' + D.bestMonth.n + 'N · ' + D.bestMonth.d + 'D)', PADX + INNER - 24, my + 28);
      }
      const ms = D.months || [];
      if (ms.length) {
        const maxV = Math.max(1, ...ms.map(m => Math.max(m.v, m.mj)));
        const mw = (INNER - 60) / ms.length, baseY = my + mh - 42, barMax = 62;
        ms.forEach((m, i) => {
          const cx = PADX + 30 + mw * (i + .5);
          const isBest = D.bestMonth && m.key === D.bestMonth.key;
          const bh = Math.max(10, Math.round(m.v / maxV * barMax));
          x.fillStyle = isBest ? (light ? '#1E3F73' : '#F5C542') : C.win;
          rr(x, cx - 28, baseY - bh, 56, bh, 8); x.fill();
          x.textAlign = 'center'; x.textBaseline = 'bottom'; x.fillStyle = C.tx; x.font = '700 19px ' + FM;
          x.fillText(m.v + 'V', cx, baseY - bh - 5);
          x.textBaseline = 'top'; x.fillStyle = isBest ? C.gold : C.tx; x.font = '700 18px ' + FM;
          x.fillText(m.lbl + (isBest ? ' ★' : ''), cx, baseY + 5);
          x.fillStyle = C.mut; x.font = '500 15px ' + FM;
          x.fillText(m.v + 'V ' + m.n + 'N ' + m.d + 'D', cx, baseY + 26);
        });
      }
      y += statsH + gapS;
    }

    /* 3. L'équipe au complet (cartes FUT réelles, 100% positif) */
    if (showSquad) {
      x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = C.gold; x.font = '700 21px ' + FM;
      x.fillText('⭐ L\'ÉQUIPE (' + players.length + ' JOUEURS)', PADX + 4, y + 18);
      x.textAlign = 'right'; x.fillStyle = C.mut; x.font = '500 18px ' + FM;
      x.fillText('100 % collectif · chacun a brillé', CW_ALL - PADX - 4, y + 18);
      let sy = y + 44;
      players.forEach((p, idx) => {
        const r = Math.floor(idx / cols), c = idx % cols;
        const rowCnt = Math.min(cols, players.length - r * cols);
        const rowW = rowCnt * cardW + (rowCnt - 1) * gapC;
        const rowStartX = PADX + (INNER - rowW) / 2;
        const bx = rowStartX + c * (cardW + gapC), by = sy + r * (cardBoxH + gapC);
        box(bx, by, cardW, cardBoxH, 20, C.accentBd);
        const imgX = bx + (cardW - drawW) / 2, imgY = by + 10;
        if (p.card && p.card.width) {
          x.drawImage(p.card, imgX, imgY, drawW, drawH);
        }
        x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillStyle = C.gold; fit(x, p.tag, cardW - 18, 17, '700', FM);
        x.fillText(p.tag, bx + cardW / 2, by + cardBoxH - 22);
      });
      y += squadH + gapS;
    }

    /* 4. Moments forts & Meilleurs duos */
    if (showMoments) {
      if (isWa) {
        box(PADX, y, INNER, momH, 22);
        x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = C.gold; x.font = '700 20px ' + FM;
        x.fillText('🎉 MOMENTS FORTS & DUOS', PADX + 22, y + 30);
        (D.moments || []).slice(0, 4).forEach((mt, i) => {
          x.fillStyle = C.tx; fit(x, mt, INNER - 44, 19, '500', FM);
          x.fillText(mt, PADX + 24, y + 70 + i * 38);
        });
        const duoLine = (D.duos || []).slice(0, 3).map(d => '🤝 ' + d.pass + ' → ' + d.but + ' (' + d.n + '×)').join('   ');
        if (duoLine) {
          x.fillStyle = C.mut; fit(x, duoLine, INNER - 44, 17, '600', FM);
          x.fillText(duoLine, PADX + 24, y + momH - 34);
        }
      } else {
        const hw = (INNER - 18) / 2;
        box(PADX, y, hw, momH, 22);
        x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = C.gold; x.font = '700 20px ' + FM;
        x.fillText('🎉 MOMENTS FORTS', PADX + 22, y + 32);
        (D.moments || []).slice(0, 4).forEach((mt, i) => {
          x.fillStyle = C.tx; fit(x, mt, hw - 44, 18, '500', FM);
          x.fillText(mt, PADX + 22, y + 74 + i * 34);
        });
        box(PADX + hw + 18, y, hw, momH, 22);
        x.fillStyle = C.gold; x.font = '700 20px ' + FM;
        x.fillText('🤝 MEILLEURS DUOS', PADX + hw + 40, y + 32);
        (D.duos || []).slice(0, 4).forEach((d, i) => {
          const dy = y + 74 + i * 34;
          x.textAlign = 'left'; x.fillStyle = C.tx; x.font = '600 19px ' + FM;
          x.fillText((i + 1) + '.  ' + d.pass + '  →  ' + d.but, PADX + hw + 42, dy);
          x.textAlign = 'right'; x.fillStyle = C.gold; x.font = '800 20px ' + FM;
          x.fillText(d.n + '×', CW_ALL - PADX - 24, dy);
        });
      }
      y += momH + gapS;
    }

    /* 5. Mot de fin de saison */
    if (showNote) {
      box(PADX, y, INNER, noteH, 22, C.accentBd);
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = C.gold; x.font = '700 19px ' + FM;
      x.fillText('💛 LE MOT DE FIN DE SAISON', CW_ALL / 2, y + 28);
      x.fillStyle = C.tx; x.font = '500 ' + (isWa ? 19 : 20) + 'px ' + FM;
      const lines = wrapLines(x, '« ' + String(D.note).trim() + ' »', INNER - 64, 3);
      lines.forEach((ln, i) => x.fillText(ln, CW_ALL / 2, y + 62 + i * 26));
    }

    /* Footer */
    x.strokeStyle = C.div; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(PADX, CH_ALL - 46); x.lineTo(CW_ALL / 2 - 170, CH_ALL - 46); x.stroke();
    x.beginPath(); x.moveTo(CW_ALL / 2 + 170, CH_ALL - 46); x.lineTo(CW_ALL - PADX, CH_ALL - 46); x.stroke();
    x.fillStyle = C.mut; x.font = '700 20px ' + FM; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (D.appIcon) {
      x.save(); rr(x, CW_ALL / 2 - 142, CH_ALL - 64, 36, 36, 8); x.clip(); x.drawImage(D.appIcon, CW_ALL / 2 - 142, CH_ALL - 64, 36, 36); x.restore();
    }
    x.fillText('DANS LA LUCARNE', CW_ALL / 2 + 18, CH_ALL - 45);
    return canvas;
  }

  /* V6.9 : Carnet / Poster souvenir individuel (A4 / PDF & WhatsApp 9:16, police Barlow droite) */
  function drawPlayerBook(canvas, D) {
    const isWa = D.fmt === 'wa';
    const light = D.theme === 'light';
    const FM = '"Barlow",-apple-system,"Segoe UI",Roboto,sans-serif';
    const CW_ALL = isWa ? 1080 : 1240;
    const PADX = isWa ? 36 : 48;
    const INNER = CW_ALL - PADX * 2;
    const c1 = (D.club && D.club.c1) || '#2A4B71';
    const c2 = (D.club && D.club.c2) || '#E5D52B';
    const C = light ? {
      bg0: '#FFFFFF', bg1: '#F3F6FA', tx: '#132540', mut: '#51657F',
      gold: '#1E3F73', win: '#128547', loss: '#C62828', boot: '#0284C7',
      box: '#FFFFFF', boxBd: '#CBD6E4', accentBd: '#2A4B71',
      barTrack: '#E3EAF3', chipBg: '#EAF0F7', div: 'rgba(19,37,64,.16)'
    } : {
      bg0: shade(c1, .68), bg1: '#091326', tx: '#F4F7FC', mut: '#9EB3D4',
      gold: '#F5C542', win: '#4CD08A', loss: '#FF786E', boot: '#5AC8FA',
      box: 'rgba(17,33,64,.78)', boxBd: 'rgba(255,255,255,.12)', accentBd: 'rgba(245,197,66,.46)',
      barTrack: 'rgba(255,255,255,.08)', chipBg: 'rgba(255,255,255,.09)', div: 'rgba(255,255,255,.14)'
    };

    const CH_ALL = isWa ? 1920 : 1754;
    canvas.width = CW_ALL; canvas.height = CH_ALL;
    const x = canvas.getContext('2d');
    const bg = x.createLinearGradient(0, 0, 0, CH_ALL);
    bg.addColorStop(0, C.bg0);
    if (!light) bg.addColorStop(.42, '#0F2340');
    bg.addColorStop(1, C.bg1);
    x.fillStyle = bg; x.fillRect(0, 0, CW_ALL, CH_ALL);
    if (!light) {
      glow(x, CW_ALL * .82, 150, 580, c2, .14);
      glow(x, CW_ALL * .18, 360, 520, '#3868D8', .14);
      glow(x, CW_ALL * .5, CH_ALL * .7, 740, c1, .1);
    } else {
      x.strokeStyle = c1; x.lineWidth = 6; rr(x, 16, 16, CW_ALL - 32, CH_ALL - 32, 26); x.stroke();
    }

    const box = (bx, by, bw, bh, rad, bd) => {
      x.save();
      if (!light) { x.shadowColor = 'rgba(0,0,0,.24)'; x.shadowBlur = 18; x.shadowOffsetY = 6; }
      x.fillStyle = C.box; rr(x, bx, by, bw, bh, rad || 22); x.fill();
      x.shadowColor = 'transparent';
      x.lineWidth = 1.6; x.strokeStyle = bd || C.boxBd; x.stroke();
      x.restore();
    };
    const vndInline = (cx, cy, v, n, d, sz, gap, alignRight) => {
      const parts = [[v + 'V', C.win], ['·', C.mut, .72], [n + 'N', C.mut], ['·', C.mut, .72], [d + 'D', C.loss]];
      let tw = 0;
      parts.forEach((p, i) => { x.font = '800 ' + Math.round(sz * (p[2] || 1)) + 'px ' + FM; tw += x.measureText(p[0]).width + (i < parts.length - 1 ? gap : 0); });
      let px = alignRight ? cx - tw : cx - tw / 2;
      x.textAlign = 'left'; x.textBaseline = 'middle';
      parts.forEach((p, i) => { x.font = '800 ' + Math.round(sz * (p[2] || 1)) + 'px ' + FM; x.fillStyle = p[1]; x.fillText(p[0], px, cy); px += x.measureText(p[0]).width + gap; });
    };

    const P = D.player || {};
    const st = D.st || { mj: 0, v: 0, n: 0, d: 0, b: 0, pd: 0 };
    const gk = D.gk || { gm: 0, cs: 0 };
    const pen = D.pen || { tirs: 0, marques: 0, pct: 0, subis: 0, arrets: 0, pctArret: 0 };
    const fr = v => String(v).replace('.', ',');

    /* 1. En-tête */
    let y = PADX + 6;
    const lgS = isWa ? 92 : 104;
    if (D.club && D.club.logo) {
      x.save(); x.beginPath(); x.arc(PADX + lgS / 2, y + lgS / 2 + 8, lgS / 2, 0, Math.PI * 2); x.clip();
      x.drawImage(D.club.logo, PADX, y + 8, lgS, lgS); x.restore();
      x.beginPath(); x.arc(PADX + lgS / 2, y + lgS / 2 + 8, lgS / 2, 0, Math.PI * 2);
      x.lineWidth = 3; x.strokeStyle = light ? c1 : c2; x.stroke();
    } else {
      x.beginPath(); x.arc(PADX + lgS / 2, y + lgS / 2 + 8, lgS / 2, 0, Math.PI * 2);
      x.fillStyle = c1; x.fill(); x.lineWidth = 3; x.strokeStyle = c2; x.stroke();
      x.fillStyle = c2; x.font = '800 22px ' + FM; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText((D.club && D.club.abrev) || 'CLUB', PADX + lgS / 2, y + lgS / 2 + 9);
    }

    const txL = PADX + lgS + 24;
    x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    x.fillStyle = C.gold; x.font = '700 ' + (isWa ? 19 : 21) + 'px ' + FM;
    x.fillText('📘 CARNET SOUVENIR · ' + String(D.seasonLbl || '').toUpperCase(), txL, y + 34);
    x.fillStyle = C.tx;
    const titleStr = String(P.nom || 'JOUEUR').toUpperCase() + (P.numero ? ' · N°' + P.numero : '');
    fit(x, titleStr, INNER - lgS - 300, isWa ? 52 : 62, '800', FM, false);
    x.fillText(titleStr, txL, y + (isWa ? 92 : 102));
    x.fillStyle = C.mut; x.font = '500 ' + (isWa ? 20 : 22) + 'px ' + FM;
    x.fillText([D.club && D.club.name, D.club && D.club.cat, P.posteLbl].filter(Boolean).join(' · '), txL, y + (isWa ? 128 : 138));

    /* Bilan V-N-D du joueur à droite */
    vndInline(CW_ALL - PADX, y + 58, st.v, st.n, st.d, isWa ? 34 : 40, 8, true);
    x.textAlign = 'right'; x.textBaseline = 'middle'; x.fillStyle = C.mut; x.font = '600 ' + (isWa ? 20 : 22) + 'px ' + FM;
    x.fillText(st.mj + ' match' + (st.mj > 1 ? 's' : '') + ' · ' + D.winPct + ' % V', CW_ALL - PADX, y + 106);

    y += (isWa ? 156 : 166);
    x.strokeStyle = C.div; x.lineWidth = 2; x.beginPath(); x.moveTo(PADX, y); x.lineTo(CW_ALL - PADX, y); x.stroke();
    y += 24;

    /* 2. Bloc 1 : Grande carte FUT collector + Profil & 6 KPIs */
    const heroH = isWa ? 452 : 458;
    box(PADX, y, INNER, heroH, 26, C.accentBd);
    const drawW = isWa ? 276 : 292;
    const drawH = Math.round(drawW * 534 / 380);
    const cxCard = PADX + 26, cyCard = y + Math.round((heroH - drawH) / 2);
    if (D.card && D.card.width) {
      x.save();
      if (!light) { x.shadowColor = 'rgba(0,0,0,.42)'; x.shadowBlur = 24; x.shadowOffsetY = 10; }
      x.drawImage(D.card, cxCard, cyCard, drawW, drawH);
      x.restore();
    }

    const rX = cxCard + drawW + 28, rW = PADX + INNER - rX - 24;
    /* Surnom positif + postes (pill auto-dimensionnée) */
    const tagStr = String(D.tag || '⭐ Joueur de l\'équipe');
    x.font = '800 21px ' + FM;
    const tagPillW = Math.min(rW - (rW > 460 ? 250 : 0), Math.max(200, x.measureText(tagStr).width + 40));
    x.fillStyle = light ? '#EAF0F7' : 'rgba(245,197,66,.16)';
    rr(x, rX, y + 28, tagPillW, 46, 23); x.fill();
    x.strokeStyle = C.accentBd; x.lineWidth = 1.6; x.stroke();
    x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = C.gold;
    fit(x, tagStr, tagPillW - 32, 21, '800', FM);
    x.fillText(tagStr, rX + 18, y + 51);

    if ((D.posList || []).length) {
      x.textAlign = 'right'; x.fillStyle = C.mut; x.font = '600 18px ' + FM;
      const pTxt = 'Postes : ' + D.posList.join(' · ');
      if (rW > 460) x.fillText(pTxt, rX + rW - 4, y + 51);
      else { x.textAlign = 'left'; x.fillText(pTxt, rX + 6, y + 96); }
    }

    /* 6 KPIs (3 cols × 2 lignes) */
    const kTop = y + (rW > 460 ? 96 : 114);
    const kg = 14, kCols = 3, kw = (rW - kg * (kCols - 1)) / kCols, kh = isWa ? 132 : 138;
    const extra6 = (pen.tirs > 0 || pen.subis > 0)
      ? [pen.tirs > 0 ? pen.marques + '/' + pen.tirs : pen.arrets + '/' + pen.subis, pen.tirs > 0 ? '🎯 TAB marqués' : '🧤 TAB arrêtés', C.gold]
      : (gk.cs > 0 ? [String(gk.cs), '🧤 Clean sheets', C.win] : [String(st.b + st.pd), '⚡ G/A total', C.gold]);
    const kpis = [
      [String(st.mj), 'Matchs joués', C.tx],
      [String(st.b), '⚽ Buts marqués', C.gold],
      [String(st.pd), '👟 Passes déc.', C.boot],
      [fr(D.ratio.toFixed(2)), 'Ratio G/A · m.', C.tx],
      [D.winPct + '%', 'Victoires', C.win],
      extra6
    ];
    kpis.forEach((k, i) => {
      const col = i % 3, row = Math.floor(i / 3);
      const bx = rX + col * (kw + kg), by = kTop + row * (kh + kg);
      x.fillStyle = light ? '#F3F6FA' : 'rgba(255,255,255,.06)';
      rr(x, bx, by, kw, kh, 18); x.fill();
      x.strokeStyle = C.boxBd; x.lineWidth = 1.2; x.stroke();
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = k[2]; fit(x, k[0], kw - 18, isWa ? 42 : 48, '800', FM);
      x.fillText(k[0], bx + kw / 2, by + kh * .42);
      x.fillStyle = C.mut; fit(x, k[1], kw - 14, isWa ? 16 : 18, '600', FM);
      x.fillText(k[1], bx + kw / 2, by + kh * .78);
    });

    /* Sous-ligne postes si étroit ou rappel TAB */
    if (pen.subis > 0 && pen.tirs > 0) {
      x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = C.mut; x.font = '600 18px ' + FM;
      x.fillText('🧤 Gardien aux TAB : ' + pen.arrets + '/' + pen.subis + ' arrêt' + (pen.arrets > 1 ? 's' : '') + ' (' + pen.pctArret + ' %)', rX + 4, y + heroH - 26);
    } else if (gk.cs > 0 && (pen.tirs > 0 || pen.subis > 0)) {
      x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = C.mut; x.font = '600 18px ' + FM;
      x.fillText('🧤 ' + gk.cs + ' clean sheet' + (gk.cs > 1 ? 's' : '') + ' · ' + gk.gm + ' match' + (gk.gm > 1 ? 's' : '') + ' au goal', rX + 4, y + heroH - 26);
    } else {
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = C.mut; x.font = '500 17px ' + FM;
      x.fillText('Une belle saison sous les couleurs de ' + ((D.club && D.club.name) || 'l\'équipe') + ' !', rX + rW / 2, y + heroH - 26);
    }

    y += heroH + 22;

    /* 3. Bloc 2 : Évolution mois par mois (Buts + Passes D) */
    const evoH = isWa ? 290 : 254;
    box(PADX, y, INNER, evoH, 22);
    x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = C.gold; x.font = '700 20px ' + FM;
    x.fillText('📈 ÉVOLUTION MOIS PAR MOIS', PADX + 24, y + 32);
    /* Légende */
    x.textAlign = 'right'; x.font = '600 17px ' + FM;
    x.fillStyle = C.gold; x.fillText('● Buts', CW_ALL - PADX - 130, y + 32);
    x.fillStyle = C.boot; x.fillText('● Passes D', CW_ALL - PADX - 24, y + 32);

    const ms = D.months || [];
    if (ms.length) {
      const maxVal = Math.max(1, ...ms.map(m => Math.max(m.b || 0, m.pd || 0)));
      const slotW = (INNER - 64) / ms.length;
      const barW = Math.min(28, Math.max(14, Math.floor(slotW * .26)));
      const baseY = y + evoH - 58, maxH = evoH - 128;
      x.strokeStyle = C.div; x.lineWidth = 1.4;
      x.beginPath(); x.moveTo(PADX + 24, baseY); x.lineTo(CW_ALL - PADX - 24, baseY); x.stroke();
      ms.forEach((m, i) => {
        const cx = PADX + 32 + slotW * (i + .5);
        const isBest = D.bestMonth && m.key === D.bestMonth.key;
        const bh = Math.max(m.b > 0 ? 10 : 3, Math.round((m.b || 0) / maxVal * maxH));
        const ph = Math.max(m.pd > 0 ? 10 : 3, Math.round((m.pd || 0) / maxVal * maxH));
        x.fillStyle = light ? '#1E3F73' : '#F5C542';
        rr(x, cx - barW - 3, baseY - bh, barW, bh, 6); x.fill();
        x.fillStyle = C.boot;
        rr(x, cx + 3, baseY - ph, barW, ph, 6); x.fill();
        x.textAlign = 'center'; x.textBaseline = 'bottom'; x.font = '700 17px ' + FM;
        if (m.b > 0) { x.fillStyle = C.tx; x.fillText(String(m.b), cx - barW / 2 - 3, baseY - bh - 4); }
        if (m.pd > 0) { x.fillStyle = C.boot; x.fillText(String(m.pd), cx + barW / 2 + 3, baseY - ph - 4); }
        x.textBaseline = 'top'; x.fillStyle = isBest ? C.gold : C.tx; x.font = '700 18px ' + FM;
        x.fillText(m.lbl + (isBest ? ' ★' : ''), cx, baseY + 8);
        x.fillStyle = C.mut; x.font = '500 15px ' + FM;
        x.fillText(m.mj + ' m.', cx, baseY + 30);
      });
    } else {
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = C.mut; x.font = '500 20px ' + FM;
      x.fillText('Les stats mensuelles apparaîtront dès le premier match.', CW_ALL / 2, y + evoH / 2 + 10);
    }

    y += evoH + 22;

    /* 4. Bloc 3 : Salle des badges débloqués */
    const badges = D.badges || [], totalBadges = D.totalBadges || 29;
    const maxShow = isWa ? 12 : 14;
    const showB = badges.slice(0, maxShow);
    const bCols = isWa ? 4 : 7;
    const bRows = Math.max(1, Math.ceil(showB.length / bCols));
    const bRowH = isWa ? 106 : 114;
    const badgeH = 78 + bRows * bRowH;
    box(PADX, y, INNER, badgeH, 22);
    x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = C.gold; x.font = '700 20px ' + FM;
    x.fillText('🎖️ SALLE DES BADGES', PADX + 24, y + 32);
    x.textAlign = 'right'; x.fillStyle = C.tx; x.font = '800 20px ' + FM;
    x.fillText(badges.length + ' / ' + totalBadges + ' débloqués' + (badges.length > maxShow ? ' (+' + (badges.length - maxShow) + ')' : ''), CW_ALL - PADX - 24, y + 32);

    if (showB.length) {
      const bgap = 12, bw = (INNER - 48 - bgap * (bCols - 1)) / bCols, tileH = bRowH - 12;
      showB.forEach((b, i) => {
        const r = Math.floor(i / bCols), c = i % bCols;
        const bx = PADX + 24 + c * (bw + bgap), by = y + 64 + r * bRowH;
        const tCol = b.tier === 'leg' ? '#F5C542' : b.tier === 'gold' ? '#E8A838' : '#4CD08A';
        x.fillStyle = light ? '#F5F7FA' : 'rgba(255,255,255,.06)';
        rr(x, bx, by, bw, tileH, 16); x.fill();
        x.strokeStyle = b.tier === 'leg' ? tCol : C.boxBd; x.lineWidth = b.tier === 'leg' ? 1.8 : 1.2; x.stroke();
        x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillStyle = '#FFFFFF';
        x.font = '400 ' + (isWa ? 32 : 36) + 'px "Apple Color Emoji","Segoe UI Emoji",sans-serif';
        x.fillText(b.em || '🏅', bx + bw / 2, by + tileH * .38);
        x.fillStyle = C.tx; fit(x, b.t || '', bw - 12, 15, '700', FM);
        x.fillText(b.t || '', bx + bw / 2, by + tileH * .76);
        if (b.badge) {
          x.fillStyle = tCol; rr(x, bx + bw - 42, by + 6, 36, 20, 10); x.fill();
          x.fillStyle = '#141108'; x.font = '800 12px ' + FM;
          x.fillText(b.badge, bx + bw - 24, by + 16);
        }
      });
    } else {
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = C.mut; x.font = '500 20px ' + FM;
      x.fillText('Les premiers badges arrivent très bientôt !', CW_ALL / 2, y + badgeH / 2 + 12);
    }

    y += badgeH + 22;

    /* 5. Bloc 4 : Duo complice & Matchs souvenirs (empilé WA, côte-à-côte A4) */
    const remH = CH_ALL - y - 92;
    const mList = D.bestMatches || [];
    if (isWa) {
      const duoH = 122;
      box(PADX, y, INNER, duoH, 22);
      x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = C.gold; x.font = '700 20px ' + FM;
      x.fillText('🤝 MEILLEUR DUO COMPLICE', PADX + 24, y + 30);
      if (D.duo) {
        x.fillStyle = C.tx; fit(x, P.nom + '  &  ' + D.duo.nom, INNER - 200, 30, '800', FM);
        x.fillText(P.nom + '  &  ' + D.duo.nom, PADX + 24, y + 78);
        x.textAlign = 'right'; x.fillStyle = C.gold; x.font = '800 30px ' + FM;
        x.fillText(D.duo.total + ' buts', CW_ALL - PADX - 24, y + 78);
      } else {
        x.fillStyle = C.mut; x.font = '500 20px ' + FM; x.fillText('En cours de construction avec l\'équipe !', PADX + 24, y + 78);
      }
      const msY = y + duoH + 18, msH = Math.max(210, Math.min(280, remH - duoH - 18));
      box(PADX, msY, INNER, msH, 22);
      x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = C.gold; x.font = '700 20px ' + FM;
      x.fillText('⭐ MATCHS SOUVENIRS', PADX + 24, msY + 32);
      mList.forEach((m, i) => {
        const my = msY + 80 + i * Math.min(58, (msH - 96) / Math.max(1, mList.length));
        const rCol = m.res === 'V' ? C.win : m.res === 'D' ? C.loss : C.mut;
        x.fillStyle = rCol; rr(x, PADX + 24, my - 18, 36, 36, 10); x.fill();
        x.textAlign = 'center'; x.fillStyle = '#FFFFFF'; x.font = '800 20px ' + FM; x.fillText(m.res, PADX + 42, my + 1);
        x.textAlign = 'left'; x.fillStyle = C.tx; fit(x, 'vs ' + m.adv + ' (' + m.sc + ')', INNER - 340, 21, '700', FM);
        x.fillText('vs ' + m.adv + ' (' + m.sc + ')', PADX + 74, my - 6);
        x.fillStyle = C.mut; x.font = '500 16px ' + FM; x.fillText(m.date, PADX + 74, my + 16);
        x.textAlign = 'right'; x.fillStyle = C.gold; x.font = '700 19px ' + FM; x.fillText(m.tags, CW_ALL - PADX - 24, my + 1);
      });
    } else {
      const duoW = Math.round(INNER * .37), msW = INNER - duoW - 18;
      const bH = Math.max(220, Math.min(340, remH));
      box(PADX, y, duoW, bH, 22);
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = C.gold; x.font = '700 20px ' + FM;
      x.fillText('🤝 DUO COMPLICE', PADX + duoW / 2, y + 36);
      if (D.duo) {
        x.fillStyle = C.tx; fit(x, P.nom + ' & ' + D.duo.nom, duoW - 36, 32, '800', FM);
        x.fillText(P.nom + ' & ' + D.duo.nom, PADX + duoW / 2, y + bH * .44);
        x.fillStyle = C.gold; x.font = '800 48px ' + FM;
        x.fillText(String(D.duo.total), PADX + duoW / 2, y + bH * .66);
        x.fillStyle = C.mut; x.font = '600 18px ' + FM;
        x.fillText('buts combinés ensemble', PADX + duoW / 2, y + bH * .84);
      } else {
        x.fillStyle = C.mut; x.font = '500 19px ' + FM;
        x.fillText('Pas encore de duo', PADX + duoW / 2, y + bH * .54);
      }
      const mx = PADX + duoW + 18;
      box(mx, y, msW, bH, 22);
      x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = C.gold; x.font = '700 20px ' + FM;
      x.fillText('⭐ MATCHS SOUVENIRS', mx + 24, y + 36);
      if (mList.length) {
        const step = Math.min(72, (bH - 92) / Math.max(1, mList.length));
        mList.forEach((m, i) => {
          const my = y + 90 + i * step;
          const rCol = m.res === 'V' ? C.win : m.res === 'D' ? C.loss : C.mut;
          x.fillStyle = rCol; rr(x, mx + 24, my - 19, 38, 38, 10); x.fill();
          x.textAlign = 'center'; x.fillStyle = '#FFFFFF'; x.font = '800 20px ' + FM; x.fillText(m.res, mx + 43, my + 1);
          x.textAlign = 'left'; x.fillStyle = C.tx; fit(x, 'vs ' + m.adv + ' (' + m.sc + ')', msW - 290, 22, '700', FM);
          x.fillText('vs ' + m.adv + ' (' + m.sc + ')', mx + 76, my - 6);
          x.fillStyle = C.mut; x.font = '500 17px ' + FM; x.fillText(m.date, mx + 76, my + 16);
          x.textAlign = 'right'; x.fillStyle = C.gold; x.font = '700 19px ' + FM; x.fillText(m.tags, mx + msW - 24, my + 1);
        });
      } else {
        x.textAlign = 'center'; x.fillStyle = C.mut; x.font = '500 19px ' + FM;
        x.fillText('Aucun match enregistré pour le moment.', mx + msW / 2, y + bH * .54);
      }
    }

    /* Footer */
    x.strokeStyle = C.div; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(PADX, CH_ALL - 46); x.lineTo(CW_ALL / 2 - 170, CH_ALL - 46); x.stroke();
    x.beginPath(); x.moveTo(CW_ALL / 2 + 170, CH_ALL - 46); x.lineTo(CW_ALL - PADX, CH_ALL - 46); x.stroke();
    x.fillStyle = C.mut; x.font = '700 20px ' + FM; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (D.appIcon) {
      x.save(); rr(x, CW_ALL / 2 - 142, CH_ALL - 64, 36, 36, 8); x.clip(); x.drawImage(D.appIcon, CW_ALL / 2 - 142, CH_ALL - 64, 36, 36); x.restore();
    }
    x.fillText('DANS LA LUCARNE', CW_ALL / 2 + 18, CH_ALL - 45);
    return canvas;
  }

  window.DLL_RECAP = { drawRecap, drawCompo, drawFiche, drawTeamStats, drawPlayerProg, drawCapsule, drawPlayerBook, pick, W, H };
})();
