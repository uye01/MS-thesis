/* Coefficient slide: the u component of 2D viscous Burgers drawn as a height surface, one panel per
   viscosity, all from the same initial condition and all on the same clock.

   The fields are simulated (js/coef-data.js, made by tools/make_coef_data.py): periodic box [0, 4]^2,
   Gaussian-random-field initial velocity, pseudo-spectral solver. They illustrate the effect of the
   coefficient and are not results from the paper (the paper's Burgers benchmark uses nu = 0.01).

   Rendering is the same painter's-algorithm projector on a 2D canvas as js/hero3d.js (no WebGL).
   It loops by itself like the GIFs; drag a panel to rotate all of them. ?print=N&at=0.5 shows t = 0.5 T. */
(function () {
  'use strict';

  /* jet, as in the deck's other field pictures */
  function jet(t) {
    t = Math.max(0, Math.min(1, t));
    var r = Math.max(0, Math.min(1, 1.5 - Math.abs(4 * t - 3)));
    var g = Math.max(0, Math.min(1, 1.5 - Math.abs(4 * t - 2)));
    var b = Math.max(0, Math.min(1, 1.5 - Math.abs(4 * t - 1)));
    return 'rgb(' + Math.round(255 * r) + ',' + Math.round(255 * g) + ',' + Math.round(255 * b) + ')';
  }
  var LUT = [];
  for (var li = 0; li < 256; li++) LUT.push(jet(li / 255));
  function shade(v) { return LUT[Math.max(0, Math.min(255, Math.round((v + 1) * 127.5)))]; }
  /* fills a polygon grown a little about its centre, so neighbours overlap and no seams show (cheaper than a stroke) */
  function poly(ctx, P, col, a, b, c, d) {
    var n = d === undefined ? 3 : 4;
    var cx = (P[3 * a] + P[3 * b] + P[3 * c] + (n === 4 ? P[3 * d] : 0)) / n, cy = (P[3 * a + 1] + P[3 * b + 1] + P[3 * c + 1] + (n === 4 ? P[3 * d + 1] : 0)) / n;
    var k = 1 + 1.6 / (Math.abs(P[3 * a] - cx) + Math.abs(P[3 * a + 1] - cy) + Math.abs(P[3 * c] - cx) + Math.abs(P[3 * c + 1] - cy) + 1);
    ctx.beginPath();
    ctx.moveTo(cx + (P[3 * a] - cx) * k, cy + (P[3 * a + 1] - cy) * k);
    ctx.lineTo(cx + (P[3 * b] - cx) * k, cy + (P[3 * b + 1] - cy) * k);
    ctx.lineTo(cx + (P[3 * c] - cx) * k, cy + (P[3 * c + 1] - cy) * k);
    if (n === 4) ctx.lineTo(cx + (P[3 * d] - cx) * k, cy + (P[3 * d + 1] - cy) * k);
    ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
  }
  function decode(b64) {
    var s = atob(b64), a = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  }

  function tri(ctx, P, V, a, b, c) { poly(ctx, P, shade((V[a] + V[b] + V[c]) / 3), a, b, c); }

  window.initCoef = function () {
    var hosts = document.querySelectorAll('[data-coef]'), D = window.COEF_DATA;
    if (!hosts.length || !D) return;
    var n = D.n, N = n - 1, NF = D.frames, G = Math.round(N / 8), AMP = 0.62, DPR = 1.5;
    var cam = { yaw: -0.62, pitch: 0.80, dist: 6.2 };
    var qs = new URLSearchParams(location.search), AT = qs.has('at') ? parseFloat(qs.get('at')) : null;

    var panels = Array.prototype.map.call(hosts, function (host) {
      var W = host.offsetWidth * DPR, H = host.offsetHeight * DPR;
      var cv = document.createElement('canvas');
      cv.width = W; cv.height = H; cv.style.cssText = 'width:100%;height:100%;display:block;cursor:grab';
      host.appendChild(cv);
      var order = [];
      for (var q = 0; q < N * N; q++) order.push(q);
      return { cv: cv, ctx: cv.getContext('2d'), W: W, H: H, data: decode(D.u[+host.dataset.coef]),
               P: new Float32Array(n * n * 3), V: new Float32Array(n * n), order: order, yaw: null };
    });

    function draw(p, f) {
      /* f: fractional frame index */
      var i0 = Math.min(NF - 2, Math.floor(f)), w = f - i0, o0 = i0 * n * n, o1 = o0 + n * n;
      var c = Math.cos(cam.yaw), s = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
      var zoom = 0.315 * Math.min(p.W, p.H * 1.25) * cam.dist, cx = p.W / 2, cy = p.H * 0.48;
      var P = p.P, V = p.V, i, j, k;
      for (i = 0; i < n; i++) for (j = 0; j < n; j++) {
        k = i * n + j;
        var v = ((p.data[o0 + k] * (1 - w) + p.data[o1 + k] * w) / 255) * 2 - 1;
        var x = -1 + 2 * i / N, y = -1 + 2 * j / N, h = AMP * v;
        var xr = x * c - y * s, yr = x * s + y * c, depth = yr * cp - h * sp, up = h * cp + yr * sp, kk = zoom / (cam.dist + depth);
        V[k] = v; P[3 * k] = cx + xr * kk; P[3 * k + 1] = cy - up * kk; P[3 * k + 2] = depth;
      }
      /* a height field seen from above is drawn correctly back to front by ground position alone,
         so the order depends only on the yaw (sorting by projected depth breaks up steep fronts) */
      if (p.yaw !== cam.yaw) {
        p.yaw = cam.yaw;
        p.order.sort(function (a, b) {
          var ai = (a / N) | 0, aj = a % N, bi = (b / N) | 0, bj = b % N;
          return ((bi + 0.5) * s + (bj + 0.5) * c) - ((ai + 0.5) * s + (aj + 0.5) * c);
        });
      }
      var ctx = p.ctx;
      ctx.clearRect(0, 0, p.W, p.H);
      ctx.lineJoin = 'round';
      for (var o = 0; o < p.order.length; o++) {
        var q = p.order[o]; i = (q / N) | 0; j = q % N;
        var a = i * n + j, b = (i + 1) * n + j, d = (i + 1) * n + j + 1, e = i * n + j + 1;
        /* a cell that a steep front crosses diagonally is a twisted quad and would draw as a saw tooth:
           split it into two triangles along the diagonal whose ends are closer in height */
        if (Math.abs(V[a] + V[d] - V[b] - V[e]) > 0.03) {
          if (Math.abs(V[a] - V[d]) < Math.abs(V[b] - V[e])) { tri(ctx, P, V, a, b, d); tri(ctx, P, V, a, d, e); }
          else { tri(ctx, P, V, a, b, e); tri(ctx, P, V, b, d, e); }
        } else {
          poly(ctx, P, shade((V[a] + V[b] + V[d] + V[e]) / 4), a, b, d, e);
        }
        ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1 * DPR;
        if (j % G === 0) { ctx.beginPath(); ctx.moveTo(P[3 * a], P[3 * a + 1]); ctx.lineTo(P[3 * b], P[3 * b + 1]); ctx.stroke(); }
        if (i % G === 0) { ctx.beginPath(); ctx.moveTo(P[3 * a], P[3 * a + 1]); ctx.lineTo(P[3 * e], P[3 * e + 1]); ctx.stroke(); }
        if (j === N - 1) { ctx.beginPath(); ctx.moveTo(P[3 * e], P[3 * e + 1]); ctx.lineTo(P[3 * d], P[3 * d + 1]); ctx.stroke(); }
        if (i === N - 1) { ctx.beginPath(); ctx.moveTo(P[3 * b], P[3 * b + 1]); ctx.lineTo(P[3 * d], P[3 * d + 1]); ctx.stroke(); }
      }
    }

    var slide = hosts[0].closest('.slide'), wrap = hosts[0].closest('.slide-wrap');
    var clock = slide.querySelector('[data-coef-clock]'), bar = slide.querySelector('[data-coef-bar]');
    var PLAY = 9000, REST = 1400;                            /* ms for one pass, then a pause on the last frame */
    function show(frac) {
      for (var i = 0; i < panels.length; i++) draw(panels[i], frac * (NF - 1));
      if (clock) clock.textContent = (frac * D.T).toFixed(2);
      if (bar) bar.style.width = (frac * 100) + '%';
    }

    /* drag to rotate every panel together */
    var dragging = false, lastX = 0, frac = 0;
    panels.forEach(function (p) {
      p.cv.addEventListener('pointerdown', function (e) { dragging = true; lastX = e.clientX; p.cv.setPointerCapture(e.pointerId); });
      p.cv.addEventListener('pointermove', function (e) { if (dragging) { cam.yaw += (e.clientX - lastX) * 0.008; lastX = e.clientX; if (!running) show(frac); } });
      p.cv.addEventListener('pointerup', function () { dragging = false; });
    });

    var running = false, t0 = 0;
    var lastDraw = 0;
    function frame(now) {
      if (!running) return;
      if (now - lastDraw >= 30) {                           /* about 30 frames a second is enough here */
        lastDraw = now;
        frac = Math.min(1, ((now - t0) % (PLAY + REST)) / PLAY);
        show(frac);
      }
      requestAnimationFrame(frame);
    }
    function start() { if (!running) { running = true; t0 = performance.now(); requestAnimationFrame(frame); } }
    window.__coefShow = show;                               /* for timing checks */
    if (window.Deck && window.Deck.isStatic) { frac = AT !== null ? AT : 0.5; show(frac); return; }
    show(0);
    slide.addEventListener('slide:enter', start);
    slide.addEventListener('slide:leave', function () { running = false; });
    if (wrap.classList.contains('active')) start();
  };
})();
