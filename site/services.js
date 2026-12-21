/* Benjamin Home Service: behaviour shared by the six service pages (boilers, furnaces, heat-pumps, central-air, water-heaters, tune-ups).
   Load order on a page:  media/media.js, media/sp-media.js, site.js, services.js.
   1. The season (the same rule as the home page): <body data-season="heat|cool">; May to September = cool; ?season= overrides.
   2. The small interactions. Everything is a class or attribute change answered by CSS transitions; nothing runs at rest
      and nothing depends on Reduce Motion.
        [data-pick]                    a picker: one of several is chosen
          [data-pick-i]                the buttons, in order (aria-pressed is kept in step; the row .sv-opt gets .on)
          [data-pick-pic] > *          the pictures, same order (.on)
          [data-pick-show="n"]         anything shown only for choice n (.on)
          [data-pick-cap]              a caption line; text comes from the chosen button's data-cap
          data-pick-season             choose 0 from October to April and 1 from May to September (Connecticut time)
          data-pick-hover              a mouse pointing at a button chooses it
          a button's id in the address (#thermostats) chooses it on arrival
        [data-checks]                  a checklist of checkboxes; [data-checks-msg] > [data-n="0|some|all"] is the line shown
   3. Boilers and Heat pumps: the opening film stage (<section class="sp-hero" data-film="boiler|heatpump">) and the
      labelled parts with leader lines (.parts-grid). One script for both pages. */
(function () {
  var mo = new Date().getMonth(), season = new URLSearchParams(location.search).get('season');
  if (season !== 'heat' && season !== 'cool') season = mo >= 4 && mo <= 8 ? 'cool' : 'heat';
  document.body.dataset.season = season;

  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- pickers ---------- */
  $$('[data-pick]').forEach(function (root) {
    var mine = function (s) { return $$(s, root).filter(function (el) { return el.closest('[data-pick]') === root; }); };
    var btns = mine('[data-pick-i]'), picBox = mine('[data-pick-pic]')[0], pics = picBox ? Array.prototype.slice.call(picBox.children) : [], shows = mine('[data-pick-show]'), cap = mine('[data-pick-cap]')[0];
    var cur = -1;
    var set = function (i) {
      if (i === cur || i < 0 || i >= btns.length) return; cur = i;
      btns.forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === i)); var row = b.closest('.sv-opt'); if (row) row.classList.toggle('on', k === i); });
      pics.forEach(function (p, k) { p.classList.toggle('on', k === i); });
      shows.forEach(function (el) { el.classList.toggle('on', +el.dataset.pickShow === i); });
      if (cap) cap.textContent = btns[i].dataset.cap || '';
    };
    var start = +(root.dataset.pickDefault || 0);
    if (root.hasAttribute('data-pick-season')) {
      try { var m = +new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'numeric' }).format(new Date()); start = m >= 5 && m <= 9 ? 1 : 0; } catch (e) { start = 0; }
    }
    var fromHash = function () { var id = location.hash.slice(1); if (!id) return false; var k = btns.findIndex(function (b) { return b.id === id || (b.closest('.sv-opt') || {}).id === id; }); if (k < 0) return false; set(k); return true; };
    if (!fromHash()) set(start);
    addEventListener('hashchange', fromHash);
    btns.forEach(function (b, i) {
      b.addEventListener('click', function () { set(i); });
      b.addEventListener('focus', function () { if (b.matches(':focus-visible')) set(i); });
      if (root.hasAttribute('data-pick-hover')) b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') set(i); });
    });
  });

  /* ---------- checklists ---------- */
  $$('[data-checks]').forEach(function (root) {
    var boxes = $$('input[type=checkbox]', root), msgs = $$('[data-checks-msg] > *', root), count = $$('[data-checks-n]', root)[0];
    var up = function () { var n = boxes.filter(function (b) { return b.checked; }).length, key = n === 0 ? '0' : n === boxes.length ? 'all' : 'some';
      if (count) count.textContent = n; msgs.forEach(function (m) { m.classList.toggle('on', m.dataset.n === key); }); };
    boxes.forEach(function (b) { b.addEventListener('change', up); }); up();
  });
})();

