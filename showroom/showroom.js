/* Benjamin Home Service · Variation 1 "Showroom": page runtime.
   The plate recreates motion-212 (Veyra): one measured scene width, hotspots on a framed still, and a click that pushes the
   camera in (scale around the hotspot, 1.5 s) while the cut-away still crossfades in (0.85 s from 350 ms, settling 1.08 -> 1),
   then the detail copy and its leader lines arrive at 1250 ms. Back or Escape reverses it.
   Owner rules: one scheduler (requestAnimationFrame only while scrolling), timed reveals that rewind when scrolled back above,
   no infinite animations, 2D transforms only, and everything runs the same with Reduce Motion on. */
(() => {
  'use strict';
  const d = document, H = d.documentElement, $ = (s, r = d) => r.querySelector(s), $$ = (s, r = d) => [...r.querySelectorAll(s)];
  const NS = 'http://www.w3.org/2000/svg', EASE = 'cubic-bezier(.22,.7,.25,1)';
  const qs = new URLSearchParams(location.search);
  const I = (p, c = 'i') => `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
  const IC = {
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    up: '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
    boiler: '<path d="M11 8c2-3-2-3 0-6"/><path d="M15.5 8c2-3-2-3 0-6"/><path d="M6 10h.01"/><path d="M6 14h.01"/><path d="M10 16v-4"/><path d="M14 16v-4"/><path d="M18 16v-4"/><path d="M20 6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3"/><path d="M5 20v2"/><path d="M19 20v2"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    fan: '<path d="M10.827 16.379a6.082 6.082 0 0 1-8.618-7.002l5.412 1.45a6.082 6.082 0 0 1 7.002-8.618l-1.45 5.412a6.082 6.082 0 0 1 8.618 7.002l-5.412-1.45a6.082 6.082 0 0 1-7.002 8.618l1.45-5.412Z"/><path d="M12 12v.01"/>',
    clip: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
    drops: '<path d="M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z"/><path d="M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97"/>',
    thermo: '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>',
    snow: '<path d="m10 20-1.25-2.5L6 18"/><path d="M10 4 8.75 6.5 6 6"/><path d="m14 20 1.25-2.5L18 18"/><path d="m14 4 1.25 2.5L18 6"/><path d="m17 21-3-6h-4"/><path d="m17 3-3 6 1.5 3"/><path d="M2 12h6.5L10 9"/><path d="m20 10-1.5 2 1.5 2"/><path d="M22 12h-6.5L14 15"/><path d="m4 10 1.5 2L4 14"/><path d="m7 21 3-6-1.5-3"/><path d="m7 3 3 6h4"/>',
    wind: '<path d="M12.8 19.6A2 2 0 1 0 14 16H2"/><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"/><path d="M9.8 4.4A2 2 0 1 1 11 8H2"/>'
  };

  /* ---------- season: May to September = cooling; ?season=heat|cool overrides ---------- */
  const mo = new Date().getMonth();
  let season = qs.get('season'); if (season !== 'heat' && season !== 'cool') season = mo >= 4 && mo <= 8 ? 'cool' : 'heat';
  d.body.dataset.season = season;

  /* ---------- live open line (America/New_York; 6:00 a.m. to 9:30 p.m.; days not published, so "today") ---------- */
  const live = () => { let h = 12, m = 0;
    try { const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
      h = +p.find((x) => x.type === 'hour').value % 24; m = +p.find((x) => x.type === 'minute').value; } catch (e) { return; }
    const t = h * 60 + m, open = t >= 360 && t < 1290;
    const txt = open ? 'Open now · until 9:30 p.m.' : t < 360 ? 'Opens today at 6:00 a.m.' : 'Closed now · opens 6:00 a.m.';
    $$('[data-live]').forEach((el) => { el.classList.toggle('closed', !open); const s = $('[data-live-txt]', el); if (s.textContent !== txt) s.textContent = txt; }); };
  live(); setInterval(live, 300000); d.addEventListener('visibilitychange', () => { if (!d.hidden) live(); });

  /* ---------- menu (above every layer) ---------- */
  const menu = $('#menu'); let menuFrom = null;
  const setMenu = (on, from) => { menu.hidden = !on; H.classList.toggle('menu-open', on); $$('.menu-b').forEach((b) => b.setAttribute('aria-expanded', String(on)));
    if (on) { menuFrom = from; $('.menu-x', menu).focus(); } else if (menuFrom) menuFrom.focus({ preventScroll: true }); };
  $$('.menu-b').forEach((b) => b.addEventListener('click', () => setMenu(true, b)));
  $('.menu-x', menu).addEventListener('click', () => setMenu(false));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) { menuFrom = null; setMenu(false); } });

  /* ================= the showroom plate ================= */
  const X = $('.experience'), plane = $('.image-plane', X), intro = $('.intro', X), back = $('.back', X), backT = $('.back-t', back);
  const hsBox = $('.hotspots', X), marksBox = $('.marks', X), svg = $('.leaders', X), copy = $('.detail-copy', X), status = $('.status', X), statusT = $('.status-t', X), sr = $('#sr-status');
  const dcEye = $('.eyebrow', copy), dcH = $('.dc-h', copy), dcParts = $('.parts', copy), dcBook = $('.dc-book', copy), hint = $('.fb-hint', X);

  /* Points are fractions of the 16:9 still (2720 x 1530), measured on the stills with a grid. fx/fy = the camera's push-in
     origin, S = push-in scale (Sm on phones, where the frame is a taller crop starting at the scene's vx). */
  const SCENES = {
    boiler: { name: 'the boiler', vx: 0.29, hint: 'Tap a point on the boiler to look inside.', hs: [
      { id: 'burner', label: 'Burner and flame', x: 0.60, y: 0.22, fx: 0.60, fy: 0.16, S: 1.5, Sm: 1.3,
        eye: 'Inside the boiler · top of the cabinet', h: 'Where your heat is made.', book: ['Book a boiler tune-up', 'need=tuneup&system=boiler'],
        parts: [{ n: 'Combustion fan', x: 0.587, y: 0.119, t: 'Pulls in fresh air and pushes exhaust out. They check it spins freely and quietly.' },
          { n: 'Heat exchanger', x: 0.614, y: 0.233, t: 'Passes the flame’s heat into your water. Kept clean, less of your fuel goes up the vent.' },
          { n: 'Flame window', x: 0.557, y: 0.265, t: 'A steady blue flame means clean burning. It’s the first thing they look at.' }] },
      { id: 'pump', label: 'Pump and gas valve', x: 0.585, y: 0.44, fx: 0.585, fy: 0.44, S: 1.5, Sm: 1.3,
        eye: 'Inside the boiler · lower cabinet', h: 'What moves the heat to your rooms.', book: ['Book a boiler repair', 'need=repair&system=boiler'],
        parts: [{ n: 'Gas valve', x: 0.587, y: 0.394, t: 'Lets in only the gas the burner asks for. Tested for leaks and the right pressure.' },
          { n: 'Circulator pump', x: 0.614, y: 0.456, t: 'Pushes hot water out to your radiators. When it weakens, the far rooms go cold first.' },
          { n: 'Control board', x: 0.526, y: 0.431, t: 'The boiler’s brain. Its error codes point straight at what went wrong.' }] },
      { id: 'pressure', label: 'Pressure and expansion', x: 0.69, y: 0.64, fx: 0.69, fy: 0.72, S: 1.5, Sm: 1.3,
        eye: 'On the wall beside the boiler', h: 'What keeps the pressure steady.', book: ['Book a boiler tune-up', 'need=tuneup&system=boiler'],
        parts: [{ n: 'Pressure gauge', x: 0.713, y: 0.381, t: 'Shows the water’s pressure and temperature. Read with the boiler cold and hot.' },
          { n: 'Air separator', x: 0.675, y: 0.638, t: 'Lets trapped air out, so radiators stay quiet and heat all the way across.' },
          { n: 'Expansion tank', x: 0.677, y: 0.84, t: 'Gives heated water room to grow. When it fails, pressure climbs and the relief valve drips.' }] }] },
    heatpump: { name: 'the heat pump', vx: 0.28, hint: 'Tap a point on the heat pump to open it.', hs: [
      { id: 'coil', label: 'Coil and controls', x: 0.66, y: 0.46, fx: 0.66, fy: 0.46, S: 1.5, Sm: 1.3,
        eye: 'Heat pump · cover off', h: 'How it pulls heat from cold air.', book: ['Book a heat pump visit', 'need=tuneup&system=heatpump'],
        parts: [{ n: 'Outdoor coil', x: 0.60, y: 0.505, t: 'Picks up warmth even from winter air. Kept clean, it gives more heat for less power.' },
          { n: 'Control board', x: 0.697, y: 0.356, t: 'Runs the defrost cycle so ice can’t choke the coil. Checked that it switches on cue.' },
          { n: 'Capacitor', x: 0.672, y: 0.428, t: 'Gives the motors their kick to start. A weak one is a common reason a unit won’t run.' }] },
      { id: 'valves', label: 'Compressor and valves', x: 0.80, y: 0.60, fx: 0.78, fy: 0.58, S: 1.5, Sm: 1.3,
        eye: 'Heat pump · cover off', h: 'What lets one unit heat and cool.', book: ['Book a heat pump estimate', 'need=newsystem&system=heatpump'],
        parts: [{ n: 'Compressor', x: 0.691, y: 0.583, t: 'The pump at the heart of the system. They check how hard it’s working.' },
          { n: 'Reversing valve', x: 0.769, y: 0.548, t: 'Flips the flow, so the same unit heats in winter and cools in summer.' },
          { n: 'Service valves', x: 0.856, y: 0.678, t: 'Where the gauges go on to check the refrigerant charge.' }] }] },
    cool: { name: 'the AC unit', vx: 0.33, hint: 'Tap a point on the outdoor unit.', hs: [
      { id: 'fan', label: 'Fan and coil', x: 0.70, y: 0.46, fx: 0.70, fy: 0.55, S: 1.35, Sm: 1.25,
        eye: 'Outdoor unit · summer', h: 'What keeps July comfortable.', book: ['Book an AC tune-up', 'need=tuneup&system=centralair'],
        parts: [{ n: 'Fan on top', x: 0.708, y: 0.293, t: 'Pushes the heat taken from your house out into the summer air.' },
          { n: 'Coil fins', x: 0.62, y: 0.55, t: 'Need clear air to work. Keep plants, grass and leaves back from them.' },
          { n: 'Raised stand', x: 0.66, y: 0.80, t: 'Lifts the unit clear of grass, snow and standing water.' }] },
      { id: 'lines', label: 'Lines and valves', x: 0.88, y: 0.62, fx: 0.86, fy: 0.60, S: 1.5, Sm: 1.3,
        eye: 'Outdoor unit · summer', h: 'Where a slow leak shows up.', book: ['Book an AC repair', 'need=repair&system=centralair'],
        parts: [{ n: 'Service valve', x: 0.854, y: 0.674, t: 'Where the gauges go on to check the refrigerant charge.' },
          { n: 'Insulated line', x: 0.925, y: 0.585, t: 'Carries cold refrigerant indoors. Torn insulation wastes cooling.' },
          { n: 'Power connection', x: 0.855, y: 0.525, t: 'Checked that the wiring is tight, dry and safe.' }] }] }
  };
  const sceneEls = {}; $$('.scene', X).forEach((el) => (sceneEls[el.dataset.scene] = el));
  let cur = season === 'cool' ? 'cool' : 'boiler', phase = 'overview', lock = false, active = null, geo = null, ready = false, timers = [];
  const setPhase = (p) => { phase = p; X.classList.remove('phase-overview', 'phase-entering', 'phase-detail', 'phase-returning'); X.classList.add('phase-' + p); X.setAttribute('aria-busy', String(p === 'entering' || p === 'returning')); };

  /* --- image loading: the first scene's still first; the rest after load; never two downloads of one still --- */
  const big = () => !(innerWidth <= 600 && (devicePixelRatio || 1) <= 2);
  const loadImg = (img) => new Promise((res) => { if (img.dataset.loaded) return res(); const src = (!big() && img.dataset.srcS) || img.dataset.src;
    if (!src) { const done = () => { img.dataset.loaded = 1; res(); }; if (img.complete && img.naturalWidth) img.decode().then(done, done); else img.addEventListener('load', () => img.decode().then(done, done), { once: true }); img.addEventListener('error', done, { once: true }); return; }
    img.addEventListener('load', () => { img.dataset.loaded = 1; img.decode().then(res, res); }, { once: true }); img.addEventListener('error', () => { img.dataset.loaded = 1; res(); }, { once: true });
    img.src = src; img.removeAttribute('data-src'); });
  const loadScene = (k, withCut = true) => Promise.all($$(withCut ? '.base, .cut img' : '.base', sceneEls[k]).map(loadImg));

  /* --- geometry: the reference's height-budget formula; one width shared by every block on the page --- */
  const layout = () => {
    const vw = H.clientWidth, ih = innerHeight, stackW = vw <= 900, phone = vw <= 600;
    let w, h;
    if (!stackW) {
      const g = Math.min(72, Math.max(24, vw * 0.04));
      for (let k = 0; k < 2; k++) { const mast = $('.masthead', X).offsetHeight, ib = intro.offsetHeight + parseFloat(getComputedStyle(intro).marginTop) + 24;
        const avail = Math.max(700, ih) - mast - ib - 164; w = Math.min(vw - 2 * g, (avail * 16) / 9); h = (w * 9) / 16; H.style.setProperty('--sw', w.toFixed(1) + 'px'); }
    } else { w = Math.min(vw - 40, 860); h = phone ? w * 0.9 : (w * 9) / 16; }
    H.style.setProperty('--sw', w.toFixed(1) + 'px'); H.style.setProperty('--sh', h.toFixed(1) + 'px');
    const inside = !stackW && h >= 470;
    X.classList.toggle('inside', inside); X.classList.toggle('stack', !inside); X.classList.toggle('compact', inside && h < 540);
    geo = { w, h, phone, inside, scenes: {} };
    Object.entries(SCENES).forEach(([k, s]) => { const sw = phone ? (h * 16) / 9 : w, vx = phone ? Math.min(s.vx, 1 - w / sw) : 0;
      geo.scenes[k] = { sw, vx, vw: w / sw }; const el = sceneEls[k]; el.style.width = sw.toFixed(1) + 'px'; el.style.left = (-vx * sw).toFixed(1) + 'px'; });
    back.style.top = intro.offsetTop + 'px';
    const dcTop = $('.dc-top', X);
    if (!inside) { dcTop.append(dcEye, dcH); dcTop.style.top = intro.offsetTop + 44 + 20 + 'px'; } else copy.prepend(dcEye, dcH);
    placeHotspots(); if (phase === 'detail' || phase === 'entering') placeMarks(false);
  };
  const toPlane = (k, x) => { const g = geo.scenes[k]; return (x - g.vx) / g.vw; };

  /* --- hotspots: teal discs with a label that rises on hover or focus --- */
  const buildHotspots = () => { hsBox.replaceChildren();
    SCENES[cur].hs.forEach((hs) => { const b = d.createElement('button'); b.type = 'button'; b.className = 'hotspot'; b.dataset.id = hs.id;
      b.setAttribute('aria-label', `${hs.label}: look inside`); b.innerHTML = `<span class="hs-ring">${I(IC.plus)}</span><span class="hs-label"></span>`;
      $('.hs-label', b).append(hs.label); $('.hs-label', b).insertAdjacentHTML('beforeend', I(IC.up));
      b.addEventListener('pointerenter', () => b.classList.add('active')); b.addEventListener('pointerleave', () => b.classList.remove('active'));
      b.addEventListener('focus', () => b.classList.add('active')); b.addEventListener('blur', () => b.classList.remove('active'));
      b.addEventListener('click', () => enter(hs, b)); hsBox.appendChild(b); hs.btn = b; });
    placeHotspots(); };
  const placeHotspots = () => { if (!geo) return; SCENES[cur].hs.forEach((hs) => { if (!hs.btn) return; const px = toPlane(cur, hs.x);
    hs.btn.style.left = (px * 100).toFixed(2) + '%'; hs.btn.style.top = (hs.y * 100).toFixed(2) + '%';
    hs.btn.classList.toggle('al-r', px > 0.7); hs.btn.classList.toggle('al-l', px < 0.3); }); };
  const breathe = () => { hsBox.classList.remove('breathe'); void hsBox.offsetWidth; hsBox.classList.add('breathe'); clearTimeout(breathe.t); breathe.t = setTimeout(() => hsBox.classList.remove('breathe'), 5200); };

  /* --- detail: copy, marks and leader lines --- */
  const zoomed = (hs, p) => { const S = geo.phone ? hs.Sm : hs.S; return [hs.fx + (p.x - hs.fx) * S, hs.fy + (p.y - hs.fy) * S]; };
  let order = [];
  const renderCopy = (hs) => { dcEye.textContent = hs.eye; dcH.textContent = hs.h; dcBook.textContent = hs.book[0]; dcBook.href = 'book/?' + hs.book[1];
    /* labels ordered by how far right their part sits, so the L-shaped leader lines never cross */
    order = hs.parts.map((p, i) => ({ p, i, z: zoomed(hs, p) })).sort((a, b) => (geo.inside ? a.z[0] - b.z[0] : b.z[0] - a.z[0]));
    dcParts.replaceChildren(); marksBox.replaceChildren();
    order.forEach((o) => { const li = d.createElement('li'); li.innerHTML = '<b></b><p></p>'; $('b', li).textContent = o.p.n; $('p', li).textContent = o.p.t; dcParts.appendChild(li); o.li = li;
      const m = d.createElement('i'); m.className = 'mark'; marksBox.appendChild(m); o.m = m; }); };
  const placeMarks = (animate) => { if (!active || !geo) return; const hs = active;
    order.forEach((o) => { o.z = zoomed(hs, o.p); o.m.style.left = (toPlane(cur, o.z[0]) * 100).toFixed(2) + '%'; o.m.style.top = (o.z[1] * 100).toFixed(2) + '%'; });
    drawLeaders(animate); };
  const drawLeaders = (animate) => { svg.replaceChildren(); if (phase !== 'detail' && !animate) return;
    const xr = X.getBoundingClientRect(), pr = plane.getBoundingClientRect(), lr = dcParts.getBoundingClientRect();
    order.forEach((o, i) => { const mr = o.m.getBoundingClientRect(), br = $('b', o.li).getBoundingClientRect();
      const Dx = mr.left + mr.width / 2 - xr.left, Dy = mr.top + mr.height / 2 - xr.top; let dpath, Sx, Sy;
      if (geo.inside) { Sx = lr.right - xr.left + 12; Sy = br.top + br.height / 2 - xr.top;
        dpath = `M${Sx.toFixed(1)} ${Sy.toFixed(1)}H${Dx.toFixed(1)}V${(Dy + (Dy < Sy ? 10 : -10)).toFixed(1)}`; }
      else { const left = lr.left - xr.left; Sx = left - 4; Sy = br.top + br.height / 2 - xr.top; const gx = left - 12 - i * 7, ty = pr.bottom - xr.top + 30 - i * 8;
        dpath = `M${Sx.toFixed(1)} ${Sy.toFixed(1)}H${gx.toFixed(1)}V${ty.toFixed(1)}H${Dx.toFixed(1)}V${(Dy + 10).toFixed(1)}`; }
      const g = d.createElementNS(NS, 'g');
      g.innerHTML = `<path class="ln-s" pathLength="1" stroke-dasharray="1" d="${dpath}"/><path class="ln" pathLength="1" stroke-dasharray="1" d="${dpath}"/><circle r="2.5" cx="${Sx.toFixed(1)}" cy="${Sy.toFixed(1)}"/>`;
      svg.appendChild(g); o.g = g;
      if (animate) { const delay = 120 + i * 400;
        $$('path', g).forEach((p) => p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 640, delay: delay + 120, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'backwards' }));
        $('circle', g).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay, fill: 'backwards' });
        o.m.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: delay + 560, easing: EASE, fill: 'both' });
        o.li.animate([{ opacity: 0, transform: 'translate(0,10px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay, easing: EASE, fill: 'backwards' }); }
      else { o.m.getAnimations().forEach((a) => a.cancel()); o.m.style.opacity = 1; } }); };
  const clearDetail = () => { svg.replaceChildren(); order.forEach((o) => { o.m.getAnimations().forEach((a) => a.cancel()); o.m.style.opacity = 0; }); };

  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const say = (t) => { sr.textContent = t; };
  function enter(hs, btn) {
    if (lock || !ready || phase !== 'overview') return; lock = true; active = hs; active.btn = btn;
    const sc = sceneEls[cur], cut = $('.cut', sc);
    sc.style.setProperty('--fx', (hs.fx * 100).toFixed(2) + '%'); sc.style.setProperty('--fy', (hs.fy * 100).toFixed(2) + '%'); sc.style.setProperty('--S', geo.phone ? hs.Sm : hs.S);
    renderCopy(hs); placeMarks(false); svg.replaceChildren(); order.forEach((o) => (o.m.style.opacity = 0));
    setPhase('entering'); back.hidden = false; back.disabled = true; backT.textContent = 'Back to ' + SCENES[cur].name;
    statusT.textContent = 'Inside ' + SCENES[cur].name + ': ' + hs.label.toLowerCase(); status.classList.add('on'); say('Opening ' + hs.label);
    if (cut) loadImg($('img', cut));
    later(() => { if (cut) cut.classList.add('shown'); }, 350);
    later(() => { setPhase('detail'); X.classList.add('show-copy'); status.classList.remove('on'); back.disabled = false; dcBook.tabIndex = 0; copy.setAttribute('aria-hidden', 'false');
      placeMarks(true); back.focus({ preventScroll: true }); lock = false; say(hs.label + '. ' + hs.h + ' Press Escape to go back.'); }, 1250);
  }
  function leave() {
    if (lock || phase !== 'detail') return; lock = true; const sc = sceneEls[cur], cut = $('.cut', sc);
    setPhase('returning'); X.classList.remove('show-copy'); clearDetail(); back.disabled = true; backT.textContent = 'Returning to ' + SCENES[cur].name; dcBook.tabIndex = -1; copy.setAttribute('aria-hidden', 'true');
    statusT.textContent = 'Returning to ' + SCENES[cur].name; status.classList.add('on'); say('Closing ' + active.label);
    later(() => { if (cut) cut.classList.remove('shown'); }, 350);
    later(() => { setPhase('overview'); back.hidden = true; status.classList.remove('on'); lock = false; const b = active && active.btn; active = null;
      if (b && b.isConnected) b.focus({ preventScroll: true }); say('Overview of ' + SCENES[cur].name + '. Choose a point.'); }, 1250);
  }
  back.addEventListener('click', leave);
  d.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (!menu.hidden) return setMenu(false); if (phase === 'detail') leave(); });

  /* --- the heat / cool switch: three of the reference's four footer notes choose the framed scene --- */
  const notes = $$('button.feature-note', X);
  const setScene = (k, first) => { if (!first && (phase !== 'overview' || k === cur)) return; cur = k;
    notes.forEach((n) => n.setAttribute('aria-checked', String(n.dataset.scene === k))); hint.textContent = SCENES[k].hint;
    hsBox.replaceChildren(); const myTurn = ++setScene.n;
    loadScene(k, false).then(() => { if (myTurn !== setScene.n) return; Object.entries(sceneEls).forEach(([n, el]) => el.classList.toggle('on', n === k)); buildHotspots(); ready = true; breathe(); loadScene(k); }); };
  setScene.n = 0;
  notes.forEach((n) => n.addEventListener('click', () => setScene(n.dataset.scene)));
  notes.forEach((n) => n.addEventListener('keydown', (e) => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; e.preventDefault();
    const i = notes.indexOf(n), j = (i + (e.key === 'ArrowRight' ? 1 : -1) + notes.length) % notes.length; notes[j].focus(); setScene(notes[j].dataset.scene); }));

  /* ================= reveal groups: words arrive by themselves when reached, rewind when scrolled back above ================= */
  const groups = $$('[data-group]').map((el) => ({ el, step: parseFloat(el.dataset.step || '0.12'), items: $$('[data-ri]', el).filter((x) => x.closest('[data-group]') === el), on: false }));
  const play = (g) => { if (g.on) return; g.on = true;
    g.items.forEach((el, i) => { const delay = i * g.step * 1000; el.getAnimations().forEach((a) => a.cancel());
      el.animate([{ opacity: 0, transform: 'translate(0,16px)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay, easing: EASE, fill: 'backwards' });
      const r = $('.rule', el); if (r) r.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 700, delay: delay + 150, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'backwards' }); }); };
  const rewind = (g) => { if (!g.on) return; g.on = false; g.items.forEach((el) => { el.getAnimations().forEach((a) => a.cancel()); const r = $('.rule', el); if (r) r.getAnimations().forEach((a) => a.cancel()); }); };

  /* ================= 2. services, heating first in winter ================= */
  const SV = {
    boiler: { n: 'Boiler service & repair', t: 'Cold radiators or a boiler that keeps locking out, found and fixed.', i: 'boiler', q: 'need=repair&system=boiler' },
    furnace: { n: 'Furnace repair & installs', t: 'Gas, oil or electric. Warm air back, or a new furnace sized for your home.', i: 'flame', q: 'need=repair&system=furnace' },
    heatpump: { n: 'Heat pumps', t: 'One unit that heats in winter and cools in summer. Part of the Energize CT installer network.', i: 'fan', q: 'need=newsystem&system=heatpump' },
    tuneup: { n: 'Seasonal tune-ups', t: 'A check before the season turns, so it starts the day you need it.', i: 'clip', q: 'need=tuneup' },
    water: { n: 'Water heaters', t: 'Tank, tankless and heat-pump models, fitted and looked after.', i: 'drops', q: 'need=waterheater&system=waterheater' },
    thermo: { n: 'Thermostats', t: 'Fitted and set up with you, so the house holds its temperature.', i: 'thermo', q: 'need=repair' },
    ac: { n: 'Central AC', t: 'Repaired, or replaced before the next heat wave.', i: 'snow', q: 'need=repair&system=centralair' },
    dryer: { n: 'Dryer vent cleaning', t: 'A clear vent dries clothes faster and lowers the fire risk.', i: 'wind', q: 'need=dryervent' }
  };
  const ORDER = { heat: ['boiler', 'furnace', 'heatpump', 'tuneup', 'water', 'thermo', 'ac', 'dryer'], cool: ['ac', 'heatpump', 'tuneup', 'thermo', 'dryer', 'boiler', 'furnace', 'water'] };
  const svGrid = $('.sv-grid');
  ORDER[season].forEach((id) => { const s = SV[id], li = d.createElement('li'); li.setAttribute('data-ri', '');
    li.innerHTML = `<a href="book/?${s.q}">${I(IC[s.i])}<div><b></b><small></small></div>${I(IC.up, 'i go')}</a>`;
    $('b', li).textContent = s.n; $('small', li).textContent = s.t; $('a', li).setAttribute('aria-label', `${s.n}: book a visit`); svGrid.appendChild(li); });
  groups.find((g) => g.el === svGrid).items = $$('li', svGrid);

  /* ================= 3. their own work (true captions only) ================= */
  const WORK = [
    { f: 'bosch-boiler', n: 'Bosch wall-hung boiler', t: 'Off the floor and on the wall. The yellow Energy Guide label on its side shows how well it burns fuel.' },
    { f: 'buderus-boiler', n: 'Buderus Logano G124 boiler', t: 'A cast-iron boiler, the long-life choice for older homes on hot-water heat.' },
    { f: 'boiler-piping-expansion-tank', n: 'Boiler piping and expansion tank', t: 'Square copper runs around the tank, easy to reach at the next service.' },
    { f: 'copper-valves', n: 'Shut-off valves on copper lines', t: 'Each part can be closed off, so one repair doesn’t mean draining the whole system.' },
    { f: 'copper-piping-strut', n: 'Copper runs on strut supports', t: 'Held firm on the wall, so nothing sags or knocks.' },
    { f: 'ruud-heat-pump-water-heater', n: 'Ruud heat-pump water heater', t: 'Their water heater install: it heats water with warmth taken from the air around it.' },
    { f: 'thermostat-honeywell', n: 'Honeywell thermostat', t: 'Their thermostat install, set to heat at 74°.' }
  ];
  const wkImgs = $('.wk-imgs'), wkList = $('.wk-list'), wkCap = $('.wk-cap'); let wkOn = -1;
  WORK.forEach((w, i) => { const im = d.createElement('img'); im.alt = `Their job photo: ${w.n}`; im.decoding = 'async'; im.loading = i ? 'lazy' : 'lazy'; im.src = `../img/${w.f}.webp`; wkImgs.appendChild(im); w.im = im;
    const li = d.createElement('li'); li.innerHTML = `<button type="button" aria-pressed="false"><small>${String(i + 1).padStart(2, '0')}</small><span></span>${I(IC.plus)}</button>`;
    $('span', li).textContent = w.n; wkList.appendChild(li); w.b = $('button', li); w.b.addEventListener('click', () => showWork(i)); });
  const showWork = (i) => { if (i === wkOn) return; wkOn = i; WORK.forEach((w, k) => { w.im.classList.toggle('on', k === i); w.b.setAttribute('aria-pressed', String(k === i)); });
    $$('.wk-d', wkList).forEach((e) => e.remove()); const dd = d.createElement('span'); dd.className = 'wk-d'; dd.textContent = WORK[i].t; WORK[i].b.after(dd);
    dd.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: EASE });
    wkCap.textContent = 'Their job photo · ' + WORK[i].n; };
  showWork(0);

  /* ================= 8. FAQ ================= */
  $$('.qa button').forEach((b) => b.addEventListener('click', () => { const qa = b.closest('.qa'), on = !qa.classList.contains('open'); qa.classList.toggle('open', on); b.setAttribute('aria-expanded', String(on)); }));

  /* ================= 7. do they come to you? (variation A's town data and county map, redrawn in the plate's lines) ================= */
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
    `<path class="mp-route" pathLength="1" d=""/><circle class="mp-ring" r="10" cx="-50" cy="-50"/><text class="mp-pick" x="-99" y="-99"></text>` +
    `<circle class="mp-home" cx="${home[0].toFixed(1)}" cy="${home[1].toFixed(1)}" r="7.5"/><text class="mp-lab home" x="${(home[0] - 14).toFixed(1)}" y="${(home[1] + 24).toFixed(1)}" text-anchor="end">Wethersfield · home</text>`;
  const route = $('.mp-route', mapSvg), mring = $('.mp-ring', mapSvg), pickT = $('.mp-pick', mapSvg);
  const tin = $('#town-in'), tlist = $('#town-list'), tans = $('.town-ans'), names = Object.keys(TOWNS);
  let tSel = -1, tMatches = [];
  const showList = () => { const v = tin.value.trim().toLowerCase(); tMatches = v ? names.filter((n) => n.toLowerCase().startsWith(v)).concat(names.filter((n) => !n.toLowerCase().startsWith(v) && n.toLowerCase().includes(v))).slice(0, 6) : [];
    tSel = tMatches.length ? 0 : -1; tlist.innerHTML = tMatches.map((n, i) => `<li role="option" id="to-${i}" aria-selected="${i === tSel}">${n}</li>`).join('');
    tlist.hidden = !tMatches.length; tin.setAttribute('aria-expanded', String(!tlist.hidden)); tin.setAttribute('aria-activedescendant', tSel >= 0 ? 'to-' + tSel : ''); };
  const choose = (name) => { tlist.hidden = true; tin.setAttribute('aria-expanded', 'false'); const hit = names.find((n) => n.toLowerCase() === name.trim().toLowerCase());
    $$('.mp-dot', mapSvg).forEach((c) => c.classList.toggle('hit', c.dataset.t === hit)); route.getAnimations().forEach((a) => a.cancel()); mring.getAnimations().forEach((a) => a.cancel());
    if (!hit) { route.setAttribute('d', ''); mring.setAttribute('cx', -50); pickT.textContent = '';
      if (name.trim()) { tans.innerHTML = `<b></b> isn’t on their list. <a href="tel:8609222477">Call and ask</a>: 860-922-2477.`; $('b', tans).textContent = name.trim(); } return; }
    tin.value = hit;
    if (hit === 'Wethersfield') { route.setAttribute('d', ''); mring.setAttribute('cx', -50); pickT.textContent = ''; tans.innerHTML = 'Yes, Wethersfield is home. <a href="tel:8609222477">Call</a> or <a href="book/">book online</a>.'; return; }
    const [x, y] = PX(...TOWNS[hit]), mx = (home[0] + x) / 2, my = (home[1] + y) / 2 - Math.hypot(x - home[0], y - home[1]) * 0.18;
    route.setAttribute('d', `M${home[0].toFixed(1)} ${home[1].toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`); route.style.strokeDashoffset = 0;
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

  /* ================= the one scheduler: runs one frame per scroll burst, never at rest ================= */
  const bar = $('#bar'); let barOn = null, raf = 0;
  const run = () => { raf = 0; const vh = innerHeight;
    const on = X.getBoundingClientRect().bottom < 40;
    if (on !== barOn) { barOn = on; bar.classList.toggle('on', on); $$('a,button', bar).forEach((el) => (el.tabIndex = on ? 0 : -1)); }
    groups.forEach((g) => { const t = g.el.getBoundingClientRect().top; if (t < vh * 0.86) play(g); else if (t > vh) rewind(g); }); };
  const kick = () => { if (!raf) raf = requestAnimationFrame(run); };
  addEventListener('scroll', kick, { passive: true });
  let rz = 0; const relayout = () => { layout(); kick(); };
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(relayout, 60); });
  layout(); setScene(cur, true); kick();
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(relayout);
  addEventListener('load', () => { relayout(); setTimeout(() => Object.keys(SCENES).forEach((k) => loadScene(k)), 600); });

  /* test hook (not shown to visitors) */
  window.__show = () => ({ phase, scene: cur, ready, inside: geo && geo.inside, sw: geo && geo.w, sh: geo && geo.h, marks: order.length, lines: svg.childElementCount });
})();
