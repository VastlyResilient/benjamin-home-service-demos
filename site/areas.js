/* Benjamin Home Service: Service Areas pages. Loaded after site.js (which builds the header, footer, form and reveals).
   What this adds:
   - the map's own sequence, once, when it is reached: the picture settles, the county lights up, the markers arrive one
     by one from Wethersfield outward (Web Animations with a start and an end; nothing loops, nothing runs at rest);
   - index: a type-to-find box over the 48 towns, and pointing at a name (or a marker) shows where it is;
   - town page: pointing at a nearby town lights its marker; the form's thank-you names the town.
   Motion rules as in site.js: native scroll, timed sequences, runs with Reduce Motion on, 2D transforms only. */
(() => {
  'use strict';
  const B = window.BHS; if (!B) return;
  const { $, $$ } = B, d = document;
  const POP = 'cubic-bezier(.34,1.4,.64,1)';

  /* ---------- the map sequence ---------- */
  $$('.amap-view').forEach((view) => {
    const dark = $('.amap-dark', view), lit = $('.amap-lit', view), dots = $$('.adot', view);
    const A = (el, kf, o) => el.animate(kf, Object.assign({ fill: 'backwards' }, o));
    const play = () => { if (view.classList.contains('on')) return; view.classList.add('on');
      const first = dark || lit, t0 = dark ? 650 : 250;
      A(first, [{ opacity: 0, transform: 'scale(1.05)' }, { opacity: 1, transform: 'none' }], { duration: 900, easing: B.SOFT });
      if (dark) A(lit, [{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: t0, easing: 'ease' });
      dots.forEach((el) => A(el, [{ opacity: 0, transform: 'scale(.2)', offset: 0 }], { duration: 420, delay: t0 + 500 + (+el.dataset.o || 0) * (dots.length > 20 ? 24 : 70), easing: POP })); };
    const rewind = () => { if (!view.classList.contains('on')) return; view.classList.remove('on'); [dark, lit, ...dots].forEach((el) => el && el.getAnimations().forEach((a) => a.cancel())); };
    /* start when the map is well in view and its picture is ready (or after a short wait); rewind when it is back below the screen */
    const ready = () => { const im = dark || lit; const go = () => play(); if (im.complete && im.naturalWidth) { (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(go); } else { im.addEventListener('load', go, { once: true }); im.addEventListener('error', go, { once: true }); setTimeout(go, 2500); } };
    if (!window.IntersectionObserver) { play(); return; }
    new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) ready(); else if (en.boundingClientRect.top > 0) rewind(); }), { threshold: 0.3 }).observe(view);
  });

  /* ---------- pointing at a name lights its marker, and the other way round ---------- */
  /* names of lit markers never sit on each other: try the right side, then the left, else that name waits until it is pointed at alone */
  const tidy = (view, lit) => { const placed = [], vr = view.getBoundingClientRect(), hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    lit.forEach((el) => { el.classList.toggle('l', false); el.classList.toggle('nolab', false); });
    view.classList.toggle('many', lit.length > 8); if (lit.length > 8 || lit.length < 2) return;
    const boxes = lit.map((el) => el.getBoundingClientRect());
    lit.forEach((el, i) => { const lab = $('b', el); const free = () => { const r = lab.getBoundingClientRect(); return r.left > vr.left + 4 && r.right < vr.right - 4 && !placed.some((q) => hit(r, q)) && !boxes.some((q, k) => k !== i && hit(r, q)) ? r : null; };
      let r = free(); if (!r) { el.classList.toggle('l', true); r = free(); } if (!r) { el.classList.toggle('l', false); el.classList.toggle('nolab', true); } else placed.push(r); }); };
  const wire = (view, links, fixed) => { if (!view || !links.length) return null;
    const dots = new Map($$('.adot', view).map((el) => [el.dataset.t, el])), byT = new Map(links.map((a) => [a.dataset.t, a]));
    let held = null;                                           /* markers kept lit by the finder */
    const show = (set) => { const lit = []; dots.forEach((el, t) => { const on = !!set && set.has(t); el.classList.toggle('on', on); if (on) lit.push(el); }); view.classList.toggle('focus', lit.length > 0); if (!fixed) tidy(view, lit); };
    const point = (t) => { links.forEach((a) => a.classList.toggle('hot', a.dataset.t === t)); show(t ? new Set([t]) : held); };
    links.forEach((a) => { a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') point(a.dataset.t); }); a.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') point(null); });
      a.addEventListener('focus', () => point(a.dataset.t)); a.addEventListener('blur', () => point(null)); });
    dots.forEach((el, t) => { if (!byT.has(t)) return; el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') point(t); }); el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') point(null); }); });
    return { hold(set) { held = set; show(held); } };
  };

  /* ---------- index: find your town ---------- */
  const find = $('.amap-find');
  if (find) {
    const links = $$('.towns a', find), W = wire($('.amap-pin'), links), q = $('#town-q'), n = $('.finder-n', find), none = $('.finder-none', find);
    const norm = (s) => s.toLowerCase().replace(/[^a-z]+/g, ' ').trim();
    let hits = links;
    const run = () => { const k = norm(q.value);
      hits = links.filter((a) => { const hit = !k || a.dataset.k.includes(k) || a.dataset.k.replace(/ /g, '').includes(k.replace(/ /g, '')); a.hidden = !hit; return hit; });
      none.hidden = hits.length > 0;
      n.textContent = !k ? '48 towns, A to Z' : hits.length === 1 ? '1 town. Press Enter to open it.' : hits.length ? `${hits.length} towns` : 'No match';
      if (W) W.hold(k && hits.length ? new Set(hits.map((a) => a.dataset.t)) : null); };
    q.addEventListener('input', run);
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter' && q.value.trim() && hits.length === 1) { e.preventDefault(); location.href = hits[0].href; } if (e.key === 'Escape' && q.value) { q.value = ''; run(); } });
    q.addEventListener('search', run);
    addEventListener('pageshow', () => { if (q.value) run(); });   /* coming back from a town page with letters still in the box */
  }

  /* ---------- town page: the nearby list and its map window ---------- */
  const nmap = $('.nmap'); if (nmap) wire(nmap, $$('.near-list a[data-t]'), true);   /* its names were placed when the page was made */

  /* ---------- town page: the form knows the town (label and thank-you; still a demo, nothing is sent) ---------- */
  $$('[data-bhs="form"][data-town]').forEach((m) => { const town = m.dataset.town, f = $('form', m), done = $('.lead-done', m); if (!f || !done) return;
    f.setAttribute('aria-label', 'Request a visit in ' + town);
    const note = d.createElement('p'); note.className = 'lead-next lead-town'; note.textContent = `We’ve marked your request ${town}, so we know where to come.`;
    done.insertBefore(note, $('.lead-act', done)); });
})();