(() => {
  const B = window.BHS; if (!B) return; const { $, $$, seg } = B, R = B.ROOT, SP = window.BHS_SP || {};
  const mqPhone = matchMedia('(max-width:900px), (orientation:portrait) and (max-width:1100px)');

  /* ---------- opening film: the closed unit -> its cover comes off -> the camera moves in.
     In screens of scroll: words leave 0.02 -> 0.3; film 0.05 -> 0.92; the closing line starts by itself at 0.86. ---------- */
  const hero = $('.sp-hero[data-film]');
  if (hero) { const name = hero.dataset.film, st = $('.sp-stage', hero), copy = $('.sp-copy', hero), shade = $('.sp-shade', hero), end = B.mkGroup($('.sp-end', hero));
    const n = (B.MEDIA.films && B.MEDIA.films[name]) || (SP.films && SP.films[name]) || +hero.dataset.frames;
    let F = null; try { F = B.Film($('canvas', hero), { base: R + 'film/', d: name + '-d/', m: name + '-m/', n }); } catch (e) { /* the poster stays */ }
    let shK = -1;
    B.stage({ sec: hero, pin: st, films: [F], update(p, L) { const s = p * L;
      B.setExit(copy, seg(s, 0.02, 0.3), 0, 24);
      if (F) F.set(seg(s, 0.05, 0.92));
      const k = Math.round((1 - seg(s, 0.1, 0.4) * (1 - seg(s, 0.74, 0.9))) * 50) / 50; if (k !== shK) { shK = k; shade.style.opacity = k; }
      B.gate(end, s >= 0.86, s < 0.78);
    } }); }

  /* ---------- labelled parts: leader lines from each name to its part (name + line + one sentence).
     They draw one by one when the section is reached, and stay. Pointing at a name lights its part. ---------- */
  const grid = $('.parts-grid'); if (!grid) return;
  const fig = $('.parts-fig', grid), svg = $('.parts-svg', grid), parts = $$('.part', grid), NS = 'http://www.w3.org/2000/svg';
  const G = B.mkGroup(grid); let lines = [], cur = -1;
  /* the dots live inside the picture (so they stay on their parts while it is pinned on phones); the lines are drawn on wide screens */
  const dots = parts.map((el) => { const i = document.createElement('i'); i.className = 'pdot'; i.style.left = (+el.dataset.x * 100).toFixed(2) + '%'; i.style.top = (+el.dataset.y * 100).toFixed(2) + '%'; fig.appendChild(i); return i; });
  const mark = (i) => { cur = i; grid.classList.toggle('focus', i >= 0); parts.forEach((el, k) => el.classList.toggle('on', k === i)); dots.forEach((g, k) => g.classList.toggle('on', k === i)); lines.forEach((g, k) => g.classList.toggle('on', k === i)); };
  const build = () => { const gr = grid.getBoundingClientRect(), fr = fig.getBoundingClientRect(), ph = mqPhone.matches;
    svg.setAttribute('viewBox', '0 0 ' + gr.width + ' ' + gr.height); svg.replaceChildren(); lines = [];
    if (!ph) parts.forEach((el) => { const left = el.parentElement.classList.contains('l'), t = $('b', el).getBoundingClientRect();
      const x = fr.left - gr.left + fr.width * +el.dataset.x, y = fr.top - gr.top + fr.height * +el.dataset.y;
      const ax = (left ? t.right : t.left) - gr.left + (left ? 14 : -14), ay = t.top - gr.top + t.height / 2, ex = left ? Math.min(fr.left - gr.left - 6, ax + 40) : Math.max(fr.right - gr.left + 6, ax - 40);
      const pth = document.createElementNS(NS, 'path'); pth.setAttribute('d', 'M' + ax.toFixed(1) + ' ' + ay.toFixed(1) + 'L' + ex.toFixed(1) + ' ' + ay.toFixed(1) + 'L' + x.toFixed(1) + ' ' + y.toFixed(1)); pth.setAttribute('pathLength', '1'); pth.setAttribute('stroke-dasharray', '1'); svg.appendChild(pth); lines.push(pth); });
    mark(cur); };
  const draw = () => parts.forEach((el, i) => { const delay = 200 + i * 260, pth = lines[i];
    dots[i].animate([{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: delay + (pth ? 520 : 0), easing: 'cubic-bezier(.34,1.4,.64,1)', fill: 'backwards' });
    if (pth) { pth.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay, fill: 'backwards' }); pth.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 700, delay, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'backwards' }); }
    el.animate([{ opacity: 0, transform: 'translate(0,12px)' }, { opacity: mqPhone.matches && i !== cur ? 0.45 : 1, transform: 'none' }], { duration: 560, delay: delay + 100, easing: B.EASE, fill: 'backwards' }); });
  G.onplay = draw; G.onrewind = () => [...parts, ...dots, ...lines].forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
  parts.forEach((el, i) => { el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') mark(i); }); el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') mark(-1); });
    el.addEventListener('focus', () => mark(i)); el.addEventListener('blur', () => { if (!mqPhone.matches) mark(-1); }); el.addEventListener('click', () => mark(i)); });
  /* phones: the unit stays in view while the names pass; the name crossing the lower part of the screen lights its part */
  B.spy(parts, (i) => { if (mqPhone.matches) mark(i); }, 0.72);
  /* the lines start when the unit is well into view */
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) B.play(G); else if (e.boundingClientRect.top > 0) B.rewind(G); }), { threshold: mqPhone.matches ? 0.12 : 0.3 }); io.observe(grid);
  build(); addEventListener('resize', build); addEventListener('load', build); if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
})();
