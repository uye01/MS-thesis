/* Timeline animations drawn into [data-anim] hosts.
   Each animation is { dur, hold, draw(t) } with t in ms.
   - On slide:enter it plays 0 -> hold by itself (axes, curves and points appear) and waits there.
     With hold = 0 nothing is shown until its step is taken (the faulty-sensor slide).
   - The host carries data-f, so it is one step of the slide (js/deck.js): the "forward" key
     that reaches that step plays hold -> dur. Going back one step returns to the hold frame.
   - An animation with stops = [a, b, ...] has more steps: the host holds one <i class="frag" data-f>
     marker per stop, and each step plays up to the next stop (the Step 1 slide).
   - start: t makes the slide open by playing t -> hold instead of 0 -> hold (the second Step 1 slide,
     which carries on from the last frame of the first).
   - A host inside a .frag is gated by it: nothing is shown until that fragment's step, which
     plays 0 -> hold (the initial state); the host's own step then plays hold -> dur (the PINN slide).
   - The last frame is the resting state: it is what print, static and overview show, and what
     a slide shows when it is entered backwards.
   Click a figure or press R to play it again. Add &at=0.4 to a ?print=N URL to render frame 0.4*dur.

   What is real and what is illustration:
   - pinnData, pinnPhys, outClean, outCorr : small networks actually trained on a 1D damped
                     oscillator; the curves are stored training snapshots (js/anim-data.js).
                     Concept examples, not paper results.
   - setupData, setupColl : the same oscillator; the curve is a stored snapshot from the middle of training.
   - density       : concept figure. The histogram and the dots are residuals drawn from the same mixture and
                     outlier model as gate, and the curve is a small EBM actually fitted to them (snapshots in js/anim-data.js);
                     it is not a naPINN run.
   - gate          : concept figure. Residuals are sampled from the paper's 4-component noise mixture, with
                     outliers = +c sd, c ~ U(2, 4). The experiments use c ~ U(3, 10); the concept figures show
                     smaller outliers at the user's request. The gate is drawn with a gentler slope than a trained
                     one (also at the user's request). It is not a trained model.
   - framework     : the paper's framework figure with one part lit at a time (regions set by hand).
   - joint         : diagram of one joint update (estimator step, then PINN + gate step), an illustration.
   - jointDens     : the curves of the paper's Figure 3 (left), traced from the figure image (js/anim-data.js).
   - sched         : cutoff trajectories are the logged values behind the paper's Figure 6
                     (analysis/results/data/cutoff.csv), bin-averaged. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var NAVY = '#214782', ORANGE = '#d9822b', C_DATA = '#12876f', C_PDE = '#c0701f', MUTED = '#7c8496', FAINT = '#c9ced8', INK = '#1a1f2b', INK2 = '#3a4252', LINE = '#e3e6ec';
  var D = window.ANIM_DATA || {};

  function el(tag, attrs, parent, txt) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (txt !== undefined) e.textContent = txt;
    if (parent) parent.appendChild(e);
    return e;
  }
  function svgIn(host) {
    host.classList.add('fig', 'anim');
    var W = host.offsetWidth, H = host.offsetHeight;
    return { svg: el('svg', { viewBox: '0 0 ' + W + ' ' + H }, host), W: W, H: H };
  }
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function seg(t, a, b) { return clamp((t - a) / (b - a)); }
  function ease(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function out(x) { return 1 - Math.pow(1 - x, 3); }
  function lerp(a, b, f) { return a + (b - a) * f; }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function gauss(r) { return Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(6.2831853 * r()); }

  /* value of a snapshot series at fractional index f */
  function snapAt(run, f) {
    var n = run.step.length, i = Math.min(n - 2, Math.floor(f * (n - 1))), w = f * (n - 1) - i;
    var a = run.u[i], b = run.u[i + 1], u = new Array(a.length);
    for (var k = 0; k < a.length; k++) u[k] = (a[k] + (b[k] - a[k]) * w) / 1000;
    return {
      u: u,
      step: lerp(run.step[i], run.step[i + 1], w),
      mu: run.mu ? lerp(run.mu[i], run.mu[i + 1], w) : null
    };
  }
  function curve(ts, us, sx, sy) {
    var d = '';
    for (var i = 0; i < ts.length; i++) d += (i ? 'L' : 'M') + sx(ts[i]).toFixed(1) + ',' + sy(us[i]).toFixed(1);
    return d;
  }
  function valueAt(ts, us, t) {
    var f = (t - ts[0]) / (ts[ts.length - 1] - ts[0]) * (ts.length - 1);
    var i = Math.max(0, Math.min(ts.length - 2, Math.floor(f)));
    return lerp(us[i], us[i + 1], f - i);
  }

  /* one oscillator panel: axes, dashed exact solution, a prediction path, measurement dots */
  function oscPanel(svg, x0, x1, y0, y1, opt) {
    var sx = function (t) { return x0 + 6 + (x1 - x0 - 12) * t; };
    var sy = function (u) { return y1 - (y1 - y0) * (u + 1.0) / 2.13; };
    var id = 'ac' + Math.random().toString(36).slice(2);
    el('rect', { x: x0, y: y0 - 8, width: x1 - x0 + 4, height: y1 - y0 + 8 }, el('clipPath', { id: id }, svg));
    el('path', { d: 'M' + x0 + ',' + (y0 - 14) + 'V' + y1 + 'H' + (x1 + 4), fill: 'none', stroke: MUTED, 'stroke-width': 2 }, svg);
    window.svgTex(svg, { x: x1 + 12, y: y1 + 10, size: 27, fill: INK2, w: 60 }, '$t$');
    if (opt.ylabel) window.svgTex(svg, { x: x0 - 22, y: (y0 + y1) / 2, anchor: 'middle', size: 27, fill: INK2, rotate: -90, w: 200 }, '$u(t)$');
    var g = el('g', { 'clip-path': 'url(#' + id + ')' }, svg);
    var exact = D.exact.map(function (v) { return v / 1000; });
    if (!opt.noExact) el('path', { d: curve(D.t, exact, sx, sy), fill: 'none', stroke: '#a9b1c0', 'stroke-width': 3, 'stroke-dasharray': '11 9' }, g);
    var bars = el('g', {}, g);
    var pred = el('path', { fill: 'none', stroke: opt.color, 'stroke-width': 5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, g);
    var dots = el('g', {}, svg);
    return { sx: sx, sy: sy, pred: pred, dots: dots, bars: bars };
  }
  function dot(parent, x, y, fill) {
    return el('circle', { cx: x, cy: y, r: 8, fill: fill || '#fff', stroke: INK, 'stroke-width': 2.5 }, parent);
  }
  /* training progress: a thin bar that fills up, with the step count written inside it */
  function progBar(parent, cx, y, w, color) {
    var h = 36, x = cx - w / 2, id = 'pb' + Math.random().toString(36).slice(2), g = el('g', {}, parent);
    var clip = el('rect', { x: x, y: y, width: 0, height: h }, el('clipPath', { id: id }, g));
    el('rect', { x: x, y: y, width: w, height: h, rx: 9, fill: '#eef0f5' }, g);
    el('rect', { x: x, y: y, width: w, height: h, rx: 9, fill: mix(color || NAVY, '#ffffff', 0.66), 'clip-path': 'url(#' + id + ')' }, g);
    var t = el('text', { x: cx, y: y + 27, 'text-anchor': 'middle', 'font-size': 25, fill: INK2, style: 'font-variant-numeric:tabular-nums' }, g);
    var set = function (step, total, prefix) {
      clip.setAttribute('width', (w * clamp(step / total)).toFixed(1));
      t.textContent = (prefix || '학습 step ') + fmt(step) + ' / ' + fmt(total);
    };
    set.g = g;
    return set;
  }

  var ANIM = {};

  /* ---- the PINN slide and the faulty-sensor slide: one oscillator panel per host ----
     The heading, the step counter and the coefficient line are drawn inside the host, so a panel
     appears as a whole: frame 0 is empty, then it fades in (0 -> T0) and trains (T0 -> T1).
     opt.title is a string or a list of [text, color] parts; opt.intro makes T0 the hold frame. */
  function oscAnim(host, opt) {
    var o = svgIn(host), W = o.W, H = o.H, svg = o.svg;
    var root = el('g', {}, svg);
    var x0 = 62, x1 = W - 44, y0 = 66, y1 = H - (opt.coef ? 112 : 62), cx = (x0 + x1) / 2;
    var head = el('text', { x: cx, y: 38, 'text-anchor': 'middle', 'font-size': 34, fill: opt.titleColor || INK2 }, root);
    [].concat(typeof opt.title === 'string' ? [[opt.title]] : opt.title).forEach(function (part) {
      el('tspan', part[1] ? { fill: part[1], 'font-weight': 600 } : {}, head, part[0]);
    });
    var P = oscPanel(root, x0, x1, y0, y1, { color: opt.color, ylabel: opt.ylabel });
    var dots = [], bars = [], n = opt.t.length, gap = Math.min(30, 420 / n);
    opt.t.forEach(function (t, i) {
      var bad = (opt.bad || []).indexOf(i) >= 0;
      dots.push({ e: dot(P.dots, P.sx(t), P.sy(opt.y[i]), bad ? ORANGE : '#fff'), i: i });
      if (bad) bars.push({ e: el('line', { x1: P.sx(t), x2: P.sx(t), y1: P.sy(opt.y[i]), stroke: ORANGE, 'stroke-width': 3, 'stroke-dasharray': '3 5', 'stroke-linecap': 'round' }, P.bars), t: t });
    });
    var label = progBar(root, cx, y1 + 22, Math.min(x1 - x0, 440), opt.color), mu = null;
    if (opt.coef) {
      var ct = el('text', { x: W / 2, y: y1 + 98, 'text-anchor': 'middle', 'font-size': 30, fill: opt.coefColor || INK, style: 'font-variant-numeric:tabular-nums' }, root, 'Coefficient 추정 ');
      mu = el('tspan', {}, ct, '');
      el('tspan', {}, ct, ' (true 4.0)');
    }
    var T0 = 900, T1 = 5500;
    return {
      dur: T1 + 300, hold: opt.intro ? T0 : 0,
      draw: function (t) {
        root.setAttribute('opacity', seg(t, 0, 300));
        dots.forEach(function (d) { d.e.setAttribute('r', 8 * out(seg(t, 200 + d.i * gap, 460 + d.i * gap))); });
        var a = snapAt(opt.run, seg(t, T0, T1));
        P.pred.setAttribute('d', curve(D.t, a.u, P.sx, P.sy));
        bars.forEach(function (r) { r.e.setAttribute('y2', P.sy(valueAt(D.t, a.u, r.t))); r.e.setAttribute('opacity', seg(t, 500, 800)); });
        if (mu) mu.textContent = Math.abs(a.mu).toFixed(2) === '0.00' ? '0.00' : a.mu.toFixed(2);
        label(a.step, opt.steps);
      }
    };
  }
  /* PINN slide: data only, then data + physics */
  ANIM.pinnData = function (host) {
    var S = D.s6;
    return oscAnim(host, { title: [['Data', C_DATA], ['만으로 학습']], color: MUTED, run: S.data, t: S.t_d, y: S.y_d, steps: S.steps, ylabel: true, intro: true });
  };
  ANIM.pinnPhys = function (host) {
    var S = D.s6;
    return oscAnim(host, { title: [['Data', C_DATA], [' + '], ['물리 법칙', C_PDE], ['으로 학습']], color: NAVY, run: S.pinn, t: S.t_d, y: S.y_d, steps: S.steps, intro: true });
  };
  /* faulty-sensor slide: clean measurements, then a few faulty sensors that pull the fit and the coefficient */
  ANIM.outClean = function (host) {
    var S = D.s8;
    return oscAnim(host, { title: '정상 측정값', titleColor: NAVY, color: NAVY, run: S.clean, t: S.t_d, y: S.y_clean, steps: S.steps, ylabel: true, coef: true });
  };
  ANIM.outCorr = function (host) {
    var S = D.s8;
    return oscAnim(host, { title: '일부 측정값이 큰 noise를 포함', titleColor: ORANGE, color: ORANGE, run: S.corr, t: S.t_d, y: S.y_corr, bad: S.bad, steps: S.steps, coef: true, coefColor: ORANGE });
  };

  /* ---- key-idea slide: the faulty-sensor fit, then the same data with a weight g on each measurement ----
     Hold frame: the fit that the unweighted loss reached (the end of outCorr). Its step first shows the
     weights (the faulty sensors fade, g = 0), then replays the stored training with those weights. */
  function mix(c1, c2, f) {
    var a = parseInt(c1.slice(1), 16), b = parseInt(c2.slice(1), 16), o = 0;
    for (var sh = 16; sh >= 0; sh -= 8) o = o << 8 | Math.round(lerp(a >> sh & 255, b >> sh & 255, f));
    return '#' + ('000000' + o.toString(16)).slice(-6);
  }
  ANIM.gated = function (host) {
    var S = D.s8, R = D.gated, o = svgIn(host), W = o.W, H = o.H, svg = o.svg;
    var root = el('g', {}, svg);
    var x0 = 62, x1 = W - 44, y0 = 30, y1 = H - 112, cx = (x0 + x1) / 2;
    var P = oscPanel(root, x0, x1, y0, y1, { color: ORANGE, ylabel: true });
    var dots = [], bars = [], n = S.t_d.length, bx = 0, by = Infinity;
    S.t_d.forEach(function (t, i) {
      var bad = S.bad.indexOf(i) >= 0, x = P.sx(t), y = P.sy(S.y_corr[i]);
      dots.push({ e: dot(P.dots, x, y, bad ? ORANGE : '#fff'), i: i, bad: bad });
      if (bad) {
        bars.push({ e: el('line', { x1: x, x2: x, y1: y, stroke: ORANGE, 'stroke-width': 3, 'stroke-dasharray': '3 5', 'stroke-linecap': 'round' }, P.bars), t: t });
        bx += x / S.bad.length; by = Math.min(by, y);
      }
    });
    var labs = el('g', {}, root), last = n - 4;
    window.svgTex(labs, { x: bx, y: by - 30, anchor: 'middle', size: 30, fill: ORANGE, w: 260 }, '$g_i \\approx 0$');
    window.svgTex(labs, { x: P.sx(S.t_d[last]), y: P.sy(S.y_corr[last]) - 62, anchor: 'middle', size: 30, fill: NAVY, w: 260 }, '$g_i \\approx 1$');
    var label = el('text', { x: cx, y: y1 + 48, 'text-anchor': 'middle', 'font-size': 29, fill: MUTED }, root, '모든 측정값을 같은 비중으로 학습한 결과');
    var bar = progBar(root, cx, y1 + 22, 560, NAVY);
    var ct = el('text', { x: cx, y: y1 + 98, 'text-anchor': 'middle', 'font-size': 30, style: 'font-variant-numeric:tabular-nums' }, root, 'Coefficient 추정 ');
    var mu = el('tspan', {}, ct, '');
    el('tspan', {}, ct, ' (true 4.0)');
    var T0 = 900, TW = 1900, T1 = 6800;
    return {
      dur: T1 + 300, hold: T0,
      draw: function (t) {
        var w = ease(seg(t, T0, TW)), f = seg(t, TW, T1), a = snapAt(R.run, f), col = mix(ORANGE, NAVY, ease(seg(t, TW, TW + 2200)));
        root.setAttribute('opacity', seg(t, 0, 300));
        dots.forEach(function (d) {
          d.e.setAttribute('r', 8 * out(seg(t, 200 + d.i * 12, 460 + d.i * 12)));
          if (d.bad) { d.e.setAttribute('fill-opacity', 1 - 0.8 * w); d.e.setAttribute('stroke-opacity', 1 - 0.65 * w); }
        });
        P.pred.setAttribute('d', curve(D.t, a.u, P.sx, P.sy));
        P.pred.setAttribute('stroke', col);
        bars.forEach(function (r) { r.e.setAttribute('y2', P.sy(valueAt(D.t, a.u, r.t))); r.e.setAttribute('opacity', seg(t, 500, 800) * (1 - w)); });
        labs.setAttribute('opacity', w);
        mu.textContent = a.mu.toFixed(2);
        ct.setAttribute('fill', col);
        var go = seg(t, T0, T0 + 300);
        label.setAttribute('opacity', 1 - go); bar.g.setAttribute('opacity', go);
        bar(a.step, R.steps, 'Weight 반영 후 학습 step ');
      }
    };
  };

  /* ---- problem-setting slide: what a measurement point, a residual and a collocation point are ----
     Each panel sits in a .frag and has no step of its own, so it plays once when its fragment appears. */
  function setupPanel(host, title, build) {
    var S = D.s8, o = svgIn(host), W = o.W, H = o.H, svg = o.svg, root = el('g', {}, svg);
    var x0 = 62, x1 = W - 44, y0 = 74, y1 = H - 16;
    var head = el('text', { x: (x0 + x1) / 2, y: 38, 'text-anchor': 'middle', 'font-size': 34, fill: INK2 }, root);
    title.forEach(function (part) { el('tspan', part[1] ? { fill: part[1], 'font-weight': 600 } : {}, head, part[0]); });
    var P = oscPanel(root, x0, x1, y0, y1, { color: NAVY, ylabel: true, noExact: true });
    var a = snapAt(S.clean, 23.6 / 63);          /* a partly trained network, so the residuals are visible */
    P.pred.setAttribute('d', curve(D.t, a.u, P.sx, P.sy));
    P.pred.setAttribute('stroke-width', 4.5);
    var draw = build(P, a.u, root, S);
    return { dur: 1500, hold: 1500, draw: function (t) { root.setAttribute('opacity', seg(t, 0, 300)); draw(t); } };
  }
  ANIM.setupData = function (host) {
    return setupPanel(host, [['측정 지점', C_DATA], [': 측정값과 예측의 차이를 계산']], function (P, u, root, S) {
      var items = [];
      S.t_d.forEach(function (t, i) {
        if (i % 2) return;
        var x = P.sx(t), y = P.sy(S.y_clean[i]), yu = P.sy(valueAt(D.t, u, t));
        items.push({ bar: el('line', { x1: x, x2: x, y1: y, stroke: C_DATA, 'stroke-width': 5, 'stroke-linecap': 'round' }, P.bars), y: y, yu: yu, dot: dot(P.dots, x, y), i: items.length });
      });
      var labs = el('g', {}, root), k = items[3], m = items[9];
      window.svgTex(labs, { x: P.sx(S.t_d[6]) + 16, y: (k.y + k.yu) / 2 + 10, size: 30, fill: C_DATA, w: 300 }, 'residual $r_i$');
      window.svgTex(labs, { x: P.sx(S.t_d[0]) + 20, y: items[0].y + 4, size: 30, fill: INK2, w: 300 }, '측정값 $y_i$');
      el('line', { x1: P.sx(0.6), x2: P.sx(0.67), y1: P.sy(0.66), y2: P.sy(0.66), stroke: NAVY, 'stroke-width': 4.5, 'stroke-linecap': 'round' }, labs);
      window.svgTex(labs, { x: P.sx(0.69), y: P.sy(0.66) + 10, size: 30, fill: NAVY, w: 400 }, 'network 예측 $\\hat{u}_\\theta$');
      return function (t) {
        items.forEach(function (it) {
          it.dot.setAttribute('r', 8 * out(seg(t, 150 + it.i * 25, 420 + it.i * 25)));
          it.bar.setAttribute('y2', lerp(it.y, it.yu, ease(seg(t, 700, 1200))));
          it.bar.setAttribute('opacity', seg(t, 700, 760));
        });
        labs.setAttribute('opacity', seg(t, 1100, 1450));
      };
    });
  };
  ANIM.setupColl = function (host) {
    return setupPanel(host, [['Collocation points', C_PDE], [': PDE를 만족하는지 검사']], function (P, u, root) {
      var r = rng(5), items = [], n = 26;
      for (var i = 0; i < n; i++) {
        var t = (i + 0.15 + 0.7 * r()) / n, x = P.sx(t), y = P.sy(valueAt(D.t, u, t));
        el('line', { x1: x, x2: x, y1: y, y2: P.sy(-1), stroke: C_PDE, 'stroke-width': 1.5, 'stroke-dasharray': '2 6', opacity: 0.55 }, P.bars);
        items.push({ e: el('rect', { x: -8, y: -8, width: 16, height: 16, fill: C_PDE, stroke: '#fff', 'stroke-width': 2 }, P.dots), x: x, y: y, i: i });
      }
      var labs = el('g', {}, root);
      window.svgTex(labs, { x: P.sx(0.52), y: P.sy(0.78), size: 30, fill: C_PDE, w: 520 }, '측정값 없이, 예측 $\\hat{u}_\\theta$만으로 계산');
      return function (t) {
        P.bars.setAttribute('opacity', seg(t, 500, 1100));
        items.forEach(function (it) {
          var s = out(seg(t, 250 + it.i * 28, 520 + it.i * 28));
          it.e.setAttribute('transform', 'translate(' + it.x.toFixed(1) + ',' + it.y.toFixed(1) + ') rotate(45) scale(' + s.toFixed(3) + ')');
        });
        labs.setAttribute('opacity', seg(t, 1100, 1450));
      };
    });
  };

  /* ---- naPINN overview slide: the framework figure with one part lit at a time ----
     Four stops (PINN, density estimator, reliability gate, losses) and then the whole figure again.
     Regions are [x, y, w, h] as fractions of assets/img/framework.png, read off the image by hand.
     ITEM[k] is the entry of the numbered list under the figure that belongs to stage k (-1: none). */
  ANIM.framework = function (host) {
    host.classList.add('anim'); host.style.position = 'relative';
    var W = host.offsetWidth, H = host.offsetHeight;
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible' }, host);
    var ST = [
      [[0, 0, 0.5795, 1]],
      [[0.505, 0.47, 0.218, 0.44]],
      [[0.729, 0.46, 0.178, 0.54], [0.907, 0.54, 0.066, 0.2]],
      [[0.505, 0.04, 0.495, 0.42], [0.918, 0.46, 0.082, 0.5]]
    ], ITEM = [-1, 0, 1, 2], STEP = 600, FADE = 420;
    var items = Array.prototype.slice.call(host.closest('.slide').querySelectorAll('.numlist .item'));
    var layers = ST.map(function (rects) {
      var g = el('g', { opacity: 0 }, svg), d = 'M-8,-8H' + (W + 8) + 'V' + (H + 8) + 'H-8Z';
      rects.forEach(function (q) {
        var x = q[0] * W, y = q[1] * H, w = q[2] * W, h = q[3] * H, r = 14;
        d += 'M' + (x + r) + ',' + y + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + 'V' + (y + h - r) + 'Q' + (x + w) + ',' + (y + h) + ' ' + (x + w - r) + ',' + (y + h) +
          'H' + (x + r) + 'Q' + x + ',' + (y + h) + ' ' + x + ',' + (y + h - r) + 'V' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y + 'Z';
      });
      el('path', { d: d, fill: '#fff', 'fill-opacity': 0.84, 'fill-rule': 'evenodd' }, g);
      return g;
    });
    return {
      dur: STEP * (ST.length + 1), hold: 0, stops: ST.map(function (q, k) { return STEP * (k + 1); }),
      draw: function (t) {
        var w = ST.map(function (q, k) { return seg(t, STEP * k, STEP * k + FADE) * (1 - seg(t, STEP * (k + 1), STEP * (k + 1) + FADE)); });
        layers.forEach(function (g, k) { g.setAttribute('opacity', w[k].toFixed(3)); });
        items.forEach(function (it, j) {
          var dim = 0;
          w.forEach(function (v, k) { if (ITEM[k] !== j) dim += v; });
          it.style.opacity = (1 - 0.7 * Math.min(1, dim)).toFixed(3);
        });
      }
    };
  };

  /* ---- Step 1 slides: collect the residuals, fit a density to them, read each residual's likelihood ----
     Three parts: residuals drop onto the axis and their histogram grows; the stored EBM
     snapshots are replayed; the three residuals A, B, C of the motivation slide are scored.
     The timeline is shared by two slides: data-part="1" ends after the first part (the running-scale slide);
     data-part="2" opens on that frame, plays the second part by itself and the third on its step (the EBM
     slide). Without data-part one host plays all three. */
  ANIM.density = function (host) {
    var o = svgIn(host), W = o.W, H = o.H, svg = o.svg, R = D.density, MK = window.NoiseMixture.marks;
    var x0 = 96, x1 = W - 26, y0 = 112, yA = H - 150, XA = R.x0, XB = R.x1, NP = R.p[0].length;
    var lx = function (v) { return x0 + (x1 - x0) * (v - XA) / (XB - XA); };
    var pmax = 1.34, ly = function (v) { return yA - (yA - y0) * v / pmax; };
    var xs = [];
    for (var i = 0; i < NP; i++) xs.push(XA + (XB - XA) * i / (NP - 1));
    function valAt(p, v) {                      /* density of one snapshot at residual v */
      var f = (v - XA) / (XB - XA) * (NP - 1), a = Math.max(0, Math.min(NP - 2, Math.floor(f)));
      return lerp(p[a], p[a + 1], f - a) / 1000;
    }

    function title(n, x, txt) {
      var g = el('g', {}, svg);
      el('circle', { cx: x + 21, cy: 38, r: 21, fill: NAVY }, g);
      el('text', { x: x + 21, y: 47, 'text-anchor': 'middle', 'font-size': 26, fill: '#fff', 'font-weight': 600 }, g, n);
      el('text', { x: x + 56, y: 50, 'font-size': 34, fill: INK }, g, txt);
      return g;
    }
    var t1 = title('1', 28, 'Residual 계산'), t2 = title('2', 366, 'Density 추정'), t3 = title('3', 690, 'Likelihood 계산');

    /* axes */
    var ax = el('g', {}, svg);
    el('line', { x1: x0, x2: x0, y1: y0 - 12, y2: yA, stroke: MUTED, 'stroke-width': 2 }, ax);
    el('line', { x1: x0, x2: x1, y1: yA, y2: yA, stroke: MUTED, 'stroke-width': 2 }, ax);
    el('rect', { x: x0, y: yA + 8, width: x1 - x0, height: 46, rx: 4, fill: '#f3f5f9' }, ax);
    [-2, -1, 0, 1, 2, 3, 4, 5].forEach(function (v) {
      el('line', { x1: lx(v), x2: lx(v), y1: yA + 54, y2: yA + 62, stroke: MUTED, 'stroke-width': 1.5 }, ax);
      el('text', { x: lx(v), y: yA + 92, 'text-anchor': 'middle', 'font-size': 28, fill: MUTED }, ax, String(v).replace('-', '−'));
    });
    window.svgTex(ax, { x: (x0 + x1) / 2, y: yA + 132, anchor: 'middle', size: 30, fill: MUTED }, 'residual $r$ (noise 표준편차 단위)');
    window.svgTex(ax, { x: x0 - 38, y: (y0 + yA) / 2, anchor: 'middle', size: 30, fill: MUTED, rotate: -90, w: 400 }, 'density $p_\\phi(r)$');

    /* histogram of the residual pool */
    var bars = [], gb = el('g', {}, svg);
    R.h.forEach(function (h, k) {
      if (h <= 0) return;
      var a = XA + 0.1 * k, b = a + 0.1;
      bars.push({ e: el('rect', { x: lx(a) + 0.5, width: Math.max(1, lx(b) - lx(a) - 1), fill: '#d5dcea' }, gb), h: h, c: (a + b) / 2 });
    });

    /* fitted density */
    var area = el('path', { fill: NAVY, 'fill-opacity': 0.1 }, svg);
    var c1 = el('path', { fill: 'none', stroke: NAVY, 'stroke-width': 3.5, 'stroke-linejoin': 'round' }, svg);
    var bar = progBar(svg, x1 - 240, y0 - 34, 480, NAVY);

    /* one dot per residual, in the strip under the axis */
    var r = rng(3), dots = [], gd = el('g', {}, svg);
    R.pts.forEach(function (v, k) {
      v /= 1000;
      if (v < XA || v > XB) return;
      dots.push({ e: el('circle', { cx: lx(v), r: 5.5, fill: NAVY, 'fill-opacity': 0.5 }, gd), y: yA + 16 + 30 * r(), d: r() });
    });

    /* the three residuals of the motivation slide */
    var marks = [['A', MK.A, NAVY, '흔한 값: likelihood 높음'], ['B', MK.B, ORANGE, '드문 값: likelihood 낮음'], ['C', MK.C, MUTED, '드물고 큰 값: likelihood 낮음']].map(function (m, k) {
      var g = el('g', {}, svg), x = lx(m[1]), yv = ly(valAt(R.p[R.p.length - 1], m[1]));
      var ln = el('line', { x1: x, x2: x, y1: yA, stroke: m[2], 'stroke-width': 2.5, 'stroke-dasharray': '7 6' }, g);
      var c = el('circle', { cx: x, r: 10, fill: m[2], stroke: '#fff', 'stroke-width': 2.5 }, g);
      var tx = el('text', { x: x, 'text-anchor': 'middle', 'font-size': 36, 'font-weight': 600, fill: m[2] }, g, m[0]);
      var lg = el('g', {}, svg), yl = y0 + 86 + k * 48;
      el('text', { x: 620, y: yl, 'font-size': 34, 'font-weight': 600, fill: m[2] }, lg, m[0]);
      el('text', { x: 660, y: yl, 'font-size': 29, fill: INK2 }, lg, m[3]);
      return { g: g, ln: ln, c: c, tx: tx, lg: lg, yv: yv, k: k };
    });

    var S1 = 3300, S2 = 9300, DUR = 11600, n = R.step.length, part = host.dataset.part;
    var tl = part === '1' ? { dur: S1, hold: 700 } : part === '2' ? { dur: DUR, hold: S2, start: S1 } : { dur: DUR, hold: 700, stops: [S1, S2] };
    return {
      dur: tl.dur, hold: tl.hold, stops: tl.stops, start: tl.start,
      draw: function (t) {
        ax.setAttribute('opacity', seg(t, 0, 500));
        t1.setAttribute('opacity', seg(t, 700, 1000));
        t2.setAttribute('opacity', seg(t, S1, S1 + 300));
        t3.setAttribute('opacity', seg(t, S2, S2 + 300));
        dots.forEach(function (d) {
          var f = out(seg(t, 800 + d.d * 1300, 1300 + d.d * 1300));
          d.e.setAttribute('cy', lerp(y0 - 30, d.y, f));
          d.e.setAttribute('opacity', seg(t, 800 + d.d * 1300, 950 + d.d * 1300));
        });
        bars.forEach(function (b) {
          var h = (yA - ly(b.h)) * ease(seg(t, 1900 + (b.c - XA) * 25, 2700 + (b.c - XA) * 25));
          b.e.setAttribute('y', yA - h); b.e.setAttribute('height', h);
        });
        /* estimator snapshots */
        var f = Math.pow(seg(t, S1 + 500, S2 - 400), 0.85) * (n - 1), a = Math.min(n - 2, Math.floor(f)), w = f - a;
        var pa = R.p[a], pb = R.p[a + 1], d1 = '';
        for (var k = 0; k < NP; k++) d1 += (k ? 'L' : 'M') + lx(xs[k]).toFixed(1) + ',' + ly(lerp(pa[k], pb[k], w) / 1000).toFixed(1);
        c1.setAttribute('d', d1);
        area.setAttribute('d', d1 + 'L' + x1 + ',' + yA + 'L' + x0 + ',' + yA + 'Z');
        var vis = seg(t, S1 + 200, S1 + 500);
        c1.setAttribute('opacity', vis); area.setAttribute('opacity', vis); bar.g.setAttribute('opacity', vis);
        bar(lerp(R.step[a], R.step[a + 1], w), R.steps, 'Estimator 학습 step ');
        marks.forEach(function (m) {
          var up = ease(seg(t, S2 + 300 + m.k * 350, S2 + 1100 + m.k * 350)), y = lerp(yA, m.yv, up);
          m.g.setAttribute('opacity', seg(t, S2 + 200 + m.k * 350, S2 + 450 + m.k * 350));
          m.c.setAttribute('cy', y); m.ln.setAttribute('y2', y); m.tx.setAttribute('y', y - 20);
          m.lg.setAttribute('opacity', seg(t, S2 + 1100 + m.k * 350, S2 + 1500 + m.k * 350));
        });
      }
    };
  };

  /* ---- Step 2 slide: residual -> likelihood -> standardized log-likelihood -> gate weight ----
     Nothing is shown on entry; each of the three parts plays on its own step. */
  ANIM.gate = function (host) {
    var o = svgIn(host), W = o.W, H = o.H, svg = o.svg;
    var mix = window.NoiseMixture.pdf, comps = window.NoiseMixture.comps;
    /* cutoff logged at the end of the lambda-omega 10% run (cutoff.csv): pre-softplus 1.825 -> tau = softplus(1.825) = 1.975.
       The steepness logged there is 36.2 (it starts near 30 and keeps rising), which is nearly a step. The figure
       draws a gentler gate at the user's request, so that the slope and the points on it can be seen. */
    var TAU = 1.975, STEEP = 8, EPS = 0.1;
    function Phi(x) {                         /* standard normal cdf (Abramowitz-Stegun 26.2.17) */
      var k = 1 / (1 + 0.2316419 * Math.abs(x));
      var w = 0.3989423 * Math.exp(-x * x / 2) * k * (0.3193815 + k * (-0.3565638 + k * (1.781478 + k * (-1.821256 + k * 1.330274))));
      return x >= 0 ? 1 - w : w;
    }
    /* residual density when a fraction EPS of measurements gets an offset c ~ U(CLO, CHI):
       (1 - EPS) * mixture + EPS * (mixture convolved with U(CLO, CHI)).
       CLO, CHI = 2, 4 here (js/figures.js); the experiments use 3, 10. */
    var CLO = window.NoiseMixture.clo, CHI = window.NoiseMixture.chi;
    function pdf(v) {
      var o = 0;
      comps.forEach(function (c) { o += 0.25 * (Phi((v - CLO - c[0]) / c[1]) - Phi((v - CHI - c[0]) / c[1])) / (CHI - CLO); });
      return (1 - EPS) * mix(v) + EPS * o;
    }
    /* seed 29 of the sampler, picked so that several points sit on the slope of the gate: 8 points have a
       weight between 0.1 and 0.9, 12 of the 15 corrupted points are below 1/2 and no clean point is. The three corrupted
       points that stay are inside the normal range.
       Over seeds 1-40 the number of corrupted points below the cutoff runs from 4 to 14 (median 11), because
       offsets this small leave part of the corrupted points at a density close to that of the noise tails. */
    var r = rng(29), pts = [], N = 150, NBAD = 15;
    for (var i = 0; i < N; i++) {
      var c = comps[Math.floor(r() * 4)];
      var res = c[0] + c[1] * gauss(r), bad = i < NBAD;
      if (bad) res += CLO + (CHI - CLO) * r();   /* offset c ~ U(CLO, CHI) in noise s.d. */
      pts.push({ r: res, bad: bad, l: Math.log(pdf(res) + 1e-300) });
    }
    var m = 0, s = 0;
    pts.forEach(function (p) { m += p.l / N; });
    pts.forEach(function (p) { s += (p.l - m) * (p.l - m) / N; });
    s = Math.sqrt(s);
    var zmin = Infinity, zmax = -Infinity;
    pts.forEach(function (p) {
      p.z = (p.l - m) / s;
      p.g = 1 / (1 + Math.exp(-STEEP * (p.z + TAU)));
      zmin = Math.min(zmin, p.z); zmax = Math.max(zmax, p.z);
    });
    pts.sort(function (a, b) { return a.r - b.r; });

    /* left panel: density over the residual axis */
    var L = { x0: 80, x1: 500, y0: 112, y1: H - 128 }, XA = -2.6, XB = 5.6;
    var lx = function (v) { return L.x0 + (L.x1 - L.x0) * (v - XA) / (XB - XA); };
    var pmax = pdf(comps[2][0]) * 1.06, nRej = [0, 0];
    pts.forEach(function (p) { if (p.g < 0.5) nRej[p.bad ? 1 : 0]++; });
    host.dataset.rejected = 'clean ' + nRej[0] + '/' + (N - NBAD) + ', corrupted ' + nRej[1] + '/' + NBAD;
    var ly = function (v) { return L.y1 - (L.y1 - L.y0) * v / pmax; };
    /* right panel: gate over z */
    var R = { x0: 654, x1: W - 22, y0: 112, y1: H - 128 }, z0 = Math.min(zmin - 0.3, -TAU - 2.3), z1 = zmax + 0.45;
    var rx = function (z) { return R.x0 + (R.x1 - R.x0) * (z - z0) / (z1 - z0); };
    var ry = function (g) { return R.y1 - (R.y1 - R.y0) * g; };

    function title(parent, x, n, txt) {
      el('circle', { cx: x + 21, cy: 38, r: 21, fill: NAVY }, parent);
      el('text', { x: x + 21, y: 47, 'text-anchor': 'middle', 'font-size': 26, fill: '#fff', 'font-weight': 600 }, parent, n);
      el('text', { x: x + 56, y: 50, 'font-size': 34, fill: INK }, parent, txt);
    }
    var gleft = el('g', {}, svg);
    title(gleft, L.x0 - 52, '1', 'Residual의 likelihood');

    /* left axes */
    var d = '';
    for (var k = 0; k <= 480; k++) { var v = XA + (XB - XA) * k / 480; d += (k ? 'L' : 'M') + lx(v).toFixed(1) + ',' + ly(pdf(v)).toFixed(1); }
    var area = el('path', { d: d + 'L' + lx(XB) + ',' + ly(0) + 'L' + lx(XA) + ',' + ly(0) + 'Z', fill: NAVY, 'fill-opacity': 0.12 }, gleft);
    var dens = el('path', { d: d, fill: 'none', stroke: NAVY, 'stroke-width': 3, 'stroke-linejoin': 'round', pathLength: 1, 'stroke-dasharray': 1 }, gleft);
    el('line', { x1: L.x0, x2: L.x1, y1: ly(0), y2: ly(0), stroke: MUTED, 'stroke-width': 2 }, gleft);
    [-2, 0, 2, 4].forEach(function (v) {
      el('line', { x1: lx(v), x2: lx(v), y1: ly(0), y2: ly(0) + 7, stroke: MUTED, 'stroke-width': 1.5 }, gleft);
      el('text', { x: lx(v), y: ly(0) + 38, 'text-anchor': 'middle', 'font-size': 28, fill: MUTED }, gleft, String(v).replace('-', '−'));
    });
    window.svgTex(gleft, { x: (L.x0 + L.x1) / 2, y: ly(0) + 78, anchor: 'middle', size: 30, fill: MUTED }, 'residual $r$ (noise 표준편차 단위)');
    window.svgTex(gleft, { x: L.x0 - 38, y: (L.y0 + L.y1) / 2, anchor: 'middle', size: 30, fill: MUTED, rotate: -90, w: 400 }, 'density $p(r)$');

    /* right axes */
    var gright = el('g', {}, svg);
    title(gright, R.x0 - 52, '2', 'Gate가 weight로 변환');
    el('line', { x1: R.x0, x2: R.x1, y1: ry(0), y2: ry(0), stroke: MUTED, 'stroke-width': 2 }, gright);
    el('line', { x1: R.x0, x2: R.x0, y1: ry(1) - 14, y2: ry(0), stroke: MUTED, 'stroke-width': 2 }, gright);
    [0, 1].forEach(function (g) { el('text', { x: R.x0 - 12, y: ry(g) + 10, 'text-anchor': 'end', 'font-size': 28, fill: MUTED }, gright, g); });
    el('line', { x1: R.x0, x2: R.x1, y1: ry(1), y2: ry(1), stroke: LINE, 'stroke-width': 1.5 }, gright);
    el('line', { x1: rx(-TAU), x2: rx(-TAU), y1: ry(1) - 14, y2: ry(0) + 8, stroke: MUTED, 'stroke-width': 2, 'stroke-dasharray': '3 6' }, gright);
    window.svgTex(gright, { x: rx(-TAU), y: ry(0) + 38, anchor: 'middle', size: 29, fill: INK2, w: 300 }, 'cutoff $-\\tau$');
    window.svgTex(gright, { x: R.x1, y: ry(0) + 78, anchor: 'end', size: 30, fill: MUTED, w: 500 }, '표준화한 log-likelihood $z$ →');
    window.svgTex(gright, { x: R.x0 - 50, y: (R.y0 + R.y1) / 2, anchor: 'middle', size: 30, fill: MUTED, rotate: -90, w: 400 }, 'weight $g$');
    var gd = '';
    for (k = 0; k <= 400; k++) { var z = z0 + (z1 - z0) * k / 400; gd += (k ? 'L' : 'M') + rx(z).toFixed(1) + ',' + ry(1 / (1 + Math.exp(-STEEP * (z + TAU)))).toFixed(1); }
    var gate = el('path', { d: gd, fill: 'none', stroke: INK, 'stroke-width': 3.5, 'stroke-linejoin': 'round', pathLength: 1, 'stroke-dasharray': 1 }, gright);
    /* legend */
    var lg = el('g', {}, svg), lx0 = L.x0 - 40, lyy = H - 8;
    var lgw = el('g', {}, svg);                /* shown once the weights are applied */
    [['clean', NAVY, true], ['corrupted', ORANGE, true], ['옅은 점: 작은 weight', MUTED, false]].forEach(function (it, n) {
      var x = lx0 + [0, 134, 326][n], g = n === 2 ? lgw : lg;
      el('circle', { cx: x, cy: lyy - 10, r: 8, fill: it[2] ? it[1] : '#fff', stroke: it[1], 'stroke-width': 2 }, g);
      el('text', { x: x + 16, y: lyy, 'font-size': 29, fill: INK2 }, g, it[0]);
    });

    /* dots: a ghost that stays on the density, and a mover that travels to the gate */
    var gg = el('g', {}, svg), gm = el('g', {}, svg);
    pts.forEach(function (p, n) {
      p.col = p.bad ? ORANGE : NAVY;
      p.xa = lx(p.r); p.ya = ly(pdf(p.r)); p.xb = rx(p.z); p.yb = ry(p.g);
      p.ghost = el('circle', { r: 6, cx: p.xa, stroke: p.col, 'stroke-width': 2 }, gg);
      p.mov = el('circle', { r: 6, stroke: p.col, 'stroke-width': 2 }, gm);
      p.d = n / N;
    });

    /* three steps: the density with each residual's likelihood, the gate, then the points move to the gate */
    var S1 = 2600, S2 = 4000;
    var T = { dens: [200, 1100], pop: [500, 1300], rise: [1400, 2400], gate: [S1 + 400, S1 + 1200], fly: [S2 + 300, S2 + 3300], dec: [S2 + 3500, S2 + 4300] };
    return {
      dur: S2 + 4700, hold: 0, stops: [S1, S2],
      draw: function (t) {
        gleft.setAttribute('opacity', seg(t, 0, 300));
        dens.setAttribute('stroke-dashoffset', 1 - out(seg(t, T.dens[0], T.dens[1])));
        area.setAttribute('opacity', seg(t, 700, 1300));
        gright.setAttribute('opacity', seg(t, S1 + 100, S1 + 500));
        gate.setAttribute('stroke-dashoffset', 1 - out(seg(t, T.gate[0], T.gate[1])));
        var dec = seg(t, T.dec[0], T.dec[1]);
        lgw.setAttribute('opacity', dec);
        lg.setAttribute('opacity', seg(t, T.pop[0], T.pop[1]));
        pts.forEach(function (p) {
          var pop = out(seg(t, T.pop[0] + p.d * 500, T.pop[0] + 300 + p.d * 500));
          var rise = ease(seg(t, T.rise[0] + p.d * 300, T.rise[1] - 300 + p.d * 300));
          var fly = ease(seg(t, T.fly[0] + p.d * 1800, T.fly[0] + 1200 + p.d * 1800));
          var ya = lerp(ly(0), p.ya, rise);
          var fo = lerp(1, p.g, dec);                 /* the fill fades with the weight: g = 0 leaves an outline */
          p.ghost.setAttribute('cy', ya);
          p.ghost.setAttribute('r', 6 * pop);
          p.ghost.setAttribute('fill', p.col);
          p.ghost.setAttribute('fill-opacity', fo);
          p.ghost.setAttribute('opacity', lerp(0.6, lerp(0.22, 0.75, dec), fly > 0 ? 1 : 0));
          p.mov.setAttribute('cx', lerp(p.xa, p.xb, fly));
          p.mov.setAttribute('cy', lerp(ya, p.yb, fly));
          p.mov.setAttribute('fill', p.col);
          p.mov.setAttribute('fill-opacity', fo);
          p.mov.setAttribute('opacity', fly > 0 ? 0.7 : 0);
        });
      }
    };
  };

  /* ---- Joint training slide: one joint update as a loop PINN -> estimator -> gate -> PINN ----
     Step 1 lights the estimator step (residuals go to the estimator), step 2 the PINN + gate step
     (likelihood -> weight -> weighted loss), step 3 runs the loop over the 25,000 joint training steps. */
  ANIM.joint = function (host) {
    var o = svgIn(host), W = o.W, H = o.H, svg = o.svg;
    var PALE = mix(NAVY, '#ffffff', 0.87), GREY = '#aab2c1';
    function node(x, y, w, h, name, sym) {
      var g = el('g', {}, svg);
      var r = el('rect', { x: x, y: y, width: w, height: h, rx: 14, 'stroke-width': 3 }, g);
      el('text', { x: x + w / 2, y: y + 46, 'text-anchor': 'middle', 'font-size': 33, 'font-weight': 600, fill: INK }, g, name);
      window.svgTex(g, { x: x + w / 2, y: y + 88, anchor: 'middle', size: 29, fill: INK2, w: w }, sym);
      return function (a) { r.setAttribute('stroke', mix(FAINT, NAVY, a)); r.setAttribute('fill', mix('#f6f7fa', PALE, a)); };
    }
    function arrow(a, b, label, off) {
      var g = el('g', {}, svg), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(ang), sn = Math.sin(ang), L = 20;
      var ln = el('line', { x1: a[0], y1: a[1], x2: b[0] - L * 0.8 * c, y2: b[1] - L * 0.8 * sn, 'stroke-linecap': 'round' }, g);
      var hd = el('path', { d: 'M' + b[0] + ',' + b[1] + 'L' + (b[0] - L * Math.cos(ang - 0.42)).toFixed(1) + ',' + (b[1] - L * Math.sin(ang - 0.42)).toFixed(1) +
        'L' + (b[0] - L * Math.cos(ang + 0.42)).toFixed(1) + ',' + (b[1] - L * Math.sin(ang + 0.42)).toFixed(1) + 'Z' }, g);
      var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, deg = ang * 180 / Math.PI;
      if (off.side) window.svgTex(g, { x: mx + off.side, y: my + 10, size: 28, fill: INK2, w: 320 }, label);
      else window.svgTex(g, { x: mx - off.n * sn * (deg > 90 || deg < -90 ? -1 : 1), y: my + off.n * c * (deg > 90 || deg < -90 ? -1 : 1) + 10, anchor: 'middle', size: 28, fill: INK2, w: 320,
        rotate: deg > 90 ? deg - 180 : deg < -90 ? deg + 180 : deg }, label);
      return function (v) { var col = mix(GREY, NAVY, v); ln.setAttribute('stroke', col); ln.setAttribute('stroke-width', 3 + 1.5 * v); hd.setAttribute('fill', col); };
    }
    var Px = 24, Py = 150, Pw = 250, Ph = 116, Ex = 590, Ey = 22, Ew = W - 24 - 590, Eh = 108, Gy = 290;
    var pts = [[Px + Pw, Py + 30], [Ex, Ey + Eh / 2], [Ex + 96, Ey + Eh], [Ex + 96, Gy], [Ex, Gy + Eh / 2], [Px + Pw, Py + Ph - 30]];
    var a1 = arrow(pts[0], pts[1], 'residual $r_i$', { n: -26 });
    var a2 = arrow(pts[2], pts[3], 'likelihood $p_\\phi(\\tilde{r}_i)$', { side: 16 });
    var a3 = arrow(pts[4], pts[5], 'weight $g_i$', { n: 34 });
    var nP = node(Px, Py, Pw, Ph, 'PINN', '$\\hat{u}_\\theta$'), nE = node(Ex, Ey, Ew, Eh, 'Density estimator', '$p_\\phi$'), nG = node(Ex, Gy, Ew, Eh, 'Reliability gate', '$\\tau,\\ a$');

    /* captions of the two half-steps */
    function cap(n, y, txt) {
      var g = el('g', {}, svg);
      el('circle', { cx: 44, cy: y - 10, r: 20, fill: NAVY }, g);
      el('text', { x: 44, y: y - 1, 'text-anchor': 'middle', 'font-size': 25, fill: '#fff', 'font-weight': 600 }, g, n);
      window.svgTex(g, { x: 78, y: y, size: 28, fill: INK, w: W - 80 }, txt);
      return g;
    }
    var c1 = cap('1', H - 52, 'Estimator update: 현재 residual의 분포를 학습 (PINN은 그대로)');
    var c2 = cap('2', H - 8, 'PINN + gate update: weight $g_i$를 곱한 loss로 학습 (estimator는 그대로)');

    /* the loop over the joint updates */
    var mid = el('g', {}, svg), cx = Px + 150;
    el('text', { x: cx, y: Py + Ph + 66, 'text-anchor': 'middle', 'font-size': 28, fill: INK2 }, mid, '매 training step마다 반복');
    var bar = progBar(mid, cx, Py + Ph + 82, 300, NAVY);
    var dot = el('circle', { r: 11, fill: ORANGE, stroke: '#fff', 'stroke-width': 3 }, svg);
    var len = [], tot = 0;
    for (var i = 0; i < 6; i++) { var p = pts[i], q = pts[(i + 1) % 6]; len.push(Math.hypot(q[0] - p[0], q[1] - p[1])); tot += len[i]; }
    function along(u) {                       /* point at fraction u of the closed loop */
      var d = (u - Math.floor(u)) * tot;
      for (var k = 0; k < 6; k++) { if (d <= len[k]) break; d -= len[k]; }
      k = Math.min(k, 5);
      var p = pts[k], q = pts[(k + 1) % 6], f = d / len[k];
      return [lerp(p[0], q[0], f), lerp(p[1], q[1], f)];
    }
    var U1 = len[0] / tot, U2 = (len[0] + len[1]) / tot, U3 = (tot - len[5]) / tot;
    var S1 = 2400, S2 = 5000, DUR = 9000, JOINT = 25000;
    return {
      dur: DUR, hold: 500, stops: [S1, S2],
      draw: function (t) {
        svg.setAttribute('opacity', seg(t, 0, 450));
        var all = seg(t, S2 + 100, S2 + 500);
        var on1 = seg(t, 600, 1000) * (1 - seg(t, S1 + 100, S1 + 500)), on2 = seg(t, S1 + 100, S1 + 500) * (1 - all);
        var e = clamp(on1 + all), q = clamp(on2 + all);
        a1(e); nE(e); a2(q); nG(q); a3(q); nP(q);
        c1.setAttribute('opacity', seg(t, 700, 1100) * (1 - 0.55 * on2));
        c2.setAttribute('opacity', seg(t, S1 + 200, S1 + 600));
        mid.setAttribute('opacity', all);
        var run = seg(t, S2 + 500, DUR - 500);
        bar(JOINT * run, JOINT, 'Step ');
        var u, vis;
        if (t < S1) { u = U1 * ease(seg(t, 1000, 2000)); vis = seg(t, 900, 1000) * (1 - seg(t, 2050, 2250)); }
        else if (t < S2) { u = lerp(U2, U3, ease(seg(t, S1 + 600, S1 + 2000))); vis = seg(t, S1 + 500, S1 + 600) * (1 - seg(t, S1 + 2050, S1 + 2250)); }
        else { u = 5 * ease(run); vis = seg(t, S2 + 400, S2 + 500) * (1 - seg(t, DUR - 500, DUR - 300)); }
        var xy = along(u);
        dot.setAttribute('cx', xy[0]); dot.setAttribute('cy', xy[1]); dot.setAttribute('opacity', vis);
      }
    };
  };

  /* ---- Joint training slide: the learned residual density before and after joint training ----
     The paper's Figure 3 (left), redrawn from curves traced from the figure image (js/anim-data.js). It sits
     inside a fragment and plays once when that fragment appears. */
  ANIM.jointDens = function (host) {
    var o = svgIn(host), W = o.W, H = o.H, svg = o.svg, F = D.fig3, n = F.joint.length;
    var m = { l: 84, r: 16, t: 12, b: 96 }, XA = -0.7, XB = 0.6, YM = 6.3;
    var sx = function (v) { return m.l + (W - m.l - m.r) * (v - XA) / (XB - XA); };
    var sy = function (v) { return H - m.b - (H - m.t - m.b) * v / YM; };
    function d(arr) {
      var s = '', first = true;
      for (var k = 0; k < n; k++) {
        var x = F.x0 + (F.x1 - F.x0) * k / (n - 1);
        if (x < XA - 1e-9 || x > XB + 1e-9) continue;
        s += (first ? 'M' : 'L') + sx(x).toFixed(1) + ',' + sy(arr[k] / 1000).toFixed(1); first = false;
      }
      return s;
    }
    [0, 2, 4, 6].forEach(function (v) {
      if (v) el('line', { x1: m.l, x2: W - m.r, y1: sy(v), y2: sy(v), stroke: LINE, 'stroke-width': 1.5 }, svg);
      el('text', { x: m.l - 12, y: sy(v) + 10, 'text-anchor': 'end', 'font-size': 27, fill: MUTED }, svg, v);
    });
    [-0.5, -0.25, 0, 0.25, 0.5].forEach(function (v) {
      el('line', { x1: sx(v), x2: sx(v), y1: sy(0), y2: sy(0) + 7, stroke: MUTED, 'stroke-width': 1.5 }, svg);
      el('text', { x: sx(v), y: sy(0) + 38, 'text-anchor': 'middle', 'font-size': 27, fill: MUTED }, svg, String(v).replace('-', '−'));
    });
    window.svgTex(svg, { x: (m.l + W - m.r) / 2, y: H - 12, anchor: 'middle', size: 29, fill: MUTED }, 'residual $r$');
    window.svgTex(svg, { x: 26, y: (m.t + H - m.b) / 2, anchor: 'middle', size: 29, fill: MUTED, rotate: -90, w: 400 }, 'density $p(r)$');
    var dt = d(F['true']);
    var fill = el('path', { d: dt + 'L' + sx(XB) + ',' + sy(0) + 'L' + sx(XA) + ',' + sy(0) + 'Z', fill: '#dfe3ea' }, svg);
    var cT = el('path', { d: dt, fill: 'none', stroke: '#8b93a3', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, svg);
    var cI = el('path', { d: d(F.init), fill: 'none', stroke: ORANGE, 'stroke-width': 3.5, 'stroke-linejoin': 'round', 'stroke-dasharray': '11 8' }, svg);
    var cJ = el('path', { d: d(F.joint), fill: 'none', stroke: NAVY, 'stroke-width': 4, 'stroke-linejoin': 'round' }, svg);
    el('line', { x1: m.l, x2: W - m.r, y1: sy(0), y2: sy(0), stroke: MUTED, 'stroke-width': 2 }, svg);
    var lg = [['실제 noise 분포', '#8b93a3', ''], ['Estimator 초기화 직후', ORANGE, '11 8'], ['Joint training 후', NAVY, '']].map(function (it, k) {
      var g = el('g', {}, svg), y = m.t + 30 + k * 42;
      if (!k) el('rect', { x: m.l + 16, y: y - 20, width: 54, height: 22, fill: '#dfe3ea' }, g);
      el('line', { x1: m.l + 16, x2: m.l + 70, y1: y - (k ? 9 : 20), y2: y - (k ? 9 : 20), stroke: it[1], 'stroke-width': k ? 4 : 2.5, 'stroke-dasharray': it[2] }, g);
      el('text', { x: m.l + 82, y: y, 'font-size': 27, fill: INK2 }, g, it[0]);
      return g;
    });
    return {
      dur: 2200, hold: 2200,
      draw: function (t) {
        var a = seg(t, 0, 500), b = seg(t, 500, 1000), c = seg(t, 1300, 1800);
        fill.setAttribute('opacity', a); cT.setAttribute('opacity', a); lg[0].setAttribute('opacity', a);
        cI.setAttribute('opacity', b); lg[1].setAttribute('opacity', b);
        cJ.setAttribute('opacity', c); lg[2].setAttribute('opacity', c);
      }
    };
  };

  /* ---- training-schedule slide: three stages on one update axis, with the logged cutoff ----
     One step per stage (stops). While a stage plays and while it rests, the bullets of the other two
     stages are dimmed; the first and the last frame show all three. */
  ANIM.sched = function (host) {
    var lis = Array.prototype.slice.call(host.closest('.slide').querySelectorAll('.s-body > ul.bl > li')).slice(0, 3);
    var sched = host.querySelector('.sched');
    var bar1 = sched.querySelector('.bar1'), bar3 = sched.querySelector('.bar3'), bar2 = sched.querySelector('.bar2'), stem = sched.querySelector('.stem');
    [bar1, bar3].forEach(function (b) {          /* pale copy underneath, so the track is visible before it fills */
      var g = b.cloneNode(true); g.classList.add('ghost'); sched.insertBefore(g, b);
    });
    var fill2 = document.createElement('i'); fill2.className = 'fill2'; bar2.insertBefore(fill2, bar2.firstChild);
    var head = document.createElement('div'); head.className = 'playhead'; head.innerHTML = '<span></span>'; sched.appendChild(head);
    var headTxt = head.firstChild;

    /* chart */
    var ch = host.querySelector('[data-cutoff]');
    var o = svgIn(ch), W = o.W, H = o.H, svg = o.svg, C = D.cutoff;
    var m = { l: 116, r: 104, t: 14, b: 60 }, lo = 1.1, hi = 3.0;
    var sx = function (s) { return m.l + (W - m.l - m.r) * (s - 5000) / 25000; };
    var sy = function (v) { return H - m.b - (H - m.t - m.b) * (v - lo) / (hi - lo); };
    [1.5, 2.0, 2.5, 3.0].forEach(function (v) {
      el('line', { x1: m.l, x2: W - m.r, y1: sy(v), y2: sy(v), stroke: LINE, 'stroke-width': 1.5 }, svg);
      el('text', { x: m.l - 14, y: sy(v) + 10, 'text-anchor': 'end', 'font-size': 28, fill: MUTED }, svg, v.toFixed(1));
    });
    el('line', { x1: m.l, x2: W - m.r, y1: sy(lo), y2: sy(lo), stroke: MUTED, 'stroke-width': 2 }, svg);
    [5000, 10000, 15000, 20000, 25000, 30000].forEach(function (s) {
      el('line', { x1: sx(s), x2: sx(s), y1: sy(lo), y2: sy(lo) + 7, stroke: MUTED, 'stroke-width': 1.5 }, svg);
      el('text', { x: sx(s), y: sy(lo) + 40, 'text-anchor': 'middle', 'font-size': 28, fill: MUTED }, svg, fmt(s));
    });
    window.svgTex(svg, { x: 30, y: (m.t + H - m.b) / 2, anchor: 'middle', size: 30, fill: MUTED, rotate: -90, w: 400 }, 'cutoff $\\tilde{\\tau}$');
    var id = 'cc' + Math.random().toString(36).slice(2);
    var clip = el('rect', { x: m.l - 4, y: 0, width: 0, height: H }, el('clipPath', { id: id }, svg));
    var gl = el('g', { 'clip-path': 'url(#' + id + ')' }, svg);
    var SER = [['5%', '#9fb4dc'], ['10%', '#5b7fc4'], ['15%', '#1b3b6d']];
    var ends = el('g', {}, svg);
    SER.forEach(function (s) {
      var pts = C[s[0]];
      el('path', { d: pts.map(function (p, i) { return (i ? 'L' : 'M') + sx(p[0]).toFixed(1) + ',' + sy(p[1]).toFixed(1); }).join(''), fill: 'none', stroke: s[1], 'stroke-width': 3.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, gl);
      el('text', { x: sx(30000) + 14, y: sy(pts[pts.length - 1][1]) + 10, 'font-size': 30, fill: INK2 }, ends, s[0]);
    });
    var cur = el('line', { y1: m.t, y2: sy(lo), stroke: MUTED, 'stroke-width': 1.5, 'stroke-dasharray': '4 5' }, svg);

    /* hover: values at the pointed update */
    var tipG = el('g', { opacity: 0, 'pointer-events': 'none' }, svg);
    var tipLine = el('line', { y1: m.t, y2: sy(lo), stroke: INK2, 'stroke-width': 1.5 }, tipG);
    var tipBox = el('rect', { width: 300, height: 150, rx: 6, fill: INK }, tipG);
    var tipT = [0, 1, 2, 3].map(function (i) { return el('text', { 'font-size': 24, fill: '#fff', style: 'font-variant-numeric:tabular-nums' }, tipG); });
    function near(pts, s) { var b = pts[0]; pts.forEach(function (p) { if (Math.abs(p[0] - s) < Math.abs(b[0] - s)) b = p; }); return b[1]; }
    svg.addEventListener('mousemove', function (e) {
      var r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W;
      var s = 5000 + 25000 * (x - m.l) / (W - m.l - m.r);
      if (s < 5000 || s > 30000) { tipG.setAttribute('opacity', 0); return; }
      var bx = x > W - 420 ? x - 314 : x + 14;
      tipLine.setAttribute('x1', x); tipLine.setAttribute('x2', x);
      tipBox.setAttribute('x', bx); tipBox.setAttribute('y', m.t + 6);
      tipT[0].textContent = 'update ' + fmt(s) + ' · cutoff';
      SER.forEach(function (q, i) { tipT[i + 1].textContent = 'outlier ' + q[0] + '   ' + near(C[q[0]], s).toFixed(2); });
      tipT.forEach(function (tt, i) { tt.setAttribute('x', bx + 16); tt.setAttribute('y', m.t + 42 + i * 32); });
      tipG.setAttribute('opacity', 1);
    });
    svg.addEventListener('mouseleave', function () { tipG.setAttribute('opacity', 0); });

    var T = { s1: [300, 1500], s2: [1700, 3100], s3: [3300, 7300] }, ST1 = 1500, ST2 = 3200, DUR = 7700;
    return {
      dur: DUR, hold: 0, stops: [ST1, ST2],
      draw: function (t) {
        var act = [seg(t, 100, 400) * (1 - seg(t, ST1, ST1 + 300)), seg(t, ST1, ST1 + 300) * (1 - seg(t, ST2, ST2 + 300)), seg(t, ST2, ST2 + 300) * (1 - seg(t, DUR - 300, DUR))];
        lis.forEach(function (li, j) { li.style.opacity = (1 - 0.7 * Math.min(1, act[0] + act[1] + act[2] - act[j])).toFixed(3); });
        var p1 = seg(t, T.s1[0], T.s1[1]), p2 = seg(t, T.s2[0], T.s2[1]), p3 = seg(t, T.s3[0], T.s3[1]);
        var upd = 5000 * p1 + 25000 * p3, frac = upd / 30000 * 100;
        bar1.style.clipPath = 'inset(0 ' + (100 - p1 * 100) + '% 0 0)';
        bar3.style.clipPath = 'inset(0 ' + (100 - p3 * 100) + '% 0 0)';
        head.style.left = frac + '%';
        head.style.opacity = t >= T.s3[1] + 250 ? 0 : 1;
        headTxt.textContent = 'PINN update ' + fmt(upd) + (t > ST1 && p3 <= 0 ? ' · 고정' : '');
        headTxt.style.transform = 'translateX(' + (frac < 12 ? '0' : frac > 88 ? '-100%' : '-50%') + ')';
        var in2 = seg(t, T.s2[0] - 200, T.s2[0] + 150);
        stem.style.transform = 'scaleY(' + in2 + ')';
        bar2.style.opacity = 0.3 + 0.7 * in2;
        fill2.style.width = (p2 * 100) + '%';
        fill2.style.opacity = p2 >= 1 ? Math.max(0.45, 1 - seg(t, T.s2[1], T.s2[1] + 400)) : 1;
        clip.setAttribute('width', p3 > 0 ? sx(5000 + 25000 * p3) - m.l + 6 : 0);
        cur.setAttribute('x1', sx(5000 + 25000 * p3)); cur.setAttribute('x2', sx(5000 + 25000 * p3));
        cur.setAttribute('opacity', p3 > 0 && p3 < 1 ? 1 : 0);
        ends.setAttribute('opacity', seg(t, T.s3[1], T.s3[1] + 300));
      }
    };
  };

  /* ---------- player ---------- */
  var players = [];
  var qs = new URLSearchParams(location.search);
  var AT = qs.has('at') ? parseFloat(qs.get('at')) : null;
  function isStatic() { return !!(window.Deck && window.Deck.isStatic); }
  function stop(p) { if (p.raf) cancelAnimationFrame(p.raf); p.raf = 0; }
  function rest(p, t) { stop(p); p.draw(t); }
  /* play from -> to; delay lets the slide fade in first */
  function run(p, from, to, delay) {
    stop(p);
    if (isStatic()) { p.draw(p.dur); return; }
    p.draw(from);
    if (to <= from) return;
    var t0 = null;
    function frame(now) {
      if (t0 === null) t0 = now + (delay || 0);
      var t = Math.min(to, Math.max(from, from + now - t0));
      p.draw(t);
      p.raf = t < to ? requestAnimationFrame(frame) : 0;
    }
    p.raf = requestAnimationFrame(frame);
  }
  function wrapOf(node) { return node.closest('.slide-wrap'); }
  function isActive(p) { var w = wrapOf(p.host); return !!(w && w.classList.contains('active')); }
  /* 0: hidden behind a fragment not yet shown, 1: shown and waiting at the hold frame, 2: its own step taken,
     3, 4, ...: one more for each marker of a multi-step animation (js/deck.js turns them on in order) */
  function stateOf(p) {
    if (!p.host.classList.contains('on')) return (!p.gate || p.gate.classList.contains('on')) ? 1 : 0;
    return 2 + p.marks.filter(function (m) { return m.classList.contains('on'); }).length;
  }
  function frameOf(p, s) { return s <= 0 ? 0 : s === 1 ? p.hold : s - 2 < p.stops.length ? p.stops[s - 2] : p.dur; }
  function replay(p) { run(p, frameOf(p, p.state - 1), frameOf(p, p.state), 0); }
  /* the element whose step comes next for this animation, if any */
  function nextStep(p) {
    if (!p.host.classList.contains('on')) return p.host.dataset.f ? p.host : null;
    return p.marks.filter(function (m) { return !m.classList.contains('on'); })[0] || null;
  }
  function overview() { return document.body.classList.contains('overview'); }
  function enter(p) {
    p.state = stateOf(p); p.on = p.state >= 2;
    if (p.state === 1 && !p.gate) run(p, p.start || 0, p.hold, p.start ? 150 : 450); else rest(p, frameOf(p, p.state));
  }

  window.renderAnims = function () {
    if (AT !== null) document.body.classList.add('at');
    document.querySelectorAll('[data-anim]').forEach(function (host) {
      var make = ANIM[host.dataset.anim];
      if (!make) return;
      var p;
      try { p = make(host); } catch (e) { if (window.console) console.error('anim ' + host.dataset.anim, e); return; }
      p.host = host; p.raf = 0; p.gate = host.parentElement.closest('.frag');
      p.stops = p.stops || [];
      p.marks = Array.prototype.slice.call(host.querySelectorAll('i.frag'));
      p.state = stateOf(p); p.on = p.state >= 2;
      p.draw(AT !== null ? p.dur * AT : p.dur);
      players.push(p);
      var slide = host.closest('.slide');
      slide.addEventListener('slide:enter', function () { enter(p); });
      slide.addEventListener('slide:leave', function () { rest(p, p.dur); });
      slide.addEventListener('slide:step', function (e) {
        var s = stateOf(p), prev = p.state;
        if (s === prev) return;
        p.state = s; p.on = s >= 2;
        if (!isActive(p) || isStatic()) return;
        if (s === prev + 1 && e.detail && e.detail.how === 'next') run(p, frameOf(p, prev), frameOf(p, s), 0);
        else rest(p, frameOf(p, s));
      });
      host.addEventListener('click', function () {
        if (overview() || isStatic()) return;
        var nx = nextStep(p);
        if (nx) { if (window.Deck && window.Deck.takeStep) window.Deck.takeStep(nx); }
        else if (p.on) replay(p);
      });
      host.title = '→ 또는 클릭: 재생 · R: 다시 재생';
      if (isActive(p) && !isStatic() && AT === null) enter(p);
    });
  };
  /* R: play again what has been played on this slide; if nothing has, take the next step */
  window.replayAnims = function () {
    if (overview() || isStatic()) return;
    var here = players.filter(isActive), played = here.filter(function (p) { return p.on; });
    if (played.length) played.forEach(replay);
    else if (here.length && window.Deck && window.Deck.takeStep) window.Deck.takeStep(here[0].host);
  };
})();
