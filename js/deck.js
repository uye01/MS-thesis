/* Slide engine: scaling, navigation, fragments, overview, notes, print.
   No dependencies. Slides are <section class="slide"> elements inside .stage. */

/* Math in labels: '$...$' parts of a string are typeset by KaTeX, the rest is plain text. */
window.texHTML = function (s) {
  return String(s).split('$').map(function (p, i) {
    if (i % 2 && window.katex) { try { return window.katex.renderToString(p, { throwOnError: false }); } catch (e) { return p; } }
    return p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }).join('');
};
/* An SVG label that may hold math. a: { x, y (baseline), size, fill, anchor, rotate, w }, as for <text>. */
window.svgTex = function (parent, a, str) {
  var NS = 'http://www.w3.org/2000/svg', size = a.size || 28, w = a.w || 640, h = Math.round(size * 2.2);
  var anchor = a.anchor || 'start';
  var fo = document.createElementNS(NS, 'foreignObject');
  fo.setAttribute('x', anchor === 'end' ? a.x - w : anchor === 'middle' ? a.x - w / 2 : a.x);
  fo.setAttribute('y', a.y - h / 2 - size * 0.36);
  fo.setAttribute('width', w);
  fo.setAttribute('height', h);
  fo.setAttribute('pointer-events', 'none');
  if (a.rotate) fo.setAttribute('transform', 'rotate(' + a.rotate + ' ' + a.x + ' ' + a.y + ')');
  var d = document.createElement('div');
  d.style.cssText = 'height:' + h + 'px;line-height:' + h + 'px;font-size:' + size + 'px;white-space:nowrap;color:' + (a.fill || 'inherit') +
    ';text-align:' + (anchor === 'end' ? 'right' : anchor === 'middle' ? 'center' : 'left');
  d.innerHTML = window.texHTML(str);
  fo.appendChild(d);
  parent.appendChild(fo);
  return fo;
};

