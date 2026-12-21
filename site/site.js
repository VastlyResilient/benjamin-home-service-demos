/* Benjamin Home Service: shared site runtime (every page loads media/media.js, then this file).
   What it gives a page (see SYSTEM.md):
   - header (round 5: the Reel's glass pills), menu overlay, footer and the phone Call / Book bar, written into <div data-bhs="header|footer">;
   - the 3-field form (<div data-bhs="form">): checks, a thank-you by name, and the hand-off to /book (nothing is sent);
   - Flow icons (<i class="ico" data-ico="boiler">) and optional pictures (<img data-opt="review-tankless" data-src="…">):
     shown only when tools/make_media.py has made them, otherwise a clean empty slot;
   - timed reveals ([data-group] > [data-ri]), count-ups, the accordion, the scroll-spy;
   - BHS.Film (canvas frame films) and BHS.stage (pinned stages driven through the pace limiter).
   Motion rules (hard): native scroll + pace limiter; timed reveals, exits fade with the scroll; everything runs with Reduce
   Motion on; 2D transforms only inside sticky stages; no infinite animation; nothing draws at rest. */
(() => {
  'use strict';
  const d = document, H = d.documentElement, $ = (s, r = d) => r.querySelector(s), $$ = (s, r = d) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, seg = (s, a, b) => clamp((s - a) / (b - a));
  const ROOT = H.dataset.root || './', MEDIA = window.BHS_MEDIA || { icons: [], have: [] };
  const PHONE = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
  const EASE = 'cubic-bezier(.2,.7,.2,1)', SOFT = 'cubic-bezier(.12,.23,.17,.99)';
  const TEL = '8609222477', TELTXT = '860-922-2477';
  const SERVICES = [['boilers', 'Boilers', 'boiler'], ['furnaces', 'Furnaces', 'flame'], ['heat-pumps', 'Heat pumps', 'heatpump'], ['central-air', 'Central air', 'snowflake'], ['water-heaters', 'Water heaters', 'waterheater'], ['tune-ups', 'Tune-ups', 'gauge']];
  const TOWNS = ['Avon', 'Berlin', 'Bloomfield', 'Bristol', 'Broad Brook', 'Burlington', 'Canton', 'Canton Center', 'Collinsville', 'East Berlin', 'East Glastonbury', 'East Granby', 'East Hartford', 'East Hartland', 'East Windsor', 'Enfield', 'Farmington', 'Glastonbury', 'Granby', 'Hartford', 'Manchester', 'Marion', 'Marlborough', 'Milldale', 'New Britain', 'Newington', 'North Canton', 'North Granby', 'Plainville', 'Plantsville', 'Poquonock', 'Rocky Hill', 'Simsbury', 'South Glastonbury', 'South Windsor', 'Southington', 'Suffield', 'Tariffville', 'Unionville', 'Weatogue', 'West Granby', 'West Hartford', 'West Hartland', 'West Simsbury', 'West Suffield', 'Wethersfield', 'Windsor', 'Windsor Locks'];
  const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* what /book should open with for each choice of the form's "Service needed" */
  const BOOKQ = { boilers: 'need=repair&system=boiler', furnaces: 'need=repair&system=furnace', 'heat-pumps': 'system=heatpump', 'central-air': 'system=centralair', 'water-heaters': 'need=waterheater&system=waterheater', 'tune-ups': 'need=tuneup', 'not-sure': 'system=notsure' };

  /* ---------- icons and optional pictures: only what make_media.py has made ---------- */
  const icon = (id, cls = '') => `<i class="ico ${cls}" data-ico="${id}" aria-hidden="true"></i>`;
  const hydrate = (root = d) => {
    $$('.ico[data-ico]', root).forEach((el) => { if (el.dataset.done) return; el.dataset.done = '1'; el.setAttribute('aria-hidden', 'true');
      if (MEDIA.icons && MEDIA.icons.includes(el.dataset.ico)) { const im = new Image(); im.width = 112; im.height = 112; im.alt = ''; im.decoding = 'async'; im.src = `${ROOT}media/icons/${el.dataset.ico}.webp`; el.appendChild(im); }
      else el.classList.add('empty'); });
    $$('img[data-opt]', root).forEach((im) => { if (im.dataset.done) return; im.dataset.done = '1'; const box = im.closest('[data-opt-box]');
      if (MEDIA.have && MEDIA.have.includes(im.dataset.opt)) { im.src = im.dataset.src; if (box) box.classList.add('has-img'); } else { if (box) box.classList.add('no-img'); im.remove(); } });
  };

  /* ---------- header, menu, footer, phone bar ---------- */
  const NAV = [['Services', '', SERVICES.map(([s, n]) => [n, `services/${s}/`])], ['Service Areas', 'areas/'], ['Specials & Financing', 'specials-financing/'], ['Reviews / About', 'reviews-about/']];
  const logo = (white, small) => `<img src="${ROOT}media/logo-${white ? (small ? 'white-s' : 'white') : 'color'}.png" alt="Benjamin Home Service LLC, heating and air conditioning" width="${small ? 286 : 572}" height="${small ? 104 : 208}">`;
  const PHONE_SVG = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>';
  /* Round 5: the Reel's glass pills. Logo pill; nav pill (live dot, then the round 4 labels in their order); menu button;
     phone pill and Book Now once the first screen's own pair has gone (data-act-after). */
  const buildChrome = () => {
    const hm = $('[data-bhs="header"]');
    if (hm) {
      const tone = hm.dataset.tone || 'light';
      hm.outerHTML = `<header class="hdr" id="hdr" data-top="${tone}" data-tone="${tone}">
  <a class="pill hdr-logo" href="${ROOT}" aria-label="Benjamin Home Service, home">${logo(true, true)}</a>
  <div class="hdr-r">
    <nav class="pill hdr-nav" aria-label="Main"><span class="live" data-live><span data-live-txt>Open 6:00 a.m. to 9:30 p.m.</span></span>${NAV.map(([n, h, sub]) => sub
    ? `<div class="has-sub"><button type="button" aria-haspopup="true" aria-expanded="false">${n}</button><div class="sub">${sub.map(([sn, sh]) => `<a href="${ROOT}${sh}">${sn}</a>`).join('')}</div></div>`
    : `<a href="${ROOT}${h}">${n.replace('&', '&amp;')}</a>`).join('')}</nav>
    <button class="pill menu-b" type="button" aria-expanded="false" aria-controls="menu" aria-label="Open menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 9H21.75V10.5H7.5V9Z"/><path d="M2.25 13.5H21.75V15H2.25V13.5Z"/></svg></button>
    <div class="hdr-act" aria-hidden="true"><a class="pill hdr-tel" href="tel:${TEL}" tabindex="-1" aria-label="Call ${TELTXT}">${PHONE_SVG}<span>${TELTXT}</span></a><a class="btn btn-solid btn-s" href="${ROOT}book/" tabindex="-1">Book Now</a></div>
  </div>
</header>
<div class="menu" id="menu" role="dialog" aria-modal="true" aria-label="Menu" hidden>
  <img class="menu-bg" src="${ROOT}media/navy.webp" alt="" width="1600" height="1000" loading="lazy" decoding="async">
  <div class="menu-in">
    <div class="menu-top">${logo(true, true)}<button class="pill menu-x" type="button">Close</button></div>
    <nav aria-label="Menu"><ul class="menu-list">
      <li><span class="menu-h">Services</span><div class="menu-sub">${SERVICES.map(([s, n]) => `<a href="${ROOT}services/${s}/">${n}</a>`).join('')}</div></li>
      <li><a class="menu-h" href="${ROOT}areas/"><span class="n">02</span>Service Areas</a></li>
      <li><a class="menu-h" href="${ROOT}specials-financing/"><span class="n">03</span>Specials &amp; Financing</a></li>
      <li><a class="menu-h" href="${ROOT}reviews-about/"><span class="n">04</span>Reviews / About</a></li>
      <li><a class="menu-h" href="${ROOT}contact/"><span class="n">05</span>Contact</a></li>
    </ul></nav>
    <div class="menu-foot"><a class="btn btn-solid" href="${ROOT}book/">Book Now</a><a class="btn btn-line" href="tel:${TEL}">${PHONE_SVG}Call ${TELTXT}</a><p class="live" data-live><span data-live-txt>Open 6:00 a.m. to 9:30 p.m.</span></p></div>
  </div>
</div>`;
    }
    const fm = $('[data-bhs="footer"]');
    if (fm) fm.outerHTML = `<footer class="ft" data-tone="dark" data-hide-bar>
  <img class="ft-bg" src="${ROOT}media/footer.webp" alt="" width="2000" height="1125" loading="lazy" decoding="async">
  <div class="wrap">
    <p class="tag">Heating &amp; cooling · Wethersfield, CT</p>
    <p class="ft-name">Benjamin Home Service</p>
    <div class="ft-cta"><a class="btn btn-line ft-tel" href="tel:${TEL}">${PHONE_SVG}Call ${TELTXT}</a><a class="btn btn-solid" href="${ROOT}book/">Book Now</a><p class="live" data-live><span data-live-txt></span></p></div>
    <div class="ft-grid">
      <div class="ft-id"><a class="ft-logo" href="${ROOT}" aria-label="Benjamin Home Service, home">${logo(true)}</a>
        <p><b>Benjamin Home Service LLC</b></p><p>Wethersfield, CT 06109</p><p>Calls answered 6:00 a.m. to 9:30 p.m.</p>
        <p><a href="mailto:benjaminhomeservice@gmail.com">benjaminhomeservice@gmail.com</a></p></div>
      <nav aria-label="Services"><p class="tag">Services</p>${SERVICES.map(([s, n]) => `<a href="${ROOT}services/${s}/">${n}</a>`).join('')}<a href="${ROOT}services/tune-ups/#thermostats">Thermostats</a><a href="${ROOT}services/tune-ups/#dryer-vents">Dryer vent cleaning</a></nav>
      <nav aria-label="Service areas"><p class="tag">Service areas</p><a href="${ROOT}areas/">All of Hartford County</a>${['Wethersfield', 'Hartford', 'West Hartford', 'Newington', 'Rocky Hill', 'Glastonbury', 'Farmington'].map((t) => `<a href="${ROOT}areas/${slug(t)}/">${t}</a>`).join('')}<a href="${ROOT}areas/">All 48 towns</a></nav>
      <nav aria-label="Company"><p class="tag">Company</p><a href="${ROOT}specials-financing/">Specials &amp; Financing</a><a href="${ROOT}reviews-about/">Reviews / About</a><a href="${ROOT}contact/">Contact</a><a href="${ROOT}book/">Book online</a></nav>
    </div>
    <div class="ft-base"><p>CT heating and cooling contractor HTG.0406315-S1 · Home improvement contractor HIC.0665167</p><p>© 2026 Benjamin Home Service LLC. Preview site: forms and booking send nothing yet.</p></div>
  </div>
</footer>`;
    if (!$('.bar') && !d.body.hasAttribute('data-no-bar')) { const b = d.createElement('div'); b.className = 'bar'; b.setAttribute('aria-hidden', 'true');
      b.innerHTML = `<a class="bar-call" href="tel:${TEL}" tabindex="-1">${PHONE_SVG}<span>Call</span></a><a class="bar-book" href="${ROOT}book/" tabindex="-1"><span>Book</span></a>`; d.body.appendChild(b); }
  };

  /* ---------- menu (its own top row with Close; it sits above every layer) ---------- */
  let setMenu = () => {};
  const wireMenu = () => { const menu = $('#menu'), mb = $('.menu-b'); if (!menu || !mb) return; const mx = $('.menu-x', menu);
    const set = (on) => { if (menu.hidden === !on) return; menu.hidden = !on; mb.setAttribute('aria-expanded', String(on)); H.classList.toggle('menu-open', on);
      if (on) { $$('.menu-list > li, .menu-foot', menu).forEach((el, i) => el.animate([{ opacity: 0, transform: 'translate(0,14px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: 60 + i * 60, easing: EASE, fill: 'backwards' })); mx.focus({ preventScroll: true }); }
      else mb.focus({ preventScroll: true }); };
    setMenu = set;
    mb.addEventListener('click', () => set(menu.hidden)); mx.addEventListener('click', () => set(false));
    $$('.has-sub').forEach((hs) => { const bt = $('button', hs), sw = (on) => { hs.classList.toggle('open', on); bt.setAttribute('aria-expanded', String(on)); };
      bt.addEventListener('click', () => sw(!hs.classList.contains('open'))); hs.addEventListener('mouseleave', () => sw(false)); hs.addEventListener('focusout', (e) => { if (!hs.contains(e.relatedTarget)) sw(false); }); });
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) { menu.hidden = true; mb.setAttribute('aria-expanded', 'false'); H.classList.remove('menu-open'); } });
    d.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) set(false); }); };

  /* ---------- live open line (America/New_York; 6:00 am to 9:30 pm; days are not published, so "today") ---------- */
  const live = () => { let t;
    try { const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
      t = (+p.find((x) => x.type === 'hour').value % 24) * 60 + +p.find((x) => x.type === 'minute').value; } catch (e) { return; }
    const open = t >= 360 && t < 1290, txt = open ? 'Open now, until 9:30 p.m.' : t < 360 ? 'Opens today at 6:00 a.m.' : 'Closed now. Opens at 6:00 a.m.';
    $$('[data-live]').forEach((el) => { el.classList.toggle('closed', !open); const s = $('[data-live-txt]', el); if (s && s.textContent !== txt) s.textContent = txt; }); };

  /* ---------- the 3-field form (a demo: nothing is sent). Hands name, phone and need to /book through sessionStorage,
     never through the address bar. ---------- */
  const buildForms = () => $$('[data-bhs="form"]').forEach((m, k) => { if (m.dataset.done) return; m.dataset.done = '1';
    const id = m.dataset.id || 'f' + k, pre = m.dataset.need || '', cta = m.dataset.cta || 'Request my visit';
    m.classList.add('lead');
    m.innerHTML = `<form class="lead-f" novalidate aria-label="Request a visit">
  <div class="lead-row">
    <label for="${id}-n"><span>Name</span><input id="${id}-n" name="name" autocomplete="name" required></label>
    <label for="${id}-p"><span>Phone</span><input id="${id}-p" name="phone" type="tel" inputmode="tel" autocomplete="tel" required></label>
  </div>
  <label for="${id}-s"><span>Service needed</span><select id="${id}-s" name="need" required><option value="">Choose one</option>${SERVICES.map(([s, n]) => `<option value="${s}"${s === pre ? ' selected' : ''}>${n}</option>`).join('')}<option value="not-sure">Not sure</option></select></label>
  <p class="lead-err" role="alert" hidden></p>
  <div class="lead-act"><button class="btn btn-solid" type="submit">${esc(cta)}</button>${m.dataset.call != null ? `<a class="btn btn-line" href="tel:${TEL}">Call ${TELTXT}</a>` : ''}</div>
  <p class="lead-note">Preview site: this form sends nothing yet.</p>
</form>
<div class="lead-done" hidden tabindex="-1">
  <p class="lead-thanks"></p>
  <p class="lead-next"></p>
  <div class="lead-act"><a class="btn btn-solid lead-book" href="${ROOT}book/">Pick a time now</a><button class="btn btn-text lead-edit" type="button">Change my details</button></div>
</div>`;
    const f = $('form', m), done = $('.lead-done', m), err = $('.lead-err', m), ph = f.elements.phone;
    ph.addEventListener('input', () => { const n = ph.value.replace(/\D/g, '').replace(/^1/, '').slice(0, 10); ph.value = n.length > 6 ? `(${n.slice(0, 3)}) ${n.slice(3, 6)}-${n.slice(6)}` : n.length > 3 ? `(${n.slice(0, 3)}) ${n.slice(3)}` : n; });
    f.addEventListener('input', () => { err.hidden = true; $$('.bad', f).forEach((x) => x.classList.remove('bad')); });
    f.addEventListener('submit', (e) => { e.preventDefault();
      const name = f.elements.name.value.trim(), phone = ph.value.trim(), need = f.elements.need.value;
      const fail = (el, msg) => { err.textContent = msg; err.hidden = false; el.classList.add('bad'); el.focus(); };
      if (!name) return fail(f.elements.name, 'Please add your name, so we know who to ask for.');
      if (phone.replace(/\D/g, '').length < 10) return fail(ph, 'Please add a 10-digit phone number we can reach you on.');
      if (!need) return fail(f.elements.need, 'Please choose what you need. “Not sure” is a fine answer.');
      try { sessionStorage.setItem('bhs.lead', JSON.stringify({ name, phone, need })); } catch (x) { /* private mode: /book simply starts empty */ }
      const first = name.split(/\s+/)[0], svc = (SERVICES.find((s) => s[0] === need) || [0, 'your heating or cooling'])[1].toLowerCase();
      $('.lead-thanks', m).textContent = `Thank you, ${first}.`;
      $('.lead-next', m).textContent = `This preview sends nothing. On the live site, Benjamin gets your note about ${svc} and calls ${phone} to agree a time. You can also choose a time yourself.`;
      $('.lead-book', m).href = `${ROOT}book/?${BOOKQ[need] || ''}`;
      f.hidden = true; done.hidden = false; m.classList.add('sent'); done.focus({ preventScroll: true });
      done.animate([{ opacity: 0, transform: 'translate(0,10px)' }, { opacity: 1, transform: 'none' }], { duration: 480, easing: EASE }); });
    $('.lead-edit', m).addEventListener('click', () => { done.hidden = true; f.hidden = false; m.classList.remove('sent'); f.elements.name.focus(); });
  });

  /* ---------- PACE: the pace limiter for pinned stages (owner-picked values: about 1.2 screens a second, soft settle) ---------- */
  const PACE = (() => { const V = 1.2, A = 4, D = 4.5, T = 0.8, TS = 0.028;
    return { on: !/[?&]pace=0\b/.test(location.search),
      jump(m, p) { m.pp = m.s1 = m.s2 = p; m.pv = 0; return p; },
      step(m, p, dt, sp) { if (m.pp == null || m.s2 === undefined) return this.jump(m, p);
        const dd = (p - m.pp) * sp, ad = Math.abs(dd), dir = dd < 0 ? -1 : 1;
        if (ad < 0.0004) { m.pp = p; m.pv = 0; }
        else { let v = (m.pv || 0) * dir; const top = Math.max(V, ad / T), vt = Math.min(top, Math.sqrt(2 * D * ad));
          v = v < 0 ? v + 2 * D * dt : v + A * dt * (top / V); if (v > vt) v = vt; const st = v * dt;
          if (st >= ad) { m.pp = p; m.pv = 0; } else { m.pv = v * dir; m.pp += (dir * st) / sp; } }
        const k = 1 - Math.exp(-dt / TS); m.s1 += (m.pp - m.s1) * k; m.s2 += (m.s1 - m.s2) * k;
        if (m.pp === p && Math.abs(m.s2 - p) * sp < 0.0005) { m.s1 = m.s2 = p; return p; }
        return m.s2; } }; })();

  /* ---------- timed reveal groups: reaching the group starts a clock; scrolling back above it rewinds so it replays.
     data-ri kinds: ''  fade up (and its .rule, if it has one, draws) · 'emerge' the Reel's mark and title · 'img' the picture settles (scale 1.05 -> 1) · 'pop' icons
     data-count="5.0" on any element inside counts up over 1.6 s when its group plays (resets when it rewinds). ---------- */
  const groups = [];
  const mkGroup = (el, o = {}) => { if (!el || el.__g) return el && el.__g; const g = Object.assign({ el, items: $$('[data-ri]', el).filter((x) => x.closest('[data-group]') === el), step: +(el.dataset.step || 0.09), on: false, auto: el.dataset.group !== 'manual', at: +(el.dataset.at || 0.86) }, o); el.__g = g; groups.push(g); return g; };
  const A = (el, kf, o) => el.animate(kf, Object.assign({ fill: 'backwards' }, o));
  const countUp = (el, delay) => { const end = parseFloat(el.dataset.count), dec = (el.dataset.count.split('.')[1] || '').length, t0 = performance.now() + delay; el.textContent = (0).toFixed(dec);
    const tick = (ts) => { if (el.__cg !== t0) return; const k = clamp((ts - t0) / 1600), e = 1 - Math.pow(1 - k, 3); const v = (end * e).toFixed(dec); if (el.textContent !== v) el.textContent = v; if (k < 1) requestAnimationFrame(tick); }; el.__cg = t0; requestAnimationFrame(tick); };
  const play = (g, base = 0) => { if (!g || g.on) return; g.on = true; g.el.classList.add('in');
    g.items.forEach((el, i) => { el.getAnimations().forEach((a) => a.cancel()); const k = el.dataset.ri, delay = base + (el.dataset.d != null ? +el.dataset.d : i * g.step) * 1000, rule = $('.rule', el);
      if (k === 'emerge') { A(el, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'none' }], { duration: 900, delay, easing: 'cubic-bezier(.34,1.34,.64,1)' });   /* the Reel's mark and title: scale .4 -> 1 with a slight overshoot, blur 12 -> 0 */
        A(el, [{ filter: 'blur(12px)' }, { filter: 'blur(0px)' }], { duration: 900, delay, easing: 'cubic-bezier(.33,1,.68,1)' }); }
      else if (k === 'img') { A(el, [{ opacity: 0, transform: 'scale(1.05)' }, { opacity: 1, transform: 'none' }], { duration: 900, delay, easing: SOFT }); }
      else if (k === 'pop') { A(el, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 620, delay, easing: 'cubic-bezier(.34,1.3,.64,1)' }); }
      else { A(el, [{ opacity: 0, transform: 'translate(0,16px)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay, easing: EASE });
        if (rule) { rule.getAnimations().forEach((a) => a.cancel()); A(rule, [{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 720, delay: delay + 200, easing: 'cubic-bezier(.6,0,.2,1)' }); } }
      $$('[data-count]', el).concat(el.matches('[data-count]') ? [el] : []).forEach((c) => countUp(c, delay)); });
    if (g.onplay) g.onplay(g); };
  const rewind = (g) => { if (!g || !g.on) return; g.on = false; g.el.classList.remove('in');
    g.items.forEach((el) => { el.getAnimations().forEach((a) => a.cancel()); const r = $('.rule', el); if (r) r.getAnimations().forEach((a) => a.cancel()); $$('[data-count]', el).forEach((c) => { c.__cg = 0; }); }); if (g.onrewind) g.onrewind(g); };
  const gate = (g, on, off) => { if (on) play(g); else if (off) rewind(g); };

  /* exits fade with the scroll (never vanish abruptly) */
  const exitCache = new WeakMap();
  const setExit = (el, e, dx = 0, dy = 0) => { if (!el) return; const key = Math.round(e * 400); if (exitCache.get(el) === key) return; exitCache.set(el, key);
    el.style.opacity = e > 0 ? (1 - e).toFixed(3) : ''; el.style.transform = e > 0 ? `translate(${(dx * e).toFixed(1)}px,${(dy * e).toFixed(1)}px)` : '';
    el.style.visibility = e >= 0.999 ? 'hidden' : ''; el.style.pointerEvents = e > 0.5 ? 'none' : ''; };

  /* ================= Film: canvas frame sequence (never <video>) =================
     Coarse-to-fine loading, nearest to the playhead first, drawn only when the frame changes, the two nearest frames
     blended. Decoded pictures are kept only near the playhead; on phones frames are also fetched only near it, and a
     film far from the screen lets go of everything (iPhone memory).
     BHS.Film(canvas, { base: 'film/', d: 'home-d/', m: 'home-m/', n: 72 })  ->  { set(0..1), wake(), sleep(), resize() } */
  const films = [];
  function Film(can, o) {
    const ctx = can.getContext('2d', { alpha: false }), pad = (i) => String(i).padStart(3, '0');
    const f0 = o.f0 || 0, N = (o.f1 != null ? o.f1 : o.n - 1) - f0 + 1;
    const BEHIND = PHONE ? 2 : 4, AHEAD = PHONE ? 6 : 8, WIN = PHONE ? 22 : 1e9, CONC = PHONE ? 4 : 6;
    let portrait = false, dir = '', blobs = new Map(), bmp = new Map(), busy = new Set(), inflight = new Set(), target = 0, lastDir = 1, shown = -1, raf = 0, gen = 0, awake = false, sized = false;
    const api = { frame: -1, n: N, loaded: 0, draws: 0, worst: 0, awake: false, misses: 0, blank: 0 };
    const keep = (i) => i === 0 || i === N - 1;
    const size = () => { if (!awake) return; const w0 = can.clientWidth, h0 = can.clientHeight; if (!w0 || !h0) return;
      const cap = (PHONE ? 1600 : 2200) / Math.max(w0, h0), dpr = Math.min(window.devicePixelRatio || 1, 2, cap), w = Math.round(w0 * dpr), h = Math.round(h0 * dpr);
      if (w !== can.width || h !== can.height) { can.width = w; can.height = h; shown = -1; } sized = true;
      const p = h0 > w0 * 1.02; if (p !== portrait || !dir) { portrait = p; start(); } req(); };
    const decode = (i) => { if (bmp.has(i) || busy.has(i) || !blobs.has(i)) return; busy.add(i); const g = gen;
      const done = (b) => { busy.delete(i); if (g !== gen || !awake) { if (b && b.close) b.close(); return; } bmp.set(i, b); req(); };
      if (window.createImageBitmap) createImageBitmap(blobs.get(i)).then(done, () => busy.delete(i));
      else { const im = new Image(), u = URL.createObjectURL(blobs.get(i)); im.onload = () => { URL.revokeObjectURL(u); done(im); }; im.onerror = () => busy.delete(i); im.src = u; } };
    const near = (f) => { if (bmp.has(f)) return f; for (let k = 1; k < N; k++) { if (bmp.has(f - k)) return f - k; if (bmp.has(f + k)) return f + k; } return -1; };
    const draw = (im) => { const iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight, s = Math.max(can.width / iw, can.height / ih), w = iw * s, h = ih * s;
      ctx.drawImage(im, (can.width - w) / 2, (can.height - h) / 2, w, h); };
    const want = () => { const a = Math.round(target); let best = -1, bs = 1e9;
      for (let i = 0; i < N; i++) { if (blobs.has(i) || inflight.has(i)) continue; const dd = Math.abs(i - a); if (dd > WIN && !keep(i)) continue;
        const coarse = i % 8 === 0 ? 0 : i % 4 === 0 ? 1 : i % 2 === 0 ? 2 : 3, sc = (PHONE ? dd + coarse * 6 : coarse * 1000 + dd) - (keep(i) ? 500 : 0) + ((i - a) * lastDir < 0 ? 3 : 0);
        if (sc < bs) { bs = sc; best = i; } } return best; };
    const pump = () => { if (!awake || !dir) return; while (inflight.size < CONC) { const i = want(); if (i < 0) return; inflight.add(i); const g = gen;
      fetch(dir + pad(f0 + i) + '.webp').then((r) => (r.ok ? r.blob() : null)).then((b) => { inflight.delete(i); if (g !== gen || !awake) return;
        if (b) { blobs.set(i, b); api.loaded = blobs.size; if (i >= Math.floor(target) - BEHIND - 1 && i <= Math.floor(target) + AHEAD + 1) decode(i); else if (keep(i) && Math.abs(i - target) < 3) decode(i); else if (bmp.size === 0) decode(i); } pump(); }, () => { inflight.delete(i); }); } };
    const trim = () => { const a = Math.floor(target);
      for (const [k, b] of bmp) if ((k < a - BEHIND - 2 || k > a + AHEAD + 2) && k !== api.frame) { if (b.close) b.close(); bmp.delete(k); }   /* the frame on screen is always kept */
      if (PHONE) for (const k of [...blobs.keys()]) if (Math.abs(k - a) > WIN + 10 && !keep(k)) blobs.delete(k); api.loaded = blobs.size; };
    const paint = () => { raf = 0; if (!awake || !sized) return; const t0 = performance.now(), f = target, a = Math.floor(f), q = Math.round((f - a) * 8) / 8;
      for (let k = a - BEHIND; k <= a + AHEAD; k++) if (k >= 0 && k < N) decode(k);
      if (bmp.size > BEHIND + AHEAD + 5) trim();
      const ka = near(a); if (ka < 0) { api.blank++; return; } if (ka !== a) api.misses++;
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
    if (window.ResizeObserver) new ResizeObserver(size).observe(can); else addEventListener('resize', size);
    films.push(api); return api;
  }

  /* a window that grows to the full stage, as a 2D transform plus a clip-path (nothing is laid out again while scrolling).
     t = 1: the slot rectangle; t = 0: the full stage. Cover-fit is kept by scaling to cover the rectangle. */
  const rectCache = new WeakMap();
  const geo = (stage, slot) => ({ W: stage.clientWidth, H: stage.clientHeight, s: { x: slot.offsetLeft, y: slot.offsetTop, w: slot.offsetWidth, h: slot.offsetHeight } });
  const setRect = (el, G, t, r0 = 0, r1 = 16) => { const key = Math.round(t * 2000) + '/' + G.W + 'x' + G.H + '/' + G.s.x + ',' + G.s.y; if (rectCache.get(el) === key) return; rectCache.set(el, key);
    const x = lerp(0, G.s.x, t), y = lerp(0, G.s.y, t), w = lerp(G.W, G.s.w, t), h = lerp(G.H, G.s.h, t), r = lerp(r0, r1, t);
    const sc = Math.max(w / G.W, h / G.H), tx = x + w / 2 - (G.W * sc) / 2, ty = y + h / 2 - (G.H * sc) / 2, ix = Math.max(0, (G.W - w / sc) / 2), iy = Math.max(0, (G.H - h / sc) / 2);
    el.style.transform = t > 0 ? `translate(${tx.toFixed(2)}px,${ty.toFixed(2)}px) scale(${sc.toFixed(5)})` : '';
    el.style.clipPath = t > 0 ? `inset(${iy.toFixed(2)}px ${ix.toFixed(2)}px round ${(r / sc).toFixed(2)}px)` : ''; };

  /* ================= stages and the one scheduler (requestAnimationFrame only while something moves) =================
     BHS.stage({ sec, pin, films: [film], update(p, screens) }): p is the paced progress 0..1 through the pinned stage. */
  const stages = [];
  const stage = (s) => { s.p = -1; stages.push(s); kick(); return s; };
  const spies = [];
  /* BHS.spy(items, onChange, line = 0.5): the item crossing a line of the screen becomes active (native scroll, no pin) */
  const spy = (items, on, line = 0.5) => { const s = { items, on, line, i: -1 }; spies.push(s); kick(); return s; };
  let raf = 0, lastTs = 0, hdr = null, bar = null, actAt = 0, isAct = null, barHide = false;
  const kick = () => { if (!raf) raf = requestAnimationFrame(run); };
  /* the pills take the tone of whatever is under them: the [data-tone] block crossing the header line, else the page's own top tone */
  let toneEls = null, isTone = '', isHon = null;
  const chrome = () => { if (!hdr) return; const y = scrollY, vh = innerHeight;
    if (!toneEls) toneEls = $$('[data-tone]').filter((el) => !el.closest('.hdr, .menu'));
    let tone = hdr.dataset.top || 'dark'; for (const el of toneEls) { const r = el.getBoundingClientRect(); if (r.top <= 36 && r.bottom > 36) { tone = el.dataset.tone; break; } }
    const act = y >= actAt * vh;
    if (tone !== isTone) { isTone = tone; hdr.dataset.tone = tone; }
    isAct = act; const hon = act && !barHide;   /* like the phone bar, the header's Call and Book step aside wherever the page shows its own (data-hide-bar): one of each per screen */
    if (hon !== isHon) { isHon = hon; hdr.classList.toggle('act', hon); const ha = $('.hdr-act', hdr); ha.setAttribute('aria-hidden', String(!hon)); $$('a', ha).forEach((a) => (hon ? a.removeAttribute('tabindex') : a.setAttribute('tabindex', '-1'))); }
    if (bar) { const on = act && !barHide; if (bar.__on !== on) { bar.__on = on; bar.classList.toggle('on', on); bar.setAttribute('aria-hidden', String(!on)); $$('a', bar).forEach((a) => (on ? a.removeAttribute('tabindex') : a.setAttribute('tabindex', '-1'))); } } };
  function run(ts) { raf = 0; const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 1 / 60; let busy = false; const vh = innerHeight;
    const reads = stages.map((s) => { const r = s.sec.getBoundingClientRect(), len = Math.max(1, s.sec.offsetHeight - s.pin.offsetHeight);
      return { raw: clamp(-r.top / len), on: r.bottom > 0 && r.top < vh, sp: len / vh, near: r.top < vh * 1.6 && r.bottom > -vh * 0.6, far: r.top > vh * 2.6 || r.bottom < -vh * 1.6 }; });
    const greads = groups.map((g) => (g.auto ? g.el.getBoundingClientRect().top : 0));
    const sreads = spies.map((s) => s.items.map((el) => { const r = el.getBoundingClientRect(); return [r.top, r.bottom]; }));
    stages.forEach((s, i) => { const R = reads[i]; let p = R.raw;
      /* paced while you scroll; a jump of more than 0.6 screens in one frame is a link or a script, not a hand, so it lands at once */
      if (R.on && PACE.on && s.init && Math.abs(R.raw - s.pp) * R.sp < 0.6) { p = PACE.step(s, R.raw, dt, R.sp); if (p !== R.raw) busy = true; } else { PACE.jump(s, R.raw); s.init = true; }
      if (s.films) s.films.forEach((f) => { if (!f) return; if (R.near) f.wake(); else if (R.far) f.sleep(); });
      if (p !== s.p) { s.p = p; s.update(p, R.sp); } });
    groups.forEach((g, i) => { if (!g.auto) return; const t = greads[i]; if (t < vh * g.at) play(g); else if (t > vh) rewind(g); });
    spies.forEach((s, k) => { const y = vh * s.line; let best = -1, bd = 1e9; sreads[k].forEach(([t, b], i) => { const dd = y < t ? t - y : y > b ? y - b : 0; if (dd < bd) { bd = dd; best = i; } }); if (best !== s.i) { s.i = best; s.on(best); } });
    chrome();
    lastTs = busy ? ts : 0; if (busy) raf = requestAnimationFrame(run); }
  const relayout = () => { stages.forEach((s) => { s.p = -1; if (s.layout) s.layout(); }); films.forEach((f) => f.resize()); isAct = isHon = null; isTone = ''; toneEls = null; kick(); };

  /* ---------- boot ---------- */
  buildChrome(); hydrate(); buildForms(); wireMenu();
  hdr = $('#hdr'); bar = $('.bar'); actAt = +(d.body.dataset.actAfter || 0);
  live(); setInterval(live, 300000); d.addEventListener('visibilitychange', () => { if (!d.hidden) live(); });
  $$('[data-group]').forEach((el) => mkGroup(el));
  $$('.qa > button').forEach((b) => b.addEventListener('click', () => { const qa = b.parentElement, on = !qa.classList.contains('open'); qa.classList.toggle('open', on); b.setAttribute('aria-expanded', String(on));
    const a = $('.qa-a', qa); if (on) a.animate([{ opacity: 0, transform: 'translate(0,-6px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: EASE }); }));
  /* the phone bar steps aside wherever the page shows its own Call or form */
  if (bar && window.IntersectionObserver) { const seen = new Set(); const io = new IntersectionObserver((es) => { es.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target))); barHide = seen.size > 0; kick(); }, { rootMargin: '-12% 0px -12% 0px' }); $$('[data-hide-bar]').forEach((el) => io.observe(el)); }
  addEventListener('scroll', kick, { passive: true }); addEventListener('resize', relayout); addEventListener('load', relayout);
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(relayout);
  kick();

  window.BHS = { $, $$, clamp, lerp, seg, ROOT, MEDIA, PHONE, EASE, SOFT, SERVICES, TOWNS, slug, icon, hydrate, buildForms, mkGroup, play, rewind, gate, setExit, Film, geo, setRect, stage, spy, kick, relayout, PACE, menu: (on) => setMenu(on), setAct: (n) => { actAt = n; isAct = isHon = null; kick(); },
    probe: () => ({ films: films.map((f) => ({ frame: f.frame, target: f.target, loaded: f.loaded, awake: f.awake, draws: f.draws, worst: +f.worst.toFixed(1), misses: f.misses, blank: f.blank })), stages: stages.map((s) => +(+s.p).toFixed(3)), groups: groups.map((g) => g.on), act: isAct, bar: bar && bar.__on }) };
})();
