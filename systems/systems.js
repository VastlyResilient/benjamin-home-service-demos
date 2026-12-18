/* Benjamin Home Service · Variation 3 "Systems": page runtime.
   Recreates motion-305 Cordex: one stage pinned to the screen (here a native sticky stage, so the phone's own scroller moves it);
   scroll scrubs the boiler film (canvas frames, shared loader with coarse-to-fine loading), then the stage crossfades into a
   step-locked configurator: one wheel gesture, one swipe or one arrow key moves exactly one system; taps on the menu jump
   straight there; past the last system (or above the first) the page scrolls on normally, so nobody is trapped.
   Owner rules kept: native scroll with a pace limiter on the film (no hijack of normal scrolling), timed reveals, everything runs
   with Reduce Motion on, 2D transforms only inside the sticky stage, nothing animates at rest (rAF only while something moves). */
(() => {
  'use strict';
  const d = document, H = d.documentElement, $ = (s, r = d) => r.querySelector(s), $$ = (s, r = d) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const qs = new URLSearchParams(location.search);
  const mqM = matchMedia('(max-width: 900px)');
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = 'cubic-bezier(.2,.7,.2,1)', NS = 'http://www.w3.org/2000/svg';
  const now = () => performance.now();

  /* ---------- season: May to September = cooling; ?season=heat|cool overrides. December opens on heating. ---------- */
  const mo = new Date().getMonth();
  let season = qs.get('season'); if (season !== 'heat' && season !== 'cool') season = mo >= 4 && mo <= 8 ? 'cool' : 'heat';
  d.body.dataset.season = season;

  /* ---------- PACE: pace limiter (concept 1 / skill pace.js values): max ~1.2 screens/s, soft settle ---------- */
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

  /* ---------- timed reveal groups: reaching a group starts its clock; scrolling back above rewinds it ---------- */
  const groups = [];
  const mkGroup = (el, o = {}) => { if (!el) return null; const g = Object.assign({ el, items: $$('[data-ri]', el).filter((x) => x.closest('[data-group]') === el), step: 0.1, on: false, auto: true }, o); groups.push(g); return g; };
  const play = (g, base = 0) => { if (!g || g.on) return; g.on = true; g.el.classList.add('in');
    g.items.forEach((el, i) => { el.getAnimations().forEach((a) => a.cancel());
      el.animate([{ opacity: 0, transform: 'translate(0,16px)' }, { opacity: 1, transform: 'none' }], { duration: 560, delay: base + i * g.step * 1000, easing: EASE, fill: 'backwards' }); }); };
  const rewind = (g) => { if (!g || !g.on) return; g.on = false; g.el.classList.remove('in'); g.items.forEach((el) => el.getAnimations().forEach((a) => a.cancel())); };

  /* ---------- live open line (America/New_York; calls 6:00 a.m. to 9:30 p.m.; days not published) ---------- */
  const live = () => { let h = 12, m = 0;
    try { const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
      h = +parts.find((x) => x.type === 'hour').value % 24; m = +parts.find((x) => x.type === 'minute').value; } catch (e) { return; }
    const t = h * 60 + m, open = t >= 360 && t < 1290;
    const txt = open ? 'Open now · calls until 9:30 p.m.' : t < 360 ? 'Calls from 6:00 a.m. today' : 'Closed now · calls from 6:00 a.m.';
    $$('[data-live]').forEach((el) => { el.classList.toggle('closed', !open); const s = $('[data-live-txt]', el); if (s.textContent !== txt) s.textContent = txt; }); };
  live(); setInterval(live, 300000); d.addEventListener('visibilitychange', () => { if (!d.hidden) live(); });

  /* ---------- menu overlay (above every layer) ---------- */
  const menu = $('#menu'), mb = $('.menu-b');
  const setMenu = (on) => { menu.hidden = !on; mb.setAttribute('aria-expanded', on); H.classList.toggle('menu-open', on); if (on) $('.menu-x', menu).focus(); else mb.focus({ preventScroll: true }); };
  mb.addEventListener('click', () => setMenu(true));
  $('.menu-x', menu).addEventListener('click', () => setMenu(false));
  menu.addEventListener('click', (e) => { const a = e.target.closest('a'); if (!a) return; menu.hidden = true; mb.setAttribute('aria-expanded', 'false'); H.classList.remove('menu-open');
    if (a.dataset.go === 'sys') { e.preventDefault(); setIndex(0, false); } });
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) setMenu(false); });

  /* ================= film player: canvas frame sequence, coarse-to-fine, two nearest frames blended (shared loader) ================= */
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
      const done = (b) => { busy.delete(i); if (g !== gen) { if (b && b.close) b.close(); return; } bmp.set(i, b); req(); };
      if (window.createImageBitmap) createImageBitmap(blobs[i]).then(done, () => busy.delete(i));
      else { const im = new Image(), u = URL.createObjectURL(blobs[i]); im.onload = () => { URL.revokeObjectURL(u); done(im); }; im.onerror = () => busy.delete(i); im.src = u; } };
    const near = (f) => { if (bmp.has(f)) return f; for (let k = 1; k < N; k++) { if (bmp.has(f - k)) return f - k; if (bmp.has(f + k)) return f + k; } return -1; };
    const draw = (im) => { const iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight, s = Math.max(can.width / iw, can.height / ih), w = iw * s, h = ih * s;
      ctx.drawImage(im, (can.width - w) / 2, (can.height - h) / 2, w, h); };
    const paint = () => { raf = 0; const t0 = now(), f = target, a = Math.floor(f), q = Math.round((f - a) * 8) / 8;
      for (let k = 0; k <= KEEP; k++) { if (a + k < N) decode(a + k); if (a - k >= 0) decode(a - k); }
      /* only frames near the playhead stay decoded (iPhone memory) */
      if (bmp.size > KEEP * 2 + 6) for (const [k, b] of bmp) if (Math.abs(k - a) > KEEP + 2 && k !== 0 && k !== N - 1) { if (b.close) b.close(); bmp.delete(k); }
      const ka = near(a); if (ka < 0) return;
      const blend = ka === a && q > 0 && bmp.has(a + 1) ? q : 0, key = ka * 16 + Math.round(blend * 8);
      if (key === shown) return;
      draw(bmp.get(ka)); if (blend > 0) { ctx.globalAlpha = blend; draw(bmp.get(a + 1)); ctx.globalAlpha = 1; }
      shown = key; api.frame = ka; api.draws++; if (!can.classList.contains('ready')) can.classList.add('ready');
      const dt = now() - t0; if (dt > api.worst) api.worst = dt; };
    const req = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const start = () => { const g = ++gen; dir = o.base + (portrait ? o.m : o.d); blobs = new Array(N); api.loaded = 0;
      for (const b of bmp.values()) if (b.close) b.close(); bmp = new Map(); busy = new Set(); shown = -1;
      const seen = new Set(), q = [], add = (i) => { if (i >= 0 && i < N && !seen.has(i)) { seen.add(i); q.push(i); } };
      add(Math.floor(target)); add(0); add(N - 1); for (const st of [8, 4, 2, 1]) for (let i = 0; i < N; i += st) add(i);
      let k = 0; const next = () => { if (g !== gen || k >= q.length) return;
        let best = k, bd = 1e9; for (let j = k; j < Math.min(q.length, k + 12); j++) { const dd = Math.abs(q[j] - target); if (dd < bd) { bd = dd; best = j; } }
        const i = q[best]; q[best] = q[k]; k++;
        fetch(dir + pad(i) + '.' + ext).then((r) => (r.ok ? r.blob() : null)).then((b) => { if (g !== gen) return; if (b) { blobs[i] = b; api.loaded++; if (Math.abs(i - target) <= KEEP + 1 || bmp.size === 0) decode(i); } next(); }, next); };
      for (let c = 0; c < CONC; c++) next(); };
    api.set = (p) => { const f = clamp(p) * (N - 1); if (Math.abs(f - target) > 0.004) { target = f; req(); } };
    api.resize = size;
    const t = new Image(); t.onload = t.onerror = () => { ext = t.width > 0 ? 'webp' : 'jpg'; size(); };
    t.src = 'data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA';
    if (window.ResizeObserver) new ResizeObserver(size).observe(can); else addEventListener('resize', size);
    return api;
  }

  /* ================= the configurator's content (every fact from the claim ledger) ================= */
  const SYS0 = [
    { id: 'boiler', label: 'Boiler', hint: 'Hot water to radiators or baseboards', bg: 'media/bg-boiler.webp',
      img: '../img/bosch-boiler.webp', w: 1047, h: 1600, op: '50% 26%', thumb: '../img/bosch-boiler.webp', tpos: '50% 16%',
      title: 'Radiators hot again, top floor to basement.',
      signs: ['Some radiators stay cold', 'Banging or gurgling pipes', 'Relief valve dripping, or the gauge reading high'],
      does: 'Repairs and yearly service, combi and wall-hung boilers included, and a new boiler fitted when the old one is done.',
      pay: ['Wisetack', 'Smart-E'], q: 'need=repair&system=boiler',
      more: ['Their job: Bosch wall-hung boiler · more work', '#work'] },
    { id: 'furnace', label: 'Furnace', hint: 'Warm air from floor or wall vents', bg: 'media/bg-furnace.webp', plate: true,
      thumb: 'media/thumb-furnace.webp', tpos: '50% 50%',
      title: 'Warm air from every vent again.',
      signs: ['Vents blowing cold air, or none', 'Starts and stops over and over', 'Louder than it used to be'],
      does: 'Gas, oil and electric furnaces repaired, cleaned and serviced, or replaced.',
      pay: ['Wisetack', 'Smart-E'], q: 'need=repair&system=furnace',
      more: ['Furnace reviews: Lynzee and Shweta P.', '#reviews'] },
    { id: 'heatpump', label: 'Heat pump', hint: 'One outdoor unit heats and cools', bg: 'media/bg-heatpump.webp',
      img: 'media/hp-open.webp', w: 1600, h: 1199, op: '74% 50%', thumb: 'media/thumb-heatpump.webp', tpos: '50% 40%',
      title: 'One system for January and July.',
      signs: ['Can’t keep up on the coldest days', 'Iced over and not clearing', 'Lukewarm air from the vents'],
      does: 'Heat pumps installed and serviced. Benjamin is in the Energize CT heat-pump installer network.',
      pay: ['Energize CT', 'Smart-E', 'Wisetack'], q: 'need=repair&system=heatpump',
      more: ['Energize CT financing, explained', '#cost'] },
    { id: 'air', label: 'Central air', hint: 'Cool air from vents in summer', bg: 'media/bg-air.webp',
      img: '../img/ac-condenser.webp', w: 1200, h: 1600, op: '50% 58%', thumb: '../img/ac-condenser.webp', tpos: '50% 64%',
      title: 'Cool again before the heat wave.',
      signs: ['Warm air from the vents', 'Outdoor unit silent, or never stops', 'Water pooling near the indoor unit'],
      does: 'Central AC repaired, serviced every year before summer, or replaced.',
      pay: ['Wisetack', 'Smart-E'], q: 'need=repair&system=centralair',
      more: ['Their job: Bikash’s new condenser · his review', '#reviews'] },
    { id: 'water', label: 'Water heater', hint: 'Tank, tankless or heat-pump', bg: 'media/bg-water.webp',
      img: '../img/ruud-heat-pump-water-heater.webp', w: 1200, h: 1600, op: '50% 38%', thumb: '../img/ruud-heat-pump-water-heater.webp', tpos: '50% 30%',
      title: 'Hot water that lasts the whole shower.',
      signs: ['Hot water runs out early', 'Water around the base of the tank', 'Rumbling or popping inside'],
      does: 'Tank, tankless and heat-pump water heaters, maintained and installed.',
      pay: ['Wisetack'], q: 'need=waterheater&system=waterheater',
      more: ['Their job: Ruud heat-pump water heater', '#work'] },
    { id: 'thermo', label: 'Thermostat', hint: 'The control on your wall', bg: 'media/bg-thermo.webp',
      img: '../img/thermostat-honeywell.webp', w: 1551, h: 1600, op: '50% 46%', thumb: '../img/thermostat-honeywell.webp', tpos: '46% 44%',
      title: 'A house that holds the temperature you set.',
      signs: ['Blank screen, or no response', 'Rooms never reach the setting', 'Heat runs when it shouldn’t'],
      does: 'New thermostats fitted and set up, so the house holds its temperature.',
      pay: null, q: 'need=repair&system=thermostat',
      more: ['Their job: Honeywell thermostat, set to heat', '#work'] }
  ];
  const ORDER = { heat: ['boiler', 'furnace', 'heatpump', 'air', 'water', 'thermo'], cool: ['air', 'heatpump', 'thermo', 'water', 'boiler', 'furnace'] };
  const SYS = ORDER[season].map((id) => SYS0.find((s) => s.id === id));
  const NI = SYS.length, LAST = NI - 1;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- build scenes (baked-blur context + sharp subject) and the menu ---------- */
  const stageSec = $('.stage-sec'), heroLayer = $('#heroLayer'), appsLayer = $('#appsLayer'), heroCopy = $('#heroCopy');
  const shades = $$('.shade', heroLayer), scenesBox = $('#scenes'), optsBox = $('#opts'), card = $('#card'), more = $('#more');
  const appsUI = $('.apps-ui'), menuP = $('.menu-p');
  const segA = $('#segA'), segB = $('#segB'), navCall = $('.nav-call'), fab = $('.fab-call');
  const plateHTML = '<div class="plate"><small>Furnaces we look after</small><ul><li><b class="tk"></b>Gas</li><li><b class="tk"></b>Oil</li><li><b class="tk"></b>Electric</li></ul><p>Warm air through your floor or wall vents, from a cabinet in the basement or a closet.</p></div>';
  const scenes = [], opts = [];
  SYS.forEach((s, i) => {
    const sc = d.createElement('div'); sc.className = 'scene' + (i === 0 ? ' is-on' : '');
    sc.innerHTML = `<img class="bg" alt="" width="1280" height="720" decoding="async"><figure class="subj">${s.plate ? plateHTML : `<img class="sharp" alt="" width="${s.w}" height="${s.h}" decoding="async">`}</figure>`;
    if (s.op) sc.style.setProperty('--op', s.op);
    scenesBox.appendChild(sc); scenes.push(sc);
    const b = d.createElement('button'); b.type = 'button'; b.className = 'so' + (i === 0 ? ' is-on' : ''); b.setAttribute('aria-pressed', String(i === 0));
    b.innerHTML = `<span class="ol">${esc(s.label)}</span><span class="ox" aria-hidden="true"><img alt="" width="640" height="400" decoding="async" style="object-position:${s.tpos || '50% 50%'}"><small>${esc(s.hint)}</small></span>`;
    b.addEventListener('click', () => { lockT = now(); setIndex(i, false); });
    optsBox.appendChild(b); opts.push(b);
  });
  /* the first scene loads at once; the rest after the film's first frames (they are hidden until reached) */
  const loadScene = (i) => { const s = SYS[i], sc = scenes[i]; if (sc.dataset.ok) return; sc.dataset.ok = 1;
    $('.bg', sc).src = s.bg; const sh = $('.sharp', sc); if (sh) sh.src = s.img; $('.ox img', opts[i]).src = s.thumb; };
  loadScene(0);
  const loadAll = () => SYS.forEach((s, i) => loadScene(i));
  if (d.readyState === 'complete') setTimeout(loadAll, 600); else addEventListener('load', () => setTimeout(loadAll, 600));

  const renderCard = (i) => { const s = SYS[i];
    card.innerHTML = `<p class="c-kick">${esc(s.label)}<span class="ck-h"> · ${esc(s.hint)}</span></p><h3>${esc(s.title)}</h3>` +
      `<div class="spec"><b></b><div><small>Signs it needs a look</small><ul>${s.signs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div>` +
      `<div class="spec"><b></b><div><small>What we do</small><span>${esc(s.does)}</span></div></div>` +
      (s.pay ? `<div class="spec pay"><b></b><div><small>Ways to pay</small><span class="tags">${s.pay.map((p) => `<span class="tag">${esc(p.toUpperCase())}</span>`).join('')}</span></div></div>` : '') +
      `<div class="c-act"><a class="btn btn-book" href="book/?${s.q}">Book this</a><a class="btn btn-call" href="tel:8609222477"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-phone"/></svg>Call</a></div>`;
    more.textContent = s.more[0]; more.setAttribute('href', s.more[1]); };

  /* ================= stage geometry (Cordex: hero scrub, 1-screen crossfade, one step per item; shortened for Bobby) ================= */
  const HERO_VH = 1.4, FADE_VH = 0.5, STEP_VH = 0.8, SLACK_VH = 0.45, FILM_N = 79; /* frames 0-78: boiler room -> cover off -> push in */
  let vh = innerHeight, lastW = -1, heroLen = 0, fadeLen = 0, stepLen = 0, appsStart = 0, appsEnd = 0, secTop = 0;
  const secTopNow = () => stageSec.getBoundingClientRect().top + scrollY;
  const stepY = (n) => secTop + appsStart + n * stepLen;
  const fitCard = () => { /* the card keeps one height for all six systems, so nothing jumps; phones size the photo to the space left */
    const keep = index < 0 ? 0 : index; card.style.minHeight = ''; let mx = 0;
    for (let i = 0; i < NI; i++) { renderCard(i); mx = Math.max(mx, card.offsetHeight); }
    renderCard(keep); card.style.minHeight = mx + 'px';
    if (mqM.matches) { const cs = getComputedStyle(appsUI), uiH = appsUI.clientHeight, top = uiH - parseFloat(cs.paddingBottom) - menuP.offsetHeight - 10 - mx;
      appsLayer.style.setProperty('--subH', Math.max(150, Math.round(top + 34)) + 'px'); }
    else appsLayer.style.removeProperty('--subH'); };
  function layout(force) {
    const h = Math.max(1, innerHeight);
    if (!force && innerWidth === lastW && Math.abs(h - vh) < 120) return false;
    vh = h; lastW = innerWidth; H.style.setProperty('--vh', h + 'px');
    heroLen = HERO_VH * vh; fadeLen = FADE_VH * vh; stepLen = STEP_VH * vh; appsStart = heroLen + fadeLen; appsEnd = appsStart + LAST * stepLen;
    stageSec.style.height = Math.round(appsEnd + SLACK_VH * vh + vh) + 'px';
    secTop = secTopNow(); fitCard(); return true; }

  /* ---------- index ---------- */
  let index = -1, prog = null, lockT = -1e9, lastWheelT = -1e9, lastNativeWheel = -1e9, lastTouchEnd = -1e9, touching = false;
  function setIndex(i, fromScroll) {
    const n = clamp(Math.round(i), 0, LAST);
    if (n !== index) { const first = index < 0; index = n;
      scenes.forEach((s, k) => s.classList.toggle('is-on', k === n)); loadScene(n);
      opts.forEach((o, k) => { o.classList.toggle('is-on', k === n); o.setAttribute('aria-pressed', String(k === n)); });
      renderCard(n);
      if (!first) [...card.children].forEach((el, k) => el.animate([{ opacity: 0, transform: 'translate(0,8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: k * 35, easing: EASE, fill: 'backwards' })); }
    if (!fromScroll) progTo(stepY(n)); }
  const progTo = (top) => { prog = { top, t: now() }; scrollTo({ top, behavior: 'smooth' }); };
  const progOn = () => { if (!prog) return false; if (Math.abs(scrollY - prog.top) < 2 || now() - prog.t > 1400) { prog = null; return false; } return true; };

  /* ---------- step lock: wheel notch, swipe, arrow key = one item; released past either end ---------- */
  const rel = () => scrollY - secTop;
  const inZone = (y) => y >= appsStart - fadeLen * 0.5 - 1 && y <= appsEnd + 1;
  const curOf = (y) => (y - appsStart) / stepLen;
  const releases = (y, down) => { const c = curOf(y); return (down && c >= LAST - 0.02) || (!down && c <= 0.02); };
  const isLocked = (t) => t - lockT < 640 || (t - lastWheelT < 170 && t - lockT < 3000);
  const stepDir = (dir) => { const y = rel(), c = curOf(y); let tgt;
    if (c < 0) tgt = 0; else if (Math.abs(c - Math.round(c)) < 0.08) tgt = Math.round(c) + dir; else tgt = dir > 0 ? Math.ceil(c) : Math.floor(c);
    lockT = now(); setIndex(clamp(tgt, 0, LAST), false); };
  addEventListener('wheel', (e) => {
    if (!menu.hidden || e.ctrlKey) return; const dy = e.deltaY; if (!dy || Math.abs(dy) < Math.abs(e.deltaX)) return;
    const y = rel(), t = now(); if (!inZone(y)) { lastNativeWheel = t; return; }
    if (isLocked(t)) { e.preventDefault(); lastWheelT = t; return; }
    const down = dy > 0; if (releases(y, down)) { lastNativeWheel = t; return; }
    e.preventDefault(); lastWheelT = t; stepDir(down ? 1 : -1);
  }, { passive: false });
  let tY = 0, tX = 0, tMode = 0;
  addEventListener('touchstart', (e) => { if (e.touches.length > 1) { tMode = 2; return; } touching = true; tY = e.touches[0].clientY; tX = e.touches[0].clientX; tMode = 0; }, { passive: true });
  addEventListener('touchmove', (e) => {
    if (tMode === 2 || !menu.hidden) return; const p = e.touches[0], dy = tY - p.clientY, dx = p.clientX - tX;
    if (tMode === 0) { if (Math.abs(dy) < 6 && Math.abs(dx) < 6) return; if (Math.abs(dx) > Math.abs(dy)) { tMode = 2; return; }
      const y = rel(); tMode = inZone(y) && (isLocked(now()) || !releases(y, dy > 0)) ? 1 : 2; }
    if (tMode === 1 && e.cancelable) e.preventDefault();
  }, { passive: false });
  const tEnd = (e) => { touching = false; lastTouchEnd = now(); if (tMode !== 1) return; tMode = 0;
    const p = e.changedTouches[0], dy = tY - p.clientY; if (Math.abs(dy) >= 40 && !isLocked(now())) stepDir(dy > 0 ? 1 : -1); };
  addEventListener('touchend', tEnd, { passive: true });
  addEventListener('touchcancel', () => { touching = false; tMode = 0; }, { passive: true });
  addEventListener('keydown', (e) => {
    if (!menu.hidden || e.altKey || e.ctrlKey || e.metaKey) return; const tg = e.target;
    if (tg.closest && tg.closest('input,textarea,select,[contenteditable]')) return;
    const k = e.key; if (k === ' ' && tg.closest && tg.closest('button,a')) return;
    const down = k === 'ArrowDown' || k === 'PageDown' || (k === ' ' && !e.shiftKey), up = k === 'ArrowUp' || k === 'PageUp' || (k === ' ' && e.shiftKey);
    if (!down && !up) return; const y = rel(); if (!inZone(y) || releases(y, down)) return;
    e.preventDefault(); if (isLocked(now())) return; stepDir(down ? 1 : -1); });
  /* a flick that carries the page into the configurator by momentum lands on the first (or last) system, not past it */
  let lastRel = rel();
  const catchMomentum = (y) => { const t = now(); if (touching || progOn() || isLocked(t)) return;
    if (t - lastTouchEnd > 2500 && t - lastNativeWheel > 900) return;
    if (Math.abs(y - lastRel) > vh * 0.6) return; /* a jump (link, restore) is not momentum */
    if (lastRel < appsStart - 2 && y > appsStart + 2 && y < appsEnd - 2) { lockT = t; setIndex(0, false); }
    else if (lastRel > appsEnd + 2 && y < appsEnd - 2 && y > appsStart + 2) { lockT = t; setIndex(LAST, false); } };

  /* nav pill: the segmented control follows the stage and jumps to either part */
  segA.addEventListener('click', () => progTo(0));
  segB.addEventListener('click', () => { lockT = now(); setIndex(0, false); });

  /* ================= the one scheduler (runs only while something moves) ================= */
  const st = {}; let lastFade = -1, lastSeg = null, lastPast = null, lastFab = null, raf = 0, lastTs = 0, FILM = null;
  const bookSec = $('#book'), foot = $('#footer');
  const hcG = mkGroup(heroCopy, { auto: false, step: 0.08 }); play(hcG, 80);
  try { FILM = Film($('#fcan'), { n: FILM_N, base: '../boiler-room/film/', d: 'hb-d/', m: 'hb-m/' }); } catch (e) { /* the poster stays */ }
  function run(ts) {
    raf = 0; const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 1 / 60; let busy = false;
    const y = rel(), raw = clamp(y / appsStart);
    let s = raw; if (PACE.on && st.init) { s = PACE.step(st, raw, dt, appsStart / vh); if (s !== raw) busy = true; } else { PACE.jump(st, raw); st.init = true; }
    const yy = s * appsStart, hp = clamp(yy / heroLen), fp = clamp((yy - heroLen) / fadeLen);
    if (FILM) FILM.set(hp);
    const c = easeOut(clamp(hp / 0.3)), o = clamp(1 - c * 1.1);
    heroCopy.style.opacity = o.toFixed(3); heroCopy.style.transform = c > 0 ? `translate(0,${(-26 * c).toFixed(1)}px)` : '';
    heroCopy.style.visibility = o <= 0.01 ? 'hidden' : ''; shades.forEach((el) => (el.style.opacity = (0.35 + 0.65 * o).toFixed(3)));
    if (fp !== lastFade) { lastFade = fp; heroLayer.style.opacity = (1 - fp).toFixed(3); appsLayer.style.opacity = fp.toFixed(3);
      heroLayer.style.visibility = fp >= 1 ? 'hidden' : 'visible'; appsLayer.style.visibility = fp <= 0 ? 'hidden' : 'visible'; }
    const onApps = fp > 0.5; if (onApps !== lastSeg) { lastSeg = onApps; segA.classList.toggle('is-on', !onApps); segB.classList.toggle('is-on', onApps); }
    if (!progOn()) setIndex(clamp(curOf(y), 0, LAST), true);
    const past = o <= 0.01; if (past !== lastPast) { lastPast = past; H.classList.toggle('past', past); navCall.setAttribute('aria-hidden', String(!past)); past ? navCall.removeAttribute('tabindex') : navCall.setAttribute('tabindex', '-1'); }
    const sb = stageSec.getBoundingClientRect().bottom, br = bookSec.getBoundingClientRect(), fr = foot.getBoundingClientRect();
    const fabOn = mqM.matches && sb < innerHeight * 0.55 && !(br.top < innerHeight && br.bottom > 0) && fr.top > innerHeight * 0.75;
    if (fabOn !== lastFab) { lastFab = fabOn; fab.classList.toggle('show', fabOn); fab.setAttribute('aria-hidden', String(!fabOn)); fabOn ? fab.removeAttribute('tabindex') : fab.setAttribute('tabindex', '-1'); }
    const vhh = innerHeight; groups.forEach((g) => { if (!g.auto) return; const t = g.el.getBoundingClientRect().top; if (t < vhh * 0.86) play(g); else if (t > vhh) rewind(g); });
    lastTs = busy ? ts : 0; if (busy) raf = requestAnimationFrame(run);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(run); };
  addEventListener('scroll', () => { const y = rel(); catchMomentum(y); lastRel = y; kick(); }, { passive: true });
  const relayout = (force) => { const was = index, inz = inZone(rel()) && rel() >= appsStart;
    if (layout(force) && inz && !prog) scrollTo(0, stepY(was)); lastFade = -1; kick(); };
  addEventListener('resize', () => relayout(false));
  addEventListener('orientationchange', () => relayout(true));
  addEventListener('load', () => { secTop = secTopNow(); fitCard(); kick(); });
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(() => { fitCard(); kick(); });
  mqM.addEventListener ? mqM.addEventListener('change', () => relayout(true)) : 0;

  /* ================= below the stage ================= */
  mkGroup($('#work .sec-head')); mkGroup($('.wk-grid'), { step: 0.09 }); mkGroup($('.rv-top')); mkGroup($('.rv-feat'), { step: 0.14 }); mkGroup($('.rv-log'), { step: 0.08 });
  mkGroup($('#book .sec-head')); mkGroup($('#cost'), { step: 0.12 }); mkGroup($('#area'), { step: 0.1 }); mkGroup($('#faq'), { step: 0.08 }); mkGroup($('#footer'), { step: 0.1 });
  $$('.qa button').forEach((b) => b.addEventListener('click', () => { const qa = b.closest('.qa'), on = !qa.classList.contains('open'); qa.classList.toggle('open', on); b.setAttribute('aria-expanded', String(on)); }));

  /* ---------- do we come to you? (concept 1's town data and county map, restyled) ---------- */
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
    LAB.map((n) => { const [x, y] = PX(...TOWNS[n]); return `<text class="mp-lab" x="${(x + 8).toFixed(1)}" y="${(y + 4).toFixed(1)}">${n.toUpperCase()}</text>`; }).join('') +
    `<path class="mp-route" pathLength="1" d=""/><circle class="mp-ring" r="10" cx="-50" cy="-50"/><text class="mp-pick" x="-99" y="-99"></text>` +
    `<circle class="mp-home" cx="${home[0].toFixed(1)}" cy="${home[1].toFixed(1)}" r="7.5"/><text class="mp-lab home" x="${(home[0] - 14).toFixed(1)}" y="${(home[1] + 24).toFixed(1)}" text-anchor="end">WETHERSFIELD · HOME</text>`;
  const route = $('.mp-route', mapSvg), mring = $('.mp-ring', mapSvg), pickT = $('.mp-pick', mapSvg);
  const tin = $('#town-in'), tlist = $('#town-list'), tans = $('.town-ans'), names = Object.keys(TOWNS);
  let tSel = -1, tMatches = [];
  const showList = () => { const v = tin.value.trim().toLowerCase(); tMatches = v ? names.filter((n) => n.toLowerCase().startsWith(v)).concat(names.filter((n) => !n.toLowerCase().startsWith(v) && n.toLowerCase().includes(v))).slice(0, 6) : [];
    tSel = tMatches.length ? 0 : -1; tlist.innerHTML = tMatches.map((n, i) => `<li role="option" id="to-${i}" aria-selected="${i === tSel}">${n}</li>`).join('');
    tlist.hidden = !tMatches.length; tin.setAttribute('aria-expanded', String(!tlist.hidden)); tin.setAttribute('aria-activedescendant', tSel >= 0 ? 'to-' + tSel : ''); };
  const choose = (name) => { tlist.hidden = true; tin.setAttribute('aria-expanded', 'false'); const hit = names.find((n) => n.toLowerCase() === name.trim().toLowerCase());
    $$('.mp-dot', mapSvg).forEach((c) => c.classList.toggle('hit', c.dataset.t === hit));
    route.getAnimations().forEach((a) => a.cancel());
    if (!hit) { route.setAttribute('d', ''); mring.setAttribute('cx', -50); pickT.textContent = '';
      tans.innerHTML = name.trim() ? `<b></b> isn’t on their list. <a href="tel:8609222477">Call and ask</a>: 860-922-2477.` : ''; if (name.trim()) $('b', tans).textContent = name.trim(); return; }
    tin.value = hit;
    if (hit === 'Wethersfield') { route.setAttribute('d', ''); mring.setAttribute('cx', -50); pickT.textContent = ''; tans.innerHTML = 'Yes. Wethersfield is home base. <a href="tel:8609222477">Call</a> or <a href="book/">book online</a>.'; return; }
    const [x, y] = PX(...TOWNS[hit]), mx = (home[0] + x) / 2, my = (home[1] + y) / 2 - Math.hypot(x - home[0], y - home[1]) * 0.18;
    route.setAttribute('d', `M${home[0].toFixed(1)} ${home[1].toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`);
    route.style.strokeDashoffset = 0;
    route.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 900, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'backwards' });
    mring.setAttribute('cx', x.toFixed(1)); mring.setAttribute('cy', y.toFixed(1)); mring.style.transformOrigin = `${x}px ${y}px`; mring.style.transformBox = 'view-box';
    mring.animate([{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: 700, easing: EASE, fill: 'backwards' });
    pickT.textContent = hit; const right = x < 430; pickT.setAttribute('x', (x + (right ? 15 : -15)).toFixed(1)); pickT.setAttribute('y', (y - 13).toFixed(1)); pickT.setAttribute('text-anchor', right ? 'start' : 'end');
    tans.innerHTML = `Yes, <b></b> is on their list. <a href="tel:8609222477">Call</a> or <a href="book/">book online</a>.`; $('b', tans).textContent = hit; };
  tin.addEventListener('input', showList);
  tin.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!tMatches.length) return; e.preventDefault(); tSel = (tSel + (e.key === 'ArrowDown' ? 1 : -1) + tMatches.length) % tMatches.length;
      $$('li', tlist).forEach((li, i) => li.setAttribute('aria-selected', String(i === tSel))); tin.setAttribute('aria-activedescendant', 'to-' + tSel); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(tSel >= 0 && !tlist.hidden ? tMatches[tSel] : tin.value); }
    else if (e.key === 'Escape') { tlist.hidden = true; } });
  tlist.addEventListener('pointerdown', (e) => { const li = e.target.closest('li'); if (li) { e.preventDefault(); choose(li.textContent); } });
  tin.addEventListener('blur', () => setTimeout(() => { if (!tlist.hidden) { tlist.hidden = true; tin.setAttribute('aria-expanded', 'false'); } }, 150));
  tin.addEventListener('change', () => { if (tin.value.trim()) choose(tin.value); });

  /* ---------- start ---------- */
  layout(true); setIndex(clamp(curOf(rel()), 0, LAST), true); kick();

  /* ?probe: a small readout for checking a real phone; never shown to visitors */
  window.__probe = () => ({ frame: FILM ? FILM.frame : -1, loaded: FILM ? FILM.loaded : 0, draws: FILM ? FILM.draws : 0, worst: FILM ? FILM.worst : 0, rm: RM,
    index, y: Math.round(rel()), secTop, heroLen: Math.round(heroLen), appsStart: Math.round(appsStart), stepLen: Math.round(stepLen), appsEnd: Math.round(appsEnd), stageH: stageSec.offsetHeight, season, order: SYS.map((s) => s.id) });
  if (/[?&]probe\b/.test(location.search)) { const box = d.createElement('div'); box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;font:600 12px/1.35 ui-monospace,Menlo,monospace;color:#0f0;background:rgba(0,0,0,.78);padding:6px 8px;border-radius:6px;pointer-events:none;white-space:pre';
    d.body.appendChild(box); setInterval(() => { const p = window.__probe(); box.textContent = `film ${p.frame}/${FILM ? FILM.n : '-'} loaded ${p.loaded} rm ${p.rm ? 'on' : 'off'}\nsystem ${p.index} y ${p.y} draws ${p.draws}`; }, 1000); }
})();
