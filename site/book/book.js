/* Benjamin Home Service: own booking flow (demo). Same steps, checks and truth rules as mockups/reel/book/book.js (itself from the
   skill's assets/booking/book.js). Changes for the site:
   1. the choice icons are the Flow icons (site.js hydrates <i class="ico" data-ico>), not drawn line icons;
   2. the name and phone typed into a 3-field form arrive through sessionStorage ('bhs.lead'), never through the address bar;
      the need arrives as ?need= / ?system= (short forms accepted).
   Nothing is sent anywhere. Openings are sample data inside the company's published hours (6:00 am to 9:30 pm). */
(() => {
  const d = document, mount = d.querySelector('.bk-mount'); if (!mount) return;
  const I = (p) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
  const ic = {
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    clip: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
    receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
    drops: '<path d="M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z"/><path d="M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97"/>',
    wind: '<path d="M12.8 19.6A2 2 0 1 0 14 16H2"/><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"/><path d="M9.8 4.4A2 2 0 1 1 11 8H2"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    boiler: '<path d="M11 8c2-3-2-3 0-6"/><path d="M15.5 8c2-3-2-3 0-6"/><path d="M6 10h.01"/><path d="M6 14h.01"/><path d="M10 16v-4"/><path d="M14 16v-4"/><path d="M18 16v-4"/><path d="M20 6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3"/><path d="M5 20v2"/><path d="M19 20v2"/>',
    vent: '<path d="M6 12H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 8h12"/><path d="M18.3 17.7a2.5 2.5 0 0 1-3.16 3.83 2.53 2.53 0 0 1-1.14-2V12"/><path d="M6.6 15.6A2 2 0 1 0 10 17v-5"/>',
    fan: '<path d="M10.827 16.379a6.082 6.082 0 0 1-8.618-7.002l5.412 1.45a6.082 6.082 0 0 1 7.002-8.618l-1.45 5.412a6.082 6.082 0 0 1 8.618 7.002l-5.412-1.45a6.082 6.082 0 0 1-7.002 8.618l1.45-5.412Z"/><path d="M12 12v.01"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    back: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    cam: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    check: '<path d="M20 6 9 17l-5-5"/>'
  };
  const C = mount.dataset, phoneTxt = C.phone || '860-922-2477', tel = 'tel:' + phoneTxt.replace(/\D/g, '');
  const towns = JSON.parse(C.towns || '[]');
  const FLOW = { alert: 'thermostat', wrench: 'gauge', clip: 'calendar', receipt: 'clipboard', drops: 'waterheater', wind: 'toolbag', boiler: 'boiler', flame: 'flame', vent: 'snowflake', fan: 'heatpump', search: 'key' };
  const FI = (icon) => `<i class="ico" data-ico="${FLOW[icon]}"></i>`;
  const tile = (v, icon, b, s) => `<label class="bk-tile"><input type="radio" name="need" value="${v}"><span class="bi">${FI(icon)}</span><span class="tx"><b>${b}</b><small>${s}</small></span></label>`;
  const row = (n, v, icon, b, s) => `<label class="bk-row"><input type="radio" name="${n}" value="${v}">${icon ? `<span class="bi">${FI(icon)}</span>` : ''}<span class="tx"><b>${b}</b>${s ? `<small>${s}</small>` : ''}</span><span class="rd" aria-hidden="true"></span></label>`;
  mount.innerHTML = `<form class="bk-panel" novalidate>
  <div class="bk-top"><span class="bk-app">Book a visit</span><span class="bk-demo">Demo · nothing is sent</span></div>
  <ol class="bk-steps" aria-label="Booking steps"><li class="on"><span>1</span>What's wrong</li><li><span>2</span>Your home</li><li><span>3</span>Pick a time</li><li><span>4</span>Your details</li><li><span>5</span>Check &amp; book</li></ol>
  <div class="bk-body">
  <fieldset class="bk-step" data-step="0"><legend>What's wrong?</legend>
    <div class="bk-tiles">
      ${tile('No heat or cooling', 'alert', 'No heat or no cooling', 'It has stopped')}
      ${tile('Repair', 'wrench', 'Repair', 'Something isn’t right')}
      ${tile('Tune-up', 'clip', 'Tune-up', 'Yearly check')}
      ${tile('New system estimate', 'receipt', 'New system', 'Free estimate')}
      ${tile('Water heater', 'drops', 'Water heater', 'Repair or replace')}
      ${tile('Dryer vent cleaning', 'wind', 'Dryer vent', 'Cleaning')}
    </div>
    <div class="bk-urgent" hidden>${I(ic.phone)}<p><b>No heat or no cooling?</b> Calling is fastest: <a href="${tel}">${phoneTxt}</a>. You can still pick a time here.</p></div>
  </fieldset>
  <fieldset class="bk-step" data-step="1" hidden><legend>What heats or cools your home?</legend>
    <div class="bk-list">
      ${row('system', 'Boiler', 'boiler', 'Boiler', 'Radiators or baseboard')}
      ${row('system', 'Furnace', 'flame', 'Furnace', 'Warm air from vents')}
      ${row('system', 'Central air', 'vent', 'Central air', 'Outdoor unit with a fan')}
      ${row('system', 'Heat pump', 'fan', 'Heat pump', 'Heats and cools')}
      ${row('system', 'Water heater', 'drops', 'Water heater', 'Tank, tankless or heat-pump')}
      ${row('system', 'Not sure', 'search', 'Not sure', 'We’ll check')}
    </div>
    <p class="bk-sub">Fuel <span>(optional)</span></p>
    <div class="bk-list three">${row('fuel', 'Gas', '', 'Gas')}${row('fuel', 'Oil', '', 'Oil')}${row('fuel', 'Electric', '', 'Electric')}</div>
  </fieldset>
  <fieldset class="bk-step" data-step="2" hidden><legend>When works for you?</legend>
    <div class="bk-dates" role="radiogroup" aria-label="Day"></div>
    <div class="bk-times" role="radiogroup" aria-label="Arrival window"></div>
    <p class="bk-note">Two-hour arrival windows. Sample openings for this demo; the live version shows Benjamin's real calendar.</p>
  </fieldset>
  <fieldset class="bk-step" data-step="3" hidden><legend>Where should we come?</legend>
    <div class="bk-fields">
      <label>Your name<input name="name" autocomplete="name" required></label>
      <label>Mobile number<input name="phone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="(860) 555-0123"><small>The live version texts your confirmation here.</small></label>
      <label class="wide">Street address<input name="street" autocomplete="street-address" required></label>
      <label class="wide">Town<input name="town" list="bk-towns" autocomplete="address-level2" required><datalist id="bk-towns">${towns.map((t) => `<option value="${t}">`).join('')}</datalist></label>
      <label class="wide">Anything we should know? <span class="opt">(optional)</span><textarea name="notes" rows="2" placeholder="Noises, error codes, when it started"></textarea></label>
      <label class="bk-photo wide"><input type="file" name="photos" accept="image/*" multiple><span>${I(ic.cam)}Add a photo of the unit <span class="opt">(optional)</span></span></label>
      <div class="bk-thumbs" aria-live="polite"></div>
    </div>
  </fieldset>
  <fieldset class="bk-step" data-step="4" hidden><legend>Check and book</legend>
    <dl class="bk-review"></dl>
    <p class="bk-note">By booking, you agree Benjamin Home Service may call you about this visit. Estimates are free.</p>
  </fieldset>
  <div class="bk-done" hidden tabindex="-1">
    <div class="bk-check">${I(ic.check)}</div>
    <h3>Demo booking complete.</h3>
    <p class="bk-when"></p>
    <p><b>Nothing was sent: this is a demo.</b> In the live version, Benjamin gets your booking straight away, and you get a text confirmation and a reminder the day before.</p>
    <div class="bk-acts"><button type="button" class="bk-cta bk-ics">Add to calendar</button><button type="button" class="bk-again">Book another visit</button></div>
  </div>
  </div>
  <p class="bk-err" role="alert" hidden></p>
  <div class="bk-nav"><button type="button" class="bk-back" hidden>${I(ic.back)}Back</button><button type="button" class="bk-cta bk-next">Continue</button></div>
</form>`;

  if (window.BHS) window.BHS.hydrate(mount);
  const f = mount.querySelector('.bk-panel'), embed = C.embed === '1', body = f.querySelector('.bk-body');
  const steps = [...f.querySelectorAll('.bk-step')], marks = [...f.querySelectorAll('.bk-steps li')];
  const next = f.querySelector('.bk-next'), back = f.querySelector('.bk-back'), err = f.querySelector('.bk-err'), done = f.querySelector('.bk-done');
  const NOT = { need: 'Not chosen yet', system: 'Not chosen yet', time: 'Not chosen yet', where: 'Not entered yet' };
  const sums = {}; const sum = (k) => sums[k] || (sums[k] = d.querySelector(`[data-sum="${k}"]`) || { textContent: NOT[k] });
  let at = 0, pick = { date: null, win: null };
  const F = (n) => f.elements.namedItem(n);
  const val = (n) => (f.querySelector(`input[name="${n}"]:checked`) || {}).value || '';
  f.addEventListener('change', (e) => {
    err.hidden = true;
    if (e.target.name === 'need') { f.querySelector('.bk-urgent').hidden = e.target.value !== 'No heat or cooling'; sum('need').textContent = e.target.closest('label').querySelector('b').textContent; }
    if (e.target.name === 'system' || e.target.name === 'fuel') sum('system').textContent = [val('system'), val('fuel')].filter(Boolean).join(' · ') || NOT.system;
  });
  /* deep link: book/?need=Tune-up&system=Boiler, or the short forms the home page uses (?need=tuneup&system=boiler) */
  const qs = new URLSearchParams(location.search), norm = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, '');
  const ALIAS = { noheat: 'No heat or cooling', nocooling: 'No heat or cooling', noheatorcooling: 'No heat or cooling', repair: 'Repair', tuneup: 'Tune-up', maintenance: 'Tune-up',
    newsystem: 'New system estimate', estimate: 'New system estimate', install: 'New system estimate', waterheater: 'Water heater', hotwater: 'Water heater', dryervent: 'Dryer vent cleaning', dryer: 'Dryer vent cleaning',
    boiler: 'Boiler', furnace: 'Furnace', centralair: 'Central air', ac: 'Central air', aircon: 'Central air', heatpump: 'Heat pump', notsure: 'Not sure' };
  if (!embed) ['need', 'system'].forEach((n) => { const v = qs.get(n); if (!v) return; const want = norm(ALIAS[norm(v)] || v);
    const el = [...f.querySelectorAll(`input[name="${n}"]`)].find((i) => norm(i.value) === want); if (el) { el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); } });

  /* ---------- days and arrival windows (sample availability inside 6:00 am - 9:30 pm, Monday to Friday) ---------- */
  const WINS = C.windows ? JSON.parse(C.windows) : [['8–10 AM', 8], ['10 AM–12 PM', 10], ['12–2 PM', 12], ['2–4 PM', 14], ['4–6 PM', 16]];
  const CLOSED = C.closed ? JSON.parse(C.closed) : [0, 6]; const BRAND = C.brand || 'Benjamin Home Service';
  const days = [], start = new Date(); start.setHours(0, 0, 0, 0);
  for (let i = 1; days.length < 14; i++) { const dt = new Date(start); dt.setDate(start.getDate() + i); days.push(dt); }
  const hash = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; };
  const key = (dt) => dt.toISOString().slice(0, 10);
  const open = (dt) => (CLOSED.includes(dt.getDay()) ? [] : WINS.filter((w, i) => hash(key(dt) + i) > (i === 0 ? 0.55 : 0.3)));
  const fmtDay = (dt) => dt.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const dateBox = f.querySelector('.bk-dates'), timeBox = f.querySelector('.bk-times');
  days.forEach((dt, i) => { const n = open(dt).length, b = d.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false'); b.disabled = !n; b.dataset.i = i;
    b.innerHTML = `<span class="dw">${dt.toLocaleDateString('en-US', { weekday: 'short' })}</span><span class="dn">${dt.getDate()}</span><span class="do">${n ? n + ' open' : 'Full'}</span>`;
    b.setAttribute('aria-label', `${fmtDay(dt)}, ${n ? n + ' arrival windows open' : 'no openings'}`);
    b.addEventListener('click', () => selDay(i)); dateBox.appendChild(b); });
  const selDay = (i) => { pick.date = days[i]; pick.win = null; [...dateBox.children].forEach((b) => b.setAttribute('aria-checked', b.dataset.i == i)); renderTimes(); time(); };
  const renderTimes = () => { timeBox.replaceChildren(); if (!pick.date) { timeBox.innerHTML = '<p class="bk-pick">Pick a day to see arrival windows.</p>'; return; }
    const o = open(pick.date).map((w) => w[1]);
    WINS.forEach(([t, h]) => { const b = d.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false'); b.textContent = t; b.disabled = !o.includes(h); if (b.disabled) b.title = 'Booked';
      b.addEventListener('click', () => { pick.win = [t, h]; err.hidden = true; [...timeBox.children].forEach((x) => x.setAttribute('aria-checked', x === b)); time(); }); timeBox.appendChild(b); }); };
  const time = () => { sum('time').textContent = pick.date ? `${fmtDay(pick.date)}${pick.win ? ', ' + pick.win[0] : ''}` : NOT.time; };
  renderTimes();
  const first = days.findIndex((dt) => open(dt).length); if (first >= 0) selDay(first);

  /* ---------- details ---------- */
  const ph = F('phone');
  ph.addEventListener('input', () => { const n = ph.value.replace(/\D/g, '').replace(/^1/, '').slice(0, 10); ph.value = n.length > 6 ? `(${n.slice(0, 3)}) ${n.slice(3, 6)}-${n.slice(6)}` : n.length > 3 ? `(${n.slice(0, 3)}) ${n.slice(3)}` : n; });
  const where = () => { const st = F('street').value.trim(), tw = F('town').value.trim(); sum('where').textContent = st || tw ? [st, tw].filter(Boolean).join(', ') : NOT.where; };
  F('street').addEventListener('input', where); F('town').addEventListener('input', where);
  /* carried over from the 3-field form on the page before (same tab only) */
  try { const lead = JSON.parse(sessionStorage.getItem('bhs.lead') || 'null'); if (lead && !embed) { if (lead.name) F('name').value = lead.name; if (lead.phone) { ph.value = lead.phone; ph.dispatchEvent(new Event('input')); } mount.dataset.lead = '1'; } } catch (e) { /* nothing carried over */ }
  const thumbs = f.querySelector('.bk-thumbs');
  F('photos').addEventListener('change', () => { thumbs.replaceChildren(); [...F('photos').files].slice(0, 6).forEach((file) => { const r = new FileReader(); r.onload = () => { const im = d.createElement('img'); im.src = r.result; im.alt = 'Photo you added: ' + file.name; thumbs.appendChild(im); }; r.readAsDataURL(file); }); });

  /* ---------- navigation ---------- */
  const low = towns.map((t) => String(t).toLowerCase());
  const check = () => {
    if (at === 0 && !val('need')) return 'Choose what you need to continue.';
    if (at === 2 && !(pick.date && pick.win)) return pick.date ? 'Choose an arrival window.' : 'Choose a day and an arrival window.';
    if (at === 3) { for (const [n, m] of [['name', 'Enter your name.'], ['phone', 'Enter a mobile number for your confirmation.'], ['street', 'Enter the street address.'], ['town', 'Enter your town.']]) if (!F(n).value.trim()) { F(n).focus({ preventScroll: embed }); return m; }
      if (F('phone').value.replace(/\D/g, '').length < 10) { F('phone').focus({ preventScroll: embed }); return 'Enter a 10-digit mobile number.'; } }
    return '';
  };
  const review = () => { const dl = f.querySelector('.bk-review'); const town = F('town').value.trim(), out = town && !low.includes(town.toLowerCase());
    const sysTxt = [val('system'), val('fuel')].filter(Boolean).join(' · ') || 'Not sure';
    const needEl = f.querySelector('input[name="need"]:checked');
    const rows = [['Service', needEl ? needEl.closest('label').querySelector('b').textContent : '', 0], ['System', sysTxt, 1], ['Arrival', pick.date ? `${fmtDay(pick.date)}${pick.win ? ', ' + pick.win[0] : ''}` : '', 2], ['Name', F('name').value.trim(), 3], ['Mobile', F('phone').value, 3], ['Address', `${F('street').value.trim()}, ${town}`, 3]];
    if (F('notes').value.trim()) rows.push(['Notes', F('notes').value.trim(), 3]); if (F('photos').files.length) rows.push(['Photos', `${F('photos').files.length} added`, 3]);
    dl.innerHTML = rows.map(([k, , s]) => `<div><dt>${k}</dt><dd></dd><button type="button" class="bk-edit" data-go="${s}">Edit</button></div>`).join('') + (out ? `<p class="bk-warn">${town.replace(/[<>&"]/g, '')} isn't on Benjamin's town list. The team will confirm they can reach you.</p>` : '');
    [...dl.querySelectorAll('dd')].forEach((dd, i) => { dd.textContent = rows[i][1]; });
    dl.querySelectorAll('.bk-edit').forEach((b) => b.addEventListener('click', () => go(+b.dataset.go))); };
  const toTop = () => { if (embed) body.scrollTop = 0; else { const top = f.getBoundingClientRect().top; if (top < 0 || top > innerHeight * 0.5) f.scrollIntoView({ behavior: 'smooth', block: 'start' }); } };
  const emit = () => mount.dispatchEvent(new CustomEvent('bk:step', { detail: { step: at, done: !done.hidden, user: api.user } }));
  const showChrome = (on) => { f.querySelector('.bk-nav').hidden = !on; f.querySelector('.bk-steps').hidden = !on; };
  const go = (n, quiet) => { at = n; done.hidden = true; showChrome(true); steps.forEach((s, i) => (s.hidden = i !== n)); marks.forEach((m, i) => { m.classList.toggle('on', i === n); m.classList.toggle('ok', i < n); m.setAttribute('aria-current', i === n ? 'step' : 'false'); });
    back.hidden = n === 0; next.textContent = n === 4 ? 'Book this visit' : 'Continue'; err.hidden = true; if (n === 4) review();
    if (!quiet) { const lg = steps[n].querySelector('legend'); lg.tabIndex = -1; lg.focus({ preventScroll: true }); toTop(); } else if (embed) body.scrollTop = 0;
    emit(); };
  const finish = (preview) => { steps.forEach((s) => (s.hidden = true)); showChrome(false); done.hidden = false; at = 5;
    done.classList.toggle('pv', !!preview);
    done.querySelector('.bk-when').textContent = preview ? 'Your visit, your arrival window and your address reach Benjamin at once.' : `${sum('need').textContent} · ${sum('time').textContent}`;
    done.querySelector('.bk-ics').hidden = !!preview; done.querySelector('.bk-again').textContent = preview ? 'Start a booking' : 'Book another visit';
    if (!preview) { done.focus({ preventScroll: embed }); toTop(); } else if (embed) body.scrollTop = 0; emit(); };
  const reset = () => { f.reset(); thumbs.replaceChildren(); f.querySelector('.bk-urgent').hidden = true; ['need', 'system', 'where'].forEach((k) => (sum(k).textContent = NOT[k])); if (first >= 0) selDay(first); go(0, embed); };
  next.addEventListener('click', () => { const m = check(); if (m) { err.textContent = m; err.hidden = false; return; }
    if (at === 1 && !val('system')) sum('system').textContent = 'Not sure';
    if (at < 4) return go(at + 1);
    finish(false); /* demo only: nothing leaves the page */ });
  back.addEventListener('click', () => go(Math.max(0, at - 1)));
  f.addEventListener('submit', (e) => e.preventDefault());
  done.querySelector('.bk-again').addEventListener('click', reset);
  done.querySelector('.bk-ics').addEventListener('click', () => {
    if (!pick.date || !pick.win) return;
    const dt = pick.date, h = pick.win[1], p2 = (n) => String(n).padStart(2, '0'), ymd = `${dt.getFullYear()}${p2(dt.getMonth() + 1)}${p2(dt.getDate())}`;
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//' + BRAND + '//booking demo//EN', 'BEGIN:VEVENT', `UID:${Date.now()}@booking-demo`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
      `DTSTART:${ymd}T${p2(h)}0000`, `DTEND:${ymd}T${p2(h + 2)}0000`, `SUMMARY:${BRAND} visit (${sum('need').textContent}) - demo`, `LOCATION:${(F('street').value + ', ' + F('town').value + ', CT').replace(/[,;]/g, (m) => '\\' + m)}`,
      'DESCRIPTION:Arrival window. Questions: call ' + phoneTxt + '.', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = d.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'visit.ics'; d.body.appendChild(a); a.click(); a.remove(); });

  /* the visitor touching the form makes it theirs: the scroll preview stops driving it */
  const own = () => { if (api.user) return; api.user = true; mount.classList.add('owned'); emit(); };
  ['pointerdown', 'keydown'].forEach((t) => f.addEventListener(t, own, { capture: true, passive: true }));
  const api = window.BK = { user: false, get step() { return at; },
    preview(n) { if (api.user) return; if (n >= 5) finish(true); else go(n, true); },
    go, reset };
  go(0, true);
})();
