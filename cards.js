/* Dans la Lucarne : dessin des cartes joueurs (V4).
   Même forme, mêmes fonds (Or, En forme, Bleu Roi & Or, Marbre & Or) et mêmes habillages saisonniers que FUT 5V5.
   Contenu propre à Dans la Lucarne : numéro, poste, logo du club, photo, nom, et une ligne de statistiques. */
(function () {
  const W = 380, H = 534, OX = 10, OY = 8;
  const PHOTO = { x: 80, y: 30, w: 250, h: 330 };
  const FONT = '"Barlow Condensed","Arial Narrow",sans-serif';

  function cardPath(c) {
    c.beginPath();
    c.moveTo(0, 52);
    c.bezierCurveTo(22, 48, 40, 34, 44, 12);
    c.quadraticCurveTo(180, 4, 316, 12);
    c.bezierCurveTo(320, 34, 338, 48, 360, 52);
    c.lineTo(360, 408);
    c.bezierCurveTo(360, 438, 334, 452, 292, 462);
    c.bezierCurveTo(238, 474, 200, 482, 180, 506);
    c.bezierCurveTo(160, 482, 122, 474, 68, 462);
    c.bezierCurveTo(26, 452, 0, 438, 0, 408);
    c.closePath();
  }
  const THEMES = {
    or: { title: 'Or', shadow: '#caa24c', ink: '#21180a', name: '#120d04', lab: '#3d2e0c', val: '#1a1307', sep: 'rgba(95,68,18,.32)', q: 'rgba(92,92,98,.42)' },
    forme: { title: 'En forme', shadow: '#1a1b1f', ink: '#ffffff', name: '#ffffff', lab: '#d3d8de', val: '#ffffff', sep: 'rgba(255,255,255,.3)', q: 'rgba(205,210,218,.4)' },
    hof: { title: 'Bleu Roi & Or', shadow: '#071a5c', ink: '#ffffff', name: '#fff3c4', lab: '#e9c76a', val: '#ffffff', sep: 'rgba(233,199,106,.45)', q: 'rgba(190,205,255,.45)' },
    marbre: { title: 'Marbre & Or', shadow: '#a88a46', ink: '#2a2112', name: '#1a140a', lab: '#7a5d1e', val: '#1f180b', sep: 'rgba(150,115,40,.45)', q: 'rgba(120,100,60,.4)' }
  };
  const SEASON_T = {
    halloween: { shadow: '#2a0f3a', ink: '#ffffff', name: '#ffb35c', lab: '#d9b8ff', val: '#ffffff', sep: 'rgba(255,138,31,.45)', q: 'rgba(255,180,120,.42)' },
    noel: { shadow: '#7fa9c9', ink: '#0c2a4a', name: '#0a2240', lab: '#2f5f8a', val: '#0c2a4a', sep: 'rgba(40,90,140,.35)', q: 'rgba(60,100,140,.4)' },
    nouvelan: { shadow: '#000000', ink: '#f7e3a1', name: '#ffffff', lab: '#d9c27a', val: '#ffffff', sep: 'rgba(233,199,106,.45)', q: 'rgba(233,199,106,.35)' }
  };
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function paintGold(c) {
    const g = c.createLinearGradient(0, 0, 360, 510);
    g.addColorStop(0, '#f7e6a6'); g.addColorStop(.35, '#eed383');
    g.addColorStop(.7, '#dfbd63'); g.addColorStop(1, '#c89c43');
    c.fillStyle = g; c.fillRect(0, 0, 360, 510);
    const r = c.createRadialGradient(250, 90, 10, 250, 90, 270);
    r.addColorStop(0, 'rgba(255,249,224,.6)'); r.addColorStop(1, 'rgba(255,249,224,0)');
    c.fillStyle = r; c.fillRect(0, 0, 360, 510);
    [[196, 24, .22], [240, 12, .32], [268, 42, .15], [326, 18, .26], [366, 30, .18]].forEach(function (b) {
      const bx = b[0], bw = b[1], a = b[2];
      const lg = c.createLinearGradient(0, 0, 0, 430);
      lg.addColorStop(0, 'rgba(255,255,255,' + a + ')'); lg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = lg; c.beginPath();
      c.moveTo(bx, 0); c.lineTo(bx + bw, 0); c.lineTo(bx + bw - 220, 430); c.lineTo(bx - 220, 430); c.closePath(); c.fill();
    });
  }
  function brush(c, rnd, x0, y0, x1, y1, w, rgb) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    c.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      const o = (rnd() - .5) * w, s = rnd() * .18, e = .78 + rnd() * .22, bend = (rnd() - .5) * w * .5;
      const ax = x0 + dx * s + nx * o, ay = y0 + dy * s + ny * o, bx = x0 + dx * e + nx * o, by = y0 + dy * e + ny * o;
      c.strokeStyle = 'rgba(' + rgb + ',' + (.25 + rnd() * .65).toFixed(2) + ')'; c.lineWidth = .8 + rnd() * 4;
      c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo((ax + bx) / 2 + nx * bend, (ay + by) / 2 + ny * bend, bx, by); c.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const t = rnd(), o = (rnd() - .5) * w * 1.7;
      c.fillStyle = 'rgba(' + rgb + ',' + (.3 + rnd() * .5).toFixed(2) + ')';
      c.beginPath(); c.arc(x0 + dx * t + nx * o, y0 + dy * t + ny * o, .6 + rnd() * 2.4, 0, Math.PI * 2); c.fill();
    }
  }
  function paintForme(c) {
    const g = c.createLinearGradient(0, 0, 360, 510);
    g.addColorStop(0, '#3a3c43'); g.addColorStop(.45, '#222429'); g.addColorStop(1, '#111215');
    c.fillStyle = g; c.fillRect(0, 0, 360, 510);
    const r = c.createRadialGradient(210, 150, 10, 210, 150, 280);
    r.addColorStop(0, 'rgba(120,126,138,.35)'); r.addColorStop(1, 'rgba(120,126,138,0)');
    c.fillStyle = r; c.fillRect(0, 0, 360, 510);
    const rnd = mulberry(11);
    [[[250, 95], [340, 60], [305, 190]], [[285, 205], [372, 165], [372, 300]], [[215, 40], [275, 20], [250, 120]], [[300, 120], [372, 100], [330, 215]], [[-5, 150], [60, 120], [30, 230]]].forEach(function (pts) {
      c.beginPath(); pts.forEach(function (p, i) { i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.closePath();
      c.fillStyle = 'rgba(215,224,232,' + (.07 + rnd() * .14).toFixed(2) + ')'; c.fill();
      c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = .8; c.stroke();
    });
    brush(c, rnd, 10, 95, 175, 20, 38, '200,24,44');
    brush(c, rnd, 230, 40, 372, 190, 46, '200,24,44');
    brush(c, rnd, 215, 8, 335, 112, 22, '240,240,242');
    brush(c, rnd, -10, 330, 120, 262, 34, '200,24,44');
    brush(c, rnd, -10, 292, 62, 256, 14, '240,240,242');
    brush(c, rnd, 272, 302, 372, 250, 26, '150,16,30');
    for (let i = 0; i < 70; i++) {
      c.fillStyle = (rnd() < .5 ? 'rgba(255,255,255,' : 'rgba(220,40,60,') + (rnd() * .55).toFixed(2) + ')';
      c.beginPath(); c.arc(rnd() * 360, rnd() * 360, .4 + rnd() * 1.6, 0, Math.PI * 2); c.fill();
    }
    const v = c.createLinearGradient(0, 330, 0, 510);
    v.addColorStop(0, 'rgba(8,8,10,0)'); v.addColorStop(1, 'rgba(8,8,10,.6)');
    c.fillStyle = v; c.fillRect(0, 330, 360, 180);
  }
  /* fond « Bleu Roi & Or » (Hall of Fame FUT 5V5) */
  function paintHof(c) {
    const g = c.createLinearGradient(0, 0, 360, 510);
    g.addColorStop(0, '#1d47d6'); g.addColorStop(.45, '#0e2aa0'); g.addColorStop(1, '#06135a');
    c.fillStyle = g; c.fillRect(0, 0, 360, 510);
    const rnd = mulberry(27);
    [[150, 70, .16], [230, 44, .11], [300, 90, .14], [60, 30, .08]].forEach(function (b) {
      const bx = b[0], bw = b[1], a = b[2];
      const lg = c.createLinearGradient(0, 0, 0, 460);
      lg.addColorStop(0, 'rgba(120,170,255,' + a + ')'); lg.addColorStop(1, 'rgba(120,170,255,0)');
      c.fillStyle = lg; c.beginPath(); c.moveTo(bx, 0); c.lineTo(bx + bw, 0); c.lineTo(bx + bw - 260, 460); c.lineTo(bx - 260, 460); c.closePath(); c.fill();
    });
    c.strokeStyle = 'rgba(150,185,255,.10)'; c.lineWidth = 1;
    for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(300, 60 + i * 4, 30 + i * 18, Math.PI * .5, Math.PI * 1.3); c.stroke(); }
    const gd = c.createLinearGradient(0, 150, 360, 330);
    gd.addColorStop(0, 'rgba(233,199,106,0)'); gd.addColorStop(.45, 'rgba(255,226,140,.9)'); gd.addColorStop(.55, 'rgba(201,150,46,.9)'); gd.addColorStop(1, 'rgba(233,199,106,0)');
    c.fillStyle = gd; c.beginPath(); c.moveTo(-20, 330); c.lineTo(380, 170); c.lineTo(380, 184); c.lineTo(-20, 344); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,236,170,.5)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-20, 352); c.lineTo(380, 192); c.stroke();
    const spark = function (x, y, r) { c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill(); };
    const sg = c.createLinearGradient(0, 0, 360, 200); sg.addColorStop(0, '#fff3c4'); sg.addColorStop(1, '#d4a22f'); c.fillStyle = sg;
    spark(255, 70, 22); spark(300, 118, 13); spark(212, 112, 9);
    for (let i = 0; i < 60; i++) { c.fillStyle = 'rgba(255,' + (220 + rnd() * 35 | 0) + ',' + (150 + rnd() * 90 | 0) + ',' + (rnd() * .6).toFixed(2) + ')'; c.beginPath(); c.arc(rnd() * 360, rnd() * 420, .4 + rnd() * 1.5, 0, Math.PI * 2); c.fill(); }
    const v = c.createLinearGradient(0, 330, 0, 510); v.addColorStop(0, 'rgba(4,10,50,0)'); v.addColorStop(1, 'rgba(4,10,50,.7)'); c.fillStyle = v; c.fillRect(0, 330, 360, 180);
  }
  /* fonds saisonniers & Marbre & Or (repris à l'identique de FUT 5V5) */
  function paintSpecial(c, k) {
    const rnd = mulberry(k.length * 7 + 3), g = c.createLinearGradient(0, 0, 360, 510);
    if (k === 'halloween') {
      g.addColorStop(0, '#4a1673'); g.addColorStop(.45, '#24093d'); g.addColorStop(1, '#0b0612'); c.fillStyle = g; c.fillRect(0, 0, 360, 510);
      const m = c.createRadialGradient(270, 92, 8, 270, 92, 120); m.addColorStop(0, 'rgba(255,200,120,.95)'); m.addColorStop(.25, 'rgba(255,170,80,.55)'); m.addColorStop(1, 'rgba(255,138,31,0)');
      c.fillStyle = m; c.fillRect(0, 0, 360, 510); c.fillStyle = '#ffe2b0'; c.beginPath(); c.arc(270, 92, 30, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(10,4,16,.9)';
      const bat = function (x, y, sz) { c.save(); c.translate(x, y); c.scale(sz, sz); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-8, -10, -20, -6); c.quadraticCurveTo(-14, -2, -16, 4); c.quadraticCurveTo(-8, 0, -4, 6); c.lineTo(0, 3); c.lineTo(4, 6); c.quadraticCurveTo(8, 0, 16, 4); c.quadraticCurveTo(14, -2, 20, -6); c.quadraticCurveTo(8, -10, 0, 0); c.fill(); c.restore(); };
      bat(235, 150, 1.4); bat(305, 135, 1); bat(210, 60, .8); bat(320, 190, .7);
      c.fillStyle = 'rgba(8,2,12,.85)'; c.beginPath(); c.moveTo(0, 420); for (let x = 0; x <= 360; x += 30) c.lineTo(x, 400 + rnd() * 30); c.lineTo(360, 510); c.lineTo(0, 510); c.fill();
      for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(255,' + (120 + rnd() * 80 | 0) + ',40,' + (rnd() * .5).toFixed(2) + ')'; c.beginPath(); c.arc(rnd() * 360, rnd() * 400, .5 + rnd() * 1.6, 0, Math.PI * 2); c.fill(); }
    } else if (k === 'noel') {
      g.addColorStop(0, '#f6fbff'); g.addColorStop(.45, '#cfe6f7'); g.addColorStop(1, '#8fbadb'); c.fillStyle = g; c.fillRect(0, 0, 360, 510);
      [[196, 24, .35], [250, 14, .45], [300, 34, .25]].forEach(function (b) {
        const lg = c.createLinearGradient(0, 0, 0, 430); lg.addColorStop(0, 'rgba(255,255,255,' + b[2] + ')'); lg.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = lg; c.beginPath(); c.moveTo(b[0], 0); c.lineTo(b[0] + b[1], 0); c.lineTo(b[0] + b[1] - 220, 430); c.lineTo(b[0] - 220, 430); c.closePath(); c.fill();
      });
      const flake = function (x, y, r, a) { c.save(); c.translate(x, y); c.strokeStyle = 'rgba(255,255,255,' + a + ')'; c.lineWidth = 1.6; for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r); c.moveTo(0, -r * .55); c.lineTo(-r * .25, -r * .75); c.moveTo(0, -r * .55); c.lineTo(r * .25, -r * .75); c.stroke(); } c.restore(); };
      flake(285, 80, 26, .95); flake(225, 150, 12, .8); flake(320, 170, 10, .7); flake(40, 60, 9, .6);
      for (let i = 0; i < 50; i++) { c.fillStyle = 'rgba(255,255,255,' + (.3 + rnd() * .6).toFixed(2) + ')'; c.beginPath(); c.arc(rnd() * 360, rnd() * 420, .6 + rnd() * 1.8, 0, Math.PI * 2); c.fill(); }
    } else if (k === 'nouvelan') {
      g.addColorStop(0, '#2a2414'); g.addColorStop(.5, '#121015'); g.addColorStop(1, '#050507'); c.fillStyle = g; c.fillRect(0, 0, 360, 510);
      [[120, 60, .18], [220, 30, .22], [300, 50, .14]].forEach(function (b) {
        const lg = c.createLinearGradient(0, 0, 0, 460); lg.addColorStop(0, 'rgba(255,220,130,' + b[2] + ')'); lg.addColorStop(1, 'rgba(255,220,130,0)');
        c.fillStyle = lg; c.beginPath(); c.moveTo(b[0], 0); c.lineTo(b[0] + b[1], 0); c.lineTo(b[0] + b[1] - 260, 460); c.lineTo(b[0] - 260, 460); c.closePath(); c.fill();
      });
      const cols = ['#f5d77a', '#fff3c4', '#c9a2ff', '#ff8fb1', '#8fd0ff'];
      for (let i = 0; i < 70; i++) { c.save(); c.translate(rnd() * 360, rnd() * 400); c.rotate(rnd() * 6.28); c.fillStyle = cols[i % cols.length]; c.globalAlpha = .35 + rnd() * .6; c.fillRect(-3, -1.5, 6 + rnd() * 5, 3); c.restore(); }
      const sp = function (x, y, r) { c.fillStyle = '#fff3c4'; c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill(); };
      sp(270, 80, 20); sp(310, 130, 10); sp(225, 120, 7);
    } else if (k === 'marbre') {
      g.addColorStop(0, '#fbfbf9'); g.addColorStop(.5, '#ecebe7'); g.addColorStop(1, '#d9d7d1'); c.fillStyle = g; c.fillRect(0, 0, 360, 510);
      for (let i = 0; i < 46; i++) { const x = rnd() * 360, y = rnd() * 510, r = 30 + rnd() * 80, m = c.createRadialGradient(x, y, 0, x, y, r); m.addColorStop(0, 'rgba(150,150,145,' + (.04 + rnd() * .08).toFixed(3) + ')'); m.addColorStop(1, 'rgba(150,150,145,0)'); c.fillStyle = m; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
      c.lineCap = 'round';
      for (let i = 0; i < 10; i++) { let x = rnd() * 360, y = rnd() * 510; c.strokeStyle = 'rgba(120,120,115,' + (.12 + rnd() * .15).toFixed(2) + ')'; c.lineWidth = .6 + rnd(); c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 8; j++) { x += (rnd() - .5) * 60; y += rnd() * 40; c.lineTo(x, y); } c.stroke(); }
      const vein = function (x, y, n, w) { c.beginPath(); c.moveTo(x, y); const pts = [[x, y]]; for (let j = 0; j < n; j++) { x += (rnd() - .5) * 46; y += 8 + rnd() * 26; pts.push([x, y]); c.lineTo(x, y); } c.strokeStyle = '#c79a35'; c.lineWidth = w; c.stroke(); c.strokeStyle = 'rgba(255,240,190,.9)'; c.lineWidth = w * .35; c.stroke(); return pts; };
      for (let i = 0; i < 7; i++) { const pts = vein(rnd() * 360, 250 + rnd() * 80, 6 + (rnd() * 5 | 0), 1.2 + rnd() * 1.2); for (let k2 = 1; k2 < pts.length; k2 += 2) if (rnd() < .6) vein(pts[k2][0], pts[k2][1], 2 + (rnd() * 3 | 0), .7 + rnd() * .6); }
      const blade = function (x0, y0, x1, y1, w) {
        const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L * w / 2, ny = dx / L * w / 2;
        const bg = c.createLinearGradient(x0 + nx, y0 + ny, x0 - nx, y0 - ny);
        [['#8a6a1e', 0], ['#f6dd8c', .18], ['#c9982f', .4], ['#fff3c4', .55], ['#b8862a', .75], ['#7a5a16', 1]].forEach(function (st) { bg.addColorStop(st[1], st[0]); });
        c.fillStyle = bg; c.beginPath(); c.moveTo(x0 + nx, y0 + ny); c.lineTo(x1 + nx * .4, y1 + ny * .4); c.lineTo(x1 - nx * .4, y1 - ny * .4); c.lineTo(x0 - nx, y0 - ny); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(90,66,16,.55)'; c.lineWidth = 1; c.stroke();
        for (let i = 0; i < 70; i++) { const t = rnd(), o = (rnd() - .5) * w * 2.2; c.fillStyle = rnd() < .5 ? 'rgba(212,167,58,.9)' : 'rgba(255,236,170,.9)'; c.beginPath(); c.arc(x0 + dx * t + nx * o / (w / 2), y0 + dy * t + ny * o / (w / 2), .5 + rnd() * 1.8, 0, Math.PI * 2); c.fill(); }
      };
      blade(-30, 300, 390, 70, 52); blade(-30, 352, 390, 170, 20);
      c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-30, 288); c.lineTo(390, 62); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.6;
      [[52, 96], [86, 78], [66, 130], [120, 104]].forEach(function (pt) { c.beginPath(); c.moveTo(pt[0] - 5, pt[1]); c.lineTo(pt[0] + 5, pt[1]); c.moveTo(pt[0], pt[1] - 5); c.lineTo(pt[0], pt[1] + 5); c.stroke(); });
    }
    if (k === 'halloween' || k === 'nouvelan') {
      const v = c.createLinearGradient(0, 330, 0, 510); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); c.fillStyle = v; c.fillRect(0, 330, 360, 180);
    }
  }
  function iceFrame(c) {
    const fg = c.createLinearGradient(0, 0, 360, 510);
    fg.addColorStop(0, '#ffffff'); fg.addColorStop(.3, '#aeb8c2'); fg.addColorStop(.5, '#eef3f7'); fg.addColorStop(.75, '#8e99a4'); fg.addColorStop(1, '#f4f7fa');
    const spikes = [];
    for (let y = 78; y <= 392; y += 52) { spikes.push([[0, y], [-7, y + 9], [0, y + 19]]); spikes.push([[360, y + 14], [367, y + 23], [360, y + 33]]); }
    for (let x = 74; x <= 270; x += 64) spikes.push([[x, 10], [x + 9, 1], [x + 20, 9]]);
    spikes.push([[36, 20], [30, 4], [50, 12]], [[324, 20], [330, 4], [310, 12]], [[20, 40], [4, 36], [16, 52]], [[340, 40], [356, 36], [344, 52]]);
    spikes.push([[150, 478], [160, 492], [168, 480]], [[210, 480], [200, 492], [192, 478]]);
    spikes.forEach(function (pts) {
      c.beginPath(); pts.forEach(function (p, i) { i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.closePath();
      c.fillStyle = fg; c.fill(); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = .8; c.stroke();
    });
    cardPath(c); c.lineWidth = 5.5; c.strokeStyle = fg; c.stroke();
    cardPath(c); c.lineWidth = 1.2; c.strokeStyle = 'rgba(60,70,80,.6)'; c.stroke();
  }
  function totyFrame(c) {
    const fg = c.createLinearGradient(0, 0, 360, 510);
    [['#fff3c4', 0], ['#d4a73a', .3], ['#8a6a1e', .5], ['#f6dd8c', .7], ['#b8862a', 1]].forEach(function (st) { fg.addColorStop(st[1], st[0]); });
    cardPath(c); c.lineWidth = 10; c.strokeStyle = '#5c4410'; c.stroke();
    cardPath(c); c.lineWidth = 7; c.strokeStyle = fg; c.stroke();
    c.save(); c.translate(180, 258); c.scale(.94, .952); c.translate(-180, -258); cardPath(c); c.restore();
    c.lineWidth = 1.8; c.strokeStyle = 'rgba(184,134,42,.9)'; c.stroke();
    const curl = function (x, y, r, a0, a1, ccw) {
      c.beginPath(); c.arc(x, y, r, a0, a1, ccw); c.lineCap = 'round'; c.lineWidth = 9; c.strokeStyle = '#5c4410'; c.stroke(); c.lineWidth = 6; c.strokeStyle = fg; c.stroke();
      const ex = x + Math.cos(a1) * r, ey = y + Math.sin(a1) * r;
      c.beginPath(); c.arc(ex, ey, 5.5, 0, Math.PI * 2); c.fillStyle = fg; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#5c4410'; c.stroke();
    };
    curl(26, 64, 16, -.2, Math.PI * 1.35, false); curl(334, 64, 16, Math.PI + .2, -Math.PI * .35, true);
    curl(14, 424, 14, -Math.PI * .4, Math.PI * .9, false); curl(346, 424, 14, Math.PI * 1.4, Math.PI * .1, true);
    const leaf = function (x, y, dir) { c.beginPath(); c.moveTo(x, y - 26); c.quadraticCurveTo(x + dir * 16, y, x, y + 26); c.quadraticCurveTo(x + dir * 5, y, x, y - 26); c.fillStyle = fg; c.fill(); c.lineWidth = 1.4; c.strokeStyle = '#5c4410'; c.stroke(); };
    leaf(8, 236, -1); leaf(352, 236, 1);
    c.beginPath(); c.arc(180, 34, 13, 0, Math.PI * 2); c.fillStyle = fg; c.fill(); c.lineWidth = 2; c.strokeStyle = '#5c4410'; c.stroke();
    c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 3.4 : 7.5; i ? c.lineTo(180 + Math.cos(a) * rr, 34 + Math.sin(a) * rr) : c.moveTo(180 + Math.cos(a) * rr, 34 + Math.sin(a) * rr); } c.closePath(); c.fillStyle = '#5c4410'; c.fill();
  }
  function seasonFrame(c, k) {
    if (k === 'noel') { iceFrame(c); return; }
    const fg = c.createLinearGradient(0, 0, 360, 510);
    const st = { halloween: ['#ffcf8a', '#ff8a1f', '#a8440a', '#ffb35c', '#c95a0c'], nouvelan: ['#fff3c4', '#e9c76a', '#b8862a', '#f7df95', '#c99a2e'], hof: ['#fff3c4', '#e9c76a', '#b8862a', '#f6dd8c', '#8a6a1e'] }[k];
    if (!st) { cardPath(c); c.lineWidth = 2; c.strokeStyle = 'rgba(150,110,36,.85)'; c.stroke(); return; }
    st.forEach(function (col, i) { fg.addColorStop(i / (st.length - 1), col); });
    cardPath(c); c.lineWidth = k === 'hof' ? 7 : 9; c.strokeStyle = fg; c.stroke();
    c.save(); c.translate(180, 258); c.scale(.94, .952); c.translate(-180, -258); cardPath(c); c.restore();
    c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,236,170,.7)'; c.stroke();
  }
  function silhouette(c, T) {
    c.save(); c.fillStyle = T.q;
    c.beginPath(); c.arc(205, 140, 58, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(95, 372); c.bezierCurveTo(100, 268, 150, 214, 205, 214); c.bezierCurveTo(260, 214, 310, 268, 315, 372); c.closePath(); c.fill();
    c.restore();
  }
  function drawPhoto(c, p, s, T) {
    const im = p.photoImg;
    if (!im) { silhouette(c, T); return; }
    const x = PHOTO.x, y = PHOTO.y, w = PHOTO.w, h = PHOTO.h;
    const oc = document.createElement('canvas');
    oc.width = Math.max(1, Math.ceil(w * s)); oc.height = Math.max(1, Math.ceil(h * s));
    const o = oc.getContext('2d'); o.scale(s, s);
    const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
    const cad = p.cadre || {};
    const zoom = +cad.zoom || 1, ox = +cad.ox || 0, oy = +cad.oy || 0;
    const sc = Math.max(w / iw, h / ih) * zoom;
    const dw = iw * sc, dh = ih * sc;
    o.imageSmoothingQuality = 'high';
    o.drawImage(im, (w - dw) / 2 + ox, (h - dh) / 2 + oy, dw, dh);
    o.globalCompositeOperation = 'destination-in';
    const v = o.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, 'rgba(0,0,0,.2)'); v.addColorStop(.1, 'rgba(0,0,0,1)');
    v.addColorStop(.72, 'rgba(0,0,0,1)'); v.addColorStop(1, 'rgba(0,0,0,0)');
    o.fillStyle = v; o.fillRect(0, 0, w, h);
    const hz = o.createLinearGradient(0, 0, w, 0);
    hz.addColorStop(0, 'rgba(0,0,0,0)'); hz.addColorStop(.17, 'rgba(0,0,0,1)');
    hz.addColorStop(.83, 'rgba(0,0,0,1)'); hz.addColorStop(1, 'rgba(0,0,0,0)');
    o.fillStyle = hz; o.fillRect(0, 0, w, h);
    c.drawImage(oc, x, y, w, h);
  }

  /* réduction d'image de bonne qualité (par moitiés successives), gardée en mémoire par taille */
  const HQ = new Map();
  function hq(img, px) {
    px = Math.max(8, Math.round(px));
    const k = (img.src || '').length + ':' + (img.src || '').slice(-32) + ':' + px;
    let out = HQ.get(k); if (out) return out;
    let src = img, w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    const ratio = h / w;
    while (w / 2 >= px) {
      const t = document.createElement('canvas'); t.width = Math.round(w / 2); t.height = Math.round(w / 2 * ratio);
      const x = t.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, t.width, t.height);
      src = t; w = t.width;
    }
    out = document.createElement('canvas'); out.width = px; out.height = Math.round(px * ratio);
    const o = out.getContext('2d'); o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high'; o.drawImage(src, 0, 0, out.width, out.height);
    HQ.set(k, out); if (HQ.size > 40) HQ.delete(HQ.keys().next().value);
    return out;
  }
  /* p = { nom, numero, poste, fond:'or'|'forme'|'hof'|'marbre', season:'halloween'|'noel'|'nouvelan'|'', noSeason, photoImg, cadre:{zoom,ox,oy}, logoImg, stats:[[libellé, valeur],…] } */
  function drawCard(canvas, p, s) {
    const fond = THEMES[p.fond] ? p.fond : 'or';
    const sk = (!p.noSeason && fond === 'or' && p.season && SEASON_T[p.season]) ? p.season : '';
    const T = sk ? SEASON_T[sk] : THEMES[fond];
    canvas.width = Math.round(W * s); canvas.height = Math.round(H * s);
    const c = canvas.getContext('2d');
    c.setTransform(s, 0, 0, s, 0, 0); c.clearRect(0, 0, W, H); c.translate(OX, OY);

    c.save(); cardPath(c);
    c.shadowColor = 'rgba(8,14,40,.38)'; c.shadowBlur = 16; c.shadowOffsetY = 6;
    c.fillStyle = T.shadow; c.fill(); c.restore();

    c.save(); cardPath(c); c.clip();
    if (sk) paintSpecial(c, sk);
    else if (fond === 'forme') paintForme(c);
    else if (fond === 'hof') paintHof(c);
    else if (fond === 'marbre') paintSpecial(c, 'marbre');
    else paintGold(c);
    drawPhoto(c, p, s, T);
    c.strokeStyle = T.sep; c.lineWidth = 1;
    c.beginPath(); c.moveTo(60, 383); c.lineTo(300, 383); c.stroke();
    c.restore();

    c.save(); c.translate(180, 258); c.scale(.955, .965); c.translate(-180, -258); cardPath(c); c.restore();
    if (sk) {
      seasonFrame(c, sk);
    } else if (fond === 'forme') {
      c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,255,255,.35)'; c.stroke();
      iceFrame(c);
    } else if (fond === 'hof') {
      seasonFrame(c, 'hof');
    } else if (fond === 'marbre') {
      totyFrame(c);
    } else {
      c.lineWidth = 1.5; c.strokeStyle = 'rgba(122,88,22,.55)'; c.stroke();
      cardPath(c); c.lineWidth = 2; c.strokeStyle = 'rgba(150,110,36,.85)'; c.stroke();
    }

    /* colonne de gauche : numéro, poste, logo du club */
    c.fillStyle = T.ink; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    const num = String(p.numero == null ? '' : p.numero);
    c.font = '800 ' + (num.length > 2 ? 64 : 84) + 'px ' + FONT; c.fillText(num, 74, 116);
    c.font = '700 28px ' + FONT; c.fillText(String(p.poste || '').toUpperCase(), 74, 150);
    if (p.logoImg) {
      try { c.drawImage(hq(p.logoImg, 54 * s), 47, 164, 54, 54); } catch (e) {}
    }

    const name = (p.nom || '').trim() || 'Joueur';
    let size = 40; c.textAlign = 'center'; c.font = '700 ' + size + 'px ' + FONT;
    while (c.measureText(name).width > 290 && size > 16) { size--; c.font = '700 ' + size + 'px ' + FONT; }
    c.fillStyle = T.name; c.fillText(name, 180, 371);

    const row = p.stats || [];
    if (row.length) {
      const cw = 270 / row.length;
      row.forEach(function (it, i) {
        const cx = 45 + cw * (i + .5);
        c.font = '600 19px ' + FONT; c.fillStyle = T.lab; c.fillText(String(it[0]), cx, 408);
        c.font = '800 33px ' + FONT; c.fillStyle = T.val; c.fillText(String(it[1]), cx, 442);
      });
    }
  }

  window.PFT_CARDS = { drawCard: drawCard, W: W, H: H, PHOTO: PHOTO, OX: OX, OY: OY, THEMES: THEMES };
})();