(function () {
  'use strict';

  var W = 1920, H = 1080;
  var FOOT = '서울대학교 산업공학과 DSBA 연구실 - 김한결 석사과정';

  var qs = new URLSearchParams(location.search);
  var PRINT = qs.has('print');
  var STATIC = qs.has('static');

  var stage = document.querySelector('.stage');
  var slides = Array.prototype.slice.call(stage.querySelectorAll('section.slide'));
  var wraps = [];
  var cur = -1;

  /* ---- build chrome around each slide ---- */
  var tocSrc = stage.querySelector('.toc');   /* the contents list on slide 2; section covers show a copy */
  slides.forEach(function (s, i) {
    var n = i + 1;
    if (tocSrc && s.classList.contains('divider') && s.dataset.sec) {
      var toc = tocSrc.cloneNode(true);
      toc.className = 'toc';
      toc.removeAttribute('style');
      Array.prototype.forEach.call(toc.querySelectorAll('.t'), function (t, k) { t.classList.toggle('cur', k === +s.dataset.sec - 1); });
      s.appendChild(toc);
    }
    var plain = !s.classList.contains('cover') && !s.classList.contains('divider');

    if (plain) {
      var body = document.createElement('div');
      body.className = 's-body';
      var notes = s.querySelector(':scope > aside.notes');
      Array.prototype.slice.call(s.childNodes).forEach(function (c) { if (c !== notes) body.appendChild(c); });

      var sec = document.createElement('div');
      sec.className = 's-sec';
      var secTxt = s.dataset.section || '', sm = /^(\d+)\s*·\s*(.+)$/.exec(secTxt);
      if (sm) {
        /* numbered section: ticks for the sections passed, the current one and those to come */
        var nSec = tocSrc ? tocSrc.querySelectorAll('.t').length : 5, ticks = '';
        for (var q = 1; q <= nSec; q++) ticks += '<i class="' + (q < +sm[1] ? 'done' : q === +sm[1] ? 'on' : '') + '"></i>';
        sec.innerHTML = '<span class="s-prog">' + ticks + '</span><span><b>' + sm[1] + '</b>' + sm[2] + '</span>';
      } else { sec.textContent = secTxt; sec.classList.add('plain'); }
      var h = document.createElement('h2');
      h.className = 's-title';
      h.innerHTML = s.dataset.title || '';
      var m = document.createElement('p');
      m.className = 's-msg';
      m.innerHTML = s.dataset.msg || '';
      s.insertBefore(body, s.firstChild);
      s.insertBefore(m, body);
      s.insertBefore(h, m);
      s.insertBefore(sec, h);
      if (!s.dataset.msg) { m.style.display = 'none'; s.classList.add('nomsg'); }
    }
    if (!s.classList.contains('cover')) {
      var foot = document.createElement('div');
      foot.className = 's-foot';
      foot.innerHTML = '<span>' + FOOT + '</span><span>' + n + '</span>';
      s.appendChild(foot);
    }

    var w = document.createElement('div');
    w.className = 'slide-wrap';
    w.dataset.n = n;
    stage.insertBefore(w, s);
    w.appendChild(s);
    wraps.push(w);
    w.addEventListener('click', function () {
      if (document.body.classList.contains('overview')) { toggleOverview(false); go(i, true); }
    });
  });

  /* ---- UI outside the stage ---- */
  function el(tag, cls, html) { var e = document.createElement(tag); e.className = cls; if (html) e.innerHTML = html; return e; }
  var progress = el('div', 'progress');
  var nav = el('div', 'nav', '<button data-a="prev" title="이전 (←)">‹</button><button data-a="next" title="다음 (→)">›</button>' +
    '<button data-a="grid" title="전체 보기 (O)">▦</button><button data-a="notes" title="발표 노트 (N)">✎</button>' +
    '<button data-a="full" title="전체 화면 (F)">⛶</button><button data-a="help" title="도움말 (?)">?</button>');
  var notesPanel = el('div', 'notes-panel', '<div class="lbl">SPEAKER NOTES</div><div class="txt"></div>');
  var help = el('div', 'help',
    '<div class="card"><h2>단축키</h2><table>' +
    '<tr><td><kbd>→</kbd><kbd>Space</kbd><kbd>PgDn</kbd></td><td>다음 (설명 애니메이션 재생 포함)</td></tr>' +
    '<tr><td><kbd>←</kbd><kbd>PgUp</kbd></td><td>이전</td></tr>' +
    '<tr><td><kbd>Home</kbd><kbd>End</kbd></td><td>처음 / 마지막</td></tr>' +
    '<tr><td>숫자 + <kbd>Enter</kbd></td><td>해당 슬라이드로 이동</td></tr>' +
    '<tr><td><kbd>O</kbd></td><td>전체 보기</td></tr>' +
    '<tr><td><kbd>N</kbd></td><td>발표 노트</td></tr>' +
    '<tr><td><kbd>F</kbd></td><td>전체 화면</td></tr>' +
    '<tr><td><kbd>R</kbd></td><td>애니메이션 다시 재생</td></tr>' +
    '<tr><td><kbd>?</kbd></td><td>이 도움말</td></tr>' +
    '</table><div style="margin-top:10px;color:#8fa0c0;font-size:14px">PDF 저장: 주소 뒤에 ?print 를 붙여 연 뒤 브라우저 인쇄</div></div>');
  document.body.appendChild(progress);
  document.body.appendChild(nav);
  document.body.appendChild(notesPanel);
  document.body.appendChild(help);

  /* ---- scaling ---- */
  function fit() {
    if (PRINT || document.body.classList.contains('overview')) { stage.style.transform = ''; return; }
    var s = Math.min(window.innerWidth / W, window.innerHeight / H);
    stage.style.transform = 'scale(' + s + ') translate(-50%, -50%)';
  }

  /* ---- fragments ---- */
  /* a step is a .frag that appears, or an animation ([data-anim] with data-f) that plays (js/anim.js) */
  function frags(i) {
    return Array.prototype.slice.call(slides[i].querySelectorAll('.frag, [data-anim][data-f]')).sort(function (a, b) {
      return (+a.dataset.f || 0) - (+b.dataset.f || 0);
    });
  }
  function fragSteps(i) {
    var seen = [];
    frags(i).forEach(function (f) { var k = +f.dataset.f || 0; if (seen.indexOf(k) < 0) seen.push(k); });
    return seen;
  }
  function setFragStep(i, step, how) {
    var steps = fragSteps(i);
    frags(i).forEach(function (f) {
      f.classList.toggle('on', steps.indexOf(+f.dataset.f || 0) < step);
    });
    slides[i].dataset.step = step;
    slides[i].dispatchEvent(new CustomEvent('slide:step', { detail: { step: step, how: how || 'jump' } }));
  }
  /* take the step that turns `node` on, but only when it is the very next one */
  function takeStep(node) {
    var steps = fragSteps(cur), st = +slides[cur].dataset.step || 0;
    if (slides[cur].contains(node) && steps.indexOf(+node.dataset.f || 0) === st) setFragStep(cur, st + 1, 'next');
  }

  /* ---- navigation ---- */
  function go(i, allFrags) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    var changed = i !== cur;
    /* a slide marked data-cont repeats the layout of the slide before it and changes one part of it:
       switch between the two without the fade, so that the parts that stay do not blink */
    if (changed && cur >= 0 && Math.abs(i - cur) === 1 && slides[Math.max(i, cur)].hasAttribute('data-cont')) {
      stage.classList.add('cut');
      requestAnimationFrame(function () { requestAnimationFrame(function () { stage.classList.remove('cut'); }); });
    }
    if (changed && cur >= 0) {
      wraps[cur].classList.remove('active');
      slides[cur].dispatchEvent(new CustomEvent('slide:leave'));
    }
    cur = i;
    wraps[i].classList.add('active');
    setFragStep(i, allFrags ? fragSteps(i).length : 0);
    progress.style.width = ((i + 1) / slides.length * 100) + '%';
    var n = slides[i].querySelector('aside.notes');
    notesPanel.querySelector('.txt').textContent = n ? n.textContent.trim() : '(노트 없음)';
    if (location.hash !== '#' + (i + 1)) { try { history.replaceState(null, '', '#' + (i + 1)); } catch (e) { /* sandboxed frame */ } }
    document.title = (i + 1) + ' / ' + slides.length + ' · naPINN';
    if (changed) slides[i].dispatchEvent(new CustomEvent('slide:enter'));
  }
  function next() {
    var steps = fragSteps(cur).length, st = +slides[cur].dataset.step || 0;
    if (st < steps) setFragStep(cur, st + 1, 'next');
    else if (cur < slides.length - 1) go(cur + 1, false);
  }
  function prev() {
    var st = +slides[cur].dataset.step || 0;
    if (st > 0) setFragStep(cur, st - 1, 'prev');
    else if (cur > 0) go(cur - 1, true);
  }
  function toggleOverview(on) {
    var b = document.body;
    if (on === undefined) on = !b.classList.contains('overview');
    b.classList.toggle('overview', on);
    fit();
    if (on) wraps[cur].scrollIntoView({ block: 'center' });
    else window.scrollTo(0, 0);
  }

  function toggleFull() {
    try {
      var p = document.fullscreenElement ? document.exitFullscreen()
        : (document.documentElement.requestFullscreen && document.documentElement.requestFullscreen());
      if (p && p.catch) p.catch(function () { /* refused by the host frame */ });
    } catch (e) { /* not available */ }
  }

  var numBuf = '';
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key;
    if (document.body.classList.contains('help-on')) { document.body.classList.remove('help-on'); return; }
    if (/^[0-9]$/.test(k)) { numBuf += k; return; }
    if (k === 'Enter' && numBuf) { go(parseInt(numBuf, 10) - 1, false); numBuf = ''; e.preventDefault(); return; }
    numBuf = '';
    switch (k) {
      case 'ArrowRight': case 'ArrowDown': case 'PageDown': case ' ': case 'Enter':
        if (document.body.classList.contains('overview')) return;
        next(); e.preventDefault(); break;
      case 'ArrowLeft': case 'ArrowUp': case 'PageUp': case 'Backspace':
        if (document.body.classList.contains('overview')) return;
        prev(); e.preventDefault(); break;
      case 'Home': go(0, false); break;
      case 'End': go(slides.length - 1, false); break;
      case 'o': case 'O': toggleOverview(); break;
      case 'Escape': if (document.body.classList.contains('overview')) toggleOverview(false); break;
      case 'n': case 'N': document.body.classList.toggle('notes-on'); break;
      case 'f': case 'F':
        toggleFull();
        break;
      case 'r': case 'R': if (window.replayAnims) window.replayAnims(); break;
      case '?': case 'h': case 'H': document.body.classList.add('help-on'); break;
    }
  });
  nav.addEventListener('click', function (e) {
    var a = e.target.dataset.a;
    if (a === 'prev') prev(); else if (a === 'next') next();
    else if (a === 'grid') toggleOverview(); else if (a === 'help') document.body.classList.add('help-on');
    else if (a === 'notes') document.body.classList.toggle('notes-on'); else if (a === 'full') toggleFull();
  });
  help.addEventListener('click', function () { document.body.classList.remove('help-on'); });

  /* show nav buttons briefly on mouse move */
  var uiTimer;
  document.addEventListener('mousemove', function () {
    document.body.classList.add('show-ui');
    clearTimeout(uiTimer);
    uiTimer = setTimeout(function () { document.body.classList.remove('show-ui'); }, 1800);
  });

  /* touch swipe */
  var tx = null;
  document.addEventListener('touchstart', function (e) { tx = e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (tx === null) return;
    var dx = e.changedTouches[0].clientX - tx; tx = null;
    if (Math.abs(dx) > 50) { if (dx < 0) next(); else prev(); }
  });

  window.addEventListener('resize', fit);
  window.addEventListener('hashchange', function () {
    var n = parseInt(location.hash.slice(1), 10);
    if (n && n - 1 !== cur) go(n - 1, false);
  });

  /* ---- init ---- */
  window.Deck = { go: go, next: next, prev: prev, takeStep: takeStep, slides: slides, isStatic: PRINT || STATIC };

  if (PRINT) {
    document.documentElement.classList.add('print');
    document.body.classList.add('print');
    /* ?print=5-12 keeps only that range (used for checking renders) */
    var r = (qs.get('print') || '').match(/^(\d+)(?:-(\d+))?$/);
    if (r) {
      var a = +r[1], b = +(r[2] || r[1]);
      wraps.forEach(function (w, i) { if (i + 1 < a || i + 1 > b) w.style.display = 'none'; });
    }
    wraps.forEach(function (w) { w.classList.add('active'); });
    slides.forEach(function (s, i) { setFragStep(i, 99); });
  } else {
    if (STATIC) document.body.classList.add('static');
    fit();
    var start = parseInt(location.hash.slice(1), 10);
    go(start ? start - 1 : 0, STATIC);
  }
})();
