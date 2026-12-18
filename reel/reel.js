/* Benjamin Home Service · Variation "Reel" (motion-288 Auren): page runtime.
   The reference's film reel, rebuilt for canvas frame sequences:
   - Reel I: the boiler film plays full-bleed under the scroll, then collapses into the centred thumbnail slot on the cold stage
     gradient (the reference's top/left/width/height tween, done here as a 2D transform plus a clip-path window, so nothing
     is laid out again while scrolling); the corner mark and the title emerge (timed), the stacked claims arrive one by one.
   - Reel II: the heat pump grows out of the same slot, opens, folds back into it; the house grows out of it and warms.
   Mechanics reused from Variation A (boiler.js): the pace limiter, the one scheduler, timed reveal groups, the open-now line,
   season, town lookup and county map. The frame player is rebuilt for three films on one page: frame ranges, only frames
   near the playhead decoded, and on phones only frames near the playhead fetched; a film far from the screen lets go of
   everything (iPhone memory).
   Rules: native scroll + pace limiter (~1.2 screens/s, soft settle); timed reveals, exits fade with scroll; everything runs
   with Reduce Motion on; 2D transforms only inside the sticky stages; nothing draws at rest. */
(() => {
  'use strict';
  const d = document, H = d.documentElement, $ = (s, r = d) => r.querySelector(s), $$ = (s, r = d) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (s, a, b) => clamp((s - a) / (b - a));
  const p2io = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2), p2in = (t) => t * t;
  const qs = new URLSearchParams(location.search);
  const mqStack = matchMedia('(max-width: 900px), (orientation: portrait) and (max-width: 1100px)');
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PHONE = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
  const EASE = 'cubic-bezier(.2,.7,.2,1)', BACK = 'cubic-bezier(.34,1.34,.64,1)', P2OUT = 'cubic-bezier(.33,1,.68,1)', P1OUT = 'cubic-bezier(.25,.46,.45,.94)', NS = 'http://www.w3.org/2000/svg';

  /* ---------- season: May to September = cooling; ?season=heat|cool overrides; the services switch changes it ---------- */
  const mo = new Date().getMonth();
  let season = qs.get('season'); if (season !== 'heat' && season !== 'cool') season = mo >= 4 && mo <= 8 ? 'cool' : 'heat';
  d.body.dataset.season = season;

  /* ---------- PACE: pace limiter for the pinned stages (skill pace.js values, as in Variation A) ---------- */
  const PACE = (() => {
    const q = (k, v) => { const m = location.search.match(new RegExp('[?&]' + k + '=([\\d.]+)')); return m ? +m[1] : v; };
    const V = q('pv', 1.2), A = q('pa', 4), D = q('pd', 4.5), T = q('pt', 0.8), TS = q('ps', 0.028);
    return { on: !/[?&]pace=0\b/.test(location.search),
      jump(m, p) { m.pp = m.s1 = m.s2 = p; m.pv = 0; return p; },
      step(m, p, dt, sp) {
        if (m.pp == null || m.s2 === undefined) return this.jump(m, p);
        const dd = (p - m.pp) * sp, ad = Math.abs(dd), dir = dd < 0 ? -1 : 1;
        if (ad < 0.0004) { m.pp = p; m.pv = 0; }
        else { let v = (m.pv || 0) * dir; const top = Math.max(V, ad / T), vt = Math.min(top, Math.sqrt(2 * D * ad));
          v = v < 0 ? v + 2 * D * dt : v + A * dt * (top / V); if (v > vt) v = vt; const st = v * dt;
          if (st >= ad) { m.pp = p; m.pv = 0; } else { m.pv = v * dir; m.pp += (dir * st) / sp; } }
        if (TS <= 0) { m.s1 = m.s2 = m.pp; return m.pp; }
        const k = 1 - Math.exp(-dt / TS); m.s1 += (m.pp - m.s1) * k; m.s2 += (m.s1 - m.s2) * k;
        if (m.pp === p && Math.abs(m.s2 - p) * sp < 0.0005) { m.s1 = m.s2 = p; return p; }
        return m.s2; } };
  })();

  /* ---------- timed reveal groups. Kinds (data-ri): '' fade up; 'emerge' the reference's logo/title recipe
     (scale .4 -> 1 with a slight overshoot, blur 12 -> 0); 'claim' fade up then its rule draws; 'fly' the flyby entrance ---------- */
  const groups = [];
  const mkGroup = (el, o = {}) => { if (!el) return null; const g = Object.assign({ el, items: $$('[data-ri]', el).filter((x) => x.closest('[data-group]') === el), step: 0.1, on: false, auto: true, at: 0.84 }, o); groups.push(g); return g; };
  const anim = (el, kf, o) => el.animate(kf, Object.assign({ fill: 'backwards' }, o));
  const play = (g, base = 0) => { if (!g || g.on) return; g.on = true; g.el.classList.add('in');
    g.items.forEach((el, i) => { el.getAnimations().forEach((a) => a.cancel()); const rule = $('.rule', el); if (rule) rule.getAnimations().forEach((a) => a.cancel());
      const k = el.dataset.ri, delay = base + (el.dataset.d != null ? +el.dataset.d : i * g.step) * 1000;
      if (k === 'emerge') { anim(el, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'none' }], { duration: 900, delay, easing: BACK });
        anim(el, [{ filter: 'blur(12px)' }, { filter: 'blur(0px)' }], { duration: 900, delay, easing: P2OUT }); }
      else if (k === 'fly') { anim(el, [{ opacity: 0, transform: 'scale(.9)', filter: 'blur(12px)' }, { opacity: 1, transform: 'none', filter: 'blur(0px)' }], { duration: 900, delay, easing: P1OUT }); }
      else { anim(el, [{ opacity: 0, transform: 'translate(0,16px)' }, { opacity: 1, transform: 'none' }], { duration: k === 'claim' ? 520 : 600, delay, easing: EASE });
        if (rule) anim(rule, [{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 720, delay: delay + 240, easing: 'cubic-bezier(.6,0,.2,1)' }); } });
    if (g.onplay) g.onplay(g); };
  const rewind = (g) => { if (!g || !g.on) return; g.on = false; g.el.classList.remove('in'); g.items.forEach((el) => { el.getAnimations().forEach((a) => a.cancel()); const r = $('.rule', el); if (r) r.getAnimations().forEach((a) => a.cancel()); }); };
  const gate = (g, on, off) => { if (on) play(g); else if (off) rewind(g); };

  /* exits fade with the scroll (never vanish abruptly): opacity, a 2D scale and the reference's blur */
  const exitCache = new WeakMap();
  const setExit = (el, e, scaleTo = 1, blur = 0, dy = 0) => { const key = Math.round(e * 400); if (exitCache.get(el) === key) return; exitCache.set(el, key);
    el.style.opacity = e > 0 ? (1 - e).toFixed(3) : '';
    el.style.transform = e > 0 ? `translate(0,${(dy * e).toFixed(1)}px) scale(${(1 + (scaleTo - 1) * e).toFixed(4)})` : '';
    el.style.filter = blur && e > 0.002 ? `blur(${(blur * e).toFixed(1)}px)` : '';
    el.style.visibility = e >= 0.999 ? 'hidden' : ''; };

  /* ---------- live open line (America/New_York; 6:00 am to 9:30 pm; days not published, so "today") ---------- */
  const live = () => { let h = 12, m = 0;
    try { const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
      h = +parts.find((x) => x.type === 'hour').value % 24; m = +parts.find((x) => x.type === 'minute').value; } catch (e) { return; }
    const t = h * 60 + m, open = t >= 360 && t < 1290;
    const txt = open ? 'Open now · until 9:30 pm' : t < 360 ? 'Opens today at 6:00 am' : 'Closed · opens 6:00 am';
    $$('[data-live]').forEach((el) => { el.classList.toggle('closed', !open); const s = $('[data-live-txt]', el); if (s.textContent !== txt) s.textContent = txt; }); };
  live(); setInterval(live, 300000); d.addEventListener('visibilitychange', () => { if (!d.hidden) live(); });

  /* ---------- menu (wired, unlike the reference's) ---------- */
  const menu = $('#menu'), mb = $('.menu-b');
  const setMenu = (on) => { menu.hidden = !on; mb.setAttribute('aria-expanded', on); H.classList.toggle('menu-open', on); if (on) $('.menu-x', menu).focus(); else mb.focus({ preventScroll: true }); };
  mb.addEventListener('click', () => setMenu(true));
  $('.menu-x', menu).addEventListener('click', () => setMenu(false));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) { menu.hidden = true; mb.setAttribute('aria-expanded', 'false'); H.classList.remove('menu-open'); } });
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) setMenu(false); });

  /* ================= frame player: canvas frame sequence (never <video>) =================
     Shared-loader pattern (skill film-block.js): coarse-to-fine, nearest to the playhead first, draw only when the frame
     changes, two nearest frames blended (quantised). For three films on one page:
     - o.f0..o.f1 picks a range of an existing set (no copies, no re-encoding);
     - frames are decoded only near the playhead; on phones they are also fetched only near it;
     - sleep() lets go of every decoded frame (and on phones every fetched one and the canvas memory) when the film is far away. */
  function Film(can, o) {
    const ctx = can.getContext('2d', { alpha: false }), pad = (i) => String(i).padStart(3, '0');
    const f0 = o.f0 || 0, N = (o.f1 != null ? o.f1 : o.n - 1) - f0 + 1;
    const BEHIND = PHONE ? 2 : 4, AHEAD = PHONE ? 6 : 8, WIN = PHONE ? 22 : 1e9, CONC = PHONE ? 4 : 6;
    let portrait = false, dir = '', blobs = new Map(), bmp = new Map(), busy = new Set(), inflight = new Set(), target = 0, lastDir = 1, shown = -1, raf = 0, gen = 0, ext = 'webp', awake = false, sized = false;
    const api = { frame: -1, n: N, loaded: 0, draws: 0, worst: 0, awake: false, misses: 0 };
    const pickSet = () => innerHeight > innerWidth * 1.02;
    const keep = (i) => i === 0 || i === N - 1;
    const size = () => { if (!awake) return; const w0 = can.clientWidth, h0 = can.clientHeight; if (!w0 || !h0) return;
      const cap = (PHONE ? 1600 : 2200) / Math.max(w0, h0), dpr = Math.min(window.devicePixelRatio || 1, 2, cap), w = Math.round(w0 * dpr), h = Math.round(h0 * dpr);
      if (w !== can.width || h !== can.height) { can.width = w; can.height = h; shown = -1; } sized = true;
      const p = pickSet(); if (p !== portrait || !dir) { portrait = p; start(); } req(); };
    const decode = (i) => { if (bmp.has(i) || busy.has(i) || !blobs.has(i)) return; busy.add(i); const g = gen;
      const done = (b) => { busy.delete(i); if (g !== gen || !awake) { if (b && b.close) b.close(); return; } bmp.set(i, b); req(); };
      if (window.createImageBitmap) createImageBitmap(blobs.get(i)).then(done, () => busy.delete(i));
      else { const im = new Image(), u = URL.createObjectURL(blobs.get(i)); im.onload = () => { URL.revokeObjectURL(u); done(im); }; im.onerror = () => busy.delete(i); im.src = u; } };
    const near = (f) => { if (bmp.has(f)) return f; for (let k = 1; k < N; k++) { if (bmp.has(f - k)) return f - k; if (bmp.has(f + k)) return f + k; } return -1; };
    const draw = (im) => { const iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight, s = Math.max(can.width / iw, can.height / ih), w = iw * s, h = ih * s;
      ctx.drawImage(im, (can.width - w) / 2, (can.height - h) / 2, w, h); };
    /* which frame to fetch next: coarse frames first (every 8th, 4th, 2nd), then the nearest to the playhead */
    const want = () => { const a = Math.round(target); let best = -1, bs = 1e9;
      for (let i = 0; i < N; i++) { if (blobs.has(i) || inflight.has(i)) continue; const dd = Math.abs(i - a); if (dd > WIN && !keep(i)) continue;
        const coarse = i % 8 === 0 ? 0 : i % 4 === 0 ? 1 : i % 2 === 0 ? 2 : 3, sc = (PHONE ? dd + coarse * 6 : coarse * 1000 + dd) - (keep(i) ? 500 : 0) + ((i - a) * lastDir < 0 ? 3 : 0);
        if (sc < bs) { bs = sc; best = i; } } return best; };
    const pump = () => { if (!awake || !dir) return; while (inflight.size < CONC) { const i = want(); if (i < 0) return; inflight.add(i); const g = gen;
      fetch(dir + pad(f0 + i) + '.' + ext).then((r) => (r.ok ? r.blob() : null)).then((b) => { inflight.delete(i); if (g !== gen || !awake) return;
        if (b) { blobs.set(i, b); api.loaded = blobs.size; if (i >= Math.floor(target) - BEHIND - 1 && i <= Math.floor(target) + AHEAD + 1) decode(i); else if (keep(i) && Math.abs(i - target) < 3) decode(i); } pump(); }, () => { inflight.delete(i); }); } };
    const trim = () => { const a = Math.floor(target);
      for (const [k, b] of bmp) if ((k < a - BEHIND - 2 || k > a + AHEAD + 2)) { if (b.close) b.close(); bmp.delete(k); }
      if (PHONE) for (const k of [...blobs.keys()]) if (Math.abs(k - a) > WIN + 10 && !keep(k)) blobs.delete(k); api.loaded = blobs.size; };
    const paint = () => { raf = 0; if (!awake || !sized) return; const t0 = performance.now(), f = target, a = Math.floor(f), q = Math.round((f - a) * 8) / 8;
      for (let k = a - BEHIND; k <= a + AHEAD; k++) if (k >= 0 && k < N) decode(k);
      if (bmp.size > BEHIND + AHEAD + 5) trim();
      const ka = near(a); if (ka < 0) return; if (ka !== a) api.misses++;
      const blend = ka === a && q > 0 && bmp.has(a + 1) ? q : 0, key = ka * 16 + Math.round(blend * 8);
      if (key === shown) return;
      draw(bmp.get(ka)); if (blend > 0) { ctx.globalAlpha = blend; draw(bmp.get(a + 1)); ctx.globalAlpha = 1; }
      shown = key; api.frame = ka; api.target = a; api.draws++; if (!can.classList.contains('ready')) can.classList.add('ready');
      const dt = performance.now() - t0; if (dt > api.worst) api.worst = dt; };
    const req = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const drop = () => { for (const b of bmp.values()) if (b.close) b.close(); bmp = new Map(); busy = new Set(); shown = -1; };
    const start = () => { gen++; dir = o.base + (portrait ? o.m : o.d); blobs = new Map(); inflight = new Set(); api.loaded = 0; drop(); pump(); };
    api.set = (p) => { const f = clamp(p) * (N - 1); if (Math.abs(f - target) > 0.004) { lastDir = f > target ? 1 : -1; const jumped = Math.abs(Math.floor(f) - Math.floor(target)) > 0; target = f; if (awake) { req(); if (jumped) { if (PHONE) trim(); pump(); } } } };
    api.wake = () => { if (awake) return; awake = api.awake = true; can.width = can.width || 1; size(); if (dir) pump(); req(); };
    api.sleep = () => { if (!awake) return; awake = api.awake = false; gen++; drop(); if (PHONE) { blobs = new Map(); inflight = new Set(); api.loaded = 0; dir = ''; can.width = 1; can.height = 1; sized = false; can.classList.remove('ready'); } };
    api.resize = size;
    const t = new Image(); t.onload = t.onerror = () => { ext = t.width > 0 ? 'webp' : 'jpg'; size(); };
    t.src = 'data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA';
    if (window.ResizeObserver) new ResizeObserver(size).observe(can); else addEventListener('resize', size);
    return api;
  }

  /* ================= the reel geometry: full frame <-> slot, as transform + clip-path ================= */
  const geo = (stage) => { const sl = $('.slot', stage); return { W: stage.clientWidth, H: stage.clientHeight, s: { x: sl.offsetLeft, y: sl.offsetTop, w: sl.offsetWidth, h: sl.offsetHeight } }; };
  const rectCache = new WeakMap();
  /* t = 0: full frame (inset 0, radius 16); t = 1: the slot (radius 12). object-fit: cover is kept by scaling to cover the rect. */
  const setRect = (el, G, t) => { const key = Math.round(t * 2000); if (rectCache.get(el) === key + '/' + G.W + 'x' + G.H) return; rectCache.set(el, key + '/' + G.W + 'x' + G.H);
    const x = lerp(0, G.s.x, t), y = lerp(0, G.s.y, t), w = lerp(G.W, G.s.w, t), h = lerp(G.H, G.s.h, t), r = lerp(16, 12, t);
    const sc = Math.max(w / G.W, h / G.H), tx = x + w / 2 - (G.W * sc) / 2, ty = y + h / 2 - (G.H * sc) / 2;
    const ix = Math.max(0, (G.W - w / sc) / 2), iy = Math.max(0, (G.H - h / sc) / 2);
    el.style.transform = t > 0 ? `translate(${tx.toFixed(2)}px,${ty.toFixed(2)}px) scale(${sc.toFixed(5)})` : '';
    el.style.clipPath = `inset(${iy.toFixed(2)}px ${ix.toFixed(2)}px round ${(r / sc).toFixed(2)}px)`; };

  /* ================= stages ================= */
  const stages = [];
  const addStage = (s) => { s.p = -1; stages.push(s); return s; };
  const films = [];
  const fset = (f, p) => { if (f) f.set(p); };

  /* ---------- REEL I: boiler room -> cover off -> collapses into the slot; "One call." and three claims ---------- */
  const r1 = $('#top'), r1st = $('.stage', r1), r1m = $('.mega', r1), r1sh = $('.shade', r1), r1h1 = $('.h1', r1), r1desc = $('.r-desc', r1), r1cta = $('.r-cta', r1);
  const r1as = mkGroup($('.assemble', r1), { auto: false });
  let FA = null, G1 = null;
  const L1 = 1.6; /* screens of scroll: film 0 -> 0.7, collapse 0.7 -> 1.06, title + claims from 0.98, hold to 1.6 */
  const off = [240, 241, 243], ink = [12, 13, 15];
  let ctaK = -1;
  addStage({ sec: r1, pin: r1st, film: () => FA, update(p) {
    if (!G1) G1 = geo(r1st); const s = p * L1, st = mqStack.matches;
    fset(FA, s / 0.7);
    const c = p2io(seg(s, 0.7, 1.06)); setRect(r1m, G1, c);
    r1sh.style.opacity = (1 - seg(s, 0.66, 0.92)).toFixed(3);
    setExit(r1h1, p2in(seg(s, 0.7, 0.98)), 0.55, 24);
    if (st) setExit(r1desc, seg(s, 0.7, 0.9)); else setExit(r1desc, 0);
    /* the rating and the Call/Book pair turn ink as the light end of the stage comes up behind them */
    const k = Math.round(seg(s, 0.8, 1.04) * 40) / 40; if (k !== ctaK) { ctaK = k; r1cta.style.color = `rgb(${off.map((v, i) => Math.round(lerp(v, ink[i], k))).join(',')})`; }
    gate(r1as, s >= 0.98, s < 0.9);
  } });

  /* ---------- services: plain rows, heating first; the switch re-orders them ---------- */
  const IC = { arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>' };
  const SV = {
    boiler: { n: 'Boiler service & repair', t: 'Cold radiators, a lockout or a noisy boiler, looked at and repaired. Combi and wall-hung too.', q: 'need=repair&system=boiler' },
    furnace: { n: 'Furnace repair & installs', t: 'Gas, oil or electric: repaired, cleaned, or replaced when it’s time.', q: 'need=repair&system=furnace' },
    heatpump: { n: 'Heat pumps', t: 'One system that heats in winter and cools in summer, installed and serviced.', q: 'need=newsystem&system=heatpump' },
    tuneup: { n: 'Seasonal tune-ups', t: 'A full check before the season turns, so it starts when you need it.', q: 'need=tuneup' },
    water: { n: 'Water heaters', t: 'Tank, tankless and heat-pump water heaters, fitted and maintained.', q: 'need=waterheater&system=waterheater' },
    thermo: { n: 'Thermostats', t: 'A new thermostat fitted and set up with you, so the house holds its temperature.', q: 'need=repair' },
    ac: { n: 'Central AC repair & installs', t: 'Not cooling? Repaired, or replaced before the next heat wave.', q: 'need=repair&system=centralair' },
    dryer: { n: 'Dryer vent cleaning', t: 'A clear vent dries clothes faster and lowers the fire risk.', q: 'need=dryervent' }
  };
  const ORDER = { heat: ['boiler', 'furnace', 'heatpump', 'tuneup', 'water', 'thermo', 'ac', 'dryer'], cool: ['ac', 'heatpump', 'tuneup', 'thermo', 'dryer', 'boiler', 'furnace', 'water'] };
  const svList = $('.sv-list'), pad2 = (i) => String(i + 1).padStart(2, '0');
  const svG = mkGroup(svList, { step: 0.05 });
  const renderSv = (user) => { svList.replaceChildren(); svG.items = [];
    ORDER[season].forEach((id, k) => { const s = SV[id], li = d.createElement('li'); li.setAttribute('data-ri', '');
      li.innerHTML = `<a href="book/?${s.q}"><span class="n">${pad2(k)}</span><span class="t"><b></b><small></small></span><span class="go"><span>Book</span><svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC.arrow}</svg></span></a>`;
      $('b', li).textContent = s.n; $('small', li).textContent = s.t; $('a', li).setAttribute('aria-label', `${s.n}: book a visit`); svList.appendChild(li); svG.items.push(li); });
    $$('.season button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.season === season)));
    if (user && svG.on) { svG.on = false; play(svG); } };
  renderSv(false);
  $$('.season button').forEach((b) => b.addEventListener('click', () => { if (b.dataset.season === season) return; season = b.dataset.season; d.body.dataset.season = season; renderSv(true); }));
  mkGroup($('.sv-head'));

  /* ---------- REEL II: heat pump grows out of the slot, opens, folds back; the house grows out of it and warms ---------- */
  const r2 = $('#reel'), r2st = $('.stage', r2), mB = $('.mb', r2), mC = $('.mc', r2), scrim = $('.scrim', r2);
  const r2as = mkGroup($('.assemble', r2), { at: 0.55 });
  const r2t = $('.title-x', r2), r2c = $('.corner-x', r2), r2d = $('.desc-x', r2);
  const fly1 = mkGroup($('.f1 .fly', r2), { auto: false }), fly2 = mkGroup($('.f2 .fly', r2), { auto: false });
  const clB = mkGroup($('.cb .claims', r2), { auto: false }), clC = mkGroup($('.cc .claims', r2), { auto: false });
  const f1x = $('.f1', r2), f2x = $('.f2', r2), cbx = $('.cb', r2), ccx = $('.cc', r2);
  let FB = null, FC = null, G2 = null, cOn = null, scC = null;
  const L2 = 3.75; /* screens of scroll, see the timeline in the notes */
  addStage({ sec: r2, pin: r2st, film: () => [FB, FC], update(p) {
    if (!G2) G2 = geo(r2st); const s = p * L2;
    /* B: slot -> full (0.12 -> 0.62, linear as in the reference), plays 0.62 -> 1.62, folds back 2.0 -> 2.4 */
    const tb = s < 1.3 ? 1 - seg(s, 0.12, 0.62) : p2io(seg(s, 2.0, 2.4)); setRect(mB, G2, tb);
    fset(FB, seg(s, 0.62, 1.62));
    /* C: fades in inside the slot (2.3 -> 2.48), grows 2.5 -> 2.9, plays 2.9 -> 3.45 */
    const co = seg(s, 2.3, 2.48), on = co > 0; if (on !== cOn) { cOn = on; mC.style.visibility = on ? 'visible' : 'hidden'; }
    mC.style.opacity = co.toFixed(3); mB.style.visibility = s > 2.52 ? 'hidden' : '';
    setRect(mC, G2, 1 - seg(s, 2.5, 2.9)); fset(FC, seg(s, 2.9, 3.45));
    /* the title, mark and words of the assembled stage blur away as the film grows (reference phase A) */
    const eT = seg(s, 0.12, 0.62); setExit(r2t, eT, 0.82, 24); setExit(r2c, eT, 0.82, 24); setExit(r2d, eT);
    const sc3 = s > 2.45; if (sc3 !== scC) { scC = sc3; scrim.classList.toggle('c', sc3); }
    scrim.style.opacity = (s < 2.45 ? seg(s, 0.62, 0.8) * (1 - seg(s, 2.0, 2.2)) : seg(s, 2.9, 3.05)).toFixed(3);
    /* flyby words: arrive by themselves (timed), leave with the scroll toward the camera (2D scale) */
    gate(fly1, s >= 0.72 && s < 1.3, s < 0.66); setExit(f1x, seg(s, 1.02, 1.28), 1.35, 12);
    gate(fly2, s >= 2.95 && s < 3.4, s < 2.9); setExit(f2x, seg(s, 3.12, 3.32), 1.35, 12);
    /* stacked claims: one by one at the end of each film; they leave with the scroll */
    gate(clB, s >= 1.45, s < 1.38); setExit(cbx, seg(s, 1.95, 2.12), 1, 0, 20);
    gate(clC, s >= 3.32, s < 3.25);
  } });

  /* ---------- their own work: a thumbnail grows into the frame (the reel device, on their real photos) ---------- */
  const WORK = [
    { img: 'bosch-boiler', w: 1047, h: 1600, tag: 'Their install · Bosch wall-hung boiler', note: 'Hung on the wall, so your basement floor stays free.', alt: 'A white Bosch wall-hung boiler with its yellow Energy Guide label, from one of their jobs' },
    { img: 'boiler-piping-expansion-tank', w: 1179, h: 1600, tag: 'Their job · near-boiler piping', note: 'Expansion tank and air separator piped square, easy to reach later.', alt: 'Copper boiler piping with a grey expansion tank and a brass air separator on a plywood wall' },
    { img: 'buderus-boiler', w: 1200, h: 1600, tag: 'Their job · Buderus cast-iron boiler', note: 'Cast iron: the long-life choice for older homes on hot-water heat.', alt: 'A blue Buderus Logano G124 cast-iron boiler in a basement' },
    { img: 'copper-valves', w: 1200, h: 1600, tag: 'Their job · shut-off valves', note: 'A valve on each line, so one part can be fixed without draining the system.', alt: 'Copper lines with brass ball valves and green handles' },
    { img: 'copper-piping-strut', w: 1200, h: 1600, tag: 'Their job · copper on strut', note: 'Every run held firm, so nothing sags or knocks.', alt: 'Copper piping held on metal strut supports along a basement wall' },
    { img: 'ruud-heat-pump-water-heater', w: 1200, h: 1600, tag: 'Their install · heat-pump water heater', note: 'Hot water from a tank that pulls its heat from the basement air.', alt: 'A Ruud heat-pump water heater with copper lines in a basement' },
    { img: 'thermostat-honeywell', w: 1551, h: 1600, tag: 'Their install · Honeywell thermostat', note: 'Fitted and set to heat, so the house holds its temperature.', alt: 'A Honeywell thermostat on a wall, set to heat' }
  ];
  const wk = $('#work'), wFrame = $('.wk-frame', wk), wImg = $('.wk-img', wk), wTag = $('.tag', wk), wNote = $('.note', wk), wStrip = $('.wk-strip', wk);
  let wI = 0, wBusy = null;
  const wCap = () => { const w = WORK[wI]; wTag.textContent = w.tag; wNote.textContent = w.note; wImg.alt = w.alt; };
  WORK.forEach((w, i) => { const b = d.createElement('button'); b.type = 'button'; b.className = 'wk-t'; b.setAttribute('data-ri', ''); b.setAttribute('aria-pressed', String(i === 0)); b.setAttribute('aria-label', w.tag);
    b.innerHTML = `<img src="../img/${w.img}.webp" alt="" width="${w.w}" height="${w.h}" loading="lazy" decoding="async"><span>${pad2(i)}</span>`; b.addEventListener('click', () => wGo(i)); wStrip.appendChild(b); w.b = b; });
  wCap();
  const wGo = (i) => { i = (i + WORK.length) % WORK.length; if (i === wI) return; const w = WORK[i]; wI = i;
    WORK.forEach((x, k) => x.b.setAttribute('aria-pressed', String(k === i)));
    if (wBusy) { wBusy.finish(); }
    const fr = wFrame.getBoundingClientRect(), tr = w.b.getBoundingClientRect();
    const g = d.createElement('img'); g.className = 'grow'; g.src = `../img/${w.img}.webp`; g.alt = ''; g.decoding = 'async'; wFrame.appendChild(g);
    /* the grow: from the thumbnail's rect (radius 12) to the frame (radius 16); transform + clip-path only */
    const sc = Math.max(tr.width / fr.width, tr.height / fr.height), tx = tr.left - fr.left + tr.width / 2 - (fr.width * sc) / 2, ty = tr.top - fr.top + tr.height / 2 - (fr.height * sc) / 2;
    const ix = (fr.width - tr.width / sc) / 2, iy = (fr.height - tr.height / sc) / 2;
    const go = () => { const a = g.animate([{ transform: `translate(${tx}px,${ty}px) scale(${sc})`, clipPath: `inset(${iy}px ${ix}px round ${12 / sc}px)` }, { transform: 'none', clipPath: 'inset(0px 0px round 16px)' }], { duration: 760, easing: 'cubic-bezier(.65,0,.35,1)' });
      wBusy = a; a.onfinish = () => { wImg.src = g.src; wImg.width = w.w; wImg.height = w.h; wCap(); const done = () => g.remove(); if (wImg.complete) done(); else wImg.onload = done; wBusy = null; };
      [wTag, wNote].forEach((el, k) => el.animate([{ opacity: 0, transform: 'translate(0,8px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 420 + k * 70, easing: EASE, fill: 'backwards' }));
      setTimeout(() => { if (wI === i) { wTag.textContent = w.tag; wNote.textContent = w.note; } }, 400); };
    (g.decode ? g.decode() : Promise.resolve()).catch(() => {}).then(go); };
  (() => { let x0 = null, y0 = 0; wFrame.style.touchAction = 'pan-y';
    wFrame.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; });
    wFrame.addEventListener('pointerup', (e) => { if (x0 == null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) wGo(wI + (dx < 0 ? 1 : -1)); });
    wFrame.addEventListener('pointercancel', () => { x0 = null; });
    wStrip.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); wGo(wI + (e.key === 'ArrowRight' ? 1 : -1)); WORK[wI].b.focus(); } }); })();
  mkGroup($('.wk-head')); mkGroup($('.wk-view')); mkGroup(wStrip, { step: 0.05 });

  /* ---------- book, reviews, cost, FAQ, footer reveals ---------- */
  mkGroup($('.bk-side')); mkGroup($('.rv-head')); mkGroup($('.rv-feat'), { step: 0.14 }); mkGroup($('.rv-log'), { step: 0.08 });
  mkGroup($('.cost-head')); mkGroup($('.cost-row'), { step: 0.14 }); mkGroup($('#faq .faq-grid'), { step: 0.07 }); mkGroup($('.ft'), { step: 0.08 });
  $$('.qa button').forEach((b) => b.addEventListener('click', () => { const qa = b.closest('.qa'), on = !qa.classList.contains('open'); qa.classList.toggle('open', on); b.setAttribute('aria-expanded', String(on)); }));

  /* ---------- do we come to you? (town data from concept 1; the drive drawn as the reference's route with check discs) ---------- */
  const TOWNS = { 'Avon': [41.81, -72.83], 'Berlin': [41.62, -72.75], 'Bloomfield': [41.83, -72.73], 'Bristol': [41.67, -72.95], 'Broad Brook': [41.91, -72.55], 'Burlington': [41.77, -72.96],
    'Canton': [41.83, -72.89], 'Canton Center': [41.87, -72.92], 'Collinsville': [41.81, -72.92], 'East Berlin': [41.62, -72.72], 'East Glastonbury': [41.70, -72.53], 'East Granby': [41.94, -72.73],
    'East Hartford': [41.76, -72.61], 'East Hartland': [42.00, -72.92], 'East Windsor': [41.91, -72.61], 'Enfield': [41.98, -72.59], 'Farmington': [41.72, -72.83], 'Glastonbury': [41.71, -72.61],
    'Granby': [41.95, -72.79], 'Hartford': [41.765, -72.685], 'Manchester': [41.78, -72.52], 'Marion': [41.575, -72.92], 'Marlborough': [41.63, -72.46], 'Milldale': [41.565, -72.89],
    'New Britain': [41.66, -72.78], 'Newington': [41.70, -72.72], 'North Canton': [41.90, -72.89], 'North Granby': [42.02, -72.83], 'Plainville': [41.67, -72.86], 'Plantsville': [41.585, -72.89],
    'Poquonock': [41.90, -72.68], 'Rocky Hill': [41.665, -72.64], 'Simsbury': [41.875, -72.80], 'South Glastonbury': [41.66, -72.60], 'South Windsor': [41.82, -72.62], 'Southington': [41.60, -72.88],
    'Suffield': [41.98, -72.65], 'Tariffville': [41.91, -72.76], 'Unionville': [41.76, -72.89], 'Weatogue': [41.84, -72.83], 'West Granby': [41.96, -72.86], 'West Hartford': [41.76, -72.74],
    'West Hartland': [42.00, -72.97], 'West Simsbury': [41.87, -72.86], 'West Suffield': [42.00, -72.71], 'Wethersfield': [41.7047, -72.6742], 'Windsor': [41.85, -72.64], 'Windsor Locks': [41.93, -72.63] };
  const COUNTY = [[42.037, -73.05], [42.039, -72.82], [41.998, -72.81], [41.998, -72.775], [42.034, -72.76], [42.032, -72.52], [41.97, -72.51], [41.90, -72.51], [41.84, -72.47], [41.76, -72.455], [41.70, -72.465],
    [41.66, -72.42], [41.60, -72.40], [41.585, -72.46], [41.62, -72.53], [41.635, -72.62], [41.627, -72.68], [41.585, -72.73], [41.552, -72.80], [41.536, -72.90], [41.58, -72.95], [41.64, -73.01], [41.73, -73.02],
    [41.85, -72.995], [41.89, -72.96], [41.905, -72.92], [41.965, -72.935], [41.962, -73.05]];
  const RIVER = [[42.04, -72.605], [41.97, -72.615], [41.93, -72.625], [41.87, -72.64], [41.80, -72.655], [41.765, -72.665], [41.72, -72.645], [41.69, -72.64], [41.66, -72.632], [41.615, -72.64]];
  const PX = (lat, lon) => [20 + (lon + 73.07) * 0.7455 * 1104, 20 + (42.06 - lat) * 1104];
  const mapSvg = $('.map-svg'), LAB = ['Hartford', 'Enfield', 'Simsbury', 'Bristol', 'Southington', 'Glastonbury', 'Manchester', 'New Britain', 'Windsor', 'Granby'];
  const pts = (arr) => arr.map(([a, b]) => PX(a, b).map((v) => v.toFixed(1)).join(',')).join(' ');
  const home = PX(...TOWNS.Wethersfield);
  const cp = (cls) => `<g class="mp-cp ${cls}" opacity="0"><circle r="11"/><path d="M -5 0.5 L -1.5 4 L 5.5 -3.5"/></g>`;
  mapSvg.innerHTML = `<polygon class="mp-county" points="${pts(COUNTY)}"/><polyline class="mp-river" points="${pts(RIVER)}"/>` +
    Object.entries(TOWNS).map(([n, c]) => { const [x, y] = PX(...c); return n === 'Wethersfield' ? '' : `<circle class="mp-dot" data-t="${n}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.2"/>`; }).join('') +
    LAB.map((n) => { const [x, y] = PX(...TOWNS[n]); return `<text class="mp-lab" x="${(x + 8).toFixed(1)}" y="${(y + 4).toFixed(1)}">${n.toUpperCase()}</text>`; }).join('') +
    `<circle class="mp-home" cx="${home[0].toFixed(1)}" cy="${home[1].toFixed(1)}" r="6" fill="#fff"/><text class="mp-lab home" x="${(home[0] - 14).toFixed(1)}" y="${(home[1] + 26).toFixed(1)}" text-anchor="end">WETHERSFIELD · HOME</text>` +
    `<path class="mp-route" pathLength="1" d=""/>` + cp('cp-home') + cp('cp-town') + `<text class="mp-pick" x="-99" y="-99"></text>`;
  const route = $('.mp-route', mapSvg), cpH = $('.cp-home', mapSvg), cpT = $('.cp-town', mapSvg), pickT = $('.mp-pick', mapSvg);
  cpH.setAttribute('transform', `translate(${home[0].toFixed(1)} ${home[1].toFixed(1)})`);
  const tin = $('#town-in'), tlist = $('#town-list'), tans = $('.town-ans'), names = Object.keys(TOWNS);
  let tSel = -1, tMatches = [];
  const showList = () => { const v = tin.value.trim().toLowerCase(); tMatches = v ? names.filter((n) => n.toLowerCase().startsWith(v)).concat(names.filter((n) => !n.toLowerCase().startsWith(v) && n.toLowerCase().includes(v))).slice(0, 6) : [];
    tSel = tMatches.length ? 0 : -1; tlist.innerHTML = tMatches.map((n, i) => `<li role="option" id="to-${i}" aria-selected="${i === tSel}">${n}</li>`).join('');
    tlist.hidden = !tMatches.length; tin.setAttribute('aria-expanded', String(!tlist.hidden)); tin.setAttribute('aria-activedescendant', tSel >= 0 ? 'to-' + tSel : ''); };
  const pop = (g, delay) => g.animate([{ opacity: 0, transform: g.getAttribute('transform') + ' scale(0)' }, { opacity: 1, transform: g.getAttribute('transform') + ' scale(1)' }], { duration: 520, delay, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'both' });
  const clearMap = () => { route.setAttribute('d', ''); [cpH, cpT].forEach((g) => { g.getAnimations().forEach((a) => a.cancel()); g.setAttribute('opacity', '0'); }); pickT.textContent = ''; };
  const choose = (name) => { tlist.hidden = true; tin.setAttribute('aria-expanded', 'false'); const hit = names.find((n) => n.toLowerCase() === name.trim().toLowerCase());
    $$('.mp-dot', mapSvg).forEach((c) => c.classList.toggle('hit', c.dataset.t === hit));
    route.getAnimations().forEach((a) => a.cancel()); clearMap();
    if (!hit) { tans.innerHTML = name.trim() ? `<b></b> isn’t on our list. <a href="tel:8609222477">Call and ask</a>: 860-922-2477.` : ''; if (name.trim()) $('b', tans).textContent = name.trim(); return; }
    tin.value = hit;
    if (hit === 'Wethersfield') { tans.innerHTML = 'Yes, Wethersfield is home. <a href="tel:8609222477">Call</a> or <a href="book/">book online</a>.'; cpH.setAttribute('opacity', '1'); pop(cpH, 0); return; }
    const [x, y] = PX(...TOWNS[hit]), mx = (home[0] + x) / 2, my = (home[1] + y) / 2 - Math.hypot(x - home[0], y - home[1]) * 0.22;
    route.setAttribute('d', `M${home[0].toFixed(1)} ${home[1].toFixed(1)}C${mx.toFixed(1)} ${(my).toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`);
    route.style.strokeDashoffset = 0;
    route.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 1000, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'backwards' });
    cpT.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); [cpH, cpT].forEach((g) => g.setAttribute('opacity', '1')); pop(cpH, 0); pop(cpT, 900);
    pickT.textContent = LAB.includes(hit) ? '' : hit; const right = x < 430; pickT.setAttribute('x', (x + (right ? 18 : -18)).toFixed(1)); pickT.setAttribute('y', (y - 16).toFixed(1)); pickT.setAttribute('text-anchor', right ? 'start' : 'end');
    tans.innerHTML = `Yes, <b></b> is on our list. <a href="tel:8609222477">Call</a> or <a href="book/">book online</a>.`; $('b', tans).textContent = hit; };
  tin.addEventListener('input', showList);
  tin.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!tMatches.length) return; e.preventDefault(); tSel = (tSel + (e.key === 'ArrowDown' ? 1 : -1) + tMatches.length) % tMatches.length;
      $$('li', tlist).forEach((li, i) => li.setAttribute('aria-selected', String(i === tSel))); tin.setAttribute('aria-activedescendant', 'to-' + tSel); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(tSel >= 0 && !tlist.hidden ? tMatches[tSel] : tin.value); }
    else if (e.key === 'Escape') { tlist.hidden = true; } });
  tlist.addEventListener('pointerdown', (e) => { const li = e.target.closest('li'); if (li) { e.preventDefault(); choose(li.textContent); } });
  tin.addEventListener('blur', () => setTimeout(() => { if (!tlist.hidden) { tlist.hidden = true; tin.setAttribute('aria-expanded', 'false'); } }, 150));
  tin.addEventListener('change', () => { if (tin.value.trim()) choose(tin.value); });
  mkGroup($('.area-ask')); mkGroup($('.map'));

  /* ---------- films: hero first; Reel II's two wake when it is within reach, and every film sleeps when far away ---------- */
  const mk = (sel, o) => { try { const f = Film($(sel), o); films.push(f); return f; } catch (e) { return null; } };
  FA = mk('#top .fcan', { n: 112, f0: 0, f1: 78, base: '../boiler-room/film/', d: 'hb-d/', m: 'hb-m/' });
  FB = mk('#reel .mb .fcan', { n: 96, base: '../both-seasons/film/', d: 'hp-d/', m: 'hp-m/' });
  FC = mk('#reel .mc .fcan', { n: 96, base: '../cinema/film/', d: 'hb-d/', m: 'hb-m/' });
  if (FA) FA.wake();
  const wakeRange = (sec) => { const r = sec.getBoundingClientRect(), vh = innerHeight; return { near: r.top < vh * 1.6 && r.bottom > -vh * 0.6, far: r.top > vh * 2.6 || r.bottom < -vh * 1.6 }; };
  let heroLoaded = false;
  const manage = () => { const a = wakeRange(r1), b = wakeRange(r2);
    if (FA) { if (a.near) FA.wake(); else if (a.far) FA.sleep(); }
    /* desktop: Reel II starts loading once the hero film is in, even before it is near */
    const early = !PHONE && heroLoaded;
    [FB, FC].forEach((f) => { if (!f) return; if (b.near || (early && !b.far)) f.wake(); else if (b.far && (PHONE || !early)) f.sleep(); }); };
  if (FA && !PHONE) { const chk = setInterval(() => { if (FA.loaded >= FA.n) { clearInterval(chk); heroLoaded = true; manage(); } }, 700); }

  /* ---------- header: glass pills turn dark over light sections; Call + Book appear once the hero's own pair has gone ---------- */
  const hdr = $('#hdr'), hact = $('.hact', hdr);
  let tones = [], hAct = null, hTone = '';
  const measureTones = () => { tones = $$('[data-tone]').filter((el) => el !== hdr).map((el) => ({ top: el.getBoundingClientRect().top + scrollY, bot: el.getBoundingClientRect().bottom + scrollY, t: el.dataset.tone })); };
  const header = () => { const y = scrollY + 36; let t = 'dark'; for (const s of tones) if (y >= s.top && y < s.bot) { t = s.t; break; }
    if (t !== hTone) { hTone = t; hdr.dataset.tone = t; }
    const act = r1.getBoundingClientRect().bottom < 90; if (act !== hAct) { hAct = act; hdr.classList.toggle('act', act); hact.setAttribute('aria-hidden', String(!act)); $$('a', hact).forEach((a) => (act ? a.removeAttribute('tabindex') : a.setAttribute('tabindex', '-1'))); } };

  /* ================= the one scheduler (requestAnimationFrame only while something moves) ================= */
  let raf = 0, lastTs = 0;
  const kick = () => { if (!raf) raf = requestAnimationFrame(run); };
  function run(ts) {
    raf = 0; const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 1 / 60; let busy = false; const vh = innerHeight;
    const reads = stages.map((s) => { const r = s.sec.getBoundingClientRect(), len = Math.max(1, s.sec.offsetHeight - s.pin.offsetHeight);
      return { raw: clamp(-r.top / len), on: r.bottom > 0 && r.top < vh, sp: len / vh }; });
    const greads = groups.map((g) => (g.auto ? g.el.getBoundingClientRect().top : 0));
    stages.forEach((s, i) => { const R = reads[i]; let p = R.raw;
      if (R.on && PACE.on && s.init) { p = PACE.step(s, R.raw, dt, R.sp); if (p !== R.raw) busy = true; } else { PACE.jump(s, R.raw); s.init = true; }
      if (p !== s.p) { s.p = p; s.update(p); } });
    groups.forEach((g, i) => { if (!g.auto) return; const t = greads[i]; if (t < vh * g.at) play(g); else if (t > vh) rewind(g); });
    header(); manage();
    lastTs = busy ? ts : 0; if (busy) raf = requestAnimationFrame(run);
  }
  addEventListener('scroll', kick, { passive: true });
  const relayout = () => { G1 = G2 = null; stages.forEach((s) => (s.p = -1)); measureTones(); hAct = null; hTone = ''; films.forEach((f) => f && f.resize()); kick(); };
  addEventListener('resize', relayout);
  addEventListener('load', relayout);
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(relayout);
  measureTones(); kick();

  /* ?probe: a small readout for checking a real phone; never shown to visitors */
  window.__probe = () => ({ A: FA && { target: FA.target, frame: FA.frame, loaded: FA.loaded, awake: FA.awake, draws: FA.draws, worst: +FA.worst.toFixed(1), misses: FA.misses },
    B: FB && { target: FB.target, frame: FB.frame, loaded: FB.loaded, awake: FB.awake, draws: FB.draws, worst: +FB.worst.toFixed(1), misses: FB.misses },
    C: FC && { target: FC.target, frame: FC.frame, loaded: FC.loaded, awake: FC.awake, draws: FC.draws, worst: +FC.worst.toFixed(1), misses: FC.misses },
    rm: RM, phone: PHONE, stages: stages.map((s) => +(+s.p).toFixed(3)), season });
  if (/[?&]probe\b/.test(location.search)) { const box = d.createElement('div'); box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;font:600 12px/1.35 ui-monospace,Menlo,monospace;color:#0f0;background:rgba(0,0,0,.78);padding:6px 8px;border-radius:6px;pointer-events:none;white-space:pre';
    d.body.appendChild(box); setInterval(() => { const p = window.__probe(), f = (x, n) => (x ? `${n} ${x.frame} loaded ${x.loaded} ${x.awake ? 'awake' : 'asleep'} worst ${x.worst}ms` : ''); box.textContent = [f(p.A, 'A'), f(p.B, 'B'), f(p.C, 'C'), `reduce-motion ${p.rm ? 'on' : 'off'} stages ${p.stages.join(' ')}`].join('\n'); }, 1000); }
})();
