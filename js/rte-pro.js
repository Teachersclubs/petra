/* ===== صندوق التحرير المتقدّم (على طراز Atlantis Word Processor): أدوات تنسيق كاملة بالعربية ===== */
/* يُركَّب على كل صندوق كتابة `.rte` بعد بناء شريطه الأساسي (انظر setupRte في app.js).
   كل التنسيقات تمرّ عبر App.sanitize فتظهر في المعاينة والطباعة وPDF وWord. */
(function (g) {
  'use strict';
  const App = g.App, doc = document;
  const $ = (s, r) => (r || doc).querySelector(s), $$ = (s, r) => Array.from((r || doc).querySelectorAll(s));
  const toast = m => { if (g.toast) g.toast(m); };
  const S = () => App.getState();

  /* ---------- أيقونات خطّية موحّدة ---------- */
  const P = {
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
    alR: '<path d="M3 6h18M9 10h12M3 14h18M9 18h12"/>', alC: '<path d="M3 6h18M6 10h12M3 14h18M6 18h12"/>',
    alL: '<path d="M3 6h18M3 10h12M3 14h18M3 18h12"/>', alJ: '<path d="M3 6h18M3 10h18M3 14h18M3 18h18"/>',
    ul: '<path d="M3 6h12M3 12h12M3 18h12"/><path d="M20 6h.01M20 12h.01M20 18h.01"/>',
    ol: '<path d="M3 6h12M3 12h12M3 18h12"/><text x="17.2" y="8" font-size="6.5" fill="currentColor" stroke="none" font-family="Arial">1</text><text x="17.2" y="14" font-size="6.5" fill="currentColor" stroke="none" font-family="Arial">2</text><text x="17.2" y="20" font-size="6.5" fill="currentColor" stroke="none" font-family="Arial">3</text>',
    indent: '<path d="M3 5h18M3 19h18M3 9h12M3 13h12"/><path d="M20 9l-3 3 3 3"/>',
    outdent: '<path d="M3 5h18M3 19h18M3 9h12M3 13h12"/><path d="M17 9l3 3-3 3"/>',
    first: '<path d="M3 6h14M3 10h18M3 14h18M3 18h12"/>',
    lh: '<path d="M14 6h7M14 12h7M14 18h7"/><path d="M7 5v14M4 8l3-3 3 3M4 16l3 3 3-3"/>',
    clear: '<path d="M7 21h11M5 15l9-9 5 5-6 6H8z"/>',
    paint: '<path d="M18 3l3 3-9 9-3-3z"/><path d="M9 12c-3 0-4 2-4 4 0 2-1 3-2 4 5 1 9 0 9-4"/>',
    find: '<circle cx="11" cy="11" r="6.5"/><path d="M20.5 20.5L16 16"/>',
    sym: '<path d="M5 19h4v-2.2a7 7 0 1 1 6 0V19h4"/>',
    cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
    table: '<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M3.5 10h17M3.5 14.5h17M9.5 5v14M15 5v14"/>',
    image: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
    caret: '<path d="M7 10l5 5 5-5"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>'
  };
  const ic = (n, sz) => '<svg viewBox="0 0 24 24" width="' + (sz || 16) + '" height="' + (sz || 16) + '" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + P[n] + '</svg>';

  const SIZES = [8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 26, 28, 32, 36, 40, 48];
  const STYLES = [
    ['normal', 'عادي'], ['title', 'عنوان رئيسي (٢٢ مركزي)'], ['h1', 'عنوان ١ (٢٠)'], ['h2', 'عنوان ٢ (١٦)'], ['h3', 'عنوان ٣ (١٤)'], ['small', 'نص صغير (١٠)']
  ];
  const STYLE_DEF = { title: { pt: 22, bold: true, al: 'center' }, h1: { pt: 20, bold: true }, h2: { pt: 16, bold: true }, h3: { pt: 14, bold: true }, small: { pt: 10 } };
  const LINES = [['', 'التباعد'], ['1', '١٫٠'], ['1.15', '١٫١٥'], ['1.5', '١٫٥'], ['2', '٢٫٠'], ['2.5', '٢٫٥'], ['3', '٣٫٠']];
  const PALETTE = [
    ['#000000', '#434343', '#666666', '#999999', '#b7b7b7', '#cccccc', '#d9d9d9', '#efefef', '#f3f3f3', '#ffffff'],
    ['#980000', '#ff0000', '#ff9900', '#ffff00', '#00ff00', '#00ffff', '#4a86e8', '#0000ff', '#9900ff', '#ff00ff'],
    ['#e6b8af', '#f4cccc', '#fce5cd', '#fff2cc', '#d9ead3', '#d0e0e3', '#c9daf8', '#cfe2f3', '#d9d2e9', '#ead1dc'],
    ['#dd7e6b', '#ea9999', '#f9cb9c', '#ffe599', '#b6d7a8', '#a2c4c9', '#a4c2f4', '#9fc5e8', '#b4a7d6', '#d5a6bd'],
    ['#cc4125', '#e06666', '#f6b26b', '#ffd966', '#93c47d', '#76a5af', '#6d9eeb', '#6fa8dc', '#8e7cc3', '#c27ba0'],
    ['#a61c00', '#cc0000', '#e69138', '#f1c232', '#6aa84f', '#45818e', '#3c78d8', '#3d85c6', '#674ea7', '#a64d79'],
    ['#5b0f00', '#660000', '#783f04', '#7f6000', '#274e13', '#0c343d', '#1c4587', '#073763', '#20124d', '#4c1130']
  ];
  const SYMBOLS = '﷽ ﷺ ﷻ ﴾ ﴿ ۞ ۩ ٭ ؟ ؛ ، « » ٪ ‰ ° ± × ÷ ≈ ≠ ≤ ≥ ∞ √ ∑ ½ ¼ ¾ ¹ ² ³ ← → ↑ ↓ ↔ ✓ ✗ ✔ ✘ ★ ☆ • ◦ ▪ ■ □ ▲ ▼ ◀ ▶ ● ○ — – … § ¶ © ® ™ € £ ¥ ₪ ¢ $ ٠ ١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩'.split(' ');

  const norm = f => String(f || '').split(',')[0].replace(/["']/g, '').trim().toLowerCase();
  const canonFont = name => { const n = norm(name); const f = (App.FONTS || []).find(x => x[0].toLowerCase() === n); return f ? f[0] : ''; };
  const shortLabel = f => String(f[1] || f[0]).replace(/\s*[(（].*$/, '').trim() || f[0];
  const fontCss = n => "'" + n + "',Tahoma,Arial,sans-serif";

  /* ---------- نافذة منبثقة مشتركة (ألوان/رموز/تاريخ) ---------- */
  const Pop = (() => {
    let el = null, anchor = null;
    const close = () => { if (el) { el.remove(); el = null; anchor = null; } };
    doc.addEventListener('pointerdown', e => { if (el && !el.contains(e.target) && !(anchor && anchor.contains(e.target))) close(); }, true);
    doc.addEventListener('keydown', e => { if (e.key === 'Escape' && el) { close(); } });
    g.addEventListener('resize', close);
    function open(a, content, cls) {
      const same = anchor === a; close(); if (same) return;
      el = doc.createElement('div'); el.className = 'rp-pop ' + (cls || ''); el.setAttribute('data-ui', ''); el.appendChild(content); doc.body.appendChild(el); anchor = a;
      const r = a.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
      let left = r.right - w; if (left < 6) left = Math.min(6, innerWidth - w - 6); if (left + w > innerWidth - 6) left = innerWidth - w - 6;
      let top = r.bottom + 4; if (top + h > innerHeight - 6) top = Math.max(6, r.top - h - 4);
      el.style.left = left + 'px'; el.style.top = top + 'px';
    }
    return { open, close };
  })();

  const mk = (tag, cls, html) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  function btn(inner, title, fn, cls) {
    const b = mk('button', 'rp-b' + (cls ? ' ' + cls : ''), inner); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title);
    b.addEventListener('mousedown', e => e.preventDefault());
    if (fn) b.addEventListener('click', fn);
    return b;
  }
  const group = (label, ...kids) => { const g1 = mk('span', 'rp-g'); g1.setAttribute('role', 'group'); g1.setAttribute('aria-label', label); kids.forEach(k => k && g1.appendChild(k)); return g1; };

  /* ---------- النسخ الحيّة ---------- */
  const instances = [];
  let zoomPref = 100; try { zoomPref = Math.max(60, Math.min(200, +localStorage.getItem('rteZoom') || 100)); } catch (e) { /* لا شيء */ }

  function mount(ctx) {
    const { rte, bar, area, sync } = ctx;
    const path = area.dataset.docRte || '', docKey = path.split('.')[0];
    let saved = null, painter = null, curColor = '#c00000', curHl = '#ffff00';

    /* --- حفظ/استعادة التحديد (القوائم المنسدلة تسحب التركيز) --- */
    const keep = () => { const s = getSelection(); if (s.rangeCount && area.contains(s.anchorNode) && area.contains(s.focusNode)) saved = s.getRangeAt(0).cloneRange(); };
    const restore = () => {
      const s0 = getSelection(); // التركيز ما زال في الصندوق: التحديد الحيّ هو الأصح (selectionchange غير متزامن)
      if (doc.activeElement === area && s0.rangeCount && area.contains(s0.anchorNode) && area.contains(s0.focusNode)) { saved = s0.getRangeAt(0).cloneRange(); return; }
      area.focus({ preventScroll: true }); if (saved) { const s = getSelection(); s.removeAllRanges(); s.addRange(saved); }
    };
    const finish = () => { sync(); keep(); refresh(); };
    const cmd = (c, v, css) => { restore(); try { doc.execCommand('styleWithCSS', false, !!css); doc.execCommand(c, false, v == null ? null : v); } catch (e) { /* غير مدعوم */ } finish(); };

    /* --- معاملة قابلة للتراجع: تعديل DOM ثم إعادة إدراجه بأمر تحرير أصلي (فيعمل تراجع/إعادة) --- */
    const offsets = () => {
      const s = getSelection(); if (!s.rangeCount || !area.contains(s.anchorNode)) return null; const r = s.getRangeAt(0);
      const pos = (n, o) => { const rr = doc.createRange(); rr.selectNodeContents(area); rr.setEnd(n, o); return rr.toString().length; };
      return { a: pos(r.startContainer, r.startOffset), b: pos(r.endContainer, r.endOffset) };
    };
    const setOffsets = o => {
      const w = doc.createTreeWalker(area, NodeFilter.SHOW_TEXT); let acc = 0, n, sn = null, so = 0, en = null, eo = 0;
      while ((n = w.nextNode())) {
        const L = n.nodeValue.length;
        if (!sn && acc + L >= o.a) { sn = n; so = o.a - acc; }
        if (!en && acc + L >= o.b) { en = n; eo = o.b - acc; }
        acc += L; if (sn && en) break;
      }
      if (!sn) return; const r = doc.createRange(); r.setStart(sn, so); r.setEnd(en || sn, en ? eo : so);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    };
    function transact(fn) {
      restore();
      const before = area.innerHTML; fn();
      const after = area.innerHTML, o = offsets();
      if (after === before) return false;
      area.innerHTML = before;
      const s = getSelection(), rr = doc.createRange(); rr.selectNodeContents(area); s.removeAllRanges(); s.addRange(rr);
      let ok = false; try { ok = doc.execCommand('insertHTML', false, after); } catch (e) { ok = false; }
      if (!ok || !area.textContent.length && after.replace(/<[^>]*>/g, '').length) area.innerHTML = after;
      if (o) setOffsets(o);
      finish(); return true;
    }

    /* --- كتل (فقرات) التحديد --- */
    const isBlockLeaf = el => !el.querySelector('p,div,ul,ol,table,li');
    function blocks() {
      const s = getSelection(); if (!s.rangeCount) return []; const r = s.getRangeAt(0); if (!area.contains(r.commonAncestorContainer)) return [];
      const pick = () => $$('p,div,li,td,th', area).filter(el => {
        if (!isBlockLeaf(el) || !r.intersectsNode(el)) return false;
        if (r.collapsed) return true;
        const br = doc.createRange(); br.selectNodeContents(el);
        return !(r.compareBoundaryPoints(Range.START_TO_END, br) <= 0 || r.compareBoundaryPoints(Range.END_TO_START, br) >= 0);
      });
      let list = pick();
      if (!list.length) { // نص مباشر داخل الصندوق: لُفّه بفقرة
        const direct = Array.from(area.childNodes).filter(n => n.nodeType === 3 || /^(B|I|U|S|SPAN|FONT|SUB|SUP|BR|A)$/.test(n.tagName));
        if (direct.length) { const p = doc.createElement('p'); area.insertBefore(p, direct[0]); direct.forEach(n => p.appendChild(n)); list = [p]; }
      }
      return list.map(el => { // نص مباشر في خلية جدول: لُفّه بفقرة ليقبل تنسيق الفقرة
        if (/^(TD|TH)$/.test(el.tagName)) { const p = doc.createElement('p'); while (el.firstChild) p.appendChild(el.firstChild); el.appendChild(p); return p; }
        return el;
      });
    }
    const unwrap = e => { const p = e.parentNode; while (e.firstChild) p.insertBefore(e.firstChild, e); p.removeChild(e); };

    /* --- حجم الخط بالنقطة --- */
    function textParts(r) {
      const root = r.commonAncestorContainer.nodeType === 3 ? r.commonAncestorContainer.parentNode : r.commonAncestorContainer;
      const w = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT), out = [];
      for (let n = w.nextNode(); n; n = w.nextNode()) if (r.intersectsNode(n)) out.push(n);
      const sc = r.startContainer, so = r.startOffset, ec = r.endContainer, eo = r.endOffset, parts = [];
      out.forEach(n => {
        if (/^(TABLE|TBODY|THEAD|TR|UL|OL|COLGROUP)$/.test(n.parentNode.tagName)) return;
        let a = 0, b = n.nodeValue.length;
        if (n === sc) a = so; if (n === ec) b = eo;
        if (b <= a) return;
        let mid = n; if (b < n.nodeValue.length) n.splitText(b); if (a > 0) mid = n.splitText(a);
        parts.push(mid);
      });
      return parts;
    }
    function applySize(pt) {
      pt = Math.max(6, Math.min(60, pt));
      restore(); const s = getSelection(); if (!s.rangeCount || !area.contains(s.anchorNode)) { toast('اضغط داخل النص أو حدّد جزءًا منه أولًا'); return; }
      transact(() => {
        const r = s.getRangeAt(0);
        if (r.collapsed) { // يسري على ما يُكتب بعد المؤشر
          const sp = mk('span'); sp.style.fontSize = pt + 'pt'; sp.textContent = '\u200b'; r.insertNode(sp);
          const nr = doc.createRange(); nr.setStart(sp.firstChild, 1); nr.collapse(true); s.removeAllRanges(); s.addRange(nr); return;
        }
        const parts = textParts(r); if (!parts.length) return;
        parts.forEach(t => {
          const par = t.parentNode;
          if (par.tagName === 'SPAN' && par.childNodes.length === 1 && par !== area) par.style.fontSize = pt + 'pt';
          else { const sp = mk('span'); sp.style.fontSize = pt + 'pt'; par.insertBefore(sp, t); sp.appendChild(t); }
        });
        const f = parts[0].parentNode, l = parts[parts.length - 1].parentNode, nr = doc.createRange();
        nr.setStartBefore(f.tagName === 'SPAN' ? f : parts[0]); nr.setEndAfter(l.tagName === 'SPAN' ? l : parts[parts.length - 1]); s.removeAllRanges(); s.addRange(nr);
      });
    }
    const curSize = () => { const el = curEl(); if (!el) return 0; return Math.round(parseFloat(getComputedStyle(el).fontSize) * 0.75 * 2) / 2; };
    function stepSize(d) {
      const c = curSize() || 14; let i = SIZES.findIndex(x => x >= c - 0.01);
      if (d > 0) { i = SIZES[i] > c + 0.01 ? i : i + 1; i = Math.min(SIZES.length - 1, Math.max(0, i)); }
      else { i = i <= 0 ? 0 : i - 1; }
      applySize(SIZES[i]);
    }

    /* --- أنماط الفقرات --- */
    function applyParaStyle(key) {
      transact(() => blocks().forEach(b => {
        b.querySelectorAll('b,strong').forEach(unwrap);
        b.querySelectorAll('[style]').forEach(e => { e.style.removeProperty('font-size'); if (!e.getAttribute('style')) { e.removeAttribute('style'); if (e.tagName === 'SPAN') unwrap(e); } });
        if (key === 'normal') return;
        const d = STYLE_DEF[key]; if (!d) return;
        const sp = mk('span'); sp.style.fontSize = d.pt + 'pt'; while (b.firstChild) sp.appendChild(b.firstChild);
        if (d.bold) { const bb = mk('b'); bb.appendChild(sp); b.appendChild(bb); } else b.appendChild(sp);
        if (d.al) b.style.textAlign = d.al;
      }));
    }
    function paraEach(fn) { transact(() => blocks().forEach(fn)); }
    const setLine = v => paraEach(b => { if (v) b.style.lineHeight = v; else b.style.removeProperty('line-height'); if (!b.getAttribute('style')) b.removeAttribute('style'); });
    const indentBy = d => paraEach(b => {
      const n = Math.max(0, Math.min(8, (parseInt(b.getAttribute('data-in')) || 0) + d));
      if (n) { b.setAttribute('data-in', n); b.style.marginInlineStart = n * 10 + 'mm'; } else { b.removeAttribute('data-in'); b.style.removeProperty('margin-inline-start'); }
      if (!b.getAttribute('style')) b.removeAttribute('style');
    });
    function firstLine() {
      let all = true; blocks().forEach(b => { if (b.getAttribute('data-fi') !== '1') all = false; });
      paraEach(b => { if (all) { b.removeAttribute('data-fi'); b.style.removeProperty('text-indent'); } else { b.setAttribute('data-fi', '1'); b.style.textIndent = '10mm'; } if (!b.getAttribute('style')) b.removeAttribute('style'); });
    }

    /* --- مسح التنسيق + نسخ التنسيق --- */
    function clearFormat() {
      restore(); const s = getSelection(); if (!s.rangeCount || s.getRangeAt(0).collapsed) { toast('حدّد النص المراد مسح تنسيقه أولًا'); return; }
      try { doc.execCommand('styleWithCSS', false, false); doc.execCommand('removeFormat'); doc.execCommand('unlink'); } catch (e) { /* لا شيء */ }
      finish();
    }
    function readFmt() {
      const el = curEl(); if (!el) return null; const cs = getComputedStyle(el);
      return { font: canonFont(cs.fontFamily), size: curSize(), b: doc.queryCommandState('bold'), i: doc.queryCommandState('italic'), u: doc.queryCommandState('underline'), color: App.cssColor(cs.color) || '#000000' };
    }
    function paintFmt(f) {
      if (f.font) { restore(); doc.execCommand('styleWithCSS', false, true); doc.execCommand('fontName', false, f.font); }
      if (f.size) applySize(f.size);
      restore(); ['b:bold', 'i:italic', 'u:underline'].forEach(x => { const [k, c] = x.split(':'); if (!!f[k] !== doc.queryCommandState(c)) { doc.execCommand('styleWithCSS', false, false); doc.execCommand(c); } });
      doc.execCommand('styleWithCSS', false, true); doc.execCommand('foreColor', false, f.color);
      finish();
    }

    /* --- حالة المؤشر الحالي --- */
    function curEl() { const s = getSelection(); if (!s.rangeCount) return null; let n = s.anchorNode; if (n && n.nodeType === 3) n = n.parentElement; return n && area.contains(n) ? n : null; }

    /* ================= بناء الواجهة ================= */
    const wrap = mk('div', 'rp-wrap'); wrap.setAttribute('data-ui', '');
    const row1 = mk('div', 'rp-row'), row2 = mk('div', 'rp-row');

    const selStyle = mk('select', 'rp-sel rp-style'); selStyle.title = 'نمط الفقرة'; selStyle.setAttribute('aria-label', 'نمط الفقرة');
    selStyle.innerHTML = '<option value="" hidden>النمط</option>' + STYLES.map(x => '<option value="' + x[0] + '">' + x[1] + '</option>').join('');
    selStyle.addEventListener('change', () => { const v = selStyle.value; selStyle.value = ''; if (v) applyParaStyle(v); });

    const selFont = mk('select', 'rp-sel rp-font'); selFont.title = 'نوع الخط'; selFont.setAttribute('aria-label', 'نوع الخط');
    selFont.innerHTML = '<option value="" hidden>نوع الخط</option>' + (App.FONTS || []).map(f => '<option value="' + f[0] + '" style="font-family:' + fontCss(f[0]).replace(/"/g, '') + '">' + shortLabel(f) + '</option>').join('');
    selFont.addEventListener('change', () => { if (selFont.value) { restore(); try { doc.execCommand('styleWithCSS', false, true); doc.execCommand('fontName', false, selFont.value); } catch (e) { /* لا شيء */ } finish(); } });

    const selSize = mk('select', 'rp-sel rp-size'); selSize.title = 'حجم الخط (نقطة)'; selSize.setAttribute('aria-label', 'حجم الخط');
    selSize.innerHTML = '<option value="" hidden>الحجم</option>' + SIZES.map(x => '<option value="' + x + '">' + x + '</option>').join('');
    selSize.addEventListener('change', () => { if (selSize.value) applySize(+selSize.value); });

    const T = (html, title, c, cls) => btn(html, title, () => cmd(c), cls);
    const bB = T('<b>ع</b>', 'عريض (Ctrl+B)', 'bold', 'rp-t'), bI = T('<i>م</i>', 'مائل (Ctrl+I)', 'italic', 'rp-t'), bU = T('<u>ت</u>', 'تسطير (Ctrl+U)', 'underline', 'rp-t');
    const bS = T('<s>ط</s>', 'يتوسطه خط', 'strikeThrough', 'rp-t'), bSub = T('س<sub>٢</sub>', 'نص سفلي', 'subscript', 'rp-t'), bSup = T('س<sup>٢</sup>', 'نص علوي', 'superscript', 'rp-t');
    const bBig = btn('أ<sup>+</sup>', 'تكبير الخط', () => stepSize(1), 'rp-t'), bSmall = btn('أ<sup>−</sup>', 'تصغير الخط', () => stepSize(-1), 'rp-t');

    function colorBtn(kind) {
      const isFore = kind === 'fore', label = isFore ? 'لون الخط' : 'لون التظليل';
      const main = btn(isFore ? '<span class="rp-aa">أ</span>' : '<span class="rp-aa rp-hl">أ</span>', label + ' — اضغط لتطبيق اللون الحالي', null, 'rp-t rp-col');
      const arrow = btn(ic('caret', 12), 'اختيار ' + label, null, 'rp-arrow');
      const setBar = () => main.style.setProperty('--c', isFore ? curColor : curHl);
      const applyC = c => { restore(); doc.execCommand('styleWithCSS', false, true); doc.execCommand(isFore ? 'foreColor' : 'hiliteColor', false, c); finish(); };
      main.addEventListener('click', () => applyC(isFore ? curColor : curHl));
      arrow.addEventListener('click', () => {
        const box = mk('div', 'rp-palbox');
        const auto = mk('button', 'rp-auto', isFore ? 'تلقائي (أسود)' : 'بدون تظليل'); auto.type = 'button';
        auto.addEventListener('mousedown', e => e.preventDefault()); auto.addEventListener('click', () => { Pop.close(); applyC(isFore ? '#000000' : 'transparent'); });
        box.appendChild(auto);
        const grid = mk('div', 'rp-pal');
        PALETTE.forEach(rw => rw.forEach(c => { const sw = mk('button', 'rp-sw'); sw.type = 'button'; sw.style.background = c; sw.title = c; sw.setAttribute('aria-label', c); sw.addEventListener('mousedown', e => e.preventDefault()); sw.addEventListener('click', () => { if (isFore) curColor = c; else curHl = c; setBar(); Pop.close(); applyC(c); }); grid.appendChild(sw); }));
        box.appendChild(grid);
        const lab = mk('label', 'rp-custom', 'لون مخصّص…'); const inp = mk('input'); inp.type = 'color'; inp.value = isFore ? curColor : curHl;
        inp.addEventListener('input', () => { if (isFore) curColor = inp.value; else curHl = inp.value; setBar(); });
        inp.addEventListener('change', () => { Pop.close(); applyC(inp.value); });
        lab.appendChild(inp); box.appendChild(lab);
        Pop.open(arrow, box);
      });
      setBar(); return [main, arrow];
    }
    const [bCol, bColA] = colorBtn('fore'), [bHl, bHlA] = colorBtn('back');

    const bClear = btn(ic('clear'), 'مسح التنسيق (يزيل الخط واللون والتظليل من التحديد)', clearFormat);
    const bPaint = btn(ic('paint'), 'نسخ التنسيق: ضع المؤشر على نص منسَّق ثم اضغط هنا ثم حدّد النص المراد تنسيقه', () => {
      if (painter) { painter = null; bPaint.classList.remove('on'); return; }
      painter = readFmt(); if (!painter) { toast('ضع المؤشر داخل نص منسَّق أولًا'); return; }
      bPaint.classList.add('on'); toast('حدّد الآن النص الذي تريد تطبيق التنسيق عليه');
    });
    area.addEventListener('mouseup', () => {
      if (!painter) return; const s = getSelection(); if (!s.rangeCount || s.isCollapsed || !area.contains(s.anchorNode)) return;
      const f = painter; painter = null; bPaint.classList.remove('on'); keep(); paintFmt(f);
    });

    row1.append(group('النمط والخط', selStyle, selFont, selSize, bBig, bSmall), group('تنسيق الحروف', bB, bI, bU, bS, bSub, bSup), group('الألوان', bCol, bColA, bHl, bHlA), group('أدوات', bClear, bPaint));

    const bAl = [['alR', 'محاذاة لليمين', 'justifyRight'], ['alC', 'توسيط', 'justifyCenter'], ['alL', 'محاذاة لليسار', 'justifyLeft'], ['alJ', 'ضبط (توزيع)', 'justifyFull']].map(x => btn(ic(x[0]), x[1], () => cmd(x[2]), null));
    const bUl = btn(ic('ul'), 'قائمة نقطية', () => cmd('insertUnorderedList')), bOl = btn(ic('ol'), 'قائمة رقمية', () => cmd('insertOrderedList'));
    const bOut = btn(ic('outdent'), 'تقليل المسافة البادئة', () => indentBy(-1)), bIn = btn(ic('indent'), 'زيادة المسافة البادئة', () => indentBy(1)), bFirst = btn(ic('first'), 'مسافة أول السطر (تبديل)', firstLine);
    const selLh = mk('select', 'rp-sel rp-lh'); selLh.title = 'تباعد الأسطر'; selLh.setAttribute('aria-label', 'تباعد الأسطر');
    selLh.innerHTML = LINES.map(x => '<option value="' + x[0] + '"' + (x[0] === '' ? ' hidden' : '') + '>' + x[1] + '</option>').join('') + '<option value="reset">افتراضي</option>';
    selLh.addEventListener('change', () => { const v = selLh.value; if (v === '') return; setLine(v === 'reset' ? '' : v); });
    const bUndo = btn(ic('undo'), 'تراجع (Ctrl+Z)', () => cmd('undo')), bRedo = btn(ic('redo'), 'إعادة (Ctrl+Y)', () => cmd('redo'));
    const bFind = btn(ic('find') + '<span>بحث</span>', 'بحث واستبدال (Ctrl+F)', () => toggleFind(), 'rp-txt');
    const bSym = btn(ic('sym'), 'إدراج رمز', () => {
      const grid = mk('div', 'rp-sym'); SYMBOLS.forEach(ch => { const b = mk('button', 'rp-symb', ch); b.type = 'button'; b.addEventListener('mousedown', e => e.preventDefault()); b.addEventListener('click', () => { restore(); doc.execCommand('insertText', false, ch); finish(); }); grid.appendChild(b); });
      Pop.open(bSym, grid);
    });
    const bDate = btn(ic('cal'), 'إدراج تاريخ اليوم', () => {
      const box = mk('div', 'rp-menu'), now = new Date();
      const fmt = cal => { try { return new Intl.DateTimeFormat('ar-JO-u-nu-latn' + (cal ? '-ca-' + cal : ''), { day: 'numeric', month: 'long', year: 'numeric' }).format(now); } catch (e) { return ''; } };
      [['التاريخ الميلادي', fmt('gregory')], ['التاريخ الهجري', fmt('islamic-umalqura') + ' هـ'], ['اليوم والتاريخ', (() => { try { return new Intl.DateTimeFormat('ar-JO-u-nu-latn', { weekday: 'long' }).format(now) + '، ' + fmt('gregory'); } catch (e) { return ''; } })()]].forEach(([t, v]) => {
        if (!v) return; const b = mk('button', 'rp-mi', '<b>' + t + '</b><small>' + v + '</small>'); b.type = 'button'; b.addEventListener('mousedown', e => e.preventDefault());
        b.addEventListener('click', () => { Pop.close(); restore(); doc.execCommand('insertText', false, v); finish(); }); box.appendChild(b);
      });
      Pop.open(bDate, box);
    });

    const insG = group('إدراج'); // يُملأ بأزرار الجدول والصورة والكشيدة من الشريط الأساسي
    row2.append(group('المحاذاة', ...bAl), group('القوائم والمسافات', bUl, bOl, bOut, bIn, bFirst, selLh), insG, group('رموز وتاريخ', bSym, bDate), group('تحرير', bUndo, bRedo, bFind));
    wrap.append(row1, row2);

    /* نقل أزرار الشريط الأساسي (جدول/صورة/كشيدة) إلى مجموعة الإدراج */
    ['table', 'image', 'kashida'].forEach(a => { const b = $('[data-act="' + a + '"]', bar); if (b) insG.appendChild(b); });
    const kl = $('.k-level', bar); if (kl) insG.appendChild(kl);
    const uk = $('[data-act="unkashida"]', bar); if (uk) insG.appendChild(uk);
    const tb = $('[data-act="table"]', insG); if (tb) tb.innerHTML = ic('table') + '<span>جدول</span>';
    const ib = $('[data-act="image"]', insG); if (ib) ib.innerHTML = ic('image') + '<span>صورة</span>';
    [tb, ib].forEach(b => { if (b) b.classList.add('rp-txt'); });
    $$('[data-act^="kashida"],[data-act="unkashida"]', insG).forEach(b => b.classList.add('rp-txt'));
    bar.insertBefore(wrap, bar.firstChild);

    /* ================= بحث واستبدال ================= */
    const fp = mk('div', 'rp-find'); fp.hidden = true; fp.setAttribute('data-ui', '');
    fp.innerHTML = '<div class="rp-frow"><input type="search" class="rp-fi" placeholder="ابحث عن…" aria-label="نص البحث"><input type="text" class="rp-ri" placeholder="استبدل بـ…" aria-label="نص الاستبدال"></div>' +
      '<div class="rp-frow"><button type="button" class="rp-fb" data-f="prev">السابق</button><button type="button" class="rp-fb" data-f="next">التالي</button><button type="button" class="rp-fb" data-f="rep">استبدال</button><button type="button" class="rp-fb" data-f="all">استبدال الكل</button>' +
      '<label class="rp-fc"><input type="checkbox" class="rp-fl" checked> تجاهل التشكيل والهمزات</label><span class="rp-fn" aria-live="polite"></span><button type="button" class="rp-fb rp-fx" data-f="x" title="إغلاق (Esc)">إغلاق</button></div>';
    rte.insertBefore(fp, area);
    const fi = $('.rp-fi', fp), ri = $('.rp-ri', fp), fl = $('.rp-fl', fp), fn = $('.rp-fn', fp);
    const DIA = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/;
    const nch = (c, loose) => { if (!loose) return c.toLowerCase(); if (DIA.test(c)) return ''; c = c.toLowerCase(); return /[أإآٱ]/.test(c) ? 'ا' : c === 'ى' ? 'ي' : c; };
    let matches = [], cur = -1;
    const hasHL = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight !== 'undefined', HK = 'rp-f-' + instances.length, HC = 'rp-c-' + instances.length;
    function collect() {
      const q = fi.value, loose = fl.checked, out = []; if (!q) return out;
      const nq = Array.from(q).map(c => nch(c, loose)).join(''); if (!nq) return out;
      const w = doc.createTreeWalker(area, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        let s = '', map = []; const v = n.nodeValue;
        for (let i = 0; i < v.length; i++) { const c = nch(v[i], loose); if (c) { s += c; map.push(i); } }
        let from = 0, k;
        while ((k = s.indexOf(nq, from)) >= 0) { const r = doc.createRange(); r.setStart(n, map[k]); r.setEnd(n, map[k + nq.length - 1] + 1); out.push(r); from = k + Math.max(1, nq.length); }
      }
      return out;
    }
    function paintHL() {
      if (hasHL) {
        if (matches.length) { CSS.highlights.set(HK, new Highlight(...matches)); } else CSS.highlights.delete(HK);
        if (matches[cur]) CSS.highlights.set(HC, new Highlight(matches[cur])); else CSS.highlights.delete(HC);
      }
      fn.textContent = !fi.value ? '' : matches.length ? 'النتيجة ' + (cur + 1) + ' من ' + matches.length : 'لا توجد نتائج';
      if (matches[cur]) { const el = matches[cur].startContainer.parentElement; if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); }
    }
    function search(dir, keepIdx) {
      matches = collect();
      if (!matches.length) { cur = -1; paintHL(); return; }
      if (!keepIdx) cur = dir < 0 ? (cur <= 0 ? matches.length - 1 : cur - 1) : (cur + 1 >= matches.length ? 0 : cur + 1);
      else cur = Math.min(Math.max(cur, 0), matches.length - 1);
      paintHL();
    }
    function selectMatch(r) { area.focus({ preventScroll: true }); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    function replaceOne() {
      if (!matches[cur]) { search(1); return; }
      const idx = cur; selectMatch(matches[cur]); doc.execCommand('insertText', false, ri.value); finish();
      cur = idx - 1; search(1);
    }
    function replaceAll() {
      const ms = collect(); if (!ms.length) { toast('لا توجد نتائج للاستبدال'); return; }
      for (let i = ms.length - 1; i >= 0; i--) { selectMatch(ms[i]); doc.execCommand('insertText', false, ri.value); }
      finish(); cur = -1; matches = []; paintHL(); toast('تم استبدال ' + ms.length + ' موضع');
    }
    function toggleFind(force) {
      const open = force == null ? fp.hidden : force; fp.hidden = !open; bFind.classList.toggle('on', open);
      if (open) { const s = getSelection(); if (s.rangeCount && !s.isCollapsed && area.contains(s.anchorNode) && s.toString().length < 60) fi.value = s.toString(); fi.focus(); fi.select(); cur = -1; if (fi.value) search(1); }
      else { matches = []; cur = -1; if (hasHL) { CSS.highlights.delete(HK); CSS.highlights.delete(HC); } fn.textContent = ''; area.focus(); }
    }
    fi.addEventListener('input', () => { cur = -1; search(1); });
    fl.addEventListener('change', () => { cur = -1; search(1); });
    fp.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; const f = b.dataset.f; if (f === 'prev') search(-1); else if (f === 'next') search(1); else if (f === 'rep') replaceOne(); else if (f === 'all') replaceAll(); else toggleFind(false); });
    fp.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); toggleFind(false); } else if (e.key === 'Enter') { e.preventDefault(); if (e.target === ri) replaceOne(); else search(e.shiftKey ? -1 : 1); } });
    area.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && /^[fh]$/i.test(e.key)) { e.preventDefault(); toggleFind(true); } });

    /* ================= شريط الحالة: عدّاد + تكبير ================= */
    const st = mk('div', 'rp-status'); st.setAttribute('data-ui', '');
    st.innerHTML = '<span class="rp-cnt" aria-live="off"></span><span class="rp-zoom"><label>التكبير <input type="range" min="60" max="200" step="10" value="' + zoomPref + '" aria-label="تكبير صندوق الكتابة"></label><output>' + zoomPref + '٪</output></span>';
    rte.appendChild(st);
    const cnt = $('.rp-cnt', st), zr = $('input[type=range]', st), zo = $('output', st);
    const setZoom = z => { zoomPref = z; area.style.zoom = z / 100; zo.textContent = z + '٪'; zr.value = z; try { localStorage.setItem('rteZoom', String(z)); } catch (e) { /* لا شيء */ } };
    zr.addEventListener('input', () => { instances.forEach(i => i.setZoom(+zr.value)); });
    setZoom(zoomPref);
    function count() {
      const t = (area.innerText || '').replace(/\u200b/g, ''), words = (t.match(/\S+/g) || []).length, chars = t.replace(/\s/g, '').length;
      const s = getSelection(); let sel = '';
      if (s.rangeCount && !s.isCollapsed && area.contains(s.anchorNode)) { const w2 = (s.toString().match(/\S+/g) || []).length; sel = ' · المحدّد: ' + w2 + ' كلمة'; }
      cnt.textContent = 'الكلمات: ' + words + ' · الأحرف: ' + chars + sel;
    }

    /* ================= مزامنة حالة الأزرار مع المؤشر ================= */
    const tog = [[bB, 'bold'], [bI, 'italic'], [bU, 'underline'], [bS, 'strikeThrough'], [bSub, 'subscript'], [bSup, 'superscript'], [bUl, 'insertUnorderedList'], [bOl, 'insertOrderedList'], [bAl[0], 'justifyRight'], [bAl[1], 'justifyCenter'], [bAl[2], 'justifyLeft'], [bAl[3], 'justifyFull']];
    function refresh() {
      count();
      const el = curEl(); if (!el) return;
      tog.forEach(([b, c]) => { let on = false; try { on = doc.queryCommandState(c); } catch (e) { /* لا شيء */ } b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      const cs = getComputedStyle(el), f = canonFont(cs.fontFamily); selFont.value = f && selFont.querySelector('option[value="' + f.replace(/"/g, '') + '"]') ? f : '';
      const sz = curSize(); let o = selSize.querySelector('option[data-t]'); if (o) o.remove();
      if (sz) { if (!SIZES.includes(sz)) { o = mk('option', null, String(sz)); o.value = String(sz); o.dataset.t = '1'; selSize.appendChild(o); } selSize.value = String(sz); } else selSize.value = '';
      const blk = el.closest('p,div,li,td,th'); const lh = blk && blk !== area ? blk.style.lineHeight : ''; selLh.value = lh && /^\d*\.?\d+$/.test(lh) && LINES.some(x => x[0] === String(parseFloat(lh))) ? String(parseFloat(lh)) : '';
      bIn.classList.toggle('on', !!(blk && blk.getAttribute('data-in'))); bFirst.classList.toggle('on', !!(blk && blk.getAttribute('data-fi') === '1'));
    }
    doc.addEventListener('selectionchange', () => { keep(); const s = getSelection(); if (s.rangeCount && area.contains(s.anchorNode)) refresh(); });
    area.addEventListener('input', () => { count(); });
    area.addEventListener('keyup', refresh); area.addEventListener('mouseup', refresh);

    /* ================= خط ومقاس المستند الفعليان داخل الصندوق (WYSIWYG) ================= */
    function refreshBase() {
      const s = S(); if (!s) return; const d = s[docKey] || {};
      const font = (docKey === 'circular' && d.bodyFont) ? d.bodyFont : s.font;
      const size = (docKey === 'circular' && d.bodySize > 0) ? d.bodySize : s.bodySize;
      if (font) area.style.fontFamily = fontCss(font); if (size) area.style.fontSize = size + 'pt';
    }
    refreshBase(); count();
    instances.push({ area, refreshBase, setZoom, refresh });
  }

  function refreshAll() { instances.forEach(i => { try { i.refreshBase(); } catch (e) { /* لا شيء */ } }); }
  g.App.rtePro = { mount, refreshAll };
})(window);
