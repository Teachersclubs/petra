/* شريط الأدوات بأسلوب Dock (أيقونات ملوّنة في ترويسة الموقع).
   - يُظهر اسم الأيقونة أسفل الشريط عند تمرير الفأرة أو التنقّل بلوحة المفاتيح، ويبقى ضمن حدود الشاشة.
   - ينقل title إلى data-tip كي لا يظهر تلميح المتصفح فوق التلميح الجديد (aria-label يبقى لقارئات الشاشة).
   - يضبط الأزرار التي تُضاف إلى الشريط لاحقًا (مثل زر تسجيل الخروج من js/gate.js) فتأخذ شكل الأيقونات نفسه؛ وعندما يغيّر التطبيق title
     (مثل زر الشاشة الكاملة) يتبعه التلميح.
   - لا يغيّر عمل أي زر ولا يلمس حالة المحرر. إن تعذّر تحميله تبقى الأزرار تعمل وتظهر تلميحات المتصفح المعتادة. */
(function () {
  'use strict';
  function init() {
    var actions = document.querySelector('.actions'), dock = actions && actions.querySelector('.dock');
    if (!dock) return;
    var tip = document.createElement('div'); tip.className = 'dk-tip'; tip.setAttribute('aria-hidden', 'true'); actions.appendChild(tip);
    var cur = null;

    function show(b) {
      var txt = b.getAttribute('data-tip'); if (!txt) { hide(); return; }
      cur = b; tip.textContent = txt;
      var ar = actions.getBoundingClientRect(), br = b.getBoundingClientRect(), tw = tip.offsetWidth, vw = document.documentElement.clientWidth;
      var left = br.left + br.width / 2 - ar.left - tw / 2;
      left = Math.max(6 - ar.left, Math.min(left, vw - 6 - tw - ar.left));
      tip.style.left = left + 'px'; tip.classList.add('on');
    }
    function hide() { cur = null; tip.classList.remove('on'); }

    function norm(b) {
      if (!b.classList.contains('ic')) {
        b.classList.remove('btn', 'icon', 'primary'); b.classList.add('ic', b.id === 'btnGateOut' ? 'c-out' : 'c-gen');
      }
      var hasTile = false; for (var i = 0; i < b.children.length; i++) if (b.children[i].classList.contains('tile')) hasTile = true;
      if (!hasTile) {
        var t = document.createElement('span'); t.className = 'tile';
        while (b.firstChild) t.appendChild(b.firstChild);
        b.appendChild(t);
      }
      var sv = b.querySelectorAll('.tile > svg'); for (var j = 0; j < sv.length; j++) sv[j].classList.add('gl');
      var ti = b.getAttribute('title');
      if (ti) {
        b.setAttribute('data-tip', ti); b.removeAttribute('title');
        if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', ti);
        if (cur === b) show(b);
      }
    }
    function normAll() { var bs = dock.querySelectorAll('button'); for (var i = 0; i < bs.length; i++) norm(bs[i]); }
    normAll();
    if (typeof MutationObserver === 'function') new MutationObserver(normAll).observe(dock, { childList: true, subtree: true, attributes: true, attributeFilter: ['title'] });

    var icOf = function (t) { var b = t && t.closest ? t.closest('.ic') : null; return b && dock.contains(b) ? b : null; };
    dock.addEventListener('pointerover', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return; // اللمس: بلا تلميح
      var b = icOf(e.target); if (b) show(b); else hide();
    });
    dock.addEventListener('pointerleave', hide);
    dock.addEventListener('pointerdown', hide);
    dock.addEventListener('focusin', function (e) { var b = icOf(e.target); if (b && b.matches && b.matches(':focus-visible')) show(b); });
    dock.addEventListener('focusout', hide);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
    window.addEventListener('resize', hide);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
