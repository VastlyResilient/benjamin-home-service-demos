/* Benjamin Home Service · Variation A "The Boiler Room": page runtime.
   Mechanics reused from concept 1 (cinema.js): canvas frame player with coarse-to-fine loading, the pace limiter, timed reveal
   groups, pinned stages, the open-now line, the season, the town lookup and county map. Everything else is new.
   - One scheduler: requestAnimationFrame only while something moves; nothing draws at rest.
   - Pinned stages follow a paced copy of the scroll (max ~1.2 screens/s, soft settle). Native scroll, no hijack.
   - Words arrive by themselves when reached (timed WAAPI), rewind when scrolled back above.
   - Runs the same with Reduce Motion on (owner rule). 2D transforms only inside sticky stages. */
(() => {
  'use strict';
  const d = document, H = d.documentElement, $ = (s, r = d) => r.querySelector(s), $$ = (s, r = d) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const qs = new URLSearchParams(location.search);
  const mqStack = matchMedia('(max-width: 900px), (orientation: portrait)'), mqPhone = matchMedia('(max-width: 760px)');
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = 'cubic-bezier(.2,.7,.2,1)', NS = 'http://www.w3.org/2000/svg';

  /* ---------- season: May to September = cooling; ?season=heat|cool overrides ---------- */
  const mo = new Date().getMonth();
  let season = qs.get('season'); if (season !== 'heat' && season !== 'cool') season = mo >= 4 && mo <= 8 ? 'cool' : 'heat';
  d.body.dataset.season = season;

  /* ---------- PACE: pace limiter for pinned stages (concept 1 / skill pace.js values) ---------- */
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

  /* ---------- timed reveal groups ---------- */
  const groups = [];
  const mkGroup = (el, o = {}) => { const g = Object.assign({ el, items: $$('[data-ri]', el).filter((x) => x.closest('[data-group]') === el), step: 0.12, on: false, auto: true }, o); groups.push(g); return g; };
  const play = (g, base = 0) => { if (g.on) return; g.on = true; g.el.classList.add('in');
    g.items.forEach((el, i) => { el.getAnimations().forEach((a) => a.cancel());
      el.animate([{ opacity: 0, transform: 'translate(0,16px)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay: base + i * g.step * 1000, easing: EASE, fill: 'backwards' }); });
    if (g.onplay) g.onplay(g); };
  const rewind = (g) => { if (!g.on) return; g.on = false; g.el.classList.remove('in'); g.items.forEach((el) => el.getAnimations().forEach((a) => a.cancel())); if (g.onrewind) g.onrewind(g); };

  /* ---------- live open line (America/New_York; 6:00 am to 9:30 pm; days not published) ---------- */
  const live = () => { let h = 12, m = 0;
    try { const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
      h = +parts.find((x) => x.type === 'hour').value % 24; m = +parts.find((x) => x.type === 'minute').value; } catch (e) { return; }
    const t = h * 60 + m, open = t >= 360 && t < 1290;
    const txt = open ? 'OPEN NOW · 6:00–21:30' : t < 360 ? 'OPENS TODAY AT 6:00' : 'CLOSED · OPENS 6:00';
    $$('[data-live]').forEach((el) => { el.classList.toggle('closed', !open); const s = $('[data-live-txt]', el); if (s.textContent !== txt) s.textContent = txt; }); };
  live(); setInterval(live, 300000); d.addEventListener('visibilitychange', () => { if (!d.hidden) live(); });

  /* ---------- menu (z-index above every layer) ---------- */
  const menu = $('#menu'), mb = $('.menu-b');
  const setMenu = (on) => { menu.hidden = !on; mb.setAttribute('aria-expanded', on); H.classList.toggle('menu-open', on); if (on) $('.menu-x', menu).focus(); else mb.focus({ preventScroll: true }); };
  mb.addEventListener('click', () => setMenu(true));
  $('.menu-x', menu).addEventListener('click', () => setMenu(false));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) { menu.hidden = true; mb.setAttribute('aria-expanded', 'false'); H.classList.remove('menu-open'); } });
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) setMenu(false); });

  /* ================= film player: canvas frame sequence, coarse-to-fine, two nearest frames blended ================= */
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
    const paint = () => { raf = 0; const t0 = performance.now(), f = target, a = Math.floor(f), q = Math.round((f - a) * 8) / 8;
      for (let k = 0; k <= KEEP; k++) { if (a + k < N) decode(a + k); if (a - k >= 0) decode(a - k); }
      /* only frames near the playhead stay decoded (iPhone memory) */
      if (bmp.size > KEEP * 2 + 6) for (const [k, b] of bmp) if (Math.abs(k - a) > KEEP + 2 && k !== 0 && k !== N - 1) { if (b.close) b.close(); bmp.delete(k); }
      const ka = near(a); if (ka < 0) return;
      const blend = ka === a && q > 0 && bmp.has(a + 1) ? q : 0, key = ka * 16 + Math.round(blend * 8);
      if (key === shown) return;
      draw(bmp.get(ka)); if (blend > 0) { ctx.globalAlpha = blend; draw(bmp.get(a + 1)); ctx.globalAlpha = 1; }
      shown = key; api.frame = ka; api.draws++; if (!can.classList.contains('ready')) can.classList.add('ready');
      const dt = performance.now() - t0; if (dt > api.worst) api.worst = dt; };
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

  /* ================= stages ================= */
  const stages = [];
  const addStage = (s) => { s.p = -1; s.top = s.top || 0; stages.push(s); return s; };

  /* ---------- 1. hero: boiler room -> cover off -> heat rises into the warm room ---------- */
  const hero = $('.hero'), hpin = $('.pin', hero), can = $('.fcan', hero), hcopy = $('.hcopy', hero);
  const shL = $('.sh-l', hero), shT = $('.sh-t', hero), shB = $('.sh-b', hero);
  const hcG = mkGroup(hcopy, { auto: false, step: 0.08 });
  const hendG = mkGroup($('.hend', hero), { auto: false, step: 0.4 });
  play(hcG, 60);
  let FILM = null, heroGone = false;
  fetch('film/manifest.json').then((r) => r.json()).catch(() => ({ n: 112 })).then((m) => {
    try { FILM = Film(can, { n: m.n || 112, base: 'film/', d: 'hb-d/', m: 'hb-m/' }); window.__film = FILM; } catch (e) { /* the poster stays */ }
    heroS.p = -1; kick(); });
  const HT = () => (mqStack.matches ? { FE: 0.74, CE: 0.1 } : { FE: 0.72, CE: 0.12 });
  const heroS = addStage({ sec: hero, pin: hpin, update(p) {
    const t = HT(); if (FILM) FILM.set(p / t.FE);
    const c = easeOut(clamp(p / t.CE)), side = !mqStack.matches;
    hcopy.style.transform = c > 0 ? (side ? `translate(${(-60 * c).toFixed(1)}px,0)` : `translate(0,${(-30 * c).toFixed(1)}px)`) : '';
    const o = clamp(1 - c * 1.15); hcopy.style.opacity = o.toFixed(3); hcopy.style.visibility = c >= 0.87 ? 'hidden' : '';
    shL.style.opacity = o.toFixed(3); shT.style.opacity = o.toFixed(3); if (!side) shB.style.opacity = o.toFixed(3); else shB.style.opacity = '';
    heroGone = c >= 0.87;
    if (p > t.FE * 0.95) play(hendG); else if (p < t.FE * 0.86) rewind(hendG);
  } });

  /* ---------- header: frosted navy with Call and Book once the hero's own pair has gone ---------- */
  const hdr = $('#hdr'), hact = $('.hact', hdr);
  let solid = null;
  const header = () => { const s = heroGone || hero.getBoundingClientRect().bottom < innerHeight * 0.5;
    if (s === solid) return; solid = s; hdr.classList.toggle('solid', s); hact.setAttribute('aria-hidden', String(!s)); $$('a', hact).forEach((a) => (s ? a.removeAttribute('tabindex') : a.setAttribute('tabindex', '-1'))); };

  /* ---------- 2. inside your boiler: locked steps, one part at a time ---------- */
  /* dots measured on boiler-open.jpg (2720x1530) as fractions; 'fg' parts sit inside the cabinet layer, 'bg' on the wall */
  const PARTS = [
    { n: 'Combustion fan', x: 0.607, y: 0.127, l: 'fg', t: 'Pulls in fresh air and pushes the exhaust out. We check it spins freely and quietly.' },
    { n: 'Heat exchanger', x: 0.632, y: 0.248, l: 'fg', t: 'Where the flame’s heat passes into your water. Kept clean, less of your fuel goes up the vent.' },
    { n: 'Burner & flame window', x: 0.557, y: 0.261, l: 'fg', t: 'A steady blue flame means clean burning. It’s the first thing we look at.' },
    { n: 'Gas valve', x: 0.59, y: 0.395, l: 'fg', t: 'Lets in only the gas the burner asks for. We test it for leaks and the right pressure.' },
    { n: 'Circulator pump', x: 0.618, y: 0.461, l: 'fg', t: 'Pushes hot water out to your radiators. When it weakens, the far rooms go cold first.' },
    { n: 'Pressure gauge', x: 0.711, y: 0.386, l: 'bg', t: 'Shows the water’s pressure and temperature. We read it with the boiler cold and hot.' },
    { n: 'Air separator', x: 0.675, y: 0.627, l: 'bg', t: 'Lets trapped air out, so radiators stay quiet and heat all the way across.' },
    { n: 'Expansion tank', x: 0.676, y: 0.843, l: 'bg', t: 'Gives the water room to grow as it heats. When it fails, pressure climbs and the relief valve drips.' }
  ];
  const NP = PARTS.length, BGW = 2400, BGH = 1350, FG = { x: 0.48456 * BGW, y: 0.0183 * BGH, w: 499, h: 722 };
  const ins = $('#inside'), iPin = $('.pin', ins), iBg = $('.in-bg', ins), iFg = $('.in-fg', ins), iSvg = $('.in-lines', ins);
  const iList = $('.in-list', ins), iTicks = $('.in-ticks', ins), iNow = $('.in-now', ins), iN = $('.in-n', ins), iT = $('.in-t', ins), iD = $('.in-d', ins);
  const iHeadEl = $('.in-head', ins), iHead = mkGroup(iHeadEl);
  iBg.loading = 'eager'; iFg.loading = 'eager';
  const pad2 = (i) => String(i + 1).padStart(2, '0');
  PARTS.forEach((pt, i) => {
    const li = d.createElement('li'); li.innerHTML = `<button type="button"><span class="n">${pad2(i)}</span><span class="nm"></span><span class="tk" aria-hidden="true"></span></button>`; $('.nm', li).textContent = pt.n; iList.appendChild(li); pt.li = li;
    const tk = d.createElement('button'); tk.type = 'button'; tk.setAttribute('aria-label', `${pad2(i)} ${pt.n}`); iTicks.appendChild(tk); pt.tick = tk;
    pt.old = d.createElementNS(NS, 'circle'); pt.old.setAttribute('class', 'old'); pt.old.setAttribute('r', '3.5'); pt.old.style.opacity = 0; iSvg.appendChild(pt.old);
    [$('button', li), tk].forEach((b) => b.addEventListener('click', () => goPart(i))); });
  const ln = d.createElementNS(NS, 'path'); ln.setAttribute('class', 'ln'); ln.setAttribute('pathLength', '1'); iSvg.appendChild(ln);
  const ring = d.createElementNS(NS, 'circle'); ring.setAttribute('class', 'ring'); ring.setAttribute('r', '13'); iSvg.appendChild(ring);
  const dot = d.createElementNS(NS, 'circle'); dot.setAttribute('class', 'dt'); dot.setAttribute('r', '5.5'); iSvg.appendChild(dot);
  let iAct = -1, iGeo = null;
  const iLayout = () => { const W = iPin.clientWidth, Hh = iPin.clientHeight, st = mqStack.matches;
    const cover = Math.max(W / BGW, Hh / BGH);
    iGeo = st ? { W, Hh, st, s0: Math.max(cover, (Hh * 0.62) / BGH) * 1.02, fx: W * 0.5, fy: Hh * 0.4, cov: 0.62 } : { W, Hh, st, s0: cover * 1.5, fx: W * 0.66, fy: Hh * 0.5, cov: 1 }; };
  const iShow = (i) => { if (i === iAct) return; const prev = iAct; iAct = i; const pt = PARTS[i];
    PARTS.forEach((q, k) => { q.li.classList.toggle('on', k === i); q.li.classList.toggle('seen', k < i); q.tick.classList.toggle('on', k === i); q.tick.classList.toggle('seen', k < i); q.tick.setAttribute('aria-current', k === i ? 'step' : 'false'); });
    iN.textContent = `${pad2(i)} / ${String(NP).padStart(2, '0')} · ${i < 5 ? 'Inside the cabinet' : 'On the wall'}`; iT.textContent = pt.n; iD.textContent = pt.t;
    if (prev >= 0 || iOn) { [iN, iT, iD].forEach((el, k) => { el.getAnimations().forEach((a) => a.cancel()); el.animate([{ opacity: 0, transform: 'translate(0,10px)' }, { opacity: 1, transform: 'none' }], { duration: 480, delay: 160 + k * 70, easing: EASE, fill: 'backwards' }); });
      ln.getAnimations().forEach((a) => a.cancel()); ln.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 560, delay: 60, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'backwards' });
      dot.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: EASE, fill: 'backwards' }); ring.animate([{ opacity: 0 }, { opacity: 0.85 }], { duration: 500, delay: 200, fill: 'backwards' }); } };
  let iOn = false, iX = 0;
  const iStage = addStage({ sec: ins, pin: iPin, always: true, update(p) {
    if (!iGeo) iLayout(); const G = iGeo;
    const x = clamp(p / 0.94) * NP; let k = Math.min(NP - 1, Math.floor(x)); const u = x - k;
    const camT = k + (k < NP - 1 ? ease(clamp((u - 0.6) / 0.4)) : 0); iX = camT;
    const a = Math.min(NP - 1, Math.floor(camT)), fr = camT - a, P0 = PARTS[a], P1 = PARTS[Math.min(NP - 1, a + 1)];
    const Fx = (P0.x + (P1.x - P0.x) * fr) * BGW, Fy = (P0.y + (P1.y - P0.y) * fr) * BGH;
    const s = G.s0 * (1 + 0.07 * clamp(p)), sf = s * (1.03 + 0.025 * Math.sin(Math.PI * fr));
    let tx = G.fx - Fx * s, ty = G.fy - Fy * s;
    tx = Math.min(0, Math.max(G.W - BGW * s, tx)); ty = Math.min(0, Math.max(G.Hh * G.cov - BGH * s, ty));
    const Fsx = tx + Fx * s, Fsy = ty + Fy * s;
    iBg.style.transform = `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) scale(${s.toFixed(5)})`;
    const fl = Fsx + (FG.x - Fx) * sf, ft = Fsy + (FG.y - Fy) * sf;
    iFg.style.transform = `translate(${fl.toFixed(1)}px,${ft.toFixed(1)}px) scale(${sf.toFixed(5)})`;
    const at = (pt) => (pt.l === 'fg' ? [Fsx + (pt.x * BGW - Fx) * sf, Fsy + (pt.y * BGH - Fy) * sf] : [tx + pt.x * BGW * s, ty + pt.y * BGH * s]);
    const vis = ins.getBoundingClientRect().top < innerHeight * 0.4; iOn = vis;
    /* phones: the heading makes room for the picture once the first part has been read */
    iHeadEl.style.opacity = G.st ? clamp(1 - (x - 0.55) / 0.5).toFixed(3) : '';
    const act = Math.round(camT);
    if (vis) iShow(act); else iAct = -1;
    PARTS.forEach((pt, i) => { const [px, py] = at(pt); pt.old.setAttribute('cx', px.toFixed(1)); pt.old.setAttribute('cy', py.toFixed(1)); pt.old.style.opacity = i < act ? '' : 0; });
    const [dx, dy] = at(PARTS[act]); dot.setAttribute('cx', dx.toFixed(1)); dot.setAttribute('cy', dy.toFixed(1)); ring.setAttribute('cx', dx.toFixed(1)); ring.setAttribute('cy', dy.toFixed(1));
    const pr = iPin.getBoundingClientRect();
    if (!G.st) { const b = $('.tk', PARTS[act].li).getBoundingClientRect(), lx = b.right - pr.left + 8, ly = b.top + b.height / 2 - pr.top, ex = Math.max(lx + 24, dx - 70);
      ln.setAttribute('d', `M${lx.toFixed(1)} ${ly.toFixed(1)}H${ex.toFixed(1)}L${(dx - 13 * Math.sign(dx - ex || 1)).toFixed(1)} ${dy.toFixed(1)}`); }
    else { const b = iN.getBoundingClientRect(), ny = b.top - pr.top - 12, nx = b.left - pr.left;
      ln.setAttribute('d', `M${dx.toFixed(1)} ${(dy + 13).toFixed(1)}V${ny.toFixed(1)}H${(nx + 2).toFixed(1)}`); }
    const hide = !vis; [ln, dot, ring].forEach((e) => (e.style.visibility = hide ? 'hidden' : ''));
  } });
  const secY = (sec, f) => sec.getBoundingClientRect().top + scrollY + f * Math.max(1, sec.offsetHeight - innerHeight);
  const goPart = (i) => scrollTo({ top: secY(ins, ((i + 0.3) / NP) * 0.94), behavior: 'smooth' });
  /* a sideways swipe or drag on the picture steps to the next or previous part */
  (() => { let x0 = null, y0 = 0; const media = $('.in-media', ins);
    iPin.addEventListener('pointerdown', (e) => { if (e.target.closest('button,a')) return; x0 = e.clientX; y0 = e.clientY; });
    iPin.addEventListener('pointerup', (e) => { if (x0 == null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) goPart(clamp(Math.round(iX) + (dx < 0 ? 1 : -1), 0, NP - 1)); });
    iPin.addEventListener('pointercancel', () => { x0 = null; }); media.style.touchAction = 'pan-y'; })();

  /* ---------- 3. what's it doing? (symptom picker) ---------- */
  const SYM = [
    { n: 'No heat at all', mean: 'Often the boiler has shut itself off for safety, the thermostat has lost power, or the water pressure is too low for it to fire.', check: 'Make sure the thermostat is set to Heat, above room temperature, and its screen is on. If the boiler shows an error code, write it down.', q: 'need=noheat&system=boiler', at: [0.557, 0.261, 'Where we look first · burner & flame'] },
    { n: 'Some radiators cold', mean: 'Usually air trapped in those radiators, a zone valve that isn’t opening, or a circulator pump that’s getting weak.', check: 'Note which rooms are cold and whether they share a thermostat. That tells the technician which zone to look at first.', q: 'need=repair&system=boiler', at: [0.618, 0.461, 'Where we look first · circulator pump'] },
    { n: 'Banging or gurgling pipes', mean: 'Gurgling is usually air in the loop. Banging can be air, low water pressure, or a pipe moving as it heats.', check: 'With the boiler warm, read the pressure gauge and write the number down. It helps us bring the right parts.', q: 'need=repair&system=boiler', at: [0.675, 0.627, 'Where we look first · air separator'] },
    { n: 'Dripping or leaking', mean: 'A drip from the relief valve often means the pressure is too high, often from a worn-out expansion tank. Fittings and pump seals can leak too.', check: 'Put a pan under the drip and note where it starts. Never cap or plug a dripping relief valve: it is a safety valve.', q: 'need=repair&system=boiler', at: [0.676, 0.843, 'Where we look first · expansion tank'] },
    { n: 'Pressure gauge reading high', mean: 'Most often the expansion tank has lost its air cushion, or the fill valve lets in too much water. If it keeps climbing, the relief valve opens.', check: 'Read the gauge with the boiler cold and again when it’s hot, and write both numbers down.', q: 'need=repair&system=boiler', at: [0.711, 0.386, 'Where we look first · pressure gauge'] },
    { n: 'No hot water', mean: 'On a combi boiler it is often the hot-water sensor or the valve that switches between heat and hot water. On a tank, the burner, element or thermostat.', check: 'Check whether the heat still works. If the radiators are warm but the taps run cold, say so when you book: it narrows the fault.', q: 'need=waterheater', at: [0.529, 0.444, 'Where we look first · control board'] }
  ];
  const symSec = $('#symptoms'), symTiles = $('.sym-tiles', symSec), spMean = $('.sp-mean', symSec), spCheck = $('.sp-check', symSec), spBook = $('.sp-book', symSec), spPanel = $('.sym-panel', symSec);
  let symI = -1;
  const spView = $('.sp-view', symSec), spImg = $('img', spView), spDot = $('.sp-dot', spView), spWhere = $('.sp-where', symSec);
  /* the panel's picture: the open boiler from above, framed on the part that symptom points to */
  const spAim = () => { if (symI < 0) return; const [px, py] = SYM[symI].at, W = spView.clientWidth, Hh = spView.clientHeight; if (!W) return;
    const s = Math.max((W * 3.4) / BGW, Hh / BGH); let tx = W / 2 - px * BGW * s, ty = Hh * 0.46 - py * BGH * s;
    tx = Math.min(0, Math.max(W - BGW * s, tx)); ty = Math.min(0, Math.max(Hh - BGH * s, ty));
    spImg.style.transform = `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) scale(${s.toFixed(4)})`; spDot.style.transform = `translate(${(tx + px * BGW * s).toFixed(1)}px,${(ty + py * BGH * s).toFixed(1)}px)`; };
  addEventListener('resize', spAim);
  const symSet = (i, user) => { if (i === symI) return; symI = i; const s = SYM[i];
    $$('.sym-t', symTiles).forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    spWhere.textContent = s.at[2]; spAim();
    spMean.textContent = s.mean; spCheck.textContent = s.check; spBook.href = 'book/?' + s.q; spBook.textContent = 'Book this visit';
    if (user) { [spMean, spCheck].forEach((el, k) => { el.getAnimations().forEach((a) => a.cancel()); el.animate([{ opacity: 0, transform: 'translate(0,8px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: k * 80, easing: EASE, fill: 'backwards' }); });
      const r = spPanel.getBoundingClientRect(); if (r.top > innerHeight * 0.72) scrollTo({ top: scrollY + r.top - innerHeight * 0.3, behavior: 'smooth' }); } };
  SYM.forEach((s, i) => { const b = d.createElement('button'); b.type = 'button'; b.className = 'sym-t'; b.setAttribute('data-ri', ''); b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `<span class="n">${pad2(i)}</span><b></b>`; $('b', b).textContent = s.n; b.addEventListener('click', () => symSet(i, true)); symTiles.appendChild(b); });
  symSet(0, false);
  mkGroup(symSec, { step: 0.07 });

  /* ---------- 4. our own work: a rail of real job photos, moved by the scroll (and by drag) ---------- */
  const WORK = [
    { img: 'boiler-piping-expansion-tank', w: 1179, h: 1600, tag: 'Their job · near-boiler piping', note: 'Expansion tank and air separator piped square, easy to reach later.', alt: 'Copper boiler piping with a grey expansion tank and a brass air separator on a plywood wall' },
    { img: 'bosch-boiler', w: 1047, h: 1600, tag: 'Their job · Bosch wall-hung boiler', note: 'Hung on the wall, so the basement floor stays free.', alt: 'A white Bosch wall-hung boiler with its yellow Energy Guide label' },
    { img: 'copper-piping-strut', w: 1200, h: 1600, tag: 'Their job · copper on strut', note: 'Every run held firm, so nothing sags or knocks.', alt: 'Copper piping held on metal strut supports along a basement wall' },
    { img: 'copper-valves', w: 1200, h: 1600, tag: 'Their job · shut-off valves', note: 'A valve on each line: one part can be fixed without draining the system.', alt: 'Copper lines with brass ball valves and green handles' },
    { img: 'buderus-boiler', w: 1200, h: 1600, tag: 'Their job · Buderus cast-iron boiler', note: 'Cast iron: the long-life choice for older homes on hot-water heat.', alt: 'A blue Buderus Logano G124 cast-iron boiler in a basement' },
    { img: 'ruud-heat-pump-water-heater', w: 1200, h: 1600, tag: 'Their job · heat-pump water heater', note: 'Hot water from a tank that pulls heat from the basement air.', alt: 'A Ruud heat-pump water heater with copper lines in a basement' }
  ];
  const wk = $('#work'), wPin = $('.pin', wk), wTrack = $('.wk-track', wk), wBar = $('.wk-bar i', wk);
  WORK.forEach((w) => { const f = d.createElement('figure'); f.className = 'wk-f';
    f.innerHTML = `<div class="wk-img cm"><img src="../img/${w.img}.webp" alt="" width="${w.w}" height="${w.h}" loading="lazy" decoding="async"></div><figcaption><p class="tag"></p><p class="note"></p></figcaption>`;
    $('img', f).alt = w.alt; $('.tag', f).textContent = w.tag; $('.note', f).textContent = w.note; wTrack.appendChild(f); w.el = f; });
  mkGroup($('.wk-head', wk));
  let wGeo = null;
  const wLayout = () => { const W = wPin.clientWidth; wTrack.style.transform = ''; const max = Math.max(0, wTrack.scrollWidth - W);
    const f = WORK.map((w) => ({ l: w.el.offsetLeft, r: w.el.offsetLeft + w.el.offsetWidth }));
    /* rest stops: the heading, then each photo centred (so its caption can show), then the end */
    const stops = [0].concat(f.map((g) => clamp(W / 2 - (g.l + g.r) / 2, -max, 0))).filter((v, i, a) => i === 0 || Math.abs(v - a[i - 1]) > 4);
    wGeo = { W, max, f, stops }; };
  addStage({ sec: wk, pin: wPin, update(p) { if (!wGeo) wLayout();
    const S = wGeo.stops, n = S.length - 1, x = clamp((p - 0.02) / 0.94) * n, k = Math.min(n - 1, Math.floor(x)), u = x - k;
    const tx = n < 1 ? 0 : S[k] + (S[k + 1] - S[k]) * ease(clamp((u - 0.4) / 0.6)), q = wGeo.max ? -tx / wGeo.max : 0;
    wTrack.style.transform = `translate(${tx.toFixed(1)}px,0)`; wBar.style.transform = `scaleX(${q.toFixed(4)})`;
    /* a caption shows only while its whole photo is on screen, so no words are ever cut at the edge */
    WORK.forEach((w, i) => { const g = wGeo.f[i], full = g.l + tx >= -2 && g.r + tx <= wGeo.W + 2; if (w.full !== full) { w.full = full; w.el.classList.toggle('full', full); } });
  } });
  (() => { let x0 = null, s0 = 0;
    wPin.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button !== 0) return; x0 = e.clientX; s0 = scrollY; });
    addEventListener('pointermove', (e) => { if (x0 == null || !wGeo || !wGeo.max) return; const dx = e.clientX - x0; if (Math.abs(dx) < 4) return;
      const len = wk.offsetHeight - innerHeight; scrollTo(0, s0 - (dx / wGeo.max) * len * 0.9); });
    ['pointerup', 'pointercancel'].forEach((t) => addEventListener(t, () => { x0 = null; }));
    wPin.style.touchAction = 'pan-y'; wPin.addEventListener('dragstart', (e) => e.preventDefault()); })();

  /* ---------- 5. services: 8 tiles, heating first in winter ---------- */
  const IC = {
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    fan: '<path d="M10.827 16.379a6.082 6.082 0 0 1-8.618-7.002l5.412 1.45a6.082 6.082 0 0 1 7.002-8.618l-1.45 5.412a6.082 6.082 0 0 1 8.618 7.002l-5.412-1.45a6.082 6.082 0 0 1-7.002 8.618l1.45-5.412Z"/><path d="M12 12v.01"/>',
    snow: '<path d="m10 20-1.25-2.5L6 18"/><path d="M10 4 8.75 6.5 6 6"/><path d="m14 20 1.25-2.5L18 18"/><path d="m14 4 1.25 2.5L18 6"/><path d="m17 21-3-6h-4"/><path d="m17 3-3 6 1.5 3"/><path d="M2 12h6.5L10 9"/><path d="m20 10-1.5 2 1.5 2"/><path d="M22 12h-6.5L14 15"/><path d="m4 10 1.5 2L4 14"/><path d="m7 21 3-6-1.5-3"/><path d="m7 3 3 6h4"/>',
    wind: '<path d="M12.8 19.6A2 2 0 1 0 14 16H2"/><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"/><path d="M9.8 4.4A2 2 0 1 1 11 8H2"/>'
  };
  const SV = {
    boiler: { n: 'Boiler service & repair', t: 'Cold radiators, a lockout or a noisy boiler, found and fixed. Combi and wall-hung too.', img: 'media/svc-boiler.webp', alt: 'A Bosch wall-hung boiler from one of their jobs', q: 'need=repair&system=boiler' },
    furnace: { n: 'Furnace repair & installs', t: 'Gas, oil or electric: repaired, cleaned, or replaced with one sized for your home.', i: 'flame', lab: 'Gas · oil · electric', q: 'need=repair&system=furnace' },
    heatpump: { n: 'Heat pumps', t: 'One system that heats in winter and cools in summer, installed and looked after.', i: 'fan', lab: 'Heats & cools', q: 'need=newsystem&system=heatpump' },
    tuneup: { n: 'Seasonal tune-ups', t: 'A full check before the season turns, so it starts the day you need it.', img: 'media/svc-tuneup.webp', alt: 'A pressure gauge on copper boiler piping', q: 'need=tuneup' },
    water: { n: 'Water heaters', t: 'Tank, tankless and heat-pump water heaters, fitted and looked after.', img: 'media/svc-water.webp', alt: 'A Ruud heat-pump water heater from one of their jobs', q: 'need=waterheater&system=waterheater' },
    thermo: { n: 'Thermostats', t: 'A new thermostat fitted and set up with you, so the house holds its temperature.', img: 'media/svc-thermo.webp', alt: 'A Honeywell thermostat set to heat, from one of their installs', q: 'need=repair' },
    ac: { n: 'Central AC repair & installs', t: 'Not cooling? Repaired, or replaced before the next heat wave.', i: 'snow', lab: 'Cooling', q: 'need=repair&system=centralair' },
    dryer: { n: 'Dryer vent cleaning', t: 'A clear vent dries clothes faster and lowers the fire risk.', i: 'wind', lab: 'Vent to outside', q: 'need=dryervent' }
  };
  const ORDER = { heat: ['boiler', 'furnace', 'heatpump', 'tuneup', 'water', 'thermo', 'ac', 'dryer'], cool: ['ac', 'heatpump', 'tuneup', 'thermo', 'dryer', 'boiler', 'furnace', 'water'] };
  const svGrid = $('.sv-grid');
  ORDER[season].forEach((id, k) => { const s = SV[id], li = d.createElement('li'); li.setAttribute('data-ri', '');
    const band = s.img ? `<div class="sv-band"><img src="${s.img}" alt="" loading="lazy" decoding="async"></div>` : `<div class="sv-band plate"><svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[s.i]}</svg><span></span></div>`;
    li.innerHTML = `<a class="sv-t" href="book/?${s.q}">${band}<div class="sv-body"><span class="n">${pad2(k)}</span><b></b><small></small><span class="go">Book this<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></span></div></a>`;
    $('b', li).textContent = s.n; $('small', li).textContent = s.t; if (s.img) $('img', li).alt = s.alt; else $('.plate span', li).textContent = s.lab;
    $('a', li).setAttribute('aria-label', `${s.n}: book a visit`); svGrid.appendChild(li); });
  mkGroup($('#services'), { step: 0.06 });

  /* ---------- 6-8. book, reviews, cost, FAQ, footer reveals ---------- */
  mkGroup($('.bk-head')); mkGroup($('.rv-head')); mkGroup($('.rv-feat'), { step: 0.14 }); mkGroup($('.rv-log'), { step: 0.09 });
  mkGroup($('#cost'), { step: 0.12 }); mkGroup($('#faq'), { step: 0.08 }); mkGroup($('#footer'), { step: 0.1 });
  $$('.qa button').forEach((b) => b.addEventListener('click', () => { const qa = b.closest('.qa'), on = !qa.classList.contains('open'); qa.classList.toggle('open', on); b.setAttribute('aria-expanded', String(on)); }));

  /* ---------- 9. do we come to you? (concept 1's town data and map, drawn in copper) ---------- */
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
      tans.innerHTML = name.trim() ? `<b></b> isn’t on our list. <a href="tel:8609222477">Call and ask</a>: 860-922-2477.` : ''; if (name.trim()) $('b', tans).textContent = name.trim(); return; }
    tin.value = hit;
    if (hit === 'Wethersfield') { route.setAttribute('d', ''); mring.setAttribute('cx', -50); pickT.textContent = ''; tans.innerHTML = 'Yes, Wethersfield is home. <a href="tel:8609222477">Call</a> or <a href="book/">book online</a>.'; return; }
    const [x, y] = PX(...TOWNS[hit]), mx = (home[0] + x) / 2, my = (home[1] + y) / 2 - Math.hypot(x - home[0], y - home[1]) * 0.18;
    route.setAttribute('d', `M${home[0].toFixed(1)} ${home[1].toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`);
    route.style.strokeDashoffset = 0;
    route.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 900, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'backwards' });
    mring.setAttribute('cx', x.toFixed(1)); mring.setAttribute('cy', y.toFixed(1)); mring.style.transformOrigin = `${x}px ${y}px`; mring.style.transformBox = 'view-box';
    mring.animate([{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: 700, easing: EASE, fill: 'backwards' });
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
  mkGroup($('#area'), { step: 0.1 });

  /* ================= the one scheduler ================= */
  let raf = 0, lastTs = 0;
  const kick = () => { if (!raf) raf = requestAnimationFrame(run); };
  function run(ts) {
    raf = 0; const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 1 / 60; let busy = false; const vh = innerHeight;
    const reads = stages.map((s) => { const r = s.sec.getBoundingClientRect(), top = typeof s.top === 'function' ? s.top() : s.top, len = Math.max(1, s.sec.offsetHeight - s.pin.offsetHeight);
      return { raw: clamp((top - r.top) / len), on: r.bottom > 0 && r.top < vh, sp: len / vh, top: Math.round(r.top) }; });
    const greads = groups.map((g) => (g.auto ? g.el.getBoundingClientRect().top : 0));
    stages.forEach((s, i) => { const R = reads[i]; let p = R.raw;
      if (R.on && PACE.on && s.init) { p = PACE.step(s, R.raw, dt, R.sp); if (p !== R.raw) busy = true; } else { PACE.jump(s, R.raw); s.init = true; }
      if (p !== s.p || (s.always && R.on && s.lastTop !== R.top)) { s.p = p; s.lastTop = R.top; s.update(p); } });
    groups.forEach((g, i) => { if (!g.auto) return; const t = greads[i]; if (t < vh * 0.84) play(g); else if (t > vh) rewind(g); });
    header();
    lastTs = busy ? ts : 0; if (busy) raf = requestAnimationFrame(run);
  }
  addEventListener('scroll', kick, { passive: true });
  const relayout = () => { iGeo = null; wGeo = null; stages.forEach((s) => (s.p = -1, s.lastTop = null)); solid = null; kick(); };
  addEventListener('resize', relayout);
  addEventListener('load', relayout);
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(relayout);
  kick();

  /* ?probe: a small readout for checking a real phone; never shown to visitors */
  window.__probe = () => ({ frame: FILM ? FILM.frame : -1, loaded: FILM ? FILM.loaded : 0, draws: FILM ? FILM.draws : 0, worst: FILM ? FILM.worst : 0, rm: RM, part: iAct, stages: stages.map((s) => +(+s.p).toFixed(3)), season });
  if (/[?&]probe\b/.test(location.search)) { const box = d.createElement('div'); box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;font:600 12px/1.35 ui-monospace,Menlo,monospace;color:#0f0;background:rgba(0,0,0,.78);padding:6px 8px;border-radius:6px;pointer-events:none;white-space:pre';
    d.body.appendChild(box); setInterval(() => { const p = window.__probe(); box.textContent = `film frame ${p.frame}/${FILM ? FILM.n : '-'} loaded ${p.loaded}\nreduce-motion ${p.rm ? 'on' : 'off'} draws ${p.draws} worst ${p.worst.toFixed(1)}ms\npart ${p.part} stages ${p.stages.join(' ')}`; }, 1000); }
})();
