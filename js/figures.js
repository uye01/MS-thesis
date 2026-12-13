/* Concept figures drawn as SVG into .fig[data-fig]. They are illustrations, not results.
   The noise density is the mixture used in the experiments (preprint, Appendix):
   four equal-weight Gaussians (mean, s.d.) = (-9, 2), (-0.3, 4), (2.7, 0.6), (8.5, 1.0),
   shown here in units of the mixture's own standard deviation. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var NAVY = '#214782', ORANGE = '#d9822b', MUTED = '#7c8496', FAINT = '#c9ced8', INK2 = '#3a4252';

  function el(tag, attrs, parent, txt) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (txt !== undefined) e.textContent = txt;
    if (parent) parent.appendChild(e);
    return e;
  }
  function svgIn(host) {
    host.classList.add('fig');
    var W = host.offsetWidth, H = host.offsetHeight;
    return { svg: el('svg', { viewBox: '0 0 ' + W + ' ' + H }, host), W: W, H: H };
  }
  function path(fn, x0, x1, n, sx, sy) {
    var d = '';
    for (var i = 0; i <= n; i++) {
      var x = x0 + (x1 - x0) * i / n;
      d += (i ? 'L' : 'M') + sx(x).toFixed(1) + ',' + sy(fn(x)).toFixed(1);
    }
    return d;
  }

  /* ---- noise mixture ---- */
  var RAW = [[-9, 2], [-0.3, 4], [2.7, 0.6], [8.5, 1.0]];
  var mu = RAW.reduce(function (a, c) { return a + c[0]; }, 0) / 4;
  var SD = Math.sqrt(RAW.reduce(function (a, c) { return a + c[1] * c[1] + c[0] * c[0]; }, 0) / 4 - mu * mu);
  var COMP = RAW.map(function (c) { return [c[0] / SD, c[1] / SD]; });
  function pdf(r) {
    var s = 0;
    COMP.forEach(function (c) { var z = (r - c[0]) / c[1]; s += 0.25 * Math.exp(-0.5 * z * z) / (c[1] * 2.5066283); });
    return s;
  }
  /* Outliers in the concept figures (slides: Reliability의 판단 기준, Step 1, Step 2): an offset c ~ U(CLO, CHI) noise s.d.
     The experiments use c ~ U(3, 10); the user asked for outliers only a little beyond the noise in the
     concept figures, so that the problem does not look trivially easy. */
  window.NoiseMixture = { pdf: pdf, comps: COMP, sd: SD, clo: 2, chi: 4, marks: { A: COMP[3][0], B: 0.85, C: 2.4 } };

  var FIG = {};

  /* ---- loss shapes of prior work (slide: 선행 연구 및 한계); 'gauss' is B-PINN's assumed Gaussian likelihood ---- */
  FIG.loss = function (host) {
    var o = svgIn(host), W = o.W, H = o.H, svg = o.svg;
    var kind = host.dataset.kind;
    var fn, x0 = -2.2, x1 = 2.2;
    if (kind === 'mse' || kind === 'gauss') fn = function (r) { return r * r; };
    else if (kind === 'l1') fn = function (r) { return Math.abs(r); };
    else if (kind === 'q') fn = function (r) { return Math.log(1 + 30 * r * r); };
    else { fn = function (r) { return -Math.log(pdf(r) + 1e-9); }; x0 = -2.25; x1 = 1.95; }
    var lo = Infinity, hi = -Infinity;
    for (var i = 0; i <= 200; i++) { var v = fn(x0 + (x1 - x0) * i / 200); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    if (kind === 'ebm') hi = lo + (hi - lo) * 0.62;
    var sx = function (x) { return 20 + (W - 40) * (x - x0) / (x1 - x0); };
    var sy = function (y) { return H - 14 - (H - 34) * (Math.min(y, hi * 1.2) - lo) / (hi - lo); };
    el('line', { x1: sx(0), x2: sx(0), y1: 10, y2: H - 14, stroke: FAINT, 'stroke-width': 2 }, svg);
    el('line', { x1: 8, x2: W - 8, y1: H - 12, y2: H - 12, stroke: MUTED, 'stroke-width': 2 }, svg);
    var clip = 'c' + Math.random().toString(36).slice(2);
    var cp = el('clipPath', { id: clip }, svg);
    el('rect', { x: 0, y: 0, width: W, height: H - 13 }, cp);
    el('path', { d: path(fn, x0, x1, 300, sx, sy), fill: 'none', stroke: host.dataset.color || NAVY, 'stroke-width': 5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', pathLength: 1, 'class': 'draw', 'clip-path': 'url(#' + clip + ')' }, svg);
  };

  /* ---- density with three residuals A, B, C (slide: Key observation) ---- */
  FIG.keyobs = function (host) {
    var o = svgIn(host), W = o.W, H = o.H, svg = o.svg;
    var x0 = -3.2, x1 = 3.4, m = { l: 86, r: 20, t: 38, b: 104 };
    var ymax = pdf(COMP[2][0]) * 1.08;
    var sx = function (x) { return m.l + (W - m.l - m.r) * (x - x0) / (x1 - x0); };
    var sy = function (y) { return H - m.b - (H - m.t - m.b) * y / ymax; };
    el('line', { x1: sx(0), x2: sx(0), y1: m.t, y2: H - m.b, stroke: FAINT, 'stroke-width': 1.5, 'stroke-dasharray': '4 5' }, svg);
    var d = path(pdf, x0, x1, 500, sx, sy);
    el('path', { d: d + 'L' + sx(x1) + ',' + sy(0) + 'L' + sx(x0) + ',' + sy(0) + 'Z', fill: NAVY, 'fill-opacity': 0.14, 'class': 'fadein' }, svg);
    el('path', { d: d, fill: 'none', stroke: NAVY, 'stroke-width': 3.5, 'stroke-linejoin': 'round', pathLength: 1, 'class': 'draw' }, svg);
    el('line', { x1: sx(x0), x2: sx(x1), y1: sy(0), y2: sy(0), stroke: MUTED, 'stroke-width': 2 }, svg);
    for (var t = -3; t <= 3; t++) {
      el('line', { x1: sx(t), x2: sx(t), y1: sy(0), y2: sy(0) + 8, stroke: MUTED, 'stroke-width': 1.5 }, svg);
      el('text', { x: sx(t), y: sy(0) + 42, 'text-anchor': 'middle', 'font-size': 28, fill: MUTED }, svg, String(t).replace('-', '−'));
    }
    window.svgTex(svg, { x: (sx(x0) + sx(x1)) / 2, y: H - 10, anchor: 'middle', size: 31, fill: MUTED }, 'residual $r$');
    window.svgTex(svg, { x: 30, y: (m.t + H - m.b) / 2, anchor: 'middle', size: 31, fill: MUTED, rotate: -90, w: 400 }, 'density $p(r)$');

    var pts = [
      { k: 'A', x: COMP[3][0], c: NAVY, dy: -28 },
      { k: 'B', x: 0.85, c: ORANGE, dy: -28 },
      { k: 'C', x: 2.4, c: MUTED, dy: -28 }     /* an outlier only a little beyond the noise (user's request) */
    ];
    var g = el('g', { 'class': 'fadein' }, svg);
    pts.forEach(function (p) {
      var px = sx(p.x), py = sy(pdf(p.x));
      if (p.k === 'A') el('line', { x1: px, x2: px, y1: py, y2: sy(0), stroke: p.c, 'stroke-width': 2.5, 'stroke-dasharray': '7 6' }, g);
      el('circle', { cx: px, cy: py, r: 10, fill: p.c, stroke: '#fff', 'stroke-width': 2.5 }, g);
      el('text', { x: px, y: py + p.dy, 'text-anchor': 'middle', 'font-size': 44, fill: p.c }, g, p.k);
    });
  };

  /* ---- small noise density (slide: Experimental setup) ---- */
  FIG.noise = function (host) {
    var o = svgIn(host), W = o.W, H = o.H, svg = o.svg;
    var x0 = -2.6, x1 = 2.2, ymax = pdf(COMP[2][0]) * 1.08;
    var sx = function (x) { return 8 + (W - 16) * (x - x0) / (x1 - x0); };
    var sy = function (y) { return H - 42 - (H - 52) * y / ymax; };
    var d = path(pdf, x0, x1, 300, sx, sy);
    el('path', { d: d + 'L' + sx(x1) + ',' + sy(0) + 'L' + sx(x0) + ',' + sy(0) + 'Z', fill: NAVY, opacity: 0.14 }, svg);
    el('path', { d: d, fill: 'none', stroke: NAVY, 'stroke-width': 3, 'stroke-linejoin': 'round', pathLength: 1, 'class': 'draw' }, svg);
    el('line', { x1: sx(x0), x2: sx(x1), y1: sy(0), y2: sy(0), stroke: MUTED, 'stroke-width': 1.5 }, svg);
    el('text', { x: sx(0), y: H - 6, 'text-anchor': 'middle', 'font-size': 28, fill: MUTED }, svg, '0');
  };

  /* ---- per-measurement cost min{r^2, lambda_rej} (slide: Rejection cost) ---- */
  FIG.prop1 = function (host) {
    var o = svgIn(host), W = o.W, H = o.H, svg = o.svg;
    var m = { l: 116, r: 20, t: 16, b: 96 }, lam = 0.5, xmax = 1.5, ymax = 1.25;
    var sx = function (x) { return m.l + (W - m.l - m.r) * x / xmax; };
    var sy = function (y) { return H - m.b - (H - m.t - m.b) * y / ymax; };
    var g = el('g', { 'class': 'fadein' }, svg);
    el('path', { d: 'M' + sx(0) + ',' + sy(0) + 'L' + sx(lam) + ',' + sy(lam) + 'V' + sy(0) + 'Z', fill: NAVY, opacity: 0.13 }, g);
    el('rect', { x: sx(lam), y: sy(lam), width: sx(xmax) - sx(lam), height: sy(0) - sy(lam), fill: ORANGE, opacity: 0.18 }, g);
    window.svgTex(g, { x: sx(lam) - 12, y: sy(0) - 14, anchor: 'end', size: 29, fill: NAVY, w: 300 }, '$g \\ge 0.5$');
    window.svgTex(g, { x: (sx(lam) + sx(xmax)) / 2, y: sy(lam / 2) + 10, anchor: 'middle', size: 33, fill: '#b5661a', w: 400 }, '$g \\le 0.5$');
    el('line', { x1: sx(0), x2: sx(0), y1: m.t, y2: sy(0), stroke: MUTED, 'stroke-width': 2 }, svg);
    el('line', { x1: sx(0), x2: sx(xmax), y1: sy(0), y2: sy(0), stroke: MUTED, 'stroke-width': 2 }, svg);
    el('line', { x1: sx(lam), x2: sx(1.22), y1: sy(lam), y2: sy(1.22), stroke: FAINT, 'stroke-width': 2.5, 'stroke-dasharray': '10 8' }, svg);
    el('line', { x1: sx(0), x2: sx(lam), y1: sy(lam), y2: sy(lam), stroke: FAINT, 'stroke-width': 2, 'stroke-dasharray': '10 8' }, svg);
    el('line', { x1: sx(lam), x2: sx(lam), y1: sy(lam), y2: sy(0), stroke: FAINT, 'stroke-width': 2, 'stroke-dasharray': '3 5' }, svg);
    el('path', { d: 'M' + sx(0) + ',' + sy(0) + 'L' + sx(lam) + ',' + sy(lam) + 'L' + sx(xmax) + ',' + sy(lam), fill: 'none', stroke: NAVY, 'stroke-width': 4.5, 'stroke-linejoin': 'round', pathLength: 1, 'class': 'draw' }, svg);
    function lamLabel(x, y, anchor) {
      window.svgTex(svg, { x: x, y: y, anchor: anchor, size: 31, fill: MUTED, w: 200 }, '$\\lambda_{\\mathrm{rej}}$');
    }
    lamLabel(sx(0) - 14, sy(lam) + 8, 'end');
    lamLabel(sx(lam), sy(0) + 42, 'middle');
    el('text', { x: sx(0), y: sy(0) + 42, 'text-anchor': 'middle', 'font-size': 30, fill: MUTED }, svg, '0');
    window.svgTex(svg, { x: sx(1.12), y: sy(1.2), anchor: 'end', size: 31, fill: MUTED, w: 200 }, '$r^2$');
    window.svgTex(svg, { x: (sx(0) + sx(xmax)) / 2 + 40, y: H - 10, anchor: 'middle', size: 31, fill: MUTED }, 'squared residual $r^2$');
    el('text', { x: 32, y: (m.t + sy(0)) / 2, 'text-anchor': 'middle', 'font-size': 31, fill: MUTED, transform: 'rotate(-90 32 ' + (m.t + sy(0)) / 2 + ')' }, svg, '측정값 하나의 비용');
  };

  window.renderFigures = function () {
    document.querySelectorAll('[data-fig]').forEach(function (host) {
      var f = FIG[host.dataset.fig];
      if (f) f(host);
    });
  };

  /* ---- math: <span class="tex">...</span>, add class "d" for display style ---- */
  window.renderMath = function () {
    if (!window.katex) return;
    document.querySelectorAll('.tex').forEach(function (e) {
      try {
        window.katex.render(e.textContent, e, { displayMode: e.classList.contains('d'), throwOnError: false });
      } catch (err) { /* leave the source text */ }
    });
  };
})();
