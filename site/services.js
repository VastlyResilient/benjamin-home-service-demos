/* Benjamin Home Service: behaviour shared by the five service pages (furnaces, heat-pumps, central-air, water-heaters, tune-ups).
   Load order on a page:  media/media.js, media/sp-media.js, services.js, site.js, then the page's own script (heat pumps only).
   1. Before site.js runs: the six extra Flow icons (media/sp-ico-<id>.webp, cut by tools/make_media_services.py).
        <i class="ico" data-sp="furnace" data-ico="boiler"></i>     data-ico is the fallback site.js shows if the extra icon does not exist yet.
   2. After site.js: the small interactions. Everything is a class or attribute change answered by CSS transitions;
      nothing runs at rest and nothing depends on Reduce Motion.
        [data-pick]                    a picker: one of several is chosen
          [data-pick-i]                the buttons, in order (aria-pressed is kept in step; the row .sv-opt gets .on)
          [data-pick-pic] > *          the pictures, same order (.on)
          [data-pick-show="n"]         anything shown only for choice n (.on)
          [data-pick-cap]              a caption line; text comes from the chosen button's data-cap
          data-pick-season             choose 0 from October to April and 1 from May to September (Connecticut time)
          data-pick-hover              a mouse pointing at a button chooses it
          a button's id in the address (#thermostats) chooses it on arrival
        [data-checks]                  a checklist of checkboxes; [data-checks-msg] > [data-n="0|some|all"] is the line shown */
(function () {
  var S = window.BHS_SP || { icons: [] }, R = document.documentElement.dataset.root || './';
  document.querySelectorAll('.ico[data-sp]').forEach(function (el) {
    if ((S.icons || []).indexOf(el.dataset.sp) < 0) return;                 /* not made yet: site.js shows the fallback icon */
    el.removeAttribute('data-ico'); el.setAttribute('aria-hidden', 'true');
    var im = new Image(); im.width = 112; im.height = 112; im.alt = ''; im.decoding = 'async'; im.src = R + 'media/sp-ico-' + el.dataset.sp + '.webp'; el.appendChild(im);
  });

  var boot = function () {
    var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

    /* ---------- pickers ---------- */
    $$('[data-pick]').forEach(function (root) {
      var mine = function (s) { return $$(s, root).filter(function (el) { return el.closest('[data-pick]') === root; }); };
      var btns = mine('[data-pick-i]'), picBox = mine('[data-pick-pic]')[0], pics = picBox ? Array.prototype.slice.call(picBox.children) : [], shows = mine('[data-pick-show]'), cap = mine('[data-pick-cap]')[0];
      var cur = -1;
      var set = function (i) {
        if (i === cur || i < 0 || i >= btns.length) return; cur = i;
        btns.forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === i)); var row = b.closest('.sv-opt'); if (row) row.classList.toggle('on', k === i); });
        pics.forEach(function (p, k) { p.classList.toggle('on', k === i); });
        shows.forEach(function (el) { el.classList.toggle('on', +el.dataset.pickShow === i); });
        if (cap) cap.textContent = btns[i].dataset.cap || '';
      };
      var start = +(root.dataset.pickDefault || 0);
      if (root.hasAttribute('data-pick-season')) {
        try { var m = +new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'numeric' }).format(new Date()); start = m >= 5 && m <= 9 ? 1 : 0; } catch (e) { start = 0; }
      }
      var fromHash = function () { var id = location.hash.slice(1); if (!id) return false; var k = btns.findIndex(function (b) { return b.id === id || (b.closest('.sv-opt') || {}).id === id; }); if (k < 0) return false; set(k); return true; };
      if (!fromHash()) set(start);
      addEventListener('hashchange', fromHash);
      btns.forEach(function (b, i) {
        b.addEventListener('click', function () { set(i); });
        b.addEventListener('focus', function () { if (b.matches(':focus-visible')) set(i); });
        if (root.hasAttribute('data-pick-hover')) b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') set(i); });
      });
    });

    /* ---------- checklists ---------- */
    $$('[data-checks]').forEach(function (root) {
      var boxes = $$('input[type=checkbox]', root), msgs = $$('[data-checks-msg] > *', root), count = $$('[data-checks-n]', root)[0];
      var up = function () { var n = boxes.filter(function (b) { return b.checked; }).length, key = n === 0 ? '0' : n === boxes.length ? 'all' : 'some';
        if (count) count.textContent = n; msgs.forEach(function (m) { m.classList.toggle('on', m.dataset.n === key); }); };
      boxes.forEach(function (b) { b.addEventListener('change', up); }); up();
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 0);
})();
