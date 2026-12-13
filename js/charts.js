/* Renders window.CHARTS into [data-chart] and window.TABLES into [data-table].
   Plain SVG, no dependencies. Entrance animation is driven by CSS (.slide-wrap.active). */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';

  function svgEl(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function text(parent, x, y, str, cls, anchor) {
    if (String(str).indexOf('$') >= 0) {
      var ax = cls === 'ax-label';
      return window.svgTex(parent, { x: x, y: y, size: ax ? 29 : 27, fill: ax ? 'var(--ink-2)' : 'var(--muted)', anchor: anchor || 'middle', w: 300 }, str);
    }
    var t = svgEl('text', { x: x, y: y, 'text-anchor': anchor || 'middle', 'class': cls || '' }, parent);
    t.textContent = str;
    return t;
  }
  function legend(host, series, line) {
    var l = document.createElement('div');
    l.className = 'legend';
    series.forEach(function (s) {
      var span = document.createElement('span');
      span.innerHTML = '<i class="' + (line ? 'ln' : '') + '" style="background:' + s.color + '"></i>' + window.texHTML(s.name);
      l.appendChild(span);
    });
    host.appendChild(l);
  }
  function tipFor(host) {
    var tip = document.createElement('div');
    tip.className = 'tip';
    host.appendChild(tip);
    return {
      show: function (x, y, html) { tip.innerHTML = html; tip.style.left = x + 'px'; tip.style.top = (y - 10) + 'px'; tip.style.display = 'block'; },
      hide: function () { tip.style.display = 'none'; }
    };
  }
  function setup(host) {
    host.classList.add('chart');
    host.style.display = 'flex';
    host.style.flexDirection = 'column';
  }
  function plotBox(host) {
    var box = document.createElement('div');
    box.style.cssText = 'flex:1;min-height:0;position:relative';
    host.appendChild(box);
    return box;
  }

  /* ---------- grouped bar chart ---------- */
  function bar(host, spec) {
    setup(host);
    if (spec.series.length > 1) legend(host, spec.series, false);
    var box = plotBox(host);
    var W = box.offsetWidth, H = box.offsetHeight;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img' }, box);
    var m = { l: 86, r: 8, t: 42, b: 56 };
    var pw = W - m.l - m.r, ph = H - m.t - m.b;
    var y = function (v) { return m.t + ph - v / spec.max * ph; };
    var axDec = spec.axisDec !== undefined ? spec.axisDec : 2;

    for (var v = 0; v <= spec.max + 1e-9; v += spec.step) {
      svgEl('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), 'class': 'grid' }, svg);
      text(svg, m.l - 14, y(v) + 9, v.toFixed(axDec), '', 'end');
    }
    var tip = tipFor(box);
    var nc = spec.cats.length, ns = spec.series.length;
    var gw = pw / nc, inner = gw * (spec.inner || 0.76), bw = Math.min((inner - 2 * (ns - 1)) / ns, 92);
    var used = bw * ns + 2 * (ns - 1);
    var idx = 0;
    spec.cats.forEach(function (cat, ci) {
      var gx = m.l + gw * ci + (gw - used) / 2;
      spec.series.forEach(function (s, si) {
        var val = s.vals[ci], x = gx + si * (bw + 2), top = y(val), h = m.t + ph - top, r = Math.min(4, h);
        var d = 'M' + x + ',' + (top + h) + 'V' + (top + r) + 'Q' + x + ',' + top + ' ' + (x + r) + ',' + top +
          'H' + (x + bw - r) + 'Q' + (x + bw) + ',' + top + ' ' + (x + bw) + ',' + (top + r) + 'V' + (top + h) + 'Z';
        var p = svgEl('path', { d: d, fill: s.color, 'class': 'bar' }, svg);
        p.style.setProperty('--i', idx);
        var lab = text(svg, x + bw / 2, top - 10, val.toFixed(spec.dec), 'val' + (s.hi ? ' hi' : ''));
        lab.style.setProperty('--i', idx);
        if (spec.valSize) lab.style.fontSize = spec.valSize + 'px';
        var hit = svgEl('rect', { x: x - 1, y: m.t, width: bw + 2, height: ph, 'class': 'hit' }, svg);
        hit.addEventListener('mouseenter', function () {
          tip.show(x + bw / 2, top - 18, '<b>' + window.texHTML(s.name) + '</b> · ' + window.texHTML(cat) + '<br>' + val);
          p.setAttribute('opacity', '.82');
        });
        hit.addEventListener('mouseleave', function () { tip.hide(); p.removeAttribute('opacity'); });
        idx++;
      });
      text(svg, m.l + gw * ci + gw / 2, H - 14, cat, 'ax-label');
    });
    svgEl('line', { x1: m.l, x2: W - m.r, y1: y(0), y2: y(0), 'class': 'base' }, svg);
  }

  /* ---------- line chart (one small multiple) ---------- */
  function line(host, spec) {
    setup(host);
    var box = plotBox(host);
    var W = box.offsetWidth, H = box.offsetHeight;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img' }, box);
    var m = { l: 72, r: 100, t: 14, b: 44 };
    var pw = W - m.l - m.r, ph = H - m.t - m.b;
    var n = spec.cats.length;
    var x = function (i) { return m.l + pw * (0.12 + 0.76 * i / (n - 1)); };
    var y = function (v) { return m.t + ph - v / spec.max * ph; };
    for (var v = 0; v <= spec.max + 1e-9; v += spec.step) {
      svgEl('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), 'class': v === 0 ? 'base' : 'grid' }, svg);
      text(svg, m.l - 12, y(v) + 9, v.toFixed(1), '', 'end');
    }
    spec.cats.forEach(function (c, i) { text(svg, x(i), H - 8, c, ''); });
    var t = text(svg, m.l + 14, m.t + 28, spec.title, 'ax-label', 'start');
    t.style.fontWeight = 500;
    var tip = tipFor(box);
    spec.series.forEach(function (s) {
      var d = s.vals.map(function (val, i) { return (i ? 'L' : 'M') + x(i) + ',' + y(val); }).join('');
      svgEl('path', { d: d, fill: 'none', stroke: s.color, 'stroke-width': s.hi ? 5 : 3.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', pathLength: 1, 'class': 'ln' }, svg);
      s.vals.forEach(function (val, i) {
        var c = svgEl('circle', { cx: x(i), cy: y(val), r: s.hi ? 6.5 : 5.5, fill: s.color, stroke: '#fff', 'stroke-width': 2, 'class': 'pt' }, svg);
        var hit = svgEl('circle', { cx: x(i), cy: y(val), r: 14, 'class': 'hit' }, svg);
        hit.addEventListener('mouseenter', function () { tip.show(x(i), y(val) - 10, '<b>' + window.texHTML(s.name) + '</b> · ' + spec.cats[i] + '<br>' + val.toFixed(3)); c.setAttribute('r', 8); });
        hit.addEventListener('mouseleave', function () { tip.hide(); c.setAttribute('r', s.hi ? 6.5 : 5.5); });
      });
      if (s.hi) {
        var last = s.vals[n - 1];
        text(svg, x(n - 1) + 14, y(last) + 9, last.toFixed(3), 'val hi', 'start');
      }
    });
  }

  /* ---------- tables ---------- */
  /* a standard deviation written after the mean, as in '0.305 (0.028)', is set smaller */
  function sd(html) { return html.replace(/^([\d.]+) (\([\d.]+\))$/, '$1<small class="sd">$2</small>'); }
  function table(host, spec) {
    var t = document.createElement('table');
    t.className = 't ' + (spec.cls || '');
    var h = '<thead><tr>' + spec.head.map(function (c) { return '<th>' + window.texHTML(c) + '</th>'; }).join('') + '</tr></thead><tbody>';
    spec.rows.forEach(function (r, ri) {
      h += '<tr' + ((spec.hl || []).indexOf(ri) >= 0 ? ' class="hl"' : '') + '>' +
        r.map(function (c, ci) { return '<td' + (spec.bestCol === ci ? ' class="best"' : '') + '>' + sd(window.texHTML(c)) + '</td>'; }).join('') + '</tr>';
    });
    t.innerHTML = h + '</tbody>';
    host.appendChild(t);
  }

  window.renderCharts = function () {
    document.querySelectorAll('[data-chart]').forEach(function (host) {
      var spec = window.CHARTS[host.dataset.chart];
      if (!spec) return;
      (spec.type === 'line' ? line : bar)(host, spec);
    });
    document.querySelectorAll('[data-table]').forEach(function (host) {
      var spec = window.TABLES[host.dataset.table];
      if (spec) table(host, spec);
    });
    document.querySelectorAll('[data-legend]').forEach(function (host) {
      var spec = window.CHARTS[host.dataset.legend];
      if (spec) legend(host, spec.series, spec.type === 'line');
    });
  };
})();
