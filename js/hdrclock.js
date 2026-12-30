/* مستطيل التاريخ والساعة في ترويسة الموقع (بجانب آخر جملة الشعار).
   - يعرض اليوم والتاريخ الميلادي (بأسماء الأشهر الشائعة في الأردن) والوقت الحيّ بالثواني، وفق توقيت جهاز المستخدم.
   - التلميح (title) يضيف التاريخ الهجري.
   - يتوقف عن التحديث عندما تكون الصفحة مخفية، ويُحدَّث فورًا عند العودة إليها.
   - لا يلمس حالة المحرر ولا التصدير؛ عنصر عرض فقط. */
(function (g) {
  'use strict';
  const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
  const p2 = n => (n < 10 ? '0' : '') + n;

  let el, elDay, elDate, elTime, elSlogan, timer = 0, lastDay = '', lastW = 0, raf = 0;

  function hijri(d) {
    try {
      return new Intl.DateTimeFormat('ar-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
    } catch (e) { return ''; }
  }

  function paintDate(d) {
    const key = d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
    if (key === lastDay) return;
    lastDay = key;
    const day = DAYS[d.getDay()];
    const txt = d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
    elDay.textContent = day;
    elDate.textContent = txt;
    const h = hijri(d);
    el.title = day + ' ' + txt + 'م' + (h ? ' — ' + h : '');
    if (elSlogan) fit(); /* اسم اليوم يتغيّر عرضه (الأربعاء أطول من الاثنين) */
  }

  /* هل نزل المستطيل إلى سطر جديد تحت الشعار؟ */
  function wrapped() {
    const s = elSlogan.getBoundingClientRect(), c = el.getBoundingClientRect();
    /* في صف الشعار يتحاذى أسفل المستطيل مع أسفل الشعار؛ وفي السطر الجديد يهبط تحته بوضوح */
    return c.bottom > s.bottom + 4;
  }

  /* التدرّج: صف واحد كامل ← صفّان فوق بعض (بجانب الشعار) ← صف كامل تحت الشعار عندما لا يتّسع الصف لأي منهما */
  function fit() {
    if (!el || !elSlogan) return;
    el.classList.remove('hc-stack');
    if (!wrapped()) return;
    el.classList.add('hc-stack');
    if (wrapped()) el.classList.remove('hc-stack');
  }

  function fitSoon() {
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; try { fit(); } catch (e) { /* لا شيء */ } });
  }

  function paint() {
    const d = new Date();
    paintDate(d);
    const h = d.getHours();
    const h12 = h % 12 || 12;
    elTime.innerHTML = '<span class="hc-num" dir="ltr"><span class="hc-hm">' + p2(h12) + ':' + p2(d.getMinutes()) + '</span><span class="hc-ss">:' + p2(d.getSeconds()) + '</span></span><span class="hc-ap">' + (h < 12 ? 'ص' : 'م') + '</span>';
    try { elTime.setAttribute('datetime', d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + 'T' + p2(h) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds())); } catch (e) { /* لا شيء */ }
  }

  function tick() {
    paint();
    /* نستيقظ عند بداية الثانية التالية تمامًا حتى لا يتأخر العدّاد */
    timer = setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
  }

  function start() { stop(); tick(); }
  function stop() { if (timer) { clearTimeout(timer); timer = 0; } }

  function init() {
    el = document.getElementById('hdrClock');
    if (!el) return;
    elDay = document.getElementById('hcDay');
    elDate = document.getElementById('hcDate');
    elTime = document.getElementById('hcTime');
    if (!elDay || !elDate || !elTime) return;
    elSlogan = document.querySelector('.brand-line > .slogan');
    start();
    fit();
    window.addEventListener('resize', fitSoon);
    window.addEventListener('load', fitSoon);
    try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitSoon); } catch (e) { /* لا شيء */ }
    try {
      const row = document.querySelector('.top-row');
      if (row && typeof ResizeObserver === 'function') new ResizeObserver(() => { const w = row.clientWidth; if (w !== lastW) { lastW = w; fitSoon(); } }).observe(row);
    } catch (e) { /* لا شيء */ }
    document.addEventListener('visibilitychange', () => { document.hidden ? stop() : start(); });
  }

  g.App = Object.assign(g.App || {}, { hdrClock: { init, paint, start, stop, fit } });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
