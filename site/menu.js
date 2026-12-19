/* Benjamin Home Service: the three menu pages (Specials & Financing, Reviews / About, Contact).
   Loaded after media/media.js, media/mn-media.js and site.js. Everything here is a small, user-led interaction with a job:
   - Specials:  "what do you need?" points to the way to pay worth asking about, and to the right booking link;
   - Reviews:   three featured visits pick their picture; the full feed filters by kind of work; the work photos show their captions;
   - Contact:   pick your town and the Flow pin moves to it on the service-area map.
   Motion rules as in site.js: nothing runs at rest, no infinite animation, everything also runs with Reduce Motion on. */
(() => {
  'use strict';
  const B = window.BHS; if (!B) return;
  const { $, $$ } = B, R = B.ROOT, MN = window.BHS_MN || { icons: [], towns: {} };
  const mqPhone = matchMedia('(max-width:900px), (orientation:portrait) and (max-width:1100px)');
  const rise = (el, delay = 0, dy = 12) => el.animate([{ opacity: 0, transform: `translate(0,${dy}px)` }, { opacity: 1, transform: 'none' }], { duration: 520, delay, easing: B.EASE, fill: 'backwards' });

  /* ---------- the three extra Flow icons (envelope, house, clock): the real cell when it exists, else its stand-in ---------- */
  $$('.ico[data-mn]').forEach((el) => { const id = el.dataset.mn; el.setAttribute('aria-hidden', 'true');
    if (MN.icons && MN.icons.includes(id)) { const im = new Image(); im.width = 112; im.height = 112; im.alt = ''; im.decoding = 'async'; im.src = `${R}media/mn-ico-${id}.webp`; el.appendChild(im); }
    else { el.dataset.ico = el.dataset.alt || 'pin'; } });
  B.hydrate();

  /* ================= Specials: what do you need? ================= */
  const pick = $('.pick');
  if (pick) {
    const list = $('.fin-list'), out = $('.pick-out', pick), txt = $('span', out), go = $('a', out), btns = $$('.pick-row button', pick);
    const MAP = {
      repair:   { on: ['wisetack'], t: 'Ask for a free estimate first. If the repair comes to more than you planned for, ask about Wisetack.', q: 'need=repair', b: 'Book a repair visit' },
      heatpump: { on: ['energize', 'smarte'], t: 'Ask about Energize CT when you book your free heat pump estimate. A Smart-E loan is the other one to ask about.', q: 'need=estimate&system=heatpump', b: 'Book a heat pump estimate' },
      replace:  { on: ['smarte', 'wisetack'], t: 'Ask for a free replacement estimate, then about a Smart-E loan or Wisetack.', q: 'need=estimate', b: 'Book my free estimate' },
      unsure:   { on: ['energize', 'smarte', 'wisetack'], t: 'Start with the free estimate. With a price in hand, we’ll tell you which of the three is worth asking about.', q: 'system=notsure', b: 'Book my free estimate' } };
    btns.forEach((b) => b.addEventListener('click', () => { const was = b.getAttribute('aria-pressed') === 'true', m = MAP[b.dataset.need];
      btns.forEach((x) => x.setAttribute('aria-pressed', String(x === b && !was)));
      if (was) { list.classList.remove('picked'); $$('li', list).forEach((li) => li.classList.remove('on')); out.hidden = true; return; }
      list.classList.add('picked'); $$('li', list).forEach((li) => li.classList.toggle('on', m.on.includes(li.dataset.opt)));
      txt.textContent = m.t; go.textContent = m.b; go.href = `${R}book/?${m.q}`; out.hidden = false; rise(out); }));
  }

  /* ================= Reviews: three featured visits; the one you point at (phones: the one passing) brings its picture ================= */
  const st = $('.st');
  if (st) {
    const rows = $$('.st-it', st), pics = $$('.svc-bgs picture', st), cap = $('.svc-cap', st); let cur = 0;
    const show = (i) => { if (i < 0 || i === cur) return; cur = i; rows.forEach((a, k) => a.classList.toggle('on', k === i)); pics.forEach((x, k) => x.classList.toggle('on', k === i)); cap.textContent = rows[i].dataset.cap || ''; };
    cap.textContent = rows[0].dataset.cap || '';
    rows.forEach((a, i) => { a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(i); }); a.addEventListener('focus', () => show(i)); a.addEventListener('click', () => show(i)); });
    B.spy(rows, (i) => { if (mqPhone.matches) show(i); }, 0.7);
  }

  /* ================= Reviews: the full feed, filtered by kind of work; eight at a time until asked for all ================= */
  const feed = $('#feed');
  if (feed) {
    const items = $$(':scope > li', feed), btns = $$('.fd-pick button'), more = $('#feed-more'), stat = $('#feed-stat'), FIRST = 8; let kind = 'all', open = false;
    /* long reviews open on their first sentences; the rest is one tap away (nothing is cut: every word is in the page) */
    items.forEach((li) => { const q = $('q', li), h = q.innerHTML; if (h.length < 330) return; let cut = -1; const re = /[.!?]["”)]?(\s+|<br>)/g; let m;
      while ((m = re.exec(h))) { const at = m.index + m[0].length; if (at > 250) break; if (at >= 90) cut = at; }
      if (cut < 0) return; q.innerHTML = `${h.slice(0, cut).replace(/(\s+|<br>)$/, '')}<span class="cut"> …</span><span class="rest" hidden> ${h.slice(cut)}</span>`;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'fd-x'; b.textContent = 'Read the rest'; q.after(b);
      b.addEventListener('click', () => { $('.cut', q).remove(); const r = $('.rest', q); r.hidden = false; r.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: B.EASE }); b.remove(); }); });
    const has = (li, k) => k === 'all' || (li.dataset.k || '').split(' ').includes(k);
    btns.forEach((b) => { $('small', b).textContent = items.filter((li) => has(li, b.dataset.kind)).length; });
    const apply = (anim) => { let n = 0; const fresh = [];
      items.forEach((li) => { const m = has(li, kind), on = m && (open || n < FIRST); if (m) n++; if (on && li.hidden) fresh.push(li); li.hidden = !on; });
      more.hidden = n <= FIRST; more.textContent = open ? 'Show fewer' : `Show all ${n} reviews`; more.setAttribute('aria-expanded', String(open));
      stat.textContent = `Showing ${Math.min(n, open ? n : FIRST)} of ${n}`;
      if (anim) fresh.slice(0, 12).forEach((li, i) => rise(li, i * 45, 10)); };
    btns.forEach((b) => b.addEventListener('click', () => { kind = b.dataset.kind; open = false; btns.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); items.forEach((li) => { li.hidden = true; }); apply(true);
      if (mqPhone.matches) { const y = feed.getBoundingClientRect().top; if (y < 0 || y > innerHeight * 0.7) feed.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }));
    more.addEventListener('click', () => { open = !open; apply(true); if (!open) $('.fd-main').scrollIntoView({ block: 'start' }); B.kick(); });
    apply(false);
  }

  /* ================= Reviews / About: our own work. One photo large, its caption beside it, eight to pick from ================= */
  const wk = $('.wk-grid');
  if (wk) {
    const pics = $$('.wk-ph img', wk), th = $$('.wk-thumbs button', wk), cap = $('.wk-cap', wk), n = $('.wk-i', cap), t = $('.wk-t', cap), note = $('.wk-n', cap); let cur = 0;
    const show = (i) => { if (i === cur) return; cur = i; pics.forEach((p, k) => p.classList.toggle('on', k === i)); th.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
      n.textContent = String(i + 1).padStart(2, '0'); t.textContent = th[i].dataset.t; note.textContent = th[i].dataset.n; rise(t, 0, 8); rise(note, 70, 8); };
    th.forEach((b, i) => { b.addEventListener('click', () => show(i)); b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(i); }); b.addEventListener('focus', () => show(i)); });
  }

  /* ================= Contact: is your town on the map? ================= */
  const cov = $('.cov-f select');
  if (cov) {
    const pin = $('.cov-pin'), lab = $('span', pin), out = $('.cov-out'), line = $('p', out), link = $('a.link', out), T = MN.towns || {};
    cov.insertAdjacentHTML('beforeend', B.TOWNS.map((t) => `<option value="${t}">${t}</option>`).join('') + '<option value="other">My town isn’t listed</option>');
    const place = (t) => { const p = T[t]; if (!p) return; pin.style.left = (p[0] * 100).toFixed(2) + '%'; pin.style.top = (p[1] * 100).toFixed(2) + '%'; pin.classList.toggle('flip', p[0] > 0.62); lab.textContent = t; };
    place('Wethersfield');
    cov.addEventListener('change', () => { const t = cov.value; if (!t) return;
      if (t === 'other') { line.textContent = 'Not on the list? Call and ask. If we can’t come, we’ll say so straight away.'; link.textContent = 'See all 48 towns'; link.href = `${R}areas/`; place('Wethersfield'); }
      else { line.textContent = t === 'Wethersfield' ? 'Yes. Wethersfield is home.' : `Yes. ${t} is one of the 48 towns we cover.`; link.textContent = `Heating and cooling in ${t}`; link.href = `${R}areas/${B.slug(t)}/`; place(t); }
      rise(line, 0, 8); rise(link, 80, 8); });
  }
})();
