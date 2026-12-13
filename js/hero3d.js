/* Cover illustration: the Allen–Cahn benchmark field
   u(x, y, t) = sin(pi x) sin(pi y) cos(w t) drawn as a 3D surface with a 15 x 15 sensor grid.
   About 10% of the sensors are shown as outliers. Illustration only — the outlier
   positions and the noise are generated here, not taken from an experiment.

   Rendering is a small painter's-algorithm projector on a 2D canvas, so it needs no WebGL
   and no library. Scene3D below can be reused for other surface / point-cloud figures. */
(function () {
  'use strict';

  var STOPS = [[68, 1, 84], [59, 82, 139], [33, 145, 140], [94, 201, 98], [253, 231, 37]];   /* viridis */
  function viridis(t) {
    t = Math.max(0, Math.min(1, t)) * 4;
    var i = Math.min(3, Math.floor(t)), f = t - i, a = STOPS[i], b = STOPS[i + 1];
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * f) + ',' + Math.round(a[1] + (b[1] - a[1]) * f) + ',' + Math.round(a[2] + (b[2] - a[2]) * f) + ')';
  }

  /* Projects (x, y, h): x, y on the ground plane in [-1, 1], h = height. */
  function Camera(w, h) {
    this.w = w; this.h = h; this.yaw = -0.6; this.pitch = 0.74; this.dist = 6.2; this.zoom = 0.3 * Math.min(w, h * 1.2) * 6.2;
    this.cx = w / 2; this.cy = h * 0.5;
  }
  Camera.prototype.project = function (x, y, h, out) {
    var c = Math.cos(this.yaw), s = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    var xr = x * c - y * s, yr = x * s + y * c;          /* yr > 0 points away from the viewer */
    var depth = yr * cp - h * sp;                        /* larger = farther */
    var up = h * cp + yr * sp;
    var k = this.zoom / (this.dist + depth);
    out[0] = this.cx + xr * k; out[1] = this.cy - up * k; out[2] = depth; out[3] = k;
    return out;
  };

  window.initHero = function () {
    var host = document.querySelector('.hero');
    if (!host) return;
    var DPR = 2, W = host.offsetWidth * DPR, H = host.offsetHeight * DPR;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    host.appendChild(cv);
    var ctx = cv.getContext('2d');
    var cam = new Camera(W, H);

    function u0(x, y) { return Math.sin(Math.PI * x) * Math.sin(Math.PI * y); }
    var AMP = 0.36, N = 36, G = 3;                        /* N cells per side, grid line every G cells */

    /* sensors, with a fixed pseudo-random seed so the picture is the same every time */
    var seed = 11;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var M = 15, sensorsByCell = {};
    for (var ix = 0; ix < M; ix++) for (var iy = 0; iy < M; iy++) {
      var sx = -0.93 + 1.86 * ix / (M - 1), sy = -0.93 + 1.86 * iy / (M - 1);
      var out = rnd() < 0.10;
      var off = out ? (rnd() < 0.3 ? -1 : 1) * (0.45 + 0.6 * rnd()) : (rnd() - 0.5) * 0.06;
      var ci = Math.min(N - 1, Math.floor((sx + 1) / 2 * N)), cj = Math.min(N - 1, Math.floor((sy + 1) / 2 * N));
      var key = ci * N + cj;
      (sensorsByCell[key] = sensorsByCell[key] || []).push({ x: sx, y: sy, off: off, out: out });
    }

    var P = new Float32Array((N + 1) * (N + 1) * 4), V = new Float32Array((N + 1) * (N + 1));
    var order = [], tmp = [0, 0, 0, 0], tmp2 = [0, 0, 0, 0];
    for (var q = 0; q < N * N; q++) order.push(q);

    function drawSensor(s, amp, below) {
      var hs = AMP * amp * u0(s.x, s.y), hp = hs + AMP * s.off;
      if ((s.off < 0) !== below && s.out) return;
      if (!s.out && below) return;
      cam.project(s.x, s.y, hp, tmp);
      if (s.out) {
        cam.project(s.x, s.y, hs, tmp2);
        ctx.strokeStyle = 'rgba(217,130,43,.85)'; ctx.lineWidth = 1.6 * DPR;
        ctx.beginPath(); ctx.moveTo(tmp2[0], tmp2[1]); ctx.lineTo(tmp[0], tmp[1]); ctx.stroke();
      }
      var r = (s.out ? 0.03 : 0.019) * tmp[3];
      ctx.beginPath(); ctx.arc(tmp[0], tmp[1], r, 0, 6.2832);
      ctx.fillStyle = s.out ? '#d9822b' : '#1b3b6d'; ctx.fill();
      ctx.lineWidth = 1 * DPR; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke();
    }

    function render(t) {
      var amp = Math.cos(0.55 * t), i, j, n1 = N + 1;
      for (i = 0; i <= N; i++) for (j = 0; j <= N; j++) {
        var x = -1 + 2 * i / N, y = -1 + 2 * j / N, v = amp * u0(x, y), k = i * n1 + j;
        V[k] = v;
        cam.project(x, y, AMP * v, tmp);
        P[4 * k] = tmp[0]; P[4 * k + 1] = tmp[1]; P[4 * k + 2] = tmp[2];
      }
      order.sort(function (a, b) {
        var ai = (a / N) | 0, aj = a % N, bi = (b / N) | 0, bj = b % N;
        return (P[4 * (bi * n1 + bj) + 2] + P[4 * ((bi + 1) * n1 + bj + 1) + 2]) - (P[4 * (ai * n1 + aj) + 2] + P[4 * ((ai + 1) * n1 + aj + 1) + 2]);
      });
      ctx.clearRect(0, 0, W, H);
      ctx.lineJoin = 'round';
      for (var o = 0; o < order.length; o++) {
        var c = order[o]; i = (c / N) | 0; j = c % N;
        var a = i * n1 + j, b = (i + 1) * n1 + j, d = (i + 1) * n1 + j + 1, e = i * n1 + j + 1;
        var list = sensorsByCell[c];
        if (list) for (var s = 0; s < list.length; s++) drawSensor(list[s], amp, true);
        var col = viridis(((V[a] + V[b] + V[d] + V[e]) / 4 + 1) / 2);
        ctx.beginPath();
        ctx.moveTo(P[4 * a], P[4 * a + 1]); ctx.lineTo(P[4 * b], P[4 * b + 1]); ctx.lineTo(P[4 * d], P[4 * d + 1]); ctx.lineTo(P[4 * e], P[4 * e + 1]);
        ctx.closePath();
        ctx.globalAlpha = 0.93; ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = 1;
        ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.42)'; ctx.lineWidth = 1.1 * DPR;
        if (j % G === 0) { ctx.beginPath(); ctx.moveTo(P[4 * a], P[4 * a + 1]); ctx.lineTo(P[4 * b], P[4 * b + 1]); ctx.stroke(); }
        if (i % G === 0) { ctx.beginPath(); ctx.moveTo(P[4 * a], P[4 * a + 1]); ctx.lineTo(P[4 * e], P[4 * e + 1]); ctx.stroke(); }
        if (j === N - 1) { ctx.beginPath(); ctx.moveTo(P[4 * e], P[4 * e + 1]); ctx.lineTo(P[4 * d], P[4 * d + 1]); ctx.stroke(); }
        if (i === N - 1) { ctx.beginPath(); ctx.moveTo(P[4 * b], P[4 * b + 1]); ctx.lineTo(P[4 * d], P[4 * d + 1]); ctx.stroke(); }
        if (list) for (s = 0; s < list.length; s++) drawSensor(list[s], amp, false);
      }
    }

    /* drag to rotate */
    var dragging = false, lastX = 0, auto = true;
    cv.style.cursor = 'grab';
    cv.addEventListener('pointerdown', function (e) { dragging = true; auto = false; lastX = e.clientX; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', function (e) { if (dragging) { cam.yaw += (e.clientX - lastX) * 0.008; lastX = e.clientX; } });
    cv.addEventListener('pointerup', function () { dragging = false; });

    var slide = host.closest('.slide'), wrap = host.closest('.slide-wrap');
    var t0 = performance.now(), running = false;
    function frame(now) {
      if (!running) return;
      if (auto) cam.yaw += 0.0016;
      render((now - t0) / 1000);
      requestAnimationFrame(frame);
    }
    if (window.Deck && window.Deck.isStatic) { render(0.5); return; }
    render(0.5);
    slide.addEventListener('slide:enter', function () { if (!running) { running = true; requestAnimationFrame(frame); } });
    slide.addEventListener('slide:leave', function () { running = false; });
    if (wrap.classList.contains('active')) { running = true; requestAnimationFrame(frame); }
  };
})();
