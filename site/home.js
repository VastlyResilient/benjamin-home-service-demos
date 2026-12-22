/* Benjamin Home Service: the home page (round 5, the Reel look). Loads after media/media.js and site.js.
   Ported from mockups/reel/reel.js onto the shared runtime (BHS.Film, BHS.stage with the pace limiter, timed groups):
   - Reel I: the boiler film plays full-bleed under the scroll, then collapses into the centred thumbnail slot on the white
     stage (round 5b; the dark veil behind the film fades out as it shrinks, and the header tone follows) (a 2D transform plus a clip-path window); the corner mark and the title emerge and the six "what's going on at
     your house?" rows arrive one by one, by themselves.
   - Reel II (round 5e): the house grows out of the same slot; the camera moves in, the logo is drawn on the roof, the photograph
     blurs and dims behind the finished logo (all baked into film/logohouse-*), then three claims stack in.
   Rules: native scroll + pace limiter; timed reveals, exits fade with the scroll; everything runs with Reduce Motion on;
   2D transforms only inside the sticky stages; nothing draws at rest. */
(() => {
  'use strict';
  const B = window.BHS; if (!B) return;
  const { $, $$, seg, lerp } = B, d = document;
  const mqStack = matchMedia('(max-width: 900px), (orientation: portrait) and (max-width: 1100px)');
  const p2io = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2), p2in = (t) => t * t;

  /* ---------- season: May to September = cooling first; ?season=heat|cool overrides ---------- */
  const mo = new Date().getMonth(); let season = new URLSearchParams(location.search).get('season');
  if (season !== 'heat' && season !== 'cool') season = mo >= 4 && mo <= 8 ? 'cool' : 'heat';
  d.body.dataset.season = season;
  const probs = $('.probs');
  if (season === 'cool') probs.prepend($('[data-k="cool"]', probs));
  $$('li', probs).forEach((li, i) => { li.dataset.d = (0.28 + i * 0.08).toFixed(2); });

  /* exits fade with the scroll (never vanish abruptly): opacity, a 2D scale and the reference's blur */
  const exitCache = new WeakMap();
  const exit = (el, e, scaleTo = 1, blur = 0, dy = 0) => { const key = Math.round(e * 400); if (exitCache.get(el) === key) return; exitCache.set(el, key);
    el.style.opacity = e > 0 ? (1 - e).toFixed(3) : '';
    el.style.transform = e > 0 ? `translate(0,${(dy * e).toFixed(1)}px) scale(${(1 + (scaleTo - 1) * e).toFixed(4)})` : '';
    el.style.filter = blur && e > 0.002 && e < 0.999 ? `blur(${(blur * e).toFixed(1)}px)` : '';
    el.style.visibility = e >= 0.999 ? 'hidden' : ''; };
  const mkFilm = (can, o) => { try { return B.Film(can, o); } catch (e) { return null; } };
  const films = (B.MEDIA.films || {});

  /* ---------- REEL I. In screens of scroll: film 0 -> 0.66; collapse 0.66 -> 1.0; the title and the rows from 0.93; held to the end
     (the reference's 0.7 / 1.06 / 0.98 moved up a touch, so a scroll of exactly one screen lands on the settled thumbnail) ---------- */
  const r1 = $('#top'), st1 = $('.stage', r1), m1 = $('.mega', r1), sh1 = $('.shade', r1), h1 = $('.r-h1', r1), desc1 = $('.r-desc', r1), cta1 = $('.r-cta', r1), slot1 = $('.slot', r1);
  const as1 = B.mkGroup($('.assemble', r1)), probsX = $('.probs-x', r1), veil = $('.veil', r1);
  probsX.inert = true; as1.onplay = () => { probsX.inert = false; }; as1.onrewind = () => { probsX.inert = true; };
  const FA = mkFilm($('.fcan', r1), { base: 'film/', d: 'hero5-d/', m: 'hero5-m/', n: 83, f0: 0, f1: 82 });
  const off = [240, 241, 243], ink = [12, 13, 15];
  let G1 = null, ctaK = -1, shK = -1;
  const setTone = (sec, t) => { if (sec.dataset.tone !== t) sec.dataset.tone = t; };
  B.stage({ sec: r1, pin: st1, films: [FA], layout() { G1 = B.geo(st1, slot1); }, update(p, L) {
    if (!G1) G1 = B.geo(st1, slot1); const s = p * L;
    if (FA) FA.set(s / 0.66);
    B.setRect(m1, G1, p2io(seg(s, 0.66, 1.0)), 16, 12);
    const sk = Math.round((1 - seg(s, 0.62, 0.88)) * 100) / 100; if (sk !== shK) { shK = sk; sh1.style.opacity = sk; }
    exit(h1, p2in(seg(s, 0.66, 0.93)), 0.55, 24);
    exit(desc1, seg(s, 0.66, 0.86));
    /* round 5b, the white stage comes up: the dark veil behind the shrinking film fades 0.84 -> 0.95, after the hero words have nearly
       gone and before the title and the rows arrive (0.93). The rating line fades out in off-white and back in as ink around the
       middle, so it is never pale on pale; Book gets its hairline (--wk); the header pills change tone at the same middle. */
    const k = Math.round(p2io(seg(s, 0.84, 0.95)) * 50) / 50; if (k !== ctaK) { ctaK = k;
      veil.style.opacity = (1 - k).toFixed(2); veil.style.visibility = k >= 1 ? 'hidden' : '';
      cta1.style.color = k < 0.5 ? `rgba(${off.join(',')},${(1 - 2 * k).toFixed(2)})` : `rgba(${ink.join(',')},${(2 * k - 1).toFixed(2)})`;
      cta1.style.setProperty('--wk', k); setTone(r1, k >= 0.5 ? 'light' : 'dark'); }
    B.gate(as1, s >= 0.93, s < 0.85);
  } });
  $('.probs-all').addEventListener('click', () => B.menu(true));

  /* ---------- REEL II (round 5e). The slot grows to the full frame 0.08 -> 0.4 (linear, as in the reference); the film runs 0.4 -> 1.0:
     a real house, the camera moves in, the logo is drawn on its roof and window, the photograph blurs and dims (baked) and the
     complete logo settles. Only then (0.98) the claims stack in by themselves, on the film's own dimmed frames; held to the end ---------- */
  const r2 = $('#why'), st2 = $('.stage', r2), mB = $('.mb', r2), slot2 = $('.slot', r2);
  const t2 = $('.title-x', r2), c2 = $('.corner-x', r2), d2 = $('.desc-x', r2), clx = $('.cl-x', r2), cl = B.mkGroup($('.claims', r2));
  clx.inert = true; cl.onplay = () => { clx.inert = false; clx.classList.add('in'); }; cl.onrewind = () => { clx.inert = true; clx.classList.remove('in'); };
  const FB = mkFilm($('.fcan', r2), { base: 'film/', d: 'logohouse-d/', m: 'logohouse-m/', n: films.logohouse || 96 });
  let G2 = null;
  B.stage({ sec: r2, pin: st2, films: [FB], layout() { G2 = B.geo(st2, slot2); }, update(p, L) {
    if (!G2) G2 = B.geo(st2, slot2); const s = p * L, e = seg(s, 0.08, 0.4), ft = seg(s, 0.4, 1.0);
    B.setRect(mB, G2, 1 - e, 16, 12);
    if (FB) FB.set(ft);
    exit(t2, e, 0.82, 24); exit(c2, e, 0.82, 24); exit(d2, e);
    /* the stage is white and the photograph opens on a bright winter sky, so the header pills stay dark until night has half fallen
       on the house (round 5g: the film's sky darkens over 0.04 -> 0.44); from there on this is a dark section */
    setTone(r2, ft >= 0.24 ? 'dark' : 'light');
    B.gate(cl, s >= 0.98, s < 0.9);
  } });

  /* ---------- "Do you come to my town?": type a town, get its page ---------- */
  const tin = $('#town-in'), tlist = $('#town-list'), tans = $('.town-ans'), names = B.TOWNS, rest = tans.innerHTML;
  let tSel = -1, tMatches = [];
  const showList = () => { const v = tin.value.trim().toLowerCase();
    tMatches = v ? names.filter((n) => n.toLowerCase().startsWith(v)).concat(names.filter((n) => !n.toLowerCase().startsWith(v) && n.toLowerCase().includes(v))).slice(0, 5) : [];
    tSel = tMatches.length ? 0 : -1; tlist.replaceChildren(...tMatches.map((n, i) => { const li = d.createElement('li'); li.setAttribute('role', 'option'); li.id = 'to-' + i; li.setAttribute('aria-selected', String(i === tSel)); li.textContent = n; return li; }));
    tlist.hidden = !tMatches.length; tin.setAttribute('aria-expanded', String(!tlist.hidden)); if (tSel >= 0) tin.setAttribute('aria-activedescendant', 'to-' + tSel); else tin.removeAttribute('aria-activedescendant');
    if (!v) tans.innerHTML = rest; };
  const choose = (name) => { tlist.hidden = true; tin.setAttribute('aria-expanded', 'false'); const q = name.trim(), hit = names.find((n) => n.toLowerCase() === q.toLowerCase());
    if (!q) { tans.innerHTML = rest; return; }
    if (!hit) { tans.innerHTML = '<b></b> isn’t on our list. Call and ask: <a href="tel:8609222477">860-922-2477</a>'; $('b', tans).textContent = q; }
    else { tin.value = hit; tans.innerHTML = 'Yes, we come to <b></b>. <a></a>'; $('b', tans).textContent = hit; const a = $('a', tans); a.href = `areas/${B.slug(hit)}/`; a.textContent = `See the ${hit} page`; }
    tans.animate([{ opacity: 0, transform: 'translate(0,8px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: B.EASE }); };
  tin.addEventListener('input', showList);
  tin.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!tMatches.length) return; e.preventDefault(); tSel = (tSel + (e.key === 'ArrowDown' ? 1 : -1) + tMatches.length) % tMatches.length;
      $$('li', tlist).forEach((li, i) => li.setAttribute('aria-selected', String(i === tSel))); tin.setAttribute('aria-activedescendant', 'to-' + tSel); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(tSel >= 0 && !tlist.hidden ? tMatches[tSel] : tin.value); }
    else if (e.key === 'Escape') { tlist.hidden = true; tin.setAttribute('aria-expanded', 'false'); } });
  tlist.addEventListener('pointerdown', (e) => { const li = e.target.closest('li'); if (li) { e.preventDefault(); choose(li.textContent); } });
  tin.addEventListener('blur', () => setTimeout(() => { if (!tlist.hidden) { tlist.hidden = true; tin.setAttribute('aria-expanded', 'false'); } }, 150));
  tin.addEventListener('change', () => { if (tin.value.trim()) choose(tin.value); });
})();
