/* Dans la Lucarne (V5.2) : images de compte rendu Collector & Badges (1080 × 1350, ratio 4:5 idéal WhatsApp / Instagram).
   Visuel adapté au résultat : titre en tournoi, victoire, nul, défaite, bilan de plateau, compo & fiche joueur. */
(function () {
  const W = 1080, H = 1350;
  const F9 = '"Barlow Condensed","Arial Narrow",sans-serif';
  const FS = '"Barlow Semi Condensed","Arial Narrow",sans-serif';
  const FB = '"Barlow",sans-serif';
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
  function rnd(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function fit(x, t, max, size, weight, fam, italic) {
    let s = size;
    const pre = italic ? 'italic ' : '';
    x.font = pre + weight + ' ' + s + 'px ' + fam;
    while (x.measureText(t).width > max && s > 15) { s -= 1.5; x.font = pre + weight + ' ' + s + 'px ' + fam; }
    return s;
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
  function shadeHex(h, k) {
    h = String(h || '#1E3F73').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16) || 0;
    const f = v => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, '0');
    return '#' + f(n >> 16 & 255) + f(n >> 8 & 255) + f(n & 255);
  }
  function onDark(h) { h = String(h || '#E5D52B').replace('#', ''); const n = parseInt(h, 16); return ((n >> 16 & 255) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114) > 150 ? '#141414' : '#FFFFFF'; }

  /* ---------- décors « Collector & Badges » ---------- */
  function glow(x, cx, cy, r, col, a) {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, hexA(col, a)); g.addColorStop(1, hexA(col, 0));
    x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  function background(x, R, mood) {
    const c1 = (R.club && R.club.c1) || '#1E3F73';
    const c2 = (R.club && R.club.c2) || '#F2C94C';
    const g = x.createLinearGradient(0, 0, W * .4, H);
    if (mood === 'loss') {
      g.addColorStop(0, shade(c1, .52));
      g.addColorStop(.52, '#0A1324');
      g.addColorStop(1, '#050912');
    } else {
      g.addColorStop(0, shade(c1, .92));
      g.addColorStop(.48, shade(c1, .42));
      g.addColorStop(1, '#050C1B');
    }
    x.fillStyle = g; x.fillRect(0, 0, W, H);

    /* Halos lumineux de stade */
    if (mood === 'loss') {
      glow(x, W * .5, 160, 520, '#8FA8CC', .14);
      glow(x, W * .15, H * .78, 420, c1, .16);
    } else {
      glow(x, W * .5, -20, 560, c2, .26);
      glow(x, W * .08, H * .22, 460, '#38B6FF', .20);
      glow(x, W * .92, H * .76, 480, c2, .16);
      glow(x, W * .18, H * .88, 420, '#2ECC71', .13);
    }

    /* Rayons diagonaux subtils façon carte Collector */
    x.save();
    x.beginPath(); x.moveTo(W * .16, 0); x.lineTo(W * .30, 0); x.lineTo(W * .02, H); x.lineTo(-W * .12, H); x.closePath();
    x.fillStyle = 'rgba(255,255,255,.038)'; x.fill();
    x.beginPath(); x.moveTo(W * .58, 0); x.lineTo(W * .72, 0); x.lineTo(W * .42, H); x.lineTo(W * .28, H); x.closePath();
    x.fillStyle = mood === 'loss' ? 'rgba(255,255,255,.022)' : hexA(c2, .048); x.fill();
    /* Anneaux concentriques très discrets */
    x.strokeStyle = 'rgba(255,255,255,.028)'; x.lineWidth = 2;
    [260, 380, 500, 620].forEach(rad => { x.beginPath(); x.arc(W / 2, 130, rad, 0, Math.PI * 2); x.stroke(); });
    x.restore();

    /* Vignette douce */
    const v = x.createRadialGradient(W / 2, H / 2, H * .34, W / 2, H / 2, H * .86);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.38)');
    x.fillStyle = v; x.fillRect(0, 0, W, H);

    /* Poussière lumineuse subtile */
    if (mood !== 'loss') {
      const r = rnd(42);
      for (let i = 0; i < 18; i++) {
        x.fillStyle = i % 3 === 0 ? hexA(c2, .38) : 'rgba(255,255,255,.30)';
        x.beginPath(); x.arc(40 + r() * (W - 80), 80 + r() * (H - 180), 2 + r() * 3.2, 0, 7); x.fill();
      }
    }

    /* Cadre intérieur collector doré */
    x.save();
    rr(x, 18, 18, W - 36, H - 36, 30);
    x.lineWidth = 2;
    x.strokeStyle = mood === 'loss' ? 'rgba(180,200,230,.22)' : hexA(c2, .34);
    x.stroke();
    x.restore();
  }
  function rays(x, cx, cy, col, n, alpha) {
    x.save(); x.translate(cx, cy);
    for (let i = 0; i < n; i++) {
      const a = i * Math.PI * 2 / n;
      const g = x.createLinearGradient(0, 0, Math.cos(a) * 900, Math.sin(a) * 900);
      g.addColorStop(0, hexA(col, alpha)); g.addColorStop(1, hexA(col, 0));
      x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 900, a - .042, a + .042); x.closePath(); x.fill();
    }
    x.restore();
  }
  function confetti(x, cols, n, seed, yMax) {
    const r = rnd(seed);
    for (let i = 0; i < n; i++) {
      const px = r() * W, py = r() * (yMax || H), s = 8 + r() * 13;
      x.save(); x.translate(px, py); x.rotate(r() * Math.PI); x.globalAlpha = .48 + r() * .42;
      x.fillStyle = cols[Math.floor(r() * cols.length)];
      if (r() < .32) { x.beginPath(); x.arc(0, 0, s * .34, 0, 7); x.fill(); } else x.fillRect(-s / 2, -s / 5, s, s * .38);
      x.restore();
    }
  }
  function star(x, cx, cy, R) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R * .44 : R; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.closePath(); x.fill(); }
  function trophy(x, cx, cy, s) {
    x.save(); x.translate(cx, cy); x.scale(s / 100, s / 100);
    const gf = goldFill(x, -60, 70);
    x.lineJoin = 'round';
    x.strokeStyle = GOLD[2]; x.lineWidth = 9;
    x.beginPath(); x.moveTo(-40, -42); x.bezierCurveTo(-78, -44, -80, 4, -36, 8); x.stroke();
    x.beginPath(); x.moveTo(40, -42); x.bezierCurveTo(78, -44, 80, 4, 36, 8); x.stroke();
    x.fillStyle = gf; x.beginPath(); x.moveTo(-46, -58); x.lineTo(46, -58); x.bezierCurveTo(46, 0, 22, 22, 8, 26); x.lineTo(8, 44); x.lineTo(-8, 44); x.lineTo(-8, 26); x.bezierCurveTo(-22, 22, -46, 0, -46, -58); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,255,255,.45)'; x.beginPath(); x.moveTo(-34, -52); x.lineTo(-22, -52); x.bezierCurveTo(-22, -16, -14, 6, -6, 14); x.bezierCurveTo(-22, 8, -34, -14, -34, -52); x.fill();
    x.fillStyle = gf; rr(x, -30, 44, 60, 12, 3); x.fill();
    x.fillStyle = '#1B2234'; rr(x, -40, 56, 80, 22, 4); x.fill();
    x.fillStyle = gf; rr(x, -40, 56, 80, 5, 2); x.fill();
    x.fillStyle = '#FFFFFF'; star(x, 0, -24, 15);
    x.restore();
  }

  /* ballon et chaussure façon FUT 5V5 */
  function drawBall(c, x, y, r) {
    const dark = '#1ed760';
    const pent = (cx, cy, R0) => { c.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; i ? c.lineTo(cx + Math.cos(a) * R0, cy + Math.sin(a) * R0) : c.moveTo(cx + Math.cos(a) * R0, cy + Math.sin(a) * R0); } c.closePath(); c.fill(); };
    c.save();
    c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = r * .4; c.shadowOffsetY = r * .12;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = '#ffffff'; c.fill();
    c.shadowColor = 'transparent'; c.lineWidth = r * .13; c.strokeStyle = dark; c.stroke();
    c.beginPath(); c.arc(x, y, r * .94, 0, Math.PI * 2); c.clip();
    c.fillStyle = dark; pent(x, y, r * .36);
    for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * 2 * Math.PI / 5; pent(x + Math.cos(a) * r * .98, y + Math.sin(a) * r * .98, r * .3); }
    c.restore();
  }
  function drawBoot(c, x, y, r) {
    c.save();
    c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = r * .4; c.shadowOffsetY = r * .12;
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
  function iconCount(x, px, cy, r, b, pd, col) {
    x.save(); x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = '800 ' + Math.round(r * 1.48) + 'px ' + FS; x.fillStyle = col || '#FFFFFF';
    [[b, drawBall], [pd, drawBoot]].forEach(([n, f]) => {
      if (!n) return;
      f(x, px + r, cy, r); px += r * 2 + 4;
      if (n > 1) { const t = '×' + n; x.fillText(t, px, cy + r * .06); px += x.measureText(t).width; }
      px += r * .88;
    });
    x.restore(); return px;
  }
  function iconsWidth(x, r, b, pd) {
    x.font = '800 ' + Math.round(r * 1.48) + 'px ' + FS; let w = 0;
    [b, pd].forEach(n => { if (!n) return; w += r * 2 + 4 + (n > 1 ? x.measureText('×' + n).width : 0) + r * .88; });
    return Math.max(0, w - r * .88);
  }
  function vsBadge(x, cx, cy, r) {
    x.save();
    x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 18; x.shadowOffsetY = 8;
    const g = x.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    g.addColorStop(0, '#3C4860'); g.addColorStop(1, '#1B2333');
    x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = g; x.fill();
    x.shadowColor = 'transparent';
    x.lineWidth = r * .08; x.strokeStyle = 'rgba(255,255,255,.78)'; x.stroke();
    x.fillStyle = '#FFFFFF'; x.font = 'italic 900 ' + Math.round(r * .82) + 'px ' + F9; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('VS', cx, cy + r * .04);
    x.restore();
  }
  function pill(x, txt, px, py, bg, fg, size, align, border) {
    x.save(); x.font = '800 ' + size + 'px ' + FS;
    const w = x.measureText(txt).width + size * 1.25, h = size * 1.62;
    const left = align === 'right' ? px - w : align === 'center' ? px - w / 2 : px;
    x.fillStyle = bg; rr(x, left, py, w, h, h / 2); x.fill();
    if (border) { x.lineWidth = 2; x.strokeStyle = border; x.stroke(); }
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, left + w / 2, py + h / 2 + 1);
    x.restore();
    return w;
  }

  /* ---------- header / footer Collector ---------- */
  function header(x, R, label) {
    const c2 = (R.club && R.club.c2) || '#F2C94C';
    /* Médaillon circulaire doré autour du logo club */
    const lx = 54, ly = 44, ls = 90;
    x.save();
    x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 20; x.shadowOffsetY = 8;
    const ring = x.createLinearGradient(lx, ly, lx + ls, ly + ls);
    ring.addColorStop(0, GOLD[0]); ring.addColorStop(1, GOLD[2]);
    x.fillStyle = ring; x.beginPath(); x.arc(lx + ls / 2, ly + ls / 2, ls / 2, 0, Math.PI * 2); x.fill();
    x.shadowColor = 'transparent';
    x.beginPath(); x.arc(lx + ls / 2, ly + ls / 2, ls / 2 - 4, 0, Math.PI * 2); x.clip();
    if (R.club.logoImg) x.drawImage(R.club.logoImg, lx + 4, ly + 4, ls - 8, ls - 8);
    else { x.fillStyle = R.club.c1 || '#1E3F73'; x.fillRect(lx, ly, ls, ls); }
    x.restore();

    x.fillStyle = '#FFFFFF'; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    fit(x, String(R.club.name || '').toUpperCase(), 540, 42, '900', F9, true);
    x.fillText(String(R.club.name || '').toUpperCase(), 162, 86);
    x.fillStyle = '#C4D4EE'; x.font = '600 24px ' + FB;
    x.fillText([R.club.cat, R.date].filter(Boolean).join(' · '), 162, 120);

    /* Pastille type Collector */
    pill(x, label, W - 54, 62, hexA(c2, .16), '#FFE58F', 23, 'right', hexA(c2, .62));
  }
  function footer(x, R) {
    x.save();
    x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(70, H - 56); x.lineTo(W / 2 - 190, H - 56); x.stroke();
    x.beginPath(); x.moveTo(W / 2 + 190, H - 56); x.lineTo(W - 70, H - 56); x.stroke();
    x.globalAlpha = .88; x.fillStyle = '#D7E3F7'; x.font = '800 24px ' + FS; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (R.appIcon) {
      x.save(); rr(x, W / 2 - 146, H - 76, 40, 40, 9); x.clip(); x.drawImage(R.appIcon, W / 2 - 146, H - 76, 40, 40); x.restore();
    }
    x.fillText('DANS LA LUCARNE', W / 2 + 22, H - 55);
    x.restore();
  }
  function bigTitle(x, txt, cy, size, fill, stroke) {
    x.save(); x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const s = fit(x, txt, W - 120, size, '900', F9, true);
    x.shadowColor = 'rgba(0,0,0,.52)'; x.shadowBlur = 24; x.shadowOffsetY = 8;
    if (stroke) { x.lineWidth = s * .065; x.strokeStyle = stroke; x.strokeText(txt, W / 2, cy); }
    x.fillStyle = fill; x.fillText(txt, W / 2, cy);
    x.restore();
  }
  function card(x, R, px, py, s, rot, cv) {
    const c = cv || (R.me && R.me.card); if (!c) return;
    x.save(); x.translate(px + c.width * s / 2, py + c.height * s / 2); x.rotate(rot || 0);
    x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 30; x.shadowOffsetY = 14;
    x.drawImage(c, -c.width * s / 2, -c.height * s / 2, c.width * s, c.height * s); x.restore();
  }

  /* ---------- médaillons V / N / D façon Salle des Badges ---------- */
  function vndMedals(x, R, cy, rad) {
    rad = rad || 74;
    const defs = [
      ['V', R.stats.v, R.stats.v > 1 ? 'VICTOIRES' : 'VICTOIRE', ['#7CFFBA', '#17B26A', '#0C6E42'], '#7AFFBE', '#4CD08A'],
      ['N', R.stats.n, R.stats.n > 1 ? 'NULS' : 'NUL', ['#EEF4FF', '#8FA4C7', '#4B5E7D'], '#FFFFFF', '#A9BDD8'],
      ['D', R.stats.d, R.stats.d > 1 ? 'DÉFAITES' : 'DÉFAITE', ['#FFA399', '#E54842', '#7A1C1A'], '#FF9C94', '#FF7A70']
    ];
    defs.forEach((it, i) => {
      const cx = 230 + i * 310;
      const gColors = it[3], txtCol = it[4], haloCol = it[5];
      if (it[1] > 0) glow(x, cx, cy, rad * 1.48, haloCol, .30);
      x.save();
      x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 22; x.shadowOffsetY = 10;
      const og = x.createLinearGradient(cx - rad, cy - rad, cx + rad, cy + rad);
      og.addColorStop(0, gColors[0]); og.addColorStop(.52, gColors[1]); og.addColorStop(1, gColors[2]);
      x.fillStyle = og; x.beginPath(); x.arc(cx, cy, rad, 0, Math.PI * 2); x.fill();
      x.shadowColor = 'transparent';
      const ir = rad - 7;
      const ig = x.createRadialGradient(cx - ir * .32, cy - ir * .42, ir * .08, cx, cy, ir);
      ig.addColorStop(0, 'rgba(255,255,255,.26)'); ig.addColorStop(.55, 'rgba(10,20,38,.88)'); ig.addColorStop(1, 'rgba(5,12,24,.96)');
      x.fillStyle = ig; x.beginPath(); x.arc(cx, cy, ir, 0, Math.PI * 2); x.fill();
      x.lineWidth = 2; x.strokeStyle = 'rgba(255,255,255,.28)'; x.stroke();
      x.fillStyle = txtCol; x.font = '900 ' + Math.round(rad * 1.08) + 'px ' + F9;
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(it[1]), cx, cy + 4);
      x.restore();
      x.fillStyle = it[1] > 0 ? txtCol : '#C4D4EE';
      x.font = '800 22px ' + FS; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      x.fillText(it[2], cx, cy + rad + 30);
    });
  }

  /* ---------- barre proportionnelle de buts marqués / encaissés ---------- */
  function goalsStrip(x, R, y) {
    const px = 54, w = W - 108, h = 92;
    const bp = R.stats.bp || 0, bc = R.stats.bc || 0, tot = bp + bc;
    x.save();
    x.fillStyle = 'rgba(9,22,44,.78)'; rr(x, px, y, w, h, 22); x.fill();
    x.lineWidth = 1.5; x.strokeStyle = 'rgba(255,255,255,.15)'; x.stroke();
    /* Ligne haut : nombres + libellés */
    x.textBaseline = 'alphabetic';
    x.textAlign = 'left'; x.fillStyle = '#5EE39E'; x.font = '900 46px ' + F9;
    x.fillText(String(bp), px + 26, y + 48);
    const nw = x.measureText(String(bp)).width;
    drawBall(x, px + 26 + nw + 24, y + 32, 14);
    x.fillStyle = '#CBD8EF'; x.font = '800 21px ' + FS;
    x.fillText(bp > 1 ? 'BUTS MARQUÉS' : 'BUT MARQUÉ', px + 26 + nw + 48, y + 42);

    x.textAlign = 'right'; x.fillStyle = '#FF7D73'; x.font = '900 46px ' + F9;
    x.fillText(String(bc), px + w - 26, y + 48);
    const nc = x.measureText(String(bc)).width;
    x.fillStyle = '#CBD8EF'; x.font = '800 21px ' + FS;
    x.fillText(bc > 1 ? 'BUTS ENCAISSÉS' : 'BUT ENCAISSÉ', px + w - 26 - nc - 14, y + 42);

    /* Barre lumineuse proportionnelle */
    const bx = px + 24, by = y + 61, bw = w - 48, bh = 16;
    x.fillStyle = 'rgba(255,255,255,.09)'; rr(x, bx, by, bw, bh, bh / 2); x.fill();
    if (tot > 0) {
      const gap = (bp > 0 && bc > 0) ? 5 : 0;
      const pw = bp > 0 ? Math.max(20, (bw - gap) * (bp / tot)) : 0;
      const cw = bc > 0 ? Math.max(20, (bw - gap) - pw) : 0;
      if (pw > 0) {
        const gp = x.createLinearGradient(bx, by, bx + pw, by);
        gp.addColorStop(0, '#1ED760'); gp.addColorStop(1, '#78FFB8');
        x.fillStyle = gp; rr(x, bx, by, pw, bh, bh / 2); x.fill();
      }
      if (cw > 0) {
        const gc = x.createLinearGradient(bx + bw - cw, by, bx + bw, by);
        gc.addColorStop(0, '#FF8A80'); gc.addColorStop(1, '#E53935');
        x.fillStyle = gc; rr(x, bx + bw - cw, by, cw, bh, bh / 2); x.fill();
      }
    }
    x.restore();
    return y + h;
  }

  /* ---------- tuiles KPI Collector ---------- */
  function statTiles(x, items, y, h) {
    const n = items.length, gap = 16, w = (W - 108 - gap * (n - 1)) / n;
    items.forEach((it, i) => {
      const px = 54 + i * (w + gap);
      x.save();
      x.fillStyle = 'rgba(9,22,44,.76)'; rr(x, px, y, w, h, 20); x.fill();
      x.lineWidth = 1.5; x.strokeStyle = it[2] ? hexA(it[2], .42) : 'rgba(255,255,255,.15)'; x.stroke();
      x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      x.fillStyle = it[2] || '#FFFFFF'; x.font = '900 ' + Math.round(h * .56) + 'px ' + F9;
      x.fillText(String(it[0]), px + w / 2, y + h * .58);
      x.fillStyle = 'rgba(216,229,250,.8)'; x.font = '800 22px ' + FS;
      x.fillText(it[1].toUpperCase(), px + w / 2, y + h * .86);
      x.restore();
    });
  }

  /* ---------- matchs d'un plateau / tournoi en cartes glassmorphism ---------- */
  const RES_COL = { V: '#4CD08A', N: '#C7D3E6', D: '#FF7A70' };
  const RES_BG = { V: 'rgba(76,208,138,.18)', N: 'rgba(255,255,255,.10)', D: 'rgba(255,122,112,.18)' };
  function matchRows(x, R, px, py, w, rowH, hMax) {
    const ms = R.matches || [], cols = ms.length > 4 ? 2 : 1, rows = Math.ceil(ms.length / cols), gap = 10;
    const hasC = ms.some(m => m.contribs && m.contribs.length);
    const wantH = cols === 1 ? Math.max(rowH, 74) : (hasC ? Math.max(rowH, 68) : rowH);
    rowH = Math.min(wantH, (hMax - gap * (rows - 1)) / rows);
    const k = Math.max(.58, rowH / 74), cw = cols === 2 ? (w - 16) / 2 : w;

    const drawContribs = (list, x0, x1, cy, ir, fs) => {
      if (!list || !list.length || x1 - x0 < 55) return;
      let cx = x0;
      const gapP = Math.round(13 * k);
      for (let idx = 0; idx < list.length; idx++) {
        const it = list[idx];
        x.font = '700 ' + fs + 'px ' + FS;
        const nw = x.measureText(it.name).width;
        const iw = iconsWidth(x, ir, it.b, it.pd);
        const need = nw + 5 + iw;
        if (cx + need > x1) {
          const rest = list.length - idx;
          const more = '+' + rest;
          x.font = '700 ' + fs + 'px ' + FS;
          if (cx + x.measureText(more).width <= x1) {
            x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(255,255,255,.65)';
            x.fillText(more, cx, cy + 1);
          }
          break;
        }
        x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#E4EDFC';
        x.font = '700 ' + fs + 'px ' + FS;
        x.fillText(it.name, cx, cy + 1);
        cx += nw + 5;
        cx = iconCount(x, cx, cy, ir, it.b, it.pd, '#FFE58F') + gapP - ir * .88;
      }
    };

    ms.forEach((m, i) => {
      const c = Math.floor(i / rows), r = i % rows, X = px + c * (cw + 16), y = py + r * (rowH + gap);
      const rc = RES_COL[m.res] || '#4CD08A';
      x.save();
      const mg = x.createLinearGradient(X, y, X + cw, y);
      mg.addColorStop(0, 'rgba(255,255,255,.11)'); mg.addColorStop(1, 'rgba(255,255,255,.045)');
      x.fillStyle = mg; rr(x, X, y, cw, rowH, 16 * k); x.fill();
      x.lineWidth = 1.5; x.strokeStyle = 'rgba(255,255,255,.14)'; x.stroke();
      /* Barre latérale résultat */
      x.fillStyle = rc; rr(x, X, y, 8, rowH, 4); x.fill();

      /* Badge numéro carré doré (en 1 colonne) */
      const cy = y + rowH / 2;
      let tx = X + 22;
      if (cols === 1) {
        const bs = Math.round(42 * k);
        x.fillStyle = 'rgba(242,201,76,.16)'; rr(x, tx, cy - bs / 2, bs, bs, 11 * k); x.fill();
        x.lineWidth = 1.5; x.strokeStyle = 'rgba(242,201,76,.5)'; x.stroke();
        x.fillStyle = '#FFE58F'; x.font = '900 ' + Math.round(24 * k) + 'px ' + F9;
        x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(i + 1), tx + bs / 2, cy + 1);
        tx += bs + 14;
      }

      /* Pill score à droite */
      const scStr = m.p + ' – ' + m.c + (m.tab ? '*' : '');
      const scFs = Math.round((cols === 2 ? 32 : 36) * k);
      x.font = '900 ' + scFs + 'px ' + F9;
      const scBoxW = Math.max(cols === 2 ? 78 : 104, x.measureText(scStr).width + 24) * k;
      const scBoxH = Math.round(rowH - 18 * k);
      const scX = X + cw - scBoxW - 14;
      x.fillStyle = RES_BG[m.res] || 'rgba(76,208,138,.18)';
      rr(x, scX, y + (rowH - scBoxH) / 2, scBoxW, scBoxH, 12 * k); x.fill();
      x.lineWidth = 1.5; x.strokeStyle = hexA(rc, .55); x.stroke();
      x.fillStyle = rc; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(scStr, scX + scBoxW / 2, cy + 2);

      const cs = m.contribs || [];
      const availW = scX - tx - 14;
      if (cols === 1 && rowH >= 56) {
        /* 2 lignes propres : Adversaire (haut) + buteurs/passeurs (bas) */
        const topY = cs.length ? y + rowH * .34 : cy;
        let ox = tx;
        if (m.phase) {
          x.font = '800 ' + Math.round(17 * k) + 'px ' + FS;
          const pw = x.measureText(m.phase.toUpperCase()).width + 16 * k;
          x.fillStyle = 'rgba(255,255,255,.14)'; rr(x, ox, topY - 11 * k, pw, 22 * k, 11 * k); x.fill();
          x.fillStyle = '#FFFFFF'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(m.phase.toUpperCase(), ox + 8 * k, topY + 1);
          ox += pw + 10;
        }
        x.fillStyle = '#FFFFFF'; x.textAlign = 'left'; x.textBaseline = 'middle';
        fit(x, 'vs ' + m.opp, scX - ox - 14, Math.round(27 * k), '800', FS);
        x.fillText('vs ' + m.opp, ox, topY + 1);
        if (cs.length) drawContribs(cs, tx, scX - 14, y + rowH * .72, Math.max(8.5, Math.round(11 * k)), Math.max(15, Math.round(19 * k)));
      } else {
        const topY = cs.length ? y + rowH * .34 : cy;
        let ox = tx;
        if (m.phase) {
          x.font = '800 ' + Math.round(16 * k) + 'px ' + FS;
          const pw = x.measureText(m.phase.toUpperCase()).width + 12 * k;
          x.fillStyle = 'rgba(255,255,255,.14)'; rr(x, ox, topY - 10 * k, pw, 20 * k, 10 * k); x.fill();
          x.fillStyle = '#FFFFFF'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(m.phase.toUpperCase(), ox + 6 * k, topY + 1);
          ox += pw + 7;
        }
        x.fillStyle = '#FFFFFF'; x.textAlign = 'left'; x.textBaseline = 'middle';
        fit(x, 'vs ' + m.opp, Math.max(60, scX - ox - 10), Math.round(23 * k), '800', FS);
        x.fillText('vs ' + m.opp, ox, topY + 1);
        if (cs.length) drawContribs(cs, X + 20, scX - 10, y + rowH * .72, Math.max(7.5, Math.round(9 * k)), Math.max(13, Math.round(16 * k)));
      }
      x.restore();
    });
    return py + rows * rowH + gap * (rows - 1);
  }

  /* ---------- bloc L'ÉQUIPE DU JOUR + ruban collectif ---------- */
  function collectiveChips(R) {
    const out = [];
    const t = R.team || [], s = R.stats || {};
    const nScorers = t.filter(p => p.b > 0).length;
    const totPd = t.reduce((a, p) => a + (p.pd || 0), 0);
    if (s.mj && s.d === 0 && s.v > 0 && s.n === 0) out.push('Invaincus (' + s.v + '/' + s.mj + ')');
    else if (s.mj && s.bc === 0) out.push('Cage inviolée !');
    if (nScorers >= 2) out.push(nScorers + ' buteurs différents');
    if (totPd > 0) out.push(totPd + ' passe' + (totPd > 1 ? 's' : '') + ' décisive' + (totPd > 1 ? 's' : ''));
    if (s.mj >= 2 && s.bp > 0 && out.length < 3) {
      const avg = (s.bp / s.mj).toFixed(1).replace('.0', '').replace('.', ',');
      out.push(avg + ' buts / match');
    }
    return out.slice(0, 3);
  }
  function teamRow(x, R, y0, y1) {
    const t = R.team || []; if (!t.length) return;
    const c2 = (R.club && R.club.c2) || '#F2C94C';
    const px = 54, w = W - 108, h = Math.max(200, y1 - y0);
    x.save();
    const bg = x.createLinearGradient(0, y0, 0, y0 + h);
    bg.addColorStop(0, 'rgba(18,40,78,.72)'); bg.addColorStop(1, 'rgba(8,18,36,.92)');
    x.fillStyle = bg; rr(x, px, y0, w, h, 26); x.fill();
    x.lineWidth = 1.5; x.strokeStyle = hexA(c2, .38); x.stroke();

    /* En-tête du bloc */
    x.textBaseline = 'alphabetic';
    x.textAlign = 'left'; x.fillStyle = '#FFE58F'; x.font = '800 22px ' + FS;
    x.fillText('★  L\'ÉQUIPE DU JOUR', px + 26, y0 + 38);
    x.textAlign = 'right'; x.fillStyle = '#B8CBE8'; x.font = '700 19px ' + FS;
    x.fillText(t.length + ' joueur' + (t.length > 1 ? 's' : '') + ' · 100 % collectif', px + w - 26, y0 + 37);

    const chips = collectiveChips(R);
    const chipBand = chips.length ? 56 : 12;
    const innerTop = y0 + 52, innerBot = y0 + h - chipBand - 8;
    const cols = t.length <= 10 ? t.length : Math.ceil(t.length / 2), rows = Math.ceil(t.length / cols), gap = 12;
    const iconH = 38, ratio = 534 / 380;
    let cw = Math.min(148, (w - 48 - gap * (cols - 1)) / cols);
    cw = Math.min(cw, ((innerBot - innerTop) / rows - iconH) / ratio);
    cw = Math.max(66, cw);
    const ch = cw * ratio;
    const startY = innerTop + Math.max(0, (innerBot - innerTop - rows * (ch + iconH)) / 2);

    t.forEach((p, i) => {
      const r = Math.floor(i / cols), inRow = Math.min(cols, t.length - r * cols), c = i % cols;
      const rowW = inRow * cw + (inRow - 1) * gap, cx = px + (w - rowW) / 2 + c * (cw + gap), cy = startY + r * (ch + iconH);
      x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 16; x.shadowOffsetY = 6;
      if (p.card && p.card.width) x.drawImage(p.card, cx, cy, cw, ch);
      x.restore();
      if (p.star) {
        x.fillStyle = goldFill(x, cy - 14, cy + 14); x.beginPath(); x.arc(cx + cw - 8, cy + 10, 16, 0, 7); x.fill();
        x.fillStyle = '#2A1C00'; star(x, cx + cw - 8, cy + 10, 10);
      }
      const ir = Math.max(10, Math.min(14, cw * .11)), iw = iconsWidth(x, ir, p.b, p.pd);
      if (iw) {
        const bw = iw + 18, bh = Math.round(ir * 2 + 8), bx = cx + (cw - bw) / 2, by = cy + ch + 5;
        x.fillStyle = 'rgba(0,0,0,.42)'; rr(x, bx, by, bw, bh, bh / 2); x.fill();
        x.lineWidth = 1; x.strokeStyle = 'rgba(255,255,255,.16)'; x.stroke();
        iconCount(x, bx + 9, by + bh / 2, ir, p.b, p.pd, '#FFFFFF');
      }
    });

    /* Ruban des 3 faits collectifs / positifs */
    if (chips.length) {
      const lineY = y0 + h - chipBand - 4;
      x.strokeStyle = 'rgba(255,255,255,.11)'; x.lineWidth = 1.5;
      x.beginPath(); x.moveTo(px + 26, lineY); x.lineTo(px + w - 26, lineY); x.stroke();
      const icons = ['🔥', '🤝', '🎯'];
      const fullChips = chips.map((c, i) => icons[i % icons.length] + ' ' + c);
      x.font = '800 18px ' + FS;
      const gapC = 14;
      const widths = fullChips.map(s => x.measureText(s).width + 30);
      const totW = widths.reduce((a, b) => a + b, 0) + gapC * (widths.length - 1);
      let cx = px + (w - totW) / 2;
      const cy = lineY + (chipBand / 2) + 2;
      fullChips.forEach((lbl, i) => {
        const bw = widths[i], bh = 36;
        x.fillStyle = hexA(c2, .14); rr(x, cx, cy - bh / 2, bw, bh, bh / 2); x.fill();
        x.lineWidth = 1.5; x.strokeStyle = hexA(c2, .45); x.stroke();
        x.fillStyle = '#FFF5D2'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText(lbl, cx + bw / 2, cy + 1);
        cx += bw + gapC;
      });
    }
    x.restore();
  }

  /* ---------- éléments Match individuel ---------- */
  function scoreRow(x, R, m, cy) {
    const px = 54, w = W - 108, h = 236, top = cy - h / 2;
    x.save();
    x.fillStyle = 'rgba(9,22,44,.78)'; rr(x, px, top, w, h, 28); x.fill();
    x.lineWidth = 1.5; x.strokeStyle = 'rgba(255,255,255,.16)'; x.stroke();
    /* Club logo */
    const lx = 112, ls = 136;
    x.save();
    x.beginPath(); x.arc(lx + ls / 2, cy - 12, ls / 2, 0, Math.PI * 2); x.clip();
    if (R.club.logoImg) x.drawImage(R.club.logoImg, lx, cy - 12 - ls / 2, ls, ls);
    else { x.fillStyle = R.club.c1; x.fillRect(lx, cy - 12 - ls / 2, ls, ls); }
    x.restore();
    vsBadge(x, W - 180, cy - 12, 66);

    x.fillStyle = '#FFFFFF'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = 'italic 900 176px ' + F9; x.fillText(m.p + ' – ' + m.c, W / 2, cy - 6);
    x.textBaseline = 'alphabetic'; x.font = '800 28px ' + FS; x.fillStyle = '#DCE8FA';
    x.fillText(R.club.abbr, 180, top + h - 22);
    fit(x, String(m.opp || '').toUpperCase(), 280, 26, '800', FS); x.fillText(String(m.opp || '').toUpperCase(), W - 180, top + h - 22);
    if (m.tab) { x.font = '800 26px ' + FS; x.fillStyle = '#FFC46B'; x.fillText('Tirs au but : ' + m.tab, W / 2, top + h - 22); }
    x.restore();
  }
  function goalsList(x, R, y, yMax, title) {
    const gs = R.goals || [];
    if (!gs.length) return y;
    const px = 54, w = W - 108, h = Math.max(96, yMax - y);
    x.save();
    x.fillStyle = 'rgba(9,22,44,.68)'; rr(x, px, y, w, h, 22); x.fill();
    x.lineWidth = 1.5; x.strokeStyle = 'rgba(255,255,255,.12)'; x.stroke();
    x.fillStyle = '#FFE58F'; x.font = '800 22px ' + FS; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    x.fillText(title || 'LES BUTS', px + 28, y + 36);
    const iy = y + 50;
    const cols = gs.length > 5 ? 2 : 1, rows = Math.ceil(gs.length / cols), colW = cols === 2 ? (w - 80) / 2 : (w - 56);
    const rowH = Math.min(52, (h - 62) / rows), k = Math.max(.55, rowH / 52);
    gs.forEach((g, i) => {
      const c = Math.floor(i / rows), r = i % rows, cx = px + 28 + c * (colW + 24), by = iy + (r + 1) * rowH - rowH * .24;
      drawBall(x, cx + 16 * k, by - 11 * k, 15 * k);
      const minW = 64 * k, nx = cx + 40 * k, avail = colW - (nx - cx) - minW;
      x.textAlign = 'left'; x.fillStyle = g.me ? R.club.c2 : '#FFFFFF';
      fit(x, g.who, g.pass ? avail * .58 : avail, Math.round(32 * k), '800', FS); x.fillText(g.who, nx, by);
      const tw = x.measureText(g.who).width;
      if (g.pass) {
        const bx = nx + tw + 22 * k; drawBoot(x, bx, by - 10 * k, 13 * k);
        x.fillStyle = '#C4D4EE'; fit(x, g.pass, cx + colW - minW - (bx + 18 * k), Math.round(26 * k), '600', FS); x.fillText(g.pass, bx + 18 * k, by);
      }
      x.textAlign = 'right'; x.fillStyle = '#FFE58F'; x.font = '800 ' + Math.round(30 * k) + 'px ' + F9; x.fillText(g.min + '\'', cx + colW, by);
    });
    x.restore();
    return y + h;
  }
  function meBox(x, R, px, py, w, ribbon, ribbonBg, ribbonFg, who) {
    const me = who || R.me; if (!me) return;
    if (ribbon) pill(x, ribbon, px, py, ribbonBg || goldFill(x, py, py + 40), ribbonFg || '#2A1C00', 26);
    x.fillStyle = '#FFFFFF'; x.textAlign = 'left'; fit(x, String(me.name || '').toUpperCase(), w, 84, '900', F9, true); x.fillText(String(me.name || '').toUpperCase(), px, py + 128);
    x.font = '700 36px ' + FS; x.fillStyle = R.club.c2;
    if (!me.b && !me.pd) { x.fillText(me.line || '', px, py + 178); return; }
    const end = iconCount(x, px, py + 168, 24, me.b, me.pd, '#FFE58F');
    if (me.honneur) { x.textAlign = 'left'; x.font = '700 32px ' + FS; x.fillText('le but de l\'honneur', end + 4, py + 178); }
  }
  function bestBox(x, R, py, bg, fg) {
    const b = R.best; if (!b) return;
    x.save();
    x.fillStyle = 'rgba(14,30,62,.76)'; rr(x, 54, py - 12, W - 108, 224, 24); x.fill();
    x.lineWidth = 1.5; x.strokeStyle = hexA(R.club.c2 || '#F2C94C', .42); x.stroke();
    x.restore();
    if (b.card && b.card.width) {
      const targetH = 250, s = targetH / b.card.height;
      const cw = b.card.width * s;
      const px = W - 82 - cw, cy = py - 25;
      card(x, R, px, cy, s, .04, b.card);
    }
    meBox(x, R, 88, py + 12, 650, '⭐ MEILLEUR CONTRIBUTEUR', bg, fg, b);
  }

  /* ---------- les modèles Collector & Badges ---------- */
  const T = {};

  /* 1. Vainqueur de tournoi */
  T.champion = (x, R) => {
    background(x, R, 'win');
    rays(x, W / 2, 290, '#F5C542', 28, .08);
    glow(x, W / 2, 290, 340, '#F5C542', .34);
    confetti(x, [R.club.c2, '#F5C542', '#FFFFFF', R.club.c1], 130, 7, 560);
    header(x, R, '🏆 TOURNOI');
    const extra = !!(R.tree || R.place);
    trophy(x, W / 2, extra ? 268 : 290, extra ? 148 : 168);
    let y = extra ? 454 : 496;
    bigTitle(x, 'VAINQUEUR', y, extra ? 128 : 138, goldFill(x, y - 110, y), '#3A2800');
    if (R.tree) {
      y += 54;
      x.save(); x.textAlign = 'center'; fit(x, R.tree.toUpperCase(), W - 160, 52, '900', F9, true);
      x.lineWidth = 8; x.strokeStyle = 'rgba(0,0,0,.48)'; x.strokeText(R.tree.toUpperCase(), W / 2, y);
      x.fillStyle = R.treeCol || '#FFC46B'; x.fillText(R.tree.toUpperCase(), W / 2, y); x.restore();
    }
    y += 46;
    pill(x, R.title + (R.place ? ' · ' + R.place : ''), W / 2, y - 24, 'rgba(255,255,255,.10)', '#FFFFFF', 26, 'center', 'rgba(255,255,255,.22)');
    const yt = y + 36;
    statTiles(x, [[R.stats.mj, 'matchs'], [R.stats.v, 'victoires', '#4CD08A'], [R.stats.bp, 'marqués', '#4CD08A'], [R.stats.bc, 'encaissés', '#FF7A70']], yt, 96);
    const yb = matchRows(x, R, 54, yt + 114, W - 108, 56, 210);
    teamRow(x, R, yb + 18, H - 96);
    footer(x, R);
  };

  /* 2. Victoire (match seul) */
  T.win = (x, R) => {
    background(x, R, 'win');
    glow(x, W / 2, 420, 460, R.club.c2, .22);
    confetti(x, [R.club.c2, '#FFFFFF', '#4CD08A'], 65, 11, 330);
    header(x, R, R.label);
    x.fillStyle = '#7ED6FF'; x.font = '800 24px ' + FS; x.textAlign = 'center'; x.fillText('⚽ BRAVO L\'ÉQUIPE !', W / 2, 198);
    bigTitle(x, 'VICTOIRE', 318, 152, goldFill(x, 200, 318), 'rgba(0,0,0,.45)');
    scoreRow(x, R, R.matches[0], 484);
    goalsList(x, R, 634, 966, 'LES BUTS DU MATCH');
    bestBox(x, R, 1004);
    footer(x, R);
  };

  /* 3. Match nul */
  T.draw = (x, R) => {
    background(x, R, 'draw');
    header(x, R, R.label);
    bigTitle(x, 'MATCH NUL', 284, 140, '#FFFFFF', 'rgba(0,0,0,.4)');
    x.fillStyle = '#C8D8F2'; x.font = '600 32px ' + FB; x.textAlign = 'center'; x.fillText(R.quote, W / 2, 344);
    scoreRow(x, R, R.matches[0], 502);
    goalsList(x, R, 650, 966, 'LES BUTS DU MATCH');
    bestBox(x, R, 1004);
    footer(x, R);
  };

  /* 4. Défaite : sobre, digne & encourageant */
  T.loss = (x, R) => {
    background(x, R, 'loss');
    header(x, R, R.label);
    x.textAlign = 'center'; x.fillStyle = 'rgba(200,214,238,.7)'; x.font = '800 30px ' + FS; x.fillText('DÉFAITE · ON GARDE LE SOURIRE', W / 2, 224);
    bigTitle(x, R.quoteTitle, 326, 110, '#FFFFFF');
    x.fillStyle = '#B8CAE6'; x.font = '600 30px ' + FB; x.fillText(R.quote, W / 2, 382);
    scoreRow(x, R, R.matches[0], 534);
    goalsList(x, R, 682, 968, 'NOS BUTS');
    if (R.best) bestBox(x, R, 1004, '#FFFFFF', '#0D1118');
    else {
      x.fillStyle = 'rgba(255,255,255,.08)'; rr(x, 54, 1004, W - 108, 178, 24); x.fill();
      x.fillStyle = '#FFFFFF'; x.font = '800 38px ' + FS; x.textAlign = 'center'; x.fillText('PROCHAIN MATCH : ON REMET ÇA !', W / 2, 1104);
    }
    footer(x, R);
  };

  /* 5. Bilan de plateau / tournoi (Proposition A : Collector & Badges) */
  T.series = (x, R) => {
    const good = R.stats.v >= R.stats.d;
    background(x, R, good ? 'win' : 'loss');
    header(x, R, R.label);

    const invaincu = R.stats.mj > 0 && R.stats.d === 0 && R.stats.v > 0;
    const eyebrow = invaincu ? '⚽ JOURNÉE INVAINCUE · BRAVO L\'ÉQUIPE !' : good ? '⚽ BELLE AVENTURE COLLECTIVE !' : '⚽ MERCI POUR VOTRE ÉNERGIE !';
    x.fillStyle = '#7ED6FF'; x.font = '800 22px ' + FS; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.fillText(eyebrow, W / 2, 188);

    bigTitle(x, R.headline, 286, 104, good ? goldFill(x, 195, 290) : '#FFFFFF', 'rgba(0,0,0,.45)');
    const sub = [R.title, R.tree, R.place].filter(Boolean).join(' · ');
    pill(x, sub, W / 2, 304, 'rgba(255,255,255,.10)', '#FFFFFF', 26, 'center', 'rgba(255,255,255,.22)');

    vndMedals(x, R, 444, 72);
    goalsStrip(x, R, 566);
    const yb = matchRows(x, R, 54, 678, W - 108, 72, 268);
    teamRow(x, R, yb + 20, H - 96);
    footer(x, R);
  };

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

  /* V4 / V5.2 : image de composition à partager (1080 × 1350) avec terrain, mini-cartes FUT et décor saisonnier */
  function drawCompo(canvas, C) {
    canvas.width = W; canvas.height = H;
    const x = canvas.getContext('2d');
    background(x, C, 'win');
    header(x, C, ('À ' + (C.format || '8')).toUpperCase());
    const sub = [C.phase, C.lieu].filter(Boolean).join(' · ');
    bigTitle(x, 'VS ' + String(C.opp || '?').toUpperCase(), 242, 84, goldFill(x, 170, 245), 'rgba(0,0,0,.4)');
    if (sub) { x.fillStyle = '#C8D8F2'; x.textAlign = 'center'; fit(x, sub, W - 120, 28, '700', FS); x.fillText(sub, W / 2, 282); }
    const px = 110, py = sub ? 306 : 284, pw = W - 220, ph = 842;
    x.save(); rr(x, px, py, pw, ph, 26); x.clip();
    x.fillStyle = '#2C7A33'; x.fillRect(px, py, pw, ph);
    for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? '#45A342' : '#3B9539'; x.fillRect(px + 20, py + 20 + (ph - 40) * i / 12, pw - 40, (ph - 40) / 12 + 1); }
    x.strokeStyle = 'rgba(255,255,255,.88)'; x.lineWidth = 4;
    x.strokeRect(px + 20, py + 20, pw - 40, ph - 40);
    x.beginPath(); x.moveTo(px + 20, py + ph / 2); x.lineTo(px + pw - 20, py + ph / 2); x.stroke();
    x.beginPath(); x.arc(px + pw / 2, py + ph / 2, 86, 0, Math.PI * 2); x.stroke();
    x.strokeRect(px + pw * .24, py + 20, pw * .52, 110);
    x.strokeRect(px + pw * .24, py + ph - 130, pw * .52, 110);
    if (C.season && typeof paintPitchDeco === 'function') { x.save(); x.translate(px, py); paintPitchDeco(x, pw, ph, C.season); x.restore(); }
    x.restore();
    const cw = C.format === '11' ? 104 : C.format === '5' ? 150 : 122, ch = cw * 534 / 380;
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
    x.fillStyle = 'rgba(9,22,44,.78)'; rr(x, 54, by, W - 108, 86, 20); x.fill();
    x.lineWidth = 1.5; x.strokeStyle = 'rgba(255,255,255,.14)'; x.stroke();
    x.fillStyle = '#FFE58F'; x.font = '800 21px ' + FS; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillText('REMPLAÇANTS', 82, by + 33);
    const bTxt = (C.bench && C.bench.length) ? C.bench.join(' · ') : 'Aucun remplaçant';
    x.fillStyle = '#FFFFFF'; fit(x, bTxt, W - 164, 29, '700', FS); x.fillText(bTxt, 82, by + 68);
    footer(x, C);
    return canvas;
  }

  /* V4 / V5.2 : image de fiche joueur à partager (1080 × 1350) */
  function drawFiche(canvas, F) {
    canvas.width = W; canvas.height = H;
    const x = canvas.getContext('2d');
    background(x, F, 'win');
    header(x, F, String(F.scope || '').toUpperCase());
    if (F.card && F.card.width) {
      x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 28; x.shadowOffsetY = 12;
      x.drawImage(F.card, 64, 188, 320, Math.round(320 * 534 / 380)); x.restore();
    }
    x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    x.fillStyle = '#FFFFFF'; fit(x, String(F.name || '').toUpperCase(), 580, 92, '900', F9, true); x.fillText(String(F.name || '').toUpperCase(), 424, 304);
    x.fillStyle = '#FFE58F'; x.font = '800 36px ' + FS;
    x.fillText([F.numero ? 'N°' + F.numero : '', F.poste].filter(Boolean).join(' · ').toUpperCase(), 424, 360);
    if (F.starts) { x.fillStyle = '#C8D8F2'; x.font = '600 28px ' + FB; x.fillText(F.starts, 424, 412); }
    if (F.duo) {
      x.fillStyle = 'rgba(9,22,44,.78)'; rr(x, 424, 446, 598, 92, 18); x.fill();
      x.lineWidth = 1.5; x.strokeStyle = 'rgba(242,201,76,.42)'; x.stroke();
      x.fillStyle = '#FFE58F'; x.font = '800 20px ' + FS; x.fillText('🤝 MEILLEUR COMPLICE', 448, 480);
      x.fillStyle = '#FFFFFF'; fit(x, F.duo, 550, 32, '800', FS); x.fillText(F.duo, 448, 520);
    }
    statTiles(x, [[F.st.mj, 'matchs'], [F.st.b, 'buts', F.club.c2], [F.st.pd, 'passes D', '#6FB3FF']], 666, 128);
    statTiles(x, [[F.st.v, 'victoires', '#4CD08A'], [F.st.bm, 'but / match'], [F.st.b + F.st.pd, 'G/A', '#FFC46B']], 812, 128);
    const meds = (F.medals || []).slice(0, 6);
    if (meds.length) {
      x.fillStyle = '#FFE58F'; x.font = '800 23px ' + FS; x.textAlign = 'left'; x.fillText('★  SES EXPLOITS', 62, 992);
      const cols = Math.min(meds.length, 6), gap = 14, tw = (W - 108 - gap * (cols - 1)) / cols;
      meds.forEach((m, i) => {
        const px = 54 + i * (tw + gap), py = 1012;
        x.fillStyle = 'rgba(9,22,44,.78)'; rr(x, px, py, tw, 198, 20); x.fill();
        x.lineWidth = 1.5; x.strokeStyle = 'rgba(242,201,76,.35)'; x.stroke();
        const cx = px + tw / 2, cy = py + 72;
        x.beginPath(); x.arc(cx, cy, 44, 0, Math.PI * 2);
        x.fillStyle = m.tier === 'leg' ? '#4C24B8' : m.tier === 'gold' ? '#C98D1A' : '#188547'; x.fill();
        x.lineWidth = 4; x.strokeStyle = '#F5C542'; x.stroke();
        x.font = '42px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(m.em, cx, cy + 2);
        x.textBaseline = 'alphabetic'; x.fillStyle = '#FFFFFF'; fit(x, m.t, tw - 16, 23, '800', FS); x.fillText(m.t, cx, py + 152);
        if (m.badge) { x.fillStyle = '#F5C542'; x.font = '800 21px ' + FS; x.fillText(m.badge, cx, py + 182); }
      });
    }
    footer(x, F);
    return canvas;
  }

  window.DLL_RECAP = { drawRecap, drawCompo, drawFiche, pick, W, H };
})();
