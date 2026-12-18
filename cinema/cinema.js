/* Benjamin Home Service: cinematic concept runtime.
   - One scroll scheduler (requestAnimationFrame only while something is moving; nothing draws at rest).
   - Pinned stages (hero film, copper room, booking phone, featured reviews) follow a paced copy of the scroll (PACE, below).
   - Words arrive by themselves when reached (timed, WAAPI, ~0.4 s apart where the brief asks), rewind when scrolled back above.
   - Everything runs with Reduce Motion on too (owner rule). 2D transforms only inside sticky stages. */
(() => {
  'use strict';
  const d = document, H = d.documentElement, $ = (s, r = d) => r.querySelector(s), $$ = (s, r = d) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const qs = new URLSearchParams(location.search);
  const mqPhone = matchMedia('(max-width: 760px)'), mqStack = matchMedia('(max-width: 900px)'), mqSide = matchMedia('(min-width: 900px) and (orientation: landscape)');
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- season: by date (May to September = cooling), ?season=heat|cool overrides ---------- */
  const mo = new Date().getMonth();
  let season = qs.get('season'); if (season !== 'heat' && season !== 'cool') season = mo >= 4 && mo <= 8 ? 'cool' : 'heat';
  d.body.dataset.season = season;

  /* ---------- PACE: pace limiter for pinned stages (skill scripts/scroll-film/pace.js, round 8 values) ---------- */
  const PACE = (() => {
    const q = (k, v) => { const m = location.search.match(new RegExp('[?&]' + k + '=([\\d.]+)')); return m ? +m[1] : v; };
    const V = q('pv', 1.25), A = q('pa', 4), D = q('pd', 4.5), T = q('pt', 0.8), TS = q('ps', 0.028);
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

  /* ---------- timed reveals ---------- */
  const groups = [];
  const EASE = 'cubic-bezier(.2,.7,.2,1)';
  const mkGroup = (el, o = {}) => { const g = Object.assign({ el, items: $$('[data-ri]', el).filter((x) => x.closest('[data-group]') === el), step: 0.12, on: false, auto: true }, o); groups.push(g); return g; };
  const play = (g, base = 0) => { if (g.on) return; g.on = true; g.el.classList.add('in');
    g.items.forEach((el, i) => { const t = base + i * g.step * 1000; el.getAnimations().forEach((a) => a.cancel());
      el.animate([{ opacity: 0, transform: 'translate(0,18px)' }, { opacity: 1, transform: 'none' }], { duration: 620, delay: t, easing: EASE, fill: 'backwards' });
      const r = el.querySelector('.rule'); if (r) r.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 760, delay: t + 260, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'backwards' }); });
    if (g.onplay) g.onplay(g); };
  const rewind = (g) => { if (!g.on) return; g.on = false; g.el.classList.remove('in'); g.items.forEach((el) => el.getAnimations({ subtree: true }).forEach((a) => a.cancel())); if (g.onrewind) g.onrewind(g); };
  const drawPaths = (paths, dur, delay, stagger = 0) => paths.forEach((p, i) => p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: dur, delay: delay + i * stagger, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'backwards' }));

  /* ---------- live open/closed line (America/New_York; hours 6:00 am to 9:30 pm, days not published) ---------- */
  const live = () => { let h = 12, m = 0;
    try { const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
      h = +parts.find((x) => x.type === 'hour').value % 24; m = +parts.find((x) => x.type === 'minute').value; } catch (e) { /* keep the static line */ return; }
    const t = h * 60 + m, open = t >= 360 && t < 1290;
    const txt = open ? 'Open now · until 9:30 pm' : t < 360 ? 'Opens today at 6:00 am' : 'Closed now · opens 6:00 am';
    $$('[data-live]').forEach((el) => { el.classList.toggle('closed', !open); const s = $('[data-live-txt]', el); if (s.textContent !== txt) s.textContent = txt; }); };
  live(); setInterval(live, 300000); d.addEventListener('visibilitychange', () => { if (!d.hidden) live(); });

  /* ---------- menu ---------- */
  const menu = $('#menu'), mb = $('.menu-b');
  const setMenu = (on) => { menu.hidden = !on; mb.setAttribute('aria-expanded', on); H.classList.toggle('menu-open', on); if (on) $('.menu-x', menu).focus(); else mb.focus({ preventScroll: true }); };
  mb.addEventListener('click', () => setMenu(true));
  $('.menu-x', menu).addEventListener('click', () => setMenu(false));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) { menu.hidden = true; mb.setAttribute('aria-expanded', 'false'); H.classList.remove('menu-open'); } });
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) setMenu(false); });

  /* ================= film player (canvas frame sequence; adapted from the Marbledale/X-Treme player) ================= */
  function Film(can, o) {
    const ctx = can.getContext('2d', { alpha: false }), N = o.n, pad = (i) => String(i).padStart(3, '0');
    const KEEP = o.keep || 12, CONC = 6;
    let portrait = false, dir = '', blobs = [], bmp = new Map(), busy = new Set(), target = 0, shown = -1, raf = 0, gen = 0, ext = 'webp';
    const api = { frame: 0, n: N, loaded: 0, draws: 0, portrait: false, worst: 0 };
    const pickSet = () => innerHeight > innerWidth * 1.02;
    const size = () => { const w0 = can.clientWidth, h0 = can.clientHeight; if (!w0 || !h0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 3, 2560 / Math.max(w0, h0)), w = Math.round(w0 * dpr), h = Math.round(h0 * dpr);
      if (w !== can.width || h !== can.height) { can.width = w; can.height = h; shown = -1; }
      const p = pickSet(); if (p !== portrait || !dir) { portrait = p; api.portrait = p; start(); } req(); };
    const decode = (i) => { if (bmp.has(i) || busy.has(i) || !blobs[i]) return; busy.add(i); const g = gen;
      const done = (b) => { busy.delete(i); if (g !== gen) { if (b && b.close) b.close(); return; } bmp.set(i, b); if (shown !== target) req(); };
      if (window.createImageBitmap) createImageBitmap(blobs[i]).then(done, () => busy.delete(i));
      else { const im = new Image(), u = URL.createObjectURL(blobs[i]); im.onload = () => { URL.revokeObjectURL(u); done(im); }; im.onerror = () => busy.delete(i); im.src = u; } };
    const near = (f) => { if (bmp.has(f)) return f; for (let k = 1; k < N; k++) { if (bmp.has(f - k)) return f - k; if (bmp.has(f + k)) return f + k; } return -1; };
    const paint = () => { raf = 0; const t0 = performance.now(), f = target;
      for (let k = 0; k <= KEEP; k++) { if (f + k < N) decode(f + k); if (f - k >= 0) decode(f - k); }
      /* only frames near the playhead stay decoded (iPhone memory) */
      if (bmp.size > KEEP * 2 + 6) for (const [k, b] of bmp) if (Math.abs(k - f) > KEEP + 2 && k !== 0 && k !== N - 1) { if (b.close) b.close(); bmp.delete(k); }
      const k = near(f); if (k < 0 || k === shown) return;
      const im = bmp.get(k), iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight, a = portrait ? o.anchor.m : o.anchor.d;
      const s = Math.max(can.width / iw, can.height / ih), w = iw * s, h = ih * s;
      ctx.drawImage(im, (can.width - w) * a[0], (can.height - h) * a[1], w, h);
      shown = k; api.frame = k; api.draws++; if (!can.classList.contains('ready')) can.classList.add('ready');
      const dt = performance.now() - t0; if (dt > api.worst) api.worst = dt;
      if (k !== f) req(); };
    const req = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const start = () => { const g = ++gen; dir = o.base + (portrait ? o.m : o.d); blobs = new Array(N); api.loaded = 0;
      for (const b of bmp.values()) if (b.close) b.close(); bmp = new Map(); busy = new Set(); shown = -1;
      const seen = new Set(), q = [], add = (i) => { if (i >= 0 && i < N && !seen.has(i)) { seen.add(i); q.push(i); } };
      add(target); add(0); add(N - 1); for (const st of [8, 4, 2, 1]) for (let i = 0; i < N; i += st) add(i);
      let k = 0; const next = () => { if (g !== gen || k >= q.length) return;
        let best = k, bd = 1e9; for (let j = k; j < Math.min(q.length, k + 12); j++) { const dd = Math.abs(q[j] - target); if (dd < bd) { bd = dd; best = j; } }
        const i = q[best]; q[best] = q[k]; k++;
        fetch(dir + pad(i) + '.' + ext).then((r) => (r.ok ? r.blob() : null)).then((b) => { if (g !== gen) return; if (b) { blobs[i] = b; api.loaded++; if (Math.abs(i - target) <= KEEP || bmp.size === 0) decode(i); } next(); }, next); };
      for (let c = 0; c < CONC; c++) next(); };
    api.set = (p) => { const f = Math.max(0, Math.min(N - 1, Math.round(p * (N - 1)))); if (f !== target) { target = f; req(); } };
    api.resize = size;
    const t = new Image(); t.onload = t.onerror = () => { ext = t.width > 0 ? 'webp' : 'jpg'; size(); };
    t.src = 'data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA';
    if (window.ResizeObserver) new ResizeObserver(size).observe(can); else addEventListener('resize', size);
    return api;
  }

  /* ================= stages ================= */
  const stages = [];
  const addStage = (s) => { s.p = -1; s.top = s.top || 0; stages.push(s); return s; };

  /* ---------- 1. hero film + intro ---------- */
  const hero = $('.hero'), hpin = $('.pin', hero), film = $('.film', hero), can = $('.fcan', hero), fend = $('.fend', hero), shade = $('.fshade', hero), hcopy = $('.hcopy', hero);
  const introG = mkGroup($('.intro', hero), { step: 0.4, auto: false });
  let FILM = null, geo = null;
  if (season === 'cool') {
    /* cooling season: the summer still of the same house sits in the frame; its baked blur is the intro backdrop */
    $$('source', film).forEach((s) => s.remove());
    const pi = $('.poster img', film); pi.src = 'media/hero-cool.webp'; pi.style.objectPosition = '58% 50%';
    $('.fend img', film).src = 'media/hero-cool-blur.webp'; can.remove();
  } else {
    fetch('film/manifest.json').then((r) => r.json()).catch(() => ({ n: 96 })).then((m) => {
      FILM = Film(can, { n: m.n || 96, base: 'film/', d: 'hb-d/', m: 'hb-m/', anchor: { d: [0.5, 0.5], m: [0.5, 0.5] } });
      window.__film = FILM; heroS.p = -1; kick(); });
  }
  const T = () => (mqSide.matches ? { FE: 0.6, GE: 0.36, CE: 0.2 } : { FE: 0.57, GE: 0.34, CE: 0.15 });
  const heroGeo = () => { const W = hpin.clientWidth, Hh = hpin.clientHeight;
    if (mqSide.matches) return { W, Hh, t: 92, r: 28, b: 28, l: Math.round(W * 0.42), rad: 22 };
    const sm = mqPhone.matches ? 14 : 24, bot = hcopy.offsetTop + hcopy.offsetHeight;
    return { W, Hh, t: Math.min(Math.round(bot + 16), Hh - 220), r: sm, b: sm, l: sm, rad: 18 }; };
  const heroS = addStage({ sec: hero, pin: hpin, update(p) {
    if (!geo) geo = heroGeo(); const t = T();
    if (FILM) FILM.set(clamp(p / t.FE));
    const g = ease(clamp(p / t.GE)), k = 1 - g;
    film.style.clipPath = `inset(${(geo.t * k).toFixed(1)}px ${(geo.r * k).toFixed(1)}px ${(geo.b * k).toFixed(1)}px ${(geo.l * k).toFixed(1)}px round ${(geo.rad * k).toFixed(1)}px)`;
    const c = easeOut(clamp(p / t.CE));
    hcopy.style.transform = c > 0 ? (mqSide.matches ? `translate(${(-70 * c).toFixed(1)}px,0)` : `translate(0,${(-56 * c).toFixed(1)}px)`) : '';
    hcopy.style.opacity = (1 - c * 1.15 < 0 ? 0 : 1 - c * 1.15).toFixed(3);
    hcopy.style.visibility = c >= 0.87 ? 'hidden' : '';
    const b = clamp((p - t.FE + 0.03) / 0.08); fend.style.opacity = b.toFixed(3); shade.style.opacity = b.toFixed(3);
    if (p > t.FE + 0.06) play(introG); else if (p < t.FE + 0.02) rewind(introG);
  } });

  /* ---------- header: clear over the hero, frosted navy (with Call and Book) once the hero is passed ---------- */
  const hdr = $('#hdr'), hact = $('.hact', hdr);
  let solid = null;
  const header = () => { const end = hero.offsetTop + hero.offsetHeight - innerHeight; const s = scrollY > end + innerHeight * 0.55;
    if (s === solid) return; solid = s; hdr.classList.toggle('solid', s); hact.setAttribute('aria-hidden', String(!s)); $$('a', hact).forEach((a) => (s ? a.removeAttribute('tabindex') : a.setAttribute('tabindex', '-1'))); };

  /* ---------- 2. family: the copper "B" draws itself once ---------- */
  mkGroup($('#family'), { onplay() { drawPaths($$('.mono path'), 2600, 200, 500); } });

  /* ---------- 3. the copper room ---------- */
  const CR = [
    [{ n: 'Expansion tank', t: 'Gives the water room to grow as it heats, so pressure stays steady.', x: 0.2, y: 0.72 },
      { n: 'Air separator', t: 'Pulls air out of the loop so radiators stay quiet and fully hot.', x: 0.23, y: 0.31 },
      { n: 'Copper supply and return', t: 'Clean, square runs that are easy to service later.', x: 0.6, y: 0.41 }],
    [{ n: 'Shut-off valves', t: 'Each part can be isolated, so a repair doesn’t mean draining the whole system.', x: 0.74, y: 0.6 },
      { n: 'Supports', t: 'Pipes held firm so nothing sags or knocks.', x: 0.6, y: 0.67 }],
    [{ n: 'Wall-hung condensing boiler', t: 'Hangs on the wall and frees up the basement floor.', x: 0.56, y: 0.44 },
      { n: 'Energy Guide label', t: 'Read it before you buy: higher numbers waste less fuel.', x: 0.14, y: 0.3 }],
    [{ n: 'Cast-iron boiler', t: 'The long-life choice for older homes on hot-water heat.', x: 0.52, y: 0.47 }]
  ];
  const cr = $('#work'), crPin = $('.pin', cr), crStage = $('.cr-stage', cr), crPhoto = $('.cr-photo', cr), figs = $$('figure', crPhoto);
  const svg = $('.cr-lines', cr), labs = $('.cr-labels', cr), crIdx = $$('.cr-index li', cr);
  const NS = 'http://www.w3.org/2000/svg';
  const crSets = CR.map((items, s) => { const ul = d.createElement('ul'); ul.className = 'cr-set'; ul.dataset.stop = s; ul.setAttribute('aria-label', 'Parts in this photo');
    const g = d.createElementNS(NS, 'g'); svg.appendChild(g);
    const els = items.map((it) => { const li = d.createElement('li'); li.innerHTML = `<b></b><span></span>`; li.firstChild.textContent = it.n; li.lastChild.textContent = it.t; ul.appendChild(li);
      const ln = d.createElementNS(NS, 'path'); ln.setAttribute('class', 'ln'); ln.setAttribute('pathLength', '1'); g.appendChild(ln);
      const halo = d.createElementNS(NS, 'circle'); halo.setAttribute('class', 'halo'); halo.setAttribute('r', '11'); g.appendChild(halo);
      const dt = d.createElementNS(NS, 'circle'); dt.setAttribute('class', 'dt'); dt.setAttribute('r', '5'); g.appendChild(dt);
      return { it, li, ln, dt, halo }; });
    labs.appendChild(ul); return { ul, g, els, on: false }; });
  const crHead = mkGroup($('.cr-head', cr));
  /* where each dot sits: fractions of the photo, mapped through object-fit: cover */
  const crLayout = () => { const sr = crStage.getBoundingClientRect(), pr = crPhoto.getBoundingClientRect(), side = !mqStack.matches;
    const ox = pr.left - sr.left, oy = pr.top - sr.top, pw = pr.width, ph = pr.height;
    crSets.forEach((S, s) => { const im = $('img', figs[s]); const iw = im.naturalWidth || +im.getAttribute('width'), ih = im.naturalHeight || +im.getAttribute('height');
      const sc = Math.max(pw / iw, ph / ih), dx = (pw - iw * sc) / 2, dy = (ph - ih * sc) / 2;
      const pts = S.els.map((e) => ({ e, x: ox + dx + e.it.x * iw * sc, y: oy + dy + e.it.y * ih * sc }));
      pts.forEach((q) => { q.e.dt.setAttribute('cx', q.x.toFixed(1)); q.e.dt.setAttribute('cy', q.y.toFixed(1)); q.e.halo.setAttribute('cx', q.x.toFixed(1)); q.e.halo.setAttribute('cy', q.y.toFixed(1)); });
      if (!side) { pts.forEach((q) => { q.e.li.style.left = q.e.li.style.top = ''; q.e.ln.setAttribute('d', ''); }); return; }
      /* labels to the right of the photo, at their dot's height, pushed apart so none overlap */
      const lx = ox + pw + 76, order = [...pts].sort((a, b) => a.y - b.y); let y = -1e9;
      order.forEach((q) => { const h = q.e.li.offsetHeight || 70; let top = Math.max(q.y - 14, y + 26); q.top = top; y = top + h; });
      const over = y - (oy + ph); if (over > 0) order.forEach((q) => (q.top -= over));
      order.forEach((q) => { q.e.li.style.left = lx + 'px'; q.e.li.style.top = q.top + 'px';
        const ly = q.top + 12, ex = ox + pw + 22;
        q.e.ln.setAttribute('d', `M${q.x.toFixed(1)} ${q.y.toFixed(1)}H${ex.toFixed(1)}L${(lx - 16).toFixed(1)} ${ly.toFixed(1)}H${(lx - 6).toFixed(1)}`); }); }); };
  const crPlay = (s, base) => { const S = crSets[s]; if (S.on) return; S.on = true; S.ul.classList.add('in'); S.g.classList.add('in'); S.ul.style.opacity = S.g.style.opacity = '';
    S.els.forEach((e, i) => { const t = base + i * 400;
      e.dt.animate([{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: t, easing: EASE, fill: 'backwards' });
      e.halo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: t, fill: 'backwards' });
      e.ln.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 640, delay: t + 120, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'backwards' });
      e.li.animate([{ opacity: 0, transform: 'translate(0,12px)' }, { opacity: 1, transform: 'none' }], { duration: 560, delay: t + 380, easing: EASE, fill: 'backwards' }); }); };
  const crRewind = (s) => { const S = crSets[s]; if (!S.on) return; S.on = false; S.ul.classList.remove('in'); S.g.classList.remove('in'); S.els.forEach((e) => [e.dt, e.halo, e.ln, e.li].forEach((x) => x.getAnimations().forEach((a) => a.cancel()))); };
  figs.forEach((f) => { const im = $('img', f); f.dataset.dt = ''; f.style.transformOrigin = '50% 50%'; im.addEventListener('load', () => { crLayout(); }); });
  let crA = -1;
  addStage({ sec: cr, pin: crPin, always: true, update(p) {
    const n = CR.length, x = clamp(p / 0.95) * n; let k = Math.min(n - 1, Math.floor(x)); const u = x - k;
    const tz = k < n - 1 && u > 0.72 ? ease((u - 0.72) / 0.28) : 0;
    figs.forEach((f, i) => { let o = 0, tr = '';
      if (i < k) o = 1; else if (i === k) o = 1; else if (i === k + 1 && tz > 0) { o = tz; tr = `translate(0,${((1 - tz) * 7).toFixed(2)}%) scale(${(1.04 - 0.04 * tz).toFixed(4)})`; }
      if (i < k) o = 0; f.style.opacity = o; f.style.transform = tr; });
    const a = tz > 0.5 ? k + 1 : k;
    const vis = cr.getBoundingClientRect().top < innerHeight * 0.35;
    if (!vis) { if (crA >= 0) { crRewind(crA); crA = -1; } crIdx.forEach((li, i) => li.classList.toggle('on', i === 0)); return; }
    if (a !== crA) { if (crA >= 0) crRewind(crA); crA = a; crPlay(a, crHead.on && a === 0 && p < 0.02 ? 700 : 80); crIdx.forEach((li, i) => li.classList.toggle('on', i === a)); }
    /* leaving a stop: its parts fade with the scroll */
    const S = crSets[a], fo = a === k && tz > 0 ? clamp(1 - tz * 2) : 1; S.ul.style.opacity = S.g.style.opacity = fo < 1 ? fo.toFixed(3) : '';
  } });

  /* ---------- 4. services ---------- */
  const IC = {
    boiler: '<path d="M11 8c2-3-2-3 0-6"/><path d="M15.5 8c2-3-2-3 0-6"/><path d="M6 10h.01"/><path d="M6 14h.01"/><path d="M10 16v-4"/><path d="M14 16v-4"/><path d="M18 16v-4"/><path d="M20 6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3"/><path d="M5 20v2"/><path d="M19 20v2"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    fan: '<path d="M10.827 16.379a6.082 6.082 0 0 1-8.618-7.002l5.412 1.45a6.082 6.082 0 0 1 7.002-8.618l-1.45 5.412a6.082 6.082 0 0 1 8.618 7.002l-5.412-1.45a6.082 6.082 0 0 1-7.002 8.618l1.45-5.412Z"/><path d="M12 12v.01"/>',
    vent: '<path d="M6 12H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 8h12"/><path d="M18.3 17.7a2.5 2.5 0 0 1-3.16 3.83 2.53 2.53 0 0 1-1.14-2V12"/><path d="M6.6 15.6A2 2 0 1 0 10 17v-5"/>',
    clip: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
    drops: '<path d="M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z"/><path d="M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97"/>',
    thermo: '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>',
    wind: '<path d="M12.8 19.6A2 2 0 1 0 14 16H2"/><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"/><path d="M9.8 4.4A2 2 0 1 1 11 8H2"/>'
  };
  const svgI = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[k].replace(/<(path|rect|circle|line)/g, '<$1 pathLength="1"')}</svg>`;
  const SV = {
    boiler: { n: 'Boiler service & repair', t: 'Cold radiators or a noisy boiler, found and fixed, wall-hung and combo boilers included.', i: 'boiler', img: '../img/copper-piping-strut.webp', alt: 'Copper boiler piping on strut supports, from a Benjamin job', cap: 'Boiler piping, Benjamin’s own job', q: 'need=Repair&system=Boiler' },
    furnace: { n: 'Furnace repair & installs', t: 'Gas, oil or electric: repaired, cleaned, or replaced with one sized for your home.', i: 'flame', plate: ['Furnaces', 'Gas · oil · electric'], q: 'need=Repair&system=Furnace' },
    heatpump: { n: 'Heat pumps', t: 'One system that heats in winter and cools in summer, installed and looked after.', i: 'fan', plate: ['Heat pumps', 'Heats in winter, cools in summer'], q: 'need=New%20system%20estimate&system=Heat%20pump' },
    ac: { n: 'Central AC repair & installs', t: 'Not cooling? Repaired, or replaced before the next heat wave.', i: 'vent', plate: ['Central air', 'Repaired, or replaced before the heat'], q: 'need=Repair&system=Central%20air' },
    tuneup: { n: 'Seasonal tune-ups', t: 'A check before the season turns, so the system is ready when you need it.', i: 'clip', plate: ['Tune-ups', 'Before the season turns'], q: 'need=Tune-up' },
    water: { n: 'Water heaters', t: 'Tank, tankless and heat-pump water heaters, fitted and maintained.', i: 'drops', img: '../img/ruud-heat-pump-water-heater.webp', alt: 'A Ruud heat-pump water heater with copper lines, a Benjamin install', cap: 'Heat-pump water heater, Benjamin’s own job', q: 'need=Water%20heater&system=Water%20heater' },
    thermo: { n: 'Thermostats', t: 'A new thermostat fitted and set up with you, so the house stays where you set it.', i: 'thermo', img: '../img/thermostat-honeywell.webp', alt: 'A hand adjusting a Honeywell thermostat set to heat, a Benjamin install', cap: 'Thermostat install, Benjamin’s own job', q: 'need=Repair' },
    dryer: { n: 'Dryer vent cleaning', t: 'A clear vent dries clothes faster and lowers the fire risk.', i: 'wind', plate: ['Dryer vents', 'Cleaned through to the outside'], q: 'need=Dryer%20vent%20cleaning' }
  };
  const ORDER = { heat: ['boiler', 'furnace', 'heatpump', 'tuneup', 'water', 'thermo', 'ac', 'dryer'], cool: ['ac', 'heatpump', 'tuneup', 'thermo', 'dryer', 'boiler', 'furnace', 'water'] };
  const svSec = $('#services'), rowsEl = $('.sv-rows', svSec), frame = $('.sv-frame', svSec);
  const lay = {}, rowEl = {};
  Object.entries(SV).forEach(([id, s]) => {
    const L = d.createElement('figure'); L.className = 'sv-lay';
    L.innerHTML = s.img ? `<img src="${s.img}" alt="" loading="lazy" decoding="async"><figcaption>${s.cap}</figcaption>` : `<div class="plate"><span class="pi">${svgI(s.i)}</span><b>${s.plate[0]}</b><span>${s.plate[1]}</span></div>`;
    frame.appendChild(L); lay[id] = L;
    const li = d.createElement('li'); li.dataset.id = id; li.setAttribute('data-ri', '');
    li.innerHTML = `<a href="book/?${s.q}" aria-label="${s.n}: book a visit"><span class="ico">${svgI(s.i)}</span><span class="th">${s.img ? `<img src="${s.img}" alt="${s.alt}" loading="lazy" decoding="async">` : svgI(s.i)}</span><span><b>${s.n}</b><small>${s.t}</small></span><svg class="i ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></a>`;
    rowEl[id] = li; });
  let svOn = null;
  const svSet = (id) => { if (id === svOn) return; if (svOn) { lay[svOn].classList.remove('on'); rowEl[svOn].classList.remove('on'); } svOn = id; lay[id].classList.add('on'); rowEl[id].classList.add('on');
    const pi = $('.pi', lay[id]); if (pi) drawPaths($$('[pathLength]', pi), 900, 60); };
  const svOrder = (sz, flip) => { const first = flip ? new Map(Object.entries(rowEl).map(([k, el]) => [k, el.getBoundingClientRect().top])) : null;
    ORDER[sz].forEach((id) => rowsEl.appendChild(rowEl[id])); svSec.dataset.sv = sz;
    $$('.season button', svSec).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.season === sz)));
    if (flip) Object.entries(rowEl).forEach(([k, el]) => { const dy = first.get(k) - el.getBoundingClientRect().top; if (Math.abs(dy) > 1) el.animate([{ transform: `translate(0,${dy}px)` }, { transform: 'none' }], { duration: 560, easing: EASE }); });
    svSet(ORDER[sz][0]); };
  svOrder(season, false);
  $$('.season button', svSec).forEach((b) => b.addEventListener('click', () => svOrder(b.dataset.season, true)));
  rowsEl.addEventListener('pointerover', (e) => { const li = e.target.closest('li'); if (li && e.pointerType === 'mouse') { svHover = true; svSet(li.dataset.id); } });
  rowsEl.addEventListener('pointerleave', () => { svHover = false; });
  rowsEl.addEventListener('focusin', (e) => { const li = e.target.closest('li'); if (li) svSet(li.dataset.id); });
  let svHover = false;
  const svScroll = () => { if (svHover || mqPhone.matches) return; const r = svSec.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
    const mid = innerHeight * 0.45; let best = null, bd = 1e9; for (const li of rowsEl.children) { const rr = li.getBoundingClientRect(), dd = Math.abs((rr.top + rr.bottom) / 2 - mid); if (dd < bd) { bd = dd; best = li; } } if (best) svSet(best.dataset.id); };
  mkGroup(svSec, { step: 0.07, onplay() { drawPaths($$('.sv-rows .ico [pathLength]', svSec), 900, 200, 12); } });

  /* ---------- 5. book it like a ride ---------- */
  const ride = $('#book-it'), rdRun = $('.rd-run', ride), rdPin = $('.pin', ride), rdSteps = $$('.rd-steps li', ride), rdNow = $('.rd-now', ride), bkMount = $('.bk-mount', ride);
  const NAMES = rdSteps.map((li) => $('b', li).textContent);
  let rdI = -1;
  const rdShow = (i) => { rdSteps.forEach((li, k) => { li.classList.toggle('on', k === i); li.classList.toggle('ok', k < i); }); rdNow.innerHTML = `<span class="n">${i + 1}</span><b></b>`; $('b', rdNow).textContent = NAMES[i]; };
  rdShow(0);
  addStage({ sec: rdRun, pin: rdPin, update(p) { const i = Math.min(4, Math.floor(clamp(p / 0.9) * 5 * 0.9999));
    if (i === rdI) return; rdI = i; if (window.BK && !window.BK.user) { window.BK.preview(i === 4 ? 5 : i); rdShow(i); } } });
  bkMount && bkMount.addEventListener('bk:step', (e) => { if (e.detail.user) rdShow(Math.min(4, e.detail.done ? 4 : e.detail.step)); });
  mkGroup($('.rd-intro', ride)); mkGroup($('.rd-after', ride));

  /* ---------- 6. reviews: the featured review changes with the scroll (paced), the feed stays beside it ---------- */
  const rvSec = $('#reviews'), rvRun = $('.rv-run', rvSec), rvFeat = $('.rv-feat', rvSec), rvItems = $$('.rv-item', rvSec), rvPick = $$('.rv-pick li', rvSec);
  let rvI = -1;
  rvItems[0].classList.add('on');
  const rvShow = (i) => { if (i === rvI) return; const prev = rvI; rvI = i; rvPick.forEach((li, k) => li.classList.toggle('on', k === i));
    rvItems.forEach((el, k) => { if (k === i) { el.classList.add('on'); el.getAnimations().forEach((a) => a.cancel()); if (prev >= 0) el.animate([{ opacity: 0, transform: 'translate(0,16px)' }, { opacity: 1, transform: 'none' }], { duration: 650, delay: 120, easing: EASE, fill: 'backwards' }); }
      else if (k === prev) { el.getAnimations().forEach((a) => a.cancel()); const an = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'linear' }); el.classList.remove('on'); an.onfinish = () => {}; }
      else el.classList.remove('on'); }); };
  rvShow(0);
  addStage({ sec: rvRun, pin: rvFeat, top: () => parseFloat(getComputedStyle(rvFeat).top) || 0, update(p) { rvShow(Math.min(2, Math.floor(p * 3 * 0.9999))); } });
  mkGroup($('.rv-head', rvSec)); mkGroup($('.rv-feed', rvSec), { step: 0.1 });

  /* ---------- 7/9. cost, FAQ, footer reveals ---------- */
  mkGroup($('#cost')); mkGroup($('#faq'), { step: 0.09 }); mkGroup($('#footer'), { step: 0.1 });
  $$('.qa button').forEach((b) => b.addEventListener('click', () => { const qa = b.closest('.qa'), on = !qa.classList.contains('open'); qa.classList.toggle('open', on); b.setAttribute('aria-expanded', String(on)); }));

  /* ---------- 8. "Do we come to you?": schematic Hartford County map ---------- */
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
  mapSvg.innerHTML = `<polygon class="mp-county" points="${pts(COUNTY)}"/><polyline class="mp-river" points="${pts(RIVER)}"/>` +
    Object.entries(TOWNS).map(([n, c]) => { const [x, y] = PX(...c); return n === 'Wethersfield' ? '' : `<circle class="mp-dot" data-t="${n}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4"/>`; }).join('') +
    LAB.map((n) => { const [x, y] = PX(...TOWNS[n]); return `<text class="mp-lab" x="${(x + 8).toFixed(1)}" y="${(y + 4).toFixed(1)}">${n}</text>`; }).join('') +
    `<path class="mp-route" pathLength="1" d=""/><circle class="mp-ring" r="9" cx="-50" cy="-50"/><text class="mp-pick" x="-99" y="-99"></text>` +
    `<circle class="mp-home" cx="${home[0].toFixed(1)}" cy="${home[1].toFixed(1)}" r="7"/><text class="mp-lab home" x="${(home[0] - 12).toFixed(1)}" y="${(home[1] + 22).toFixed(1)}" text-anchor="end">Wethersfield · home</text>`;
  const route = $('.mp-route', mapSvg), ring = $('.mp-ring', mapSvg), pickT = $('.mp-pick', mapSvg);
  const tin = $('#town-in'), tlist = $('#town-list'), tans = $('.town-ans'), names = Object.keys(TOWNS);
  let tSel = -1, tMatches = [];
  const showList = () => { const v = tin.value.trim().toLowerCase(); tMatches = v ? names.filter((n) => n.toLowerCase().startsWith(v)).concat(names.filter((n) => !n.toLowerCase().startsWith(v) && n.toLowerCase().includes(v))).slice(0, 6) : [];
    tSel = tMatches.length ? 0 : -1; tlist.innerHTML = tMatches.map((n, i) => `<li role="option" id="to-${i}" aria-selected="${i === tSel}">${n}</li>`).join('');
    tlist.hidden = !tMatches.length; tin.setAttribute('aria-expanded', String(!tlist.hidden)); tin.setAttribute('aria-activedescendant', tSel >= 0 ? 'to-' + tSel : ''); };
  const choose = (name) => { tlist.hidden = true; tin.setAttribute('aria-expanded', 'false'); const hit = names.find((n) => n.toLowerCase() === name.trim().toLowerCase());
    $$('.mp-dot', mapSvg).forEach((c) => c.classList.toggle('hit', c.dataset.t === hit));
    route.getAnimations().forEach((a) => a.cancel());
    if (!hit) { route.setAttribute('d', ''); ring.setAttribute('cx', -50); pickT.textContent = '';
      tans.innerHTML = name.trim() ? `<b></b> isn’t on our list. <a href="tel:8609222477">Call and ask</a>: 860-922-2477.` : ''; if (name.trim()) $('b', tans).textContent = name.trim(); return; }
    tin.value = hit;
    if (hit === 'Wethersfield') { route.setAttribute('d', ''); ring.setAttribute('cx', -50); pickT.textContent = ''; tans.innerHTML = 'Yes, Wethersfield is home. <a href="tel:8609222477">Call</a> or <a href="book/">book online</a>.'; return; }
    const [x, y] = PX(...TOWNS[hit]), mx = (home[0] + x) / 2, my = (home[1] + y) / 2 - Math.hypot(x - home[0], y - home[1]) * 0.18;
    route.setAttribute('d', `M${home[0].toFixed(1)} ${home[1].toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`);
    route.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 900, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }).onfinish = () => { route.style.strokeDashoffset = 0; route.getAnimations().forEach((a) => a.cancel()); };
    route.style.strokeDashoffset = 1;
    ring.setAttribute('cx', x.toFixed(1)); ring.setAttribute('cy', y.toFixed(1)); ring.animate([{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: 700, easing: EASE, fill: 'backwards' });
    ring.style.transformOrigin = `${x}px ${y}px`; ring.style.transformBox = 'view-box';
    pickT.textContent = hit; const right = x < 430; pickT.setAttribute('x', (x + (right ? 14 : -14)).toFixed(1)); pickT.setAttribute('y', (y - 12).toFixed(1)); pickT.setAttribute('text-anchor', right ? 'start' : 'end');
    tans.innerHTML = `Yes, <b></b> is on our list. <a href="tel:8609222477">Call</a> or <a href="book/">book online</a>.`; $('b', tans).textContent = hit; };
  tin.addEventListener('input', showList);
  tin.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!tMatches.length) return; e.preventDefault(); tSel = (tSel + (e.key === 'ArrowDown' ? 1 : -1) + tMatches.length) % tMatches.length;
      $$('li', tlist).forEach((li, i) => li.setAttribute('aria-selected', String(i === tSel))); tin.setAttribute('aria-activedescendant', 'to-' + tSel); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(tSel >= 0 && !tlist.hidden ? tMatches[tSel] : tin.value); }
    else if (e.key === 'Escape') { tlist.hidden = true; } });
  tlist.addEventListener('pointerdown', (e) => { const li = e.target.closest('li'); if (li) { e.preventDefault(); choose(li.textContent); } });
  tin.addEventListener('blur', () => setTimeout(() => { if (!tlist.hidden) { tlist.hidden = true; tin.setAttribute('aria-expanded', 'false'); } }, 150));
  tin.addEventListener('change', () => { if (tin.value.trim()) choose(tin.value); });
  mkGroup($('#area'), { step: 0.1 });

  /* ================= the one scheduler ================= */
  let raf = 0, lastTs = 0;
  const kick = () => { if (!raf) raf = requestAnimationFrame(run); };
  function run(ts) {
    raf = 0; const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 1 / 60; let busy = false; const vh = innerHeight;
    /* read everything first, then write */
    const reads = stages.map((s) => { const r = s.sec.getBoundingClientRect(), top = typeof s.top === 'function' ? s.top() : s.top, len = Math.max(1, s.sec.offsetHeight - s.pin.offsetHeight);
      return { raw: clamp((top - r.top) / len), on: r.bottom > 0 && r.top < vh, sp: len / vh }; });
    const greads = groups.map((g) => (g.auto ? g.el.getBoundingClientRect().top : 0));
    stages.forEach((s, i) => { const R = reads[i]; let p = R.raw;
      if (R.on && PACE.on && s.init) { p = PACE.step(s, R.raw, dt, R.sp); if (p !== R.raw) busy = true; } else { PACE.jump(s, R.raw); s.init = true; }
      if (p !== s.p || s.always) { s.p = p; s.update(p); } });
    groups.forEach((g, i) => { if (!g.auto) return; const t = greads[i]; if (t < vh * 0.84) play(g); else if (t > vh) rewind(g); });
    header(); svScroll();
    lastTs = busy ? ts : 0; if (busy) raf = requestAnimationFrame(run);
  }
  addEventListener('scroll', kick, { passive: true });
  const relayout = () => { geo = null; heroS.p = -1; crLayout(); stages.forEach((s) => (s.p = -1)); solid = null; kick(); };
  addEventListener('resize', relayout);
  addEventListener('load', relayout);
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(relayout);
  crLayout(); kick();

  /* ?probe: a small readout for checking a real phone; never shown to visitors */
  window.__probe = () => ({ frame: FILM ? FILM.frame : -1, loaded: FILM ? FILM.loaded : 0, draws: FILM ? FILM.draws : 0, worst: FILM ? FILM.worst : 0, rm: RM, stages: stages.map((s) => +s.p.toFixed(3)), season });
  if (/[?&]probe\b/.test(location.search)) { const box = d.createElement('div'); box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;font:600 12px/1.35 ui-monospace,Menlo,monospace;color:#0f0;background:rgba(0,0,0,.78);padding:6px 8px;border-radius:6px;pointer-events:none;white-space:pre';
    d.body.appendChild(box); setInterval(() => { const p = window.__probe(); box.textContent = `film frame ${p.frame}/${FILM ? FILM.n : '-'} loaded ${p.loaded}\nreduce-motion ${p.rm ? 'on' : 'off'} draws ${p.draws} worst ${p.worst.toFixed(1)}ms\nstages ${p.stages.join(' ')}`; }, 1000); }
})();
