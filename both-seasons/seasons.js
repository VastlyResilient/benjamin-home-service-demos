/* Benjamin Home Service, concept B "Both Seasons": page runtime.
   Reused from concept 1 (mockups/cinema/cinema.js): the canvas film player (coarse-to-fine loading, decode near the playhead,
   draw only on frame change), the PACE limiter, timed reveal groups (mkGroup), the one rAF scheduler, the live open line,
   season by date / ?season=, and the town lookup + county map data. Everything else is new.
   Rules: rAF runs only while something moves (nothing draws at rest); everything runs under Reduce Motion too (owner rule);
   2D transforms only inside sticky stages; no infinite animations. */
(() => {
  'use strict';
  const d = document, H = d.documentElement, B = d.body, $ = (s, r = d) => r.querySelector(s), $$ = (s, r = d) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const lerp = (a, b, t) => a + (b - a) * t;
  const qs = new URLSearchParams(location.search);
  const mqPhone = matchMedia('(max-width: 760px)'), mqStack = matchMedia('(max-width: 900px)');
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = 'cubic-bezier(.2,.7,.2,1)';

  /* ---------- season: by date (May to September = cooling), ?season=heat|cool overrides ---------- */
  const mo = new Date().getMonth();
  let season = qs.get('season'); if (season !== 'heat' && season !== 'cool') season = mo >= 4 && mo <= 8 ? 'cool' : 'heat';
  B.dataset.season = season;

  /* ---------- PACE: pace limiter for pinned stages (as concept 1, skill scripts/scroll-film/pace.js values) ---------- */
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

  /* ---------- timed reveals: crossing a trigger starts a clock; scrolling back above rewinds ---------- */
  const groups = [];
  const mkGroup = (el, o = {}) => { if (!el) return null; const g = Object.assign({ el, items: $$('[data-ri]', el).filter((x) => x.closest('[data-group]') === el), step: 0.12, on: false, auto: true, at: 0.86 }, o); groups.push(g); return g; };
  const play = (g, base = 0) => { if (!g || g.on) return; g.on = true; g.el.classList.add('in');
    g.items.forEach((el, i) => { el.getAnimations().forEach((a) => a.cancel());
      el.animate([{ opacity: 0, transform: 'translate(0,20px)' }, { opacity: 1, transform: 'none' }], { duration: 640, delay: base + i * g.step * 1000, easing: EASE, fill: 'backwards' }); });
    if (g.onplay) g.onplay(g); };
  const rewind = (g) => { if (!g || !g.on) return; g.on = false; g.el.classList.remove('in'); g.items.forEach((el) => el.getAnimations().forEach((a) => a.cancel())); if (g.onrewind) g.onrewind(g); };

  /* ---------- live open/closed line (America/New_York; hours 6:00 am to 9:30 pm, days not published) ---------- */
  const live = () => { let h = 12, m = 0;
    try { const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
      h = +parts.find((x) => x.type === 'hour').value % 24; m = +parts.find((x) => x.type === 'minute').value; } catch (e) { return; }
    const t = h * 60 + m, open = t >= 360 && t < 1290;
    const txt = open ? 'Open now · until 9:30 pm' : t < 360 ? 'Opens today at 6:00 am' : 'Closed now · opens 6:00 am';
    $$('[data-live]').forEach((el) => { el.classList.toggle('closed', !open); const s = $('[data-live-txt]', el); if (s.textContent !== txt) s.textContent = txt; }); };
  live(); setInterval(live, 300000); d.addEventListener('visibilitychange', () => { if (!d.hidden) live(); });

  /* ---------- menu (above every layer) ---------- */
  const menu = $('#menu'), mb = $('.menu-b');
  const setMenu = (on) => { menu.hidden = !on; mb.setAttribute('aria-expanded', String(on)); H.classList.toggle('menu-open', on); if (on) $('.menu-x', menu).focus(); else mb.focus({ preventScroll: true }); };
  mb.addEventListener('click', () => setMenu(true));
  $('.menu-x', menu).addEventListener('click', () => setMenu(false));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) { menu.hidden = true; mb.setAttribute('aria-expanded', 'false'); H.classList.remove('menu-open'); } });
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) setMenu(false); });

  /* ================= film player (canvas frame sequence; concept 1's player, per-set anchors) ================= */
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
      if (bmp.size > KEEP * 2 + 6) for (const [k, b] of bmp) if (Math.abs(k - f) > KEEP + 2 && k !== 0 && k !== N - 1) { if (b.close) b.close(); bmp.delete(k); }
      const k = near(f); if (k < 0 || k === shown) return;
      const im = bmp.get(k), iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight, a0 = portrait ? o.anchor.m : o.anchor.d, a = typeof a0 === 'function' ? a0(k / (N - 1)) : a0;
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

  /* ================= stages (pinned, paced) ================= */
  const stages = [];
  const addStage = (s) => { s.p = -1; stages.push(s); return s; };

  /* ---------- 1. hero: the film plays from the first scroll until its frame unpins ---------- */
  const hero = $('.hero'), hRun = $('.h-run', hero), can = $('.fcan', hero);
  let FILM = null;
  const heroEnd = () => Math.max(1, hRun.offsetTop + hRun.offsetHeight - innerHeight);
  fetch('film/manifest.json').then((r) => r.json()).catch(() => ({ n: 96 })).then((m) => {
    FILM = Film(can, { n: m.n || 96, base: 'film/', d: 'hp-d/', m: 'hp-m/', anchor: { d: (t) => [0.82 - 0.16 * t, 0.5], m: [0.5, 0.5] } });
    window.__film = FILM; heroS.p = -1; kick(); });
  const heroS = addStage({ name: 'hero', read() { const e = heroEnd(); return { raw: clamp(scrollY / e), on: scrollY < e + innerHeight, sp: e / innerHeight }; },
    update(p) { if (FILM) FILM.set(clamp(p / 0.94)); } });

  /* ---------- header: Call and Book appear once the hero is passed (on phones this is the sticky call) ---------- */
  const hdr = $('#hdr'), hact = $('.hact', hdr);
  let solid = null;
  const header = () => { const s = scrollY > heroEnd() + innerHeight * 0.2;
    if (s !== solid) { solid = s; hdr.classList.toggle('solid', s); hact.setAttribute('aria-hidden', String(!s)); $$('a', hact).forEach((x) => (s ? x.removeAttribute('tabindex') : x.setAttribute('tabindex', '-1'))); } };

  /* ================= 2. the thermostat dial ================= */
  const ts = $('.tstat'), tsRot = $('.ts-rot', ts), tsNum = $('.ts-num', ts), tsIn = $('.ts-inn', ts), tsMt = $('.ts-mt', ts);
  const tsArc = $('.ts-arc', ts), tsGlow = $('.ts-glow', ts), tsTrack = $('.ts-track', ts), tsTicks = $('.ts-ticks', ts), modeBtns = $$('.tm');
  const VMIN = 62, VMAX = 80, SPLIT = 71.5, A0 = -135, SPAN = 270, NSV = 'http://www.w3.org/2000/svg';
  const ang = (v) => A0 + ((v - VMIN) / (VMAX - VMIN)) * SPAN;
  const pol = (r, a) => { const t = (a * Math.PI) / 180; return [100 + r * Math.sin(t), 100 - r * Math.cos(t)]; };
  const arcD = (r, a0, a1) => { const [x0, y0] = pol(r, a0), [x1, y1] = pol(r, a1); return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`; };
  [tsArc, tsGlow, tsTrack].forEach((p) => p.setAttribute('d', arcD(78, A0, A0 + SPAN)));
  const ticks = [];
  for (let v = VMIN; v <= VMAX + 0.001; v += 0.5) { const mj = v % 2 === 0, a = ang(v), [x0, y0] = pol(mj ? 83 : 85, a), [x1, y1] = pol(92, a);
    const l = d.createElementNS(NSV, 'line'); l.setAttribute('x1', x0.toFixed(2)); l.setAttribute('y1', y0.toFixed(2)); l.setAttribute('x2', x1.toFixed(2)); l.setAttribute('y2', y1.toFixed(2)); if (mj) l.setAttribute('class', 'mj'); tsTicks.appendChild(l); ticks.push([v, l]); }
  let tv = 0;
  const seasonOf = (v) => (v < SPLIT ? 'heat' : 'cool');
  const setDial = (v, quiet) => { v = Math.round(clamp(v, VMIN, VMAX)); if (v === tv && !quiet) return; tv = v; const s = seasonOf(v);
    ts.style.setProperty('--rot', ang(v).toFixed(1) + 'deg'); tsRot.style.transform = `rotate(${ang(v).toFixed(1)}deg)`;
    tsNum.textContent = v; tsIn.textContent = s === 'heat' ? v - 2 : v + 2; tsMt.textContent = s === 'heat' ? 'Heat on' : 'Cool on';
    const f = (v - VMIN) / (VMAX - VMIN); tsArc.style.strokeDasharray = tsGlow.style.strokeDasharray = `${f.toFixed(4)} 2`;
    ticks.forEach(([tvv, l]) => l.classList.toggle('on', tvv <= v));
    ts.setAttribute('aria-valuenow', v); ts.setAttribute('aria-valuetext', `${v} degrees, ${s === 'heat' ? 'heating' : 'cooling'}`);
    if (!quiet && s !== season) setSeason(s, { fromDial: true }); };
  /* walk the ring to a value one degree at a time (the Heat / Cool buttons); the timer ends when it arrives */
  let walkT = 0;
  const walkTo = (to) => { clearTimeout(walkT); const stepW = () => { if (tv === to) return; setDial(tv + (to > tv ? 1 : -1)); if (tv !== to) walkT = setTimeout(stepW, 42); }; stepW(); };
  modeBtns.forEach((b) => b.addEventListener('click', () => walkTo(+b.dataset.v)));
  /* drag like a real knob: 15 degrees of turn = 1 degree F */
  let drag = null;
  const angAt = (e) => { const r = ts.getBoundingClientRect(); return (Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180) / Math.PI; };
  ts.addEventListener('pointerdown', (e) => { if (e.button > 0) return; clearTimeout(walkT); drag = { id: e.pointerId, a: angAt(e), acc: 0, v: tv, x: e.clientX, y: e.clientY, moved: false }; try { ts.setPointerCapture(e.pointerId); } catch (er) { /* synthetic pointer */ } ts.classList.add('drag'); });
  ts.addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id) return; const a = angAt(e); let da = a - drag.a; if (da > 180) da -= 360; if (da < -180) da += 360; drag.a = a; drag.acc += da;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) drag.moved = true;
    if (drag.moved) { const v = Math.round(drag.v + drag.acc / 15); if (v !== tv) setDial(v); } });
  const endDrag = (e) => { if (!drag || e.pointerId !== drag.id) return; const r = ts.getBoundingClientRect();
    if (!drag.moved && e.type === 'pointerup') setDial(tv + (e.clientX < r.left + r.width / 2 ? -1 : 1)); /* a tap: left half cooler, right half warmer */
    drag = null; ts.classList.remove('drag'); };
  ts.addEventListener('pointerup', endDrag); ts.addEventListener('pointercancel', endDrag);
  let wheelAcc = 0;
  ts.addEventListener('wheel', (e) => { e.preventDefault(); wheelAcc += e.deltaY; if (Math.abs(wheelAcc) >= 40) { setDial(tv + (wheelAcc < 0 ? 1 : -1)); wheelAcc = 0; } }, { passive: false });
  ts.addEventListener('keydown', (e) => { const k = e.key; let v = null;
    if (k === 'ArrowUp' || k === 'ArrowRight') v = tv + 1; else if (k === 'ArrowDown' || k === 'ArrowLeft') v = tv - 1; else if (k === 'PageUp') v = tv + 3; else if (k === 'PageDown') v = tv - 3; else if (k === 'Home') v = VMIN; else if (k === 'End') v = VMAX;
    if (v != null) { e.preventDefault(); clearTimeout(walkT); setDial(v); } });
  mkGroup($('.ss-head')); mkGroup($('.ss-photo'), { at: 0.9 }); mkGroup($('.ss-wall'), { step: 0.1, at: 0.9 });

  /* ================= 3. inside the outdoor unit ================= */
  /* dots measured on hp-open.jpg (2720x1530) from zoomed crops with a coordinate grid; fractions of the full image */
  const PARTS = [
    { n: 'Fan and motor', x: 0.375, y: 0.7536, cam: [0.4, 0.7, 0.36],
      heat: 'Draws winter air across the coil so the coil can take its warmth. Lifted out onto a mat for this service visit.',
      cool: 'Blows the heat taken from your rooms out into the summer air. Lifted out onto a mat for this service visit.' },
    { n: 'Outdoor coil', x: 0.7746, y: 0.4007, cam: [0.74, 0.45, 0.3],
      heat: 'Gathers warmth from the outdoor air, even on a cold day, and hands it to the refrigerant.',
      cool: 'Lets go of the heat the refrigerant carried out of your house.' },
    { n: 'Compressor', x: 0.696, y: 0.598, cam: [0.7, 0.6, 0.3],
      heat: 'Squeezes the refrigerant so the warmth it carries gets hot enough to heat your rooms.',
      cool: 'Squeezes the refrigerant so the heat it carries can be released outside.' },
    { n: 'Reversing valve', x: 0.7684, y: 0.549, cam: [0.755, 0.55, 0.24],
      heat: 'Set for heating: it sends the hot refrigerant indoors. This valve is what lets one unit do both seasons.',
      cool: 'Set for cooling: it sends the heat outdoors instead. This valve is what lets one unit do both seasons.' },
    { n: 'Service valves', x: 0.853, y: 0.6817, cam: [0.8, 0.64, 0.28],
      heat: 'Where the copper lines from the house connect, and where a technician checks the refrigerant on a visit.',
      cool: 'Where the copper lines from the house connect, and where a technician checks the refrigerant on a visit.' },
    { n: 'Control board', x: 0.6974, y: 0.368, cam: [0.7, 0.4, 0.24],
      heat: 'Runs the defrost cycle that clears ice off the coil on cold days.',
      cool: 'Starts the compressor and fan when your thermostat calls for cooling.' }
  ];
  const OVER = { cam: [0.585, 0.6, 0.72] };
  const STOPS = [OVER, ...PARTS, OVER], NS = STOPS.length;
  const ins = $('.inside'), inPin = $('.in-pin', ins), inFrame = $('.in-frame', ins), inCam = $('.in-cam', ins), inImg = $('.in-img', ins), inDots = $('.in-dots', ins);
  const inLn = $('.in-ln', ins), inLines = $('.in-lines', ins), inParts = $('.in-parts', ins), inNow = $('.in-now', ins), inSlot = $('.in-slot', ins);
  const IW = 2720, IH = 1530;
  const dots = PARTS.map((pt) => { const el = d.createElement('span'); el.className = 'in-dot'; inDots.appendChild(el); return el; });
  const partLis = PARTS.map((pt, i) => { const li = d.createElement('li'); li.innerHTML = `<button type="button"><span class="pn">0${i + 1}</span><span class="pt"></span></button>`;
    $('.pt', li).textContent = pt.n; $('button', li).setAttribute('aria-label', `${pt.n}: show this part`); inParts.appendChild(li); return li; });
  let FW = 0, FH = 0, S0 = 1, camNow = null;
  const inLayout = () => { FW = inFrame.clientWidth; FH = inFrame.clientHeight; S0 = Math.max(FW / IW, FH / IH);
    inCam.style.width = (IW * S0).toFixed(1) + 'px'; inCam.style.height = (IH * S0).toFixed(1) + 'px'; camNow = null; };
  const camFit = (c) => { const [cx, cy, w] = c; let s = FW / (w * IW); if (FH / s > IH) s = FH / IH; s = Math.max(s, S0);
    let tx = FW / 2 - cx * IW * s, ty = FH / 2 - cy * IH * s; tx = clamp(tx, FW - IW * s, 0); ty = clamp(ty, FH - IH * s, 0); return { s, tx, ty }; };
  const camMix = (a, b, t) => ({ s: Math.exp(lerp(Math.log(a.s), Math.log(b.s), t)), tx: lerp(a.tx, b.tx, t), ty: lerp(a.ty, b.ty, t) });
  const camSet = (c) => { camNow = c; inCam.style.transform = `translate(${c.tx.toFixed(2)}px,${c.ty.toFixed(2)}px) scale(${(c.s / S0).toFixed(5)})`;
    PARTS.forEach((pt, i) => { const x = c.tx + pt.x * IW * c.s, y = c.ty + pt.y * IH * c.s; dots[i].style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; dots[i].hidden = x < -10 || y < -10 || x > FW + 10 || y > FH + 10; }); };
  let inA = -1, inLnOn = false;
  const nowText = (a) => { const k = $('.in-k', inNow), b = $('b', inNow), t = $('.in-t', inNow);
    if (a <= 0 || a > PARTS.length) { k.textContent = ''; b.textContent = 'Tap a part, or keep scrolling'; t.textContent = 'The fan is lifted out onto the mat; the rest is still in the cabinet.'; return; }
    const pt = PARTS[a - 1]; k.textContent = `0${a} / 06`; b.textContent = pt.n; t.textContent = pt[season]; };
  const leader = () => { /* leader line: dot -> beside the photo -> the part's name (desktop) or the label under the photo (phone) */
    if (inA <= 0 || inA > PARTS.length || !camNow) { inLn.setAttribute('d', ''); return; }
    const pt = PARTS[inA - 1], pr = inPin.getBoundingClientRect(), fr = inFrame.getBoundingClientRect();
    const x = fr.left - pr.left + camNow.tx + pt.x * IW * camNow.s, y = fr.top - pr.top + camNow.ty + pt.y * IH * camNow.s;
    if (!mqStack.matches) { const lr = $('.pn', partLis[inA - 1]).getBoundingClientRect(), tx = lr.left - pr.left - 8, ty = lr.top - pr.top + lr.height / 2, ex = fr.right - pr.left + 16;
      inLn.setAttribute('d', `M${x.toFixed(1)} ${y.toFixed(1)}H${ex.toFixed(1)}L${(ex + 14).toFixed(1)} ${ty.toFixed(1)}H${tx.toFixed(1)}`); }
    else { const sr = inSlot.getBoundingClientRect(), by = sr.top - pr.top - 6, lx = sr.left - pr.left + 2;
      inLn.setAttribute('d', `M${x.toFixed(1)} ${y.toFixed(1)}V${(fr.bottom - pr.top + 4).toFixed(1)}L${lx.toFixed(1)} ${by.toFixed(1)}`); } };
  const inShow = (a) => { if (a === inA) return; inA = a;
    partLis.forEach((li, i) => { li.classList.toggle('on', i === a - 1); $('button', li).setAttribute('aria-current', String(i === a - 1)); });
    dots.forEach((el, i) => el.classList.toggle('on', i === a - 1));
    ins.classList.toggle('at-end', a === NS - 1);
    if (a === NS - 1) play(endG); else rewind(endG);
    nowText(a); inNow.getAnimations().forEach((x) => x.cancel());
    if (a < NS - 1) inNow.animate([{ opacity: 0, transform: 'translate(0,12px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: 120, easing: EASE, fill: 'backwards' });
    inLnOn = false; inLn.getAnimations().forEach((x) => x.cancel()); inLn.style.strokeDashoffset = '1'; };
  const lineIn = () => { if (inLnOn || inA <= 0 || inA > PARTS.length) return; inLnOn = true; leader(); inLn.style.strokeDashoffset = '0';
    inLn.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 640, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'backwards' }); };
  const endG = mkGroup($('.in-end', ins), { auto: false, step: 0.14 });
  mkGroup($('.in-head', ins), { at: 0.9 });
  const inS = addStage({ name: 'inside', sec: ins, pin: inPin, update(p) {
    if (!FW) inLayout();
    const x = clamp(p / 0.97) * NS, k = Math.min(NS - 1, Math.floor(x)), u = x - k;
    const MOVE = 0.42, t = k > 0 ? ease(clamp(u / MOVE)) : 1;
    const cA = camFit(STOPS[Math.max(0, k - 1)].cam), cB = camFit(STOPS[k].cam);
    camSet(t >= 1 ? cB : camMix(cA, cB, t));
    const a = k > 0 && u < MOVE / 2 ? k - 1 : k;
    inShow(a);
    if (t >= 1) lineIn(); else if (inLnOn) { inLnOn = false; inLn.getAnimations().forEach((z) => z.cancel()); inLn.style.strokeDashoffset = '1'; }
    else inLn.style.strokeDashoffset = '1';
  } });
  /* tap a part, or swipe / drag the photo: the page scrolls to that stop (the paced stage walks there, never skipping) */
  const goStop = (s) => { s = clamp(s, 0, NS - 1); const len = ins.offsetHeight - inPin.offsetHeight; const y = ins.getBoundingClientRect().top + scrollY + len * 0.97 * ((s + 0.62) / NS);
    scrollTo({ top: Math.round(y), behavior: 'smooth' }); };
  partLis.forEach((li, i) => $('button', li).addEventListener('click', () => goStop(i + 1)));
  let sw = null;
  inFrame.style.touchAction = 'pan-y';
  inFrame.addEventListener('pointerdown', (e) => { sw = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
  inFrame.addEventListener('pointerup', (e) => { if (!sw || sw.id !== e.pointerId) return; const dx = e.clientX - sw.x, dy = e.clientY - sw.y; sw = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) goStop(inA + (dx < 0 ? 1 : -1)); });
  inFrame.addEventListener('pointercancel', () => { sw = null; });

  /* ================= 4. services, season first ================= */
  const IC = {
    boiler: '<path d="M11 8c2-3-2-3 0-6"/><path d="M15.5 8c2-3-2-3 0-6"/><path d="M6 10h.01"/><path d="M6 14h.01"/><path d="M10 16v-4"/><path d="M14 16v-4"/><path d="M18 16v-4"/><path d="M20 6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3"/><path d="M5 20v2"/><path d="M19 20v2"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    fan: '<path d="M10.827 16.379a6.082 6.082 0 0 1-8.618-7.002l5.412 1.45a6.082 6.082 0 0 1 7.002-8.618l-1.45 5.412a6.082 6.082 0 0 1 8.618 7.002l-5.412-1.45a6.082 6.082 0 0 1-7.002 8.618l1.45-5.412Z"/><path d="M12 12v.01"/>',
    snow: '<path d="m10 20-1.25-2.5L6 18"/><path d="M10 4 8.75 6.5 6 6"/><path d="m14 20 1.25-2.5L18 18"/><path d="m14 4 1.25 2.5L18 6"/><path d="m17 21-3-6h-4"/><path d="m17 3-3 6 1.5 3"/><path d="M2 12h6.5L10 9"/><path d="m20 10-1.5 2 1.5 2"/><path d="M22 12h-6.5L14 15"/><path d="m4 10 1.5 2L4 14"/><path d="m7 21 3-6-1.5-3"/><path d="m7 3 3 6h4"/>',
    clip: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
    drops: '<path d="M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z"/><path d="M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97"/>',
    thermo: '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>',
    wind: '<path d="M12.8 19.6A2 2 0 1 0 14 16H2"/><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"/><path d="M9.8 4.4A2 2 0 1 1 11 8H2"/>'
  };
  const SV = {
    boiler: { n: 'Boilers', t: 'Cold radiators or a noisy boiler, repaired, tuned or replaced. Combi boilers too.', i: 'boiler', q: 'need=Repair&system=Boiler' },
    furnace: { n: 'Furnaces', t: 'Gas, oil or electric furnaces repaired, cleaned or replaced.', i: 'flame', q: 'need=Repair&system=Furnace' },
    heatpump: { n: 'Heat pumps', t: 'One system for both seasons, installed and looked after.', i: 'fan', q: 'need=New%20system%20estimate&system=Heat%20pump' },
    ac: { n: 'Central air', t: 'Not cooling? Repaired, or replaced before the next heat wave.', i: 'snow', q: 'need=Repair&system=Central%20air' },
    tuneup: { n: 'Tune-ups', t: 'A check before the season turns, so the system starts when you need it.', i: 'clip', q: 'need=Tune-up' },
    water: { n: 'Water heaters', t: 'Tank, tankless and heat-pump water heaters fitted and serviced.', i: 'drops', q: 'need=Water%20heater&system=Water%20heater' },
    thermo: { n: 'Thermostats', t: 'A new thermostat fitted and set up with you.', i: 'thermo', q: 'need=Repair' },
    dryer: { n: 'Dryer vents', t: 'A clear vent dries clothes faster and lowers the fire risk.', i: 'wind', q: 'need=Dryer%20vent%20cleaning' }
  };
  const ORDER = { heat: ['boiler', 'furnace', 'heatpump', 'tuneup', 'water', 'thermo', 'ac', 'dryer'], cool: ['ac', 'heatpump', 'tuneup', 'thermo', 'dryer', 'water', 'boiler', 'furnace'] };
  const svList = $('.sv-list'), svEl = {};
  Object.entries(SV).forEach(([id, s]) => { const li = d.createElement('li'); li.dataset.id = id;
    li.innerHTML = `<a href="book/?${s.q}"><span class="sv-ic"><svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[s.i]}</svg></span><span class="sv-no" aria-hidden="true"></span><b></b><small></small><svg class="i sv-ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></a>`;
    $('b', li).textContent = s.n; $('small', li).textContent = s.t; $('a', li).setAttribute('aria-label', `${s.n}: book a visit`); svEl[id] = li; });
  const svOrder = (sz, flip) => { const first = flip ? new Map(Object.entries(svEl).map(([k, el]) => [k, el.getBoundingClientRect()])) : null;
    ORDER[sz].forEach((id, i) => { const li = svEl[id]; svList.appendChild(li); $('.sv-no', li).textContent = String(i + 1).padStart(2, '0'); li.classList.toggle('lead', i < 3); });
    if (flip) Object.entries(svEl).forEach(([k, el]) => { const a = first.get(k), b = el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
      if ((Math.abs(dx) > 1 || Math.abs(dy) > 1) && a.bottom > -200 && a.top < innerHeight + 200) el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 620, easing: EASE }); }); };
  svOrder(season, false);
  mkGroup($('.sv-head')); mkGroup($('.sv-grid'), { step: 0.12 });

  /* ---------- season: one switch for the whole page ---------- */
  function setSeason(s, o = {}) { if (s !== 'heat' && s !== 'cool') return; const changed = s !== season; season = s; B.dataset.season = s;
    modeBtns.forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.v === '68') === (s === 'heat'))));
    if (changed) { svOrder(s, true); nowText(inA); }
    if (!o.fromDial && seasonOf(tv) !== s) walkTo(s === 'heat' ? 68 : 76); }
  setDial(season === 'heat' ? 68 : 76, true); setSeason(season);

  /* ================= 5. book online: the step rail follows the live flow ================= */
  const bnSteps = $$('.bn-steps li'), mount = $('.bk-mount');
  mount && mount.addEventListener('bk:step', (e) => { const st = e.detail.done ? 5 : e.detail.step; bnSteps.forEach((li, i) => { li.classList.toggle('on', i === st); li.classList.toggle('ok', i < st); }); });
  mkGroup($('.bn-card'), { step: 0.12 });

  /* ================= 6. reviews: a paged rail; at rest every card on screen is whole ================= */
  const rvView = $('.rv-view'), rvTrack = $('.rv-track'), rvCards = $$('.rv-card', rvTrack), rvPrev = $('.rv-prev'), rvNext = $('.rv-next'), rvPagesEl = $('.rv-pages');
  let rvPages = [], rvP = 0;
  const rvSlots = () => (mqPhone.matches ? 1 : mqStack.matches ? 2 : 3);
  const rvBuild = () => { const per = rvSlots(); rvPages = []; let cur = [], used = 0;
    rvCards.forEach((c, i) => { const n = Math.min(per, +(c.dataset.slots || 1)); if (used + n > per && cur.length) { rvPages.push(cur); cur = []; used = 0; } cur.push(i); used += n; });
    if (cur.length) rvPages.push(cur);
    rvPagesEl.innerHTML = rvPages.map(() => '<li></li>').join(''); rvGo(Math.min(rvP, rvPages.length - 1), true); };
  const rvOff = () => rvCards[rvPages[rvP][0]].offsetLeft;
  const rvGo = (p, quiet) => { rvP = clamp(p, 0, rvPages.length - 1); rvTrack.style.transform = `translate(${-rvOff()}px,0)`;
    rvCards.forEach((c, i) => { const on = rvPages[rvP].includes(i); c.classList.toggle('off', !on); c.setAttribute('aria-hidden', String(!on)); });
    $$('li', rvPagesEl).forEach((li, i) => li.classList.toggle('on', i === rvP)); rvPrev.disabled = rvP === 0; rvNext.disabled = rvP === rvPages.length - 1; };
  rvPrev.addEventListener('click', () => rvGo(rvP - 1)); rvNext.addEventListener('click', () => rvGo(rvP + 1));
  let rd = null;
  rvView.addEventListener('pointerdown', (e) => { if (e.button > 0) return; rd = { x: e.clientX, y: e.clientY, id: e.pointerId, dx: 0, on: false }; });
  rvView.addEventListener('pointermove', (e) => { if (!rd || rd.id !== e.pointerId) return; const dx = e.clientX - rd.x, dy = e.clientY - rd.y;
    if (!rd.on) { if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) { rd.on = true; rvView.classList.add('drag'); try { rvView.setPointerCapture(e.pointerId); } catch (er) { /* synthetic pointer */ } } else return; }
    rd.dx = dx; const edge = (rvP === 0 && dx > 0) || (rvP === rvPages.length - 1 && dx < 0) ? 0.35 : 1; rvTrack.style.transform = `translate(${(-rvOff() + dx * edge).toFixed(1)}px,0)`; });
  const rvEnd = (e) => { if (!rd || rd.id !== e.pointerId) return; const was = rd; rd = null; rvView.classList.remove('drag'); if (!was.on) return;
    if (was.dx < -50) rvGo(rvP + 1); else if (was.dx > 50) rvGo(rvP - 1); else rvGo(rvP); };
  rvView.addEventListener('pointerup', rvEnd); rvView.addEventListener('pointercancel', rvEnd);
  rvBuild();
  mkGroup($('.rv-head')); mkGroup($('.rv-rail'), { step: 0.14 });

  /* ================= 7-10: work, cost, area, questions, footer ================= */
  mkGroup($('.wk-head')); mkGroup($('.wk-mas'), { step: 0.09, at: 0.92 });
  mkGroup($('[data-group="cost"]'), { step: 0.1 });
  mkGroup($('[data-group="faq"]'), { step: 0.08 }); mkGroup($('[data-group="foot"]'), { step: 0.1, at: 0.95 });
  $$('.qa button').forEach((b) => b.addEventListener('click', () => { const qa = b.closest('.qa'), on = !qa.classList.contains('open'); qa.classList.toggle('open', on); b.setAttribute('aria-expanded', String(on)); }));

  /* area: schematic Hartford County map (concept 1's data and lookup, restyled teal on ice) */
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
    Object.entries(TOWNS).map(([n, c]) => { const [x, y] = PX(...c); return n === 'Wethersfield' ? '' : `<circle class="mp-dot" data-t="${n}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.6"/>`; }).join('') +
    LAB.map((n) => { const [x, y] = PX(...TOWNS[n]); return `<text class="mp-lab" data-t="${n}" x="${(x + 8).toFixed(1)}" y="${(y + 4).toFixed(1)}">${n}</text>`; }).join('') +
    `<path class="mp-route" pathLength="1" d=""/><circle class="mp-ring" r="10" cx="-50" cy="-50"/><text class="mp-pick" x="-99" y="-99"></text>` +
    `<circle class="mp-home" cx="${home[0].toFixed(1)}" cy="${home[1].toFixed(1)}" r="8"/><text class="mp-lab home" x="${(home[0] - 12).toFixed(1)}" y="${(home[1] + 24).toFixed(1)}" text-anchor="end">Wethersfield · home</text>`;
  const route = $('.mp-route', mapSvg), ring = $('.mp-ring', mapSvg), pickT = $('.mp-pick', mapSvg);
  const tin = $('#town-in'), tlist = $('#town-list'), tans = $('.town-ans'), names = Object.keys(TOWNS);
  let tSel = -1, tMatches = [];
  const showList = () => { const v = tin.value.trim().toLowerCase(); tMatches = v ? names.filter((n) => n.toLowerCase().startsWith(v)).concat(names.filter((n) => !n.toLowerCase().startsWith(v) && n.toLowerCase().includes(v))).slice(0, 6) : [];
    tSel = tMatches.length ? 0 : -1; tlist.innerHTML = tMatches.map((n, i) => `<li role="option" id="to-${i}" aria-selected="${i === tSel}">${n}</li>`).join('');
    tlist.hidden = !tMatches.length; tin.setAttribute('aria-expanded', String(!tlist.hidden)); tin.setAttribute('aria-activedescendant', tSel >= 0 ? 'to-' + tSel : ''); };
  const choose = (name) => { tlist.hidden = true; tin.setAttribute('aria-expanded', 'false'); const hit = names.find((n) => n.toLowerCase() === name.trim().toLowerCase());
    $$('.mp-dot', mapSvg).forEach((c) => c.classList.toggle('hit', c.dataset.t === hit)); $$('.mp-lab[data-t]', mapSvg).forEach((t) => t.classList.toggle('hide', t.dataset.t === hit));
    route.getAnimations().forEach((a) => a.cancel()); ring.getAnimations().forEach((a) => a.cancel());
    if (!hit) { route.setAttribute('d', ''); ring.setAttribute('cx', -50); pickT.textContent = '';
      tans.innerHTML = name.trim() ? `<b></b> isn’t on our list. <a href="tel:8609222477">Call and ask</a>: 860-922-2477.` : ''; if (name.trim()) $('b', tans).textContent = name.trim(); return; }
    tin.value = hit;
    if (hit === 'Wethersfield') { route.setAttribute('d', ''); ring.setAttribute('cx', -50); pickT.textContent = ''; tans.innerHTML = 'Yes, Wethersfield is home. <a href="tel:8609222477">Call</a> or <a href="book/">book online</a>.'; return; }
    const [x, y] = PX(...TOWNS[hit]), mx = (home[0] + x) / 2, my = (home[1] + y) / 2 - Math.hypot(x - home[0], y - home[1]) * 0.18;
    route.setAttribute('d', `M${home[0].toFixed(1)} ${home[1].toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`);
    route.style.strokeDashoffset = '0';
    route.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 900, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'backwards' });
    ring.setAttribute('cx', x.toFixed(1)); ring.setAttribute('cy', y.toFixed(1)); ring.style.transformOrigin = `${x}px ${y}px`; ring.style.transformBox = 'view-box';
    ring.animate([{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: 700, easing: EASE, fill: 'backwards' });
    pickT.textContent = hit; const right = x < 430; pickT.setAttribute('x', (x + (right ? 15 : -15)).toFixed(1)); pickT.setAttribute('y', (y - 13).toFixed(1)); pickT.setAttribute('text-anchor', right ? 'start' : 'end');
    tans.innerHTML = `Yes, <b></b> is on our list. <a href="tel:8609222477">Call</a> or <a href="book/">book online</a>.`; $('b', tans).textContent = hit; };
  tin.addEventListener('input', showList);
  tin.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!tMatches.length) return; e.preventDefault(); tSel = (tSel + (e.key === 'ArrowDown' ? 1 : -1) + tMatches.length) % tMatches.length;
      $$('li', tlist).forEach((li, i) => li.setAttribute('aria-selected', String(i === tSel))); tin.setAttribute('aria-activedescendant', 'to-' + tSel); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(tSel >= 0 && !tlist.hidden ? tMatches[tSel] : tin.value); }
    else if (e.key === 'Escape') { tlist.hidden = true; } });
  tlist.addEventListener('pointerdown', (e) => { const li = e.target.closest('li'); if (li) { e.preventDefault(); choose(li.textContent); } });
  tin.addEventListener('blur', () => setTimeout(() => { if (!tlist.hidden) { tlist.hidden = true; tin.setAttribute('aria-expanded', 'false'); } }, 150));
  tin.addEventListener('change', () => { if (tin.value.trim()) choose(tin.value); });
  mkGroup($('[data-group="area"]'), { step: 0.1 });

  /* ================= the one scheduler: runs only while something moves ================= */
  let raf = 0, lastTs = 0;
  const kick = () => { if (!raf) raf = requestAnimationFrame(run); };
  function run(ts2) {
    raf = 0; const dt = lastTs ? Math.min(0.05, (ts2 - lastTs) / 1000) : 1 / 60; let busy = false; const vh = innerHeight;
    const reads = stages.map((s) => { if (s.read) return s.read(); const r = s.sec.getBoundingClientRect(), len = Math.max(1, s.sec.offsetHeight - s.pin.offsetHeight);
      return { raw: clamp(-r.top / len), on: r.bottom > 0 && r.top < vh, sp: len / vh }; });
    const greads = groups.map((g) => (g.auto ? g.el.getBoundingClientRect().top : 0));
    stages.forEach((s, i) => { const R = reads[i]; let p = R.raw;
      if (R.on && PACE.on && s.init) { p = PACE.step(s, R.raw, dt, R.sp); if (p !== R.raw) busy = true; } else { PACE.jump(s, R.raw); s.init = true; }
      if (p !== s.p) { s.p = p; s.update(p); } });
    groups.forEach((g, i) => { if (!g.auto) return; const t = greads[i]; if (t < vh * g.at) play(g); else if (t > vh) rewind(g); });
    header();
    lastTs = busy ? ts2 : 0; if (busy) raf = requestAnimationFrame(run);
  }
  addEventListener('scroll', kick, { passive: true });
  const relayout = () => { inLayout(); stages.forEach((s) => (s.p = -1)); solid = null; rvBuild(); kick(); if (inLnOn) leader(); };
  addEventListener('resize', relayout);
  addEventListener('load', relayout);
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(relayout);
  inImg.addEventListener('load', () => { inS.p = -1; kick(); });
  kick();

  /* ?probe: a readout for checking a real phone; never shown to visitors */
  window.__probe = () => ({ frame: FILM ? FILM.frame : -1, loaded: FILM ? FILM.loaded : 0, draws: FILM ? FILM.draws : 0, worst: FILM ? FILM.worst : 0, rm: RM, season, dial: tv, inside: inA, stages: stages.map((s) => +(+s.p).toFixed(3)) });
  window.__season = (s) => setSeason(s);
  if (/[?&]probe\b/.test(location.search)) { const box = d.createElement('div'); box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;font:600 12px/1.35 ui-monospace,Menlo,monospace;color:#0f0;background:rgba(0,0,0,.78);padding:6px 8px;border-radius:6px;pointer-events:none;white-space:pre';
    d.body.appendChild(box); setInterval(() => { const p = window.__probe(); box.textContent = `film ${p.frame}/${FILM ? FILM.n : '-'} loaded ${p.loaded} draws ${p.draws}\nrm ${p.rm ? 'on' : 'off'} season ${p.season} dial ${p.dial} part ${p.inside}\nstages ${p.stages.join(' ')}`; }, 1000); }
})();
