/* زر «كيف أستخدم الموقع؟»: يفتح نافذة تشغّل فيديو الشرح (media/how-to.mp4).
   - الفيديو لا يُحمَّل إلا عند أول فتح للنافذة (لا يبطّئ تحميل الموقع).
   - يتوقف التشغيل عند الإغلاق (زر الإغلاق، Esc، أو النقر خارج النافذة).
   - عنصر عرض فقط؛ لا يلمس حالة المحرر ولا التصدير. */
(function () {
  'use strict';
  function init() {
    const btn = document.getElementById('btnHowTo'), dlg = document.getElementById('howtoDlg'), v = document.getElementById('htVideo');
    if (!btn || !dlg || !v || typeof dlg.showModal !== 'function') return;
    const err = document.getElementById('htErr'), x = document.getElementById('htClose');
    let loaded = false;
    const load = () => {
      if (loaded) return;
      loaded = true; err.hidden = true;
      v.src = v.getAttribute('data-src');
    };
    v.addEventListener('error', () => { loaded = false; err.hidden = false; v.removeAttribute('src'); try { v.load(); } catch (e) { /* لا شيء */ } });
    btn.addEventListener('click', () => {
      load();
      if (!dlg.open) dlg.showModal();
      try { const r = v.play(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* المتصفح قد يمنع التشغيل التلقائي: يكفي زر التشغيل */ }
      setTimeout(() => { try { v.focus({ preventScroll: true }); } catch (e) { /* لا شيء */ } }, 30);
    });
    x.addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', () => { try { v.pause(); } catch (e) { /* لا شيء */ } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
