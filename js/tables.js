/* ===== جداول احترافية داخل محرر النص (شبيهة بالإكسل): تحديد نطاق خلايا، دمج/فصل، تنسيق، ترتيب، مجاميع، ولصق بتنسيق المصدر ===== */
(function (g) {
  'use strict';
  const App = g.App, doc = document;
  const num = t => { const s = String(t == null ? '' : t).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776).replace(/[٬,\s]/g, '').replace(/٫/g, '.'); return s !== '' && /^-?\d*\.?\d+$/.test(s) ? parseFloat(s) : null; };
  const fmtN = v => (Math.round(v * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });

  /* ---------- الشبكة (مع مراعاة rowspan/colspan) ---------- */
  function gridOf(table) {
    const rows = Array.from(table.rows), grid = [];
    rows.forEach((tr, r) => {
      grid[r] = grid[r] || []; let c = 0;
      Array.from(tr.cells).forEach(cell => {
        while (grid[r][c]) c++;
        const cs = cell.colSpan || 1, rs = cell.rowSpan || 1;
        for (let i = 0; i < rs; i++) for (let j = 0; j < cs; j++) { grid[r + i] = grid[r + i] || []; grid[r + i][c + j] = cell; }
        cell._r = r; cell._c = c; c += cs;
      });
    });
    return grid;
  }
  const posOf = (grid, cell) => { for (let r = 0; r < grid.length; r++) for (let c = 0; c < (grid[r] || []).length; c++) if (grid[r][c] === cell) return [r, c]; return [0, 0]; };
  const mkCell = (tag, like) => { const td = doc.createElement(tag || 'td'); td.innerHTML = '<br>'; if (like && like.getAttribute('style')) { const st = like.style; ['backgroundColor', 'color', 'textAlign', 'verticalAlign', 'fontSize', 'fontWeight'].forEach(k => { if (st[k]) td.style[k] = st[k]; }); } return td; };
  const ncols = grid => grid.reduce((m, r) => Math.max(m, (r || []).length), 0);

  function attach(area, sync, rte) {
    const bar = doc.createElement('div'); bar.className = 'rte-tbar'; bar.setAttribute('data-ui', ''); bar.setAttribute('contenteditable', 'false'); bar.draggable = false; bar.hidden = true;
    rte.insertBefore(bar, area);
    let sel = [], anchor = null, status = null;
    const tableOf = n => { if (!n) return null; if (n.nodeType === 3) n = n.parentNode; return n.closest ? n.closest('table') : null; };
    const cellAt = n => { if (!n) return null; if (n.nodeType === 3) n = n.parentNode; const c = n.closest ? n.closest('td,th') : null; return c && area.contains(c) ? c : null; };
    const curCell = () => { const s = g.getSelection(); return s.rangeCount ? cellAt(s.anchorNode) : null; };
    const clearSel = () => { sel.forEach(c => c.classList.remove('sel-c')); sel = []; };
    const setSel = cells => { clearSel(); sel = cells; cells.forEach(c => c.classList.add('sel-c')); stat(); };
    const targets = () => sel.length ? sel : (curCell() ? [curCell()] : []);
    function rect(a, b) {
      const t = a.closest('table'), grid = gridOf(t), [r1, c1] = posOf(grid, a), [r2, c2] = posOf(grid, b);
      let R0 = Math.min(r1, r2), R1 = Math.max(r1 + a.rowSpan - 1, r2 + b.rowSpan - 1), C0 = Math.min(c1, c2), C1 = Math.max(c1 + a.colSpan - 1, c2 + b.colSpan - 1);
      const set = new Set(); for (let r = R0; r <= R1; r++) for (let c = C0; c <= C1; c++) if (grid[r] && grid[r][c]) set.add(grid[r][c]);
      return Array.from(set);
    }
    function stat() {
      if (!status) return;
      const cells = sel.length > 1 ? sel : [], nums = cells.map(c => num(c.textContent)).filter(v => v != null);
      status.textContent = nums.length ? 'المجموع: ' + fmtN(nums.reduce((a, b) => a + b, 0)) + '   المتوسط: ' + fmtN(nums.reduce((a, b) => a + b, 0) / nums.length) + '   العدد: ' + nums.length + '   الأكبر: ' + fmtN(Math.max(...nums)) + '   الأصغر: ' + fmtN(Math.min(...nums)) : (cells.length ? 'خلايا محددة: ' + cells.length : '');
    }

    /* ---------- العمليات ---------- */
    const ops = {
      rowA: c => insRow(c, true), rowB: c => insRow(c, false), colR: c => insCol(c, true), colL: c => insCol(c, false),
      delRow() { const c = curCell() || sel[0]; if (!c) return; const t = c.closest('table'), grid = gridOf(t), rs = new Set(); (sel.length ? sel : [c]).forEach(x => { for (let i = 0; i < x.rowSpan; i++) rs.add(posOf(grid, x)[0] + i); });
        Array.from(rs).sort((a, b) => b - a).forEach(r => delRowAt(t, r)); if (!t.rows.length) t.remove(); },
      delCol() { const c = curCell() || sel[0]; if (!c) return; const t = c.closest('table'), grid = gridOf(t), cs = new Set(); (sel.length ? sel : [c]).forEach(x => { for (let i = 0; i < x.colSpan; i++) cs.add(posOf(grid, x)[1] + i); });
        Array.from(cs).sort((a, b) => b - a).forEach(k => delColAt(t, k)); if (!t.rows.length || !ncols(gridOf(t))) t.remove(); },
      delTbl() { const c = curCell() || sel[0]; if (c) c.closest('table').remove(); },
      merge() { if (sel.length < 2) { g.toast('حدّد خلايا متجاورة بالسحب بالماوس ثم اضغط دمج'); return; } const t = sel[0].closest('table'), grid = gridOf(t); let R0 = 1e9, R1 = -1, C0 = 1e9, C1 = -1;
        sel.forEach(x => { const [r, c] = posOf(grid, x); R0 = Math.min(R0, r); C0 = Math.min(C0, c); R1 = Math.max(R1, r + x.rowSpan - 1); C1 = Math.max(C1, c + x.colSpan - 1); });
        const first = grid[R0][C0]; let html = [];
        sel.forEach(x => { if (x !== first) { const tx = x.textContent.trim(); if (tx) html.push(x.innerHTML); x.remove(); } });
        if (html.length) first.innerHTML = (first.textContent.trim() ? first.innerHTML + '<br>' : '') + html.join('<br>');
        first.colSpan = C1 - C0 + 1; first.rowSpan = R1 - R0 + 1; if (first.colSpan === 1) first.removeAttribute('colspan'); if (first.rowSpan === 1) first.removeAttribute('rowspan'); setSel([first]); },
      split() { const cs = targets().filter(c => c.colSpan > 1 || c.rowSpan > 1); if (!cs.length) { g.toast('هذه الخلية غير مدموجة'); return; }
        cs.forEach(c => { const t = c.closest('table'), grid = gridOf(t), [r, k] = posOf(grid, c), rs = c.rowSpan, ccs = c.colSpan; c.removeAttribute('rowspan'); c.removeAttribute('colspan');
          for (let i = 0; i < rs; i++) for (let j = 0; j < ccs; j++) { if (!i && !j) continue; const row = t.rows[r + i]; if (!row) continue;
            const nc = mkCell(i ? 'td' : c.tagName.toLowerCase(), c); const ref = Array.from(row.cells).find(x => x._c != null && x._c > k + j) || null; row.insertBefore(nc, ref); } }); },
      fill(v) { targets().forEach(c => { c.style.backgroundColor = v; }); }, color(v) { targets().forEach(c => { c.style.color = v; }); },
      noFill() { targets().forEach(c => { c.style.backgroundColor = ''; }); },
      bold() { const ts = targets(), on = !ts.every(c => c.style.fontWeight === '700'); ts.forEach(c => { c.style.fontWeight = on ? '700' : ''; }); },
      size(v) { targets().forEach(c => { c.style.fontSize = v ? v + 'pt' : ''; }); },
      al(v) { targets().forEach(c => { c.style.textAlign = v; }); }, va(v) { targets().forEach(c => { c.style.verticalAlign = v; }); },
      borders(v) { const t = (targets()[0] || {}).closest ? targets()[0].closest('table') : null; if (!t) return; if (v === 'all') t.removeAttribute('data-bd'); else t.setAttribute('data-bd', v); },
      header() { const c = targets()[0]; if (!c) return; const tr = c.parentElement, on = !Array.from(tr.cells).every(x => x.tagName === 'TH'); Array.from(tr.cells).forEach(x => { const n = mkCell(on ? 'th' : 'td'); n.innerHTML = x.innerHTML; n.setAttribute('style', x.getAttribute('style') || ''); if (x.colSpan > 1) n.colSpan = x.colSpan; if (x.rowSpan > 1) n.rowSpan = x.rowSpan; x.replaceWith(n); }); },
      zebra() { const c = targets()[0]; if (!c) return; const t = c.closest('table'); const on = !t.hasAttribute('data-zebra'); Array.from(t.rows).forEach((tr, i) => { if (tr.cells[0] && tr.cells[0].tagName === 'TH') return; Array.from(tr.cells).forEach(x => { x.style.backgroundColor = on && i % 2 === 0 ? '#f1f5f9' : ''; }); }); on ? t.setAttribute('data-zebra', '1') : t.removeAttribute('data-zebra'); },
      equal() { const c = targets()[0]; if (!c) return; const t = c.closest('table'), cg = t.querySelector('colgroup'); if (cg) cg.remove(); },
      sortA() { sortBy(false); }, sortD() { sortBy(true); },
      sum() { addTotals('sum'); }, avg() { addTotals('avg'); },
      numRows() { const c = targets()[0]; if (!c) return; const t = c.closest('table'); if (gridOf(t).some(r => r.some(x => x.colSpan > 1 || x.rowSpan > 1))) { g.toast('افصل الخلايا المدموجة أولًا'); return; }
        const rs = Array.from(t.rows), hasHead = rs[0] && rs[0].cells[0] && rs[0].cells[0].tagName === 'TH'; let n = 0;
        rs.forEach((tr, i) => { const isH = hasHead && i === 0, x = mkCell(isH ? 'th' : 'td'); x.innerHTML = isH ? 'م' : String(++n); x.style.textAlign = 'center'; tr.insertBefore(x, tr.firstChild); }); const cg = t.querySelector('colgroup'); if (cg) cg.remove(); },
      clean() { const c = targets()[0]; if (!c) return; const t = c.closest('table'); Array.from(t.rows).forEach(tr => { if (Array.from(tr.cells).every(x => !x.textContent.trim() && !x.querySelector('img') && x.rowSpan === 1)) tr.remove(); }); if (!t.rows.length) t.remove(); },
      clear() { targets().forEach(c => { c.innerHTML = '<br>'; }); },
      copyCsv() { const c = targets()[0]; if (!c) return; const rows = sel.length > 1 ? rowsOf(sel) : Array.from(c.closest('table').rows).map(tr => Array.from(tr.cells).map(x => x.textContent.trim()));
        const tsv = rows.map(r => r.join('\t')).join('\n'); (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(tsv) : Promise.reject()).then(() => g.toast('تم نسخ الجدول — الصقه في إكسل'), () => g.toast('تعذّر النسخ تلقائيًا')); }
    };
    function rowsOf(cells) { const by = new Map(); cells.forEach(c => { const k = c.parentElement; if (!by.has(k)) by.set(k, []); by.get(k).push(c.textContent.trim()); }); return Array.from(by.values()); }
    function insRow(c, above) {
      c = c || curCell(); if (!c) return; const t = c.closest('table'), grid = gridOf(t), [r] = posOf(grid, c), rr = above ? r : r + c.rowSpan - 1, at = above ? r : rr + 1, nr = doc.createElement('tr'), n = ncols(grid);
      for (let k = 0; k < n; k++) { const x = grid[at] && grid[at][k], prev = at > 0 && grid[at - 1] && grid[at - 1][k];
        if (x && prev === x && at > 0 && x._r < at) { if (!nr._seen || nr._seen.indexOf(x) < 0) { x.rowSpan += 1; (nr._seen = nr._seen || []).push(x); } continue; }
        const like = (grid[r] && grid[r][k]) || null; if (like && like.colSpan > 1 && like._c < k) continue; const nc = mkCell('td', like && like.tagName === 'TD' ? like : null); nc.style.fontWeight = ''; nr.appendChild(nc); }
      const ref = t.rows[at] || null; (ref ? ref.parentNode : t.tBodies[0] || t).insertBefore(nr, ref);
    }
    function insCol(c, right) {
      c = c || curCell(); if (!c) return; const t = c.closest('table'), grid = gridOf(t), [, k] = posOf(grid, c), at = right ? k : k + c.colSpan; // RTL: اليمين = الأقل فهرسًا
      const done = new Set(); const rows = Array.from(t.rows);
      rows.forEach((tr, r) => { const x = grid[r] && grid[r][at - 1 + (right ? 1 : 0)] ; const edge = grid[r] && grid[r][right ? k : k + c.colSpan - 1];
        if (edge && !done.has(edge) && edge.colSpan > 1 && ((right && edge._c < k) || (!right && edge._c + edge.colSpan - 1 > k + c.colSpan - 1))) { done.add(edge); edge.colSpan += 1; return; }
        if (edge && done.has(edge)) return; if (edge && edge._r !== r) return;
        const nc = mkCell(edge ? edge.tagName.toLowerCase() : 'td', edge); const ref = right ? edge : (edge ? edge.nextElementSibling : null); if (edge) tr.insertBefore(nc, ref); else tr.appendChild(nc); });
      const cg = t.querySelector('colgroup'); if (cg) cg.remove();
    }
    function delRowAt(t, r) {
      const grid = gridOf(t), tr = t.rows[r]; if (!tr) return; const seen = new Set();
      (grid[r] || []).forEach((cell, k) => { if (!cell || seen.has(cell)) return; seen.add(cell);
        if (cell._r < r) { cell.rowSpan -= 1; if (cell.rowSpan === 1) cell.removeAttribute('rowspan'); }
        else if (cell.rowSpan > 1) { const nx = t.rows[r + 1]; if (nx) { cell.rowSpan -= 1; if (cell.rowSpan === 1) cell.removeAttribute('rowspan'); let ref = null; for (let q = k + cell.colSpan; q < ncols(grid); q++) { const y = grid[r + 1] && grid[r + 1][q]; if (y && y._r === r + 1) { ref = y; break; } } nx.insertBefore(cell, ref); } } });
      tr.remove();
    }
    function delColAt(t, k) {
      const grid = gridOf(t), seen = new Set();
      grid.forEach(row => { const cell = row && row[k]; if (!cell || seen.has(cell)) return; seen.add(cell); if (cell.colSpan > 1) { cell.colSpan -= 1; if (cell.colSpan === 1) cell.removeAttribute('colspan'); } else cell.remove(); });
      const cg = t.querySelector('colgroup'); if (cg) cg.remove();
      Array.from(t.rows).forEach(tr => { if (!tr.cells.length) tr.remove(); });
    }
    function sortBy(desc) {
      const c = curCell() || sel[0]; if (!c) return; const t = c.closest('table'), grid = gridOf(t);
      if (grid.some(r => r.some(x => x.colSpan > 1 || x.rowSpan > 1))) { g.toast('افصل الخلايا المدموجة قبل الترتيب'); return; }
      const k = c.cellIndex, rows = Array.from(t.rows), head = rows[0] && rows[0].cells[0] && rows[0].cells[0].tagName === 'TH' ? rows.shift() : null;
      const val = tr => { const x = tr.cells[k] ? tr.cells[k].textContent.trim() : ''; return [num(x), x]; };
      rows.sort((a, b) => { const A = val(a), B = val(b); let d = A[0] != null && B[0] != null ? A[0] - B[0] : String(A[1]).localeCompare(B[1], 'ar'); return desc ? -d : d; });
      const tb = (head ? head.parentNode : rows[0].parentNode); rows.forEach(r => tb.appendChild(r));
    }
    function addTotals(kind) {
      const c = curCell() || sel[0]; if (!c) return; const t = c.closest('table'), grid = gridOf(t);
      if (grid.some(r => r.some(x => x.colSpan > 1 || x.rowSpan > 1))) { g.toast('افصل الخلايا المدموجة قبل حساب المجاميع'); return; }
      const rows = Array.from(t.rows), n = ncols(grid), nr = doc.createElement('tr'); let any = false;
      for (let k = 0; k < n; k++) { const vals = rows.map(r => r.cells[k] && r.cells[k].tagName === 'TD' ? num(r.cells[k].textContent) : null).filter(v => v != null); const x = mkCell('td'); x.style.fontWeight = '700'; x.style.backgroundColor = '#eef2f7'; x.style.textAlign = 'center';
        if (vals.length >= 1 && vals.length >= rows.length / 2) { const s = vals.reduce((a, b) => a + b, 0); x.textContent = fmtN(kind === 'avg' ? s / vals.length : s); any = true; } nr.appendChild(x); }
      if (!any) { g.toast('لا توجد أعمدة أرقام لحساب المجموع'); return; }
      const first = nr.cells[0]; if (!first.textContent.trim()) first.textContent = kind === 'avg' ? 'المتوسط' : 'الإجمالي';
      (rows[rows.length - 1].parentNode).appendChild(nr);
    }

    /* ---------- شريط الأدوات ---------- */
    const B = (k, label, title, cls) => '<button type="button" data-t="' + k + '" title="' + title + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + label + '</button>';
    bar.innerHTML =
      '<span class="tb-g"><b>جدول</b>' + B('rowA', '↑ صف', 'إضافة صف فوق') + B('rowB', '↓ صف', 'إضافة صف تحت') + B('colR', '→ عمود', 'إضافة عمود على اليمين') + B('colL', '← عمود', 'إضافة عمود على اليسار') + B('delRow', '✕ صف', 'حذف الصف') + B('delCol', '✕ عمود', 'حذف العمود') + B('delTbl', '🗑 جدول', 'حذف الجدول') + '</span>' +
      '<span class="tb-g"><b>خلايا</b>' + B('merge', '⊞ دمج', 'دمج الخلايا المحددة (حدّد بالسحب)') + B('split', '⊟ فصل', 'فصل الخلية المدموجة') + B('header', 'صف عناوين', 'تحويل الصف إلى عناوين/عادي') + B('zebra', 'تظليل متناوب', 'تلوين الصفوف بالتناوب') + '</span>' +
      '<span class="tb-g"><b>تنسيق</b><label title="لون تعبئة الخلية"><svg class="tb-i" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M5 11 12 4l7 7-6 6a2 2 0 0 1-3 0zM20 15s2 2.3 2 3.5a2 2 0 0 1-4 0C18 17.3 20 15 20 15z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg><input type="color" data-t="fill" value="#fff2cc"></label>' + B('noFill', 'بلا تعبئة', 'إزالة لون الخلية') + '<label title="لون النص"><svg class="tb-i" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M5 19 12 4l7 15M8.5 14h7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg><input type="color" data-t="color" value="#c00000"></label>' + B('bold', '<b>B</b>', 'عريض للخلايا') +
      '<select data-t="size" title="حجم الخط"><option value="">حجم</option>' + [8, 9, 10, 11, 12, 14, 16, 18, 20].map(n => '<option>' + n + '</option>').join('') + '</select>' +
      B('al:right', '⇥', 'محاذاة يمين') + B('al:center', '≡', 'توسيط') + B('al:left', '⇤', 'محاذاة يسار') + B('va:top', '⤒', 'أعلى الخلية') + B('va:middle', '↕', 'وسط الخلية رأسيًا') + B('va:bottom', '⤓', 'أسفل الخلية') +
      '<select data-t="borders" title="الحدود"><option value="">الحدود</option><option value="all">كل الحدود</option><option value="outer">إطار خارجي فقط</option><option value="thick">حدود سميكة</option><option value="none">بلا حدود</option></select></span>' +
      '<span class="tb-g"><b>بيانات</b>' + B('sortA', '↑ ترتيب', 'ترتيب تصاعدي حسب العمود') + B('sortD', '↓ ترتيب', 'ترتيب تنازلي حسب العمود') + B('sum', 'Σ مجموع', 'إضافة صف إجمالي للأعمدة الرقمية') + B('avg', 'متوسط', 'إضافة صف متوسط') + B('numRows', 'ترقيم', 'إضافة عمود ترقيم تلقائي (م)') + B('equal', 'تساوي الأعمدة', 'توزيع عرض الأعمدة بالتساوي (اسحب حدود العمود لتغيير عرضه)') + B('clean', 'حذف الفارغ', 'حذف الصفوف الفارغة') + B('clear', 'مسح المحتوى', 'مسح محتوى الخلايا المحددة') + B('copyCsv', '⧉ نسخ للإكسل', 'نسخ الجدول أو التحديد بصيغة تُلصق في إكسل') + '</span>' +
      '<span class="tb-stat" id="tbStat"></span>';
    status = bar.querySelector('.tb-stat');
    const run = (k, v) => { const f = ops[k]; if (!f) return; const c = curCell() || sel[0]; if (!c && !/^(fill|color)$/.test(k)) { g.toast('ضع المؤشر داخل الجدول أولًا'); return; } f(c, v); sync(); refresh(); };
    bar.addEventListener('mousedown', e => { if (!/INPUT|SELECT/.test(e.target.tagName)) e.preventDefault(); });
    bar.addEventListener('click', e => { const b = e.target.closest('button[data-t]'); if (!b) return; const [k, v] = b.dataset.t.split(':'); run(k, v); });
    bar.addEventListener('input', e => { const t = e.target; if (t.type === 'color') run(t.dataset.t, t.value); });
    bar.addEventListener('change', e => { const t = e.target; if (t.tagName === 'SELECT' && t.value !== '') { run(t.dataset.t, t.value); t.value = ''; } });
    const refresh = () => { const on = !!(curCell() || sel.length); bar.hidden = !on; stat(); };
    doc.addEventListener('selectionchange', () => { const s = g.getSelection(); if (s.rangeCount && area.contains(s.anchorNode)) { if (!sel.length || !cellAt(s.anchorNode)) refresh(); else bar.hidden = false; } });
    area.addEventListener('keydown', e => { if (sel.length && !e.ctrlKey && !e.metaKey && !/^Shift|Control|Alt|Meta$/.test(e.key)) clearSel(); });

    /* ---------- تحديد نطاق بالسحب + تغيير عرض الأعمدة ---------- */
    let drag = null, resize = null;
    area.addEventListener('mousedown', e => {
      const c = cellAt(e.target); if (!c) { clearSel(); return; }
      const r = c.getBoundingClientRect();
      if (e.clientX - r.left < 5 && e.button === 0) { // حدّ العمود (يسار الخلية في RTL) → تغيير العرض
        const t = c.closest('table'), grid = gridOf(t), [, k] = posOf(grid, c), kk = k + c.colSpan - 1, n = ncols(grid); if (kk >= n - 1) return;
        let cg = t.querySelector('colgroup'); if (!cg) { cg = doc.createElement('colgroup'); for (let i = 0; i < n; i++) { const col = doc.createElement('col'); col.style.width = (100 / n) + '%'; cg.appendChild(col); } t.insertBefore(cg, t.firstChild); }
        e.preventDefault(); resize = { t, cg, k: kk, x: e.clientX, w0: parseFloat(cg.children[kk].style.width), w1: parseFloat(cg.children[kk + 1].style.width), tw: t.getBoundingClientRect().width }; return;
      }
      if (e.shiftKey && anchor && anchor.closest('table') === c.closest('table')) { e.preventDefault(); setSel(rect(anchor, c)); return; }
      anchor = c; drag = { c, moved: false }; if (sel.length) clearSel();
    });
    area.addEventListener('mousemove', e => {
      if (resize) { const dx = (e.clientX - resize.x) / resize.tw * 100; // RTL: السحب لليسار يوسّع العمود الأيمن
        const a = Math.max(4, Math.min(resize.w0 + resize.w1 - 4, resize.w0 - dx)); resize.cg.children[resize.k].style.width = a.toFixed(2) + '%'; resize.cg.children[resize.k + 1].style.width = (resize.w0 + resize.w1 - a).toFixed(2) + '%'; return; }
      const c = cellAt(e.target);
      if (!drag) { if (c) { const r = c.getBoundingClientRect(); area.style.cursor = e.clientX - r.left < 5 ? 'col-resize' : ''; } else area.style.cursor = ''; return; }
      if (c && c !== drag.c && c.closest('table') === drag.c.closest('table')) { drag.moved = true; setSel(rect(drag.c, c)); g.getSelection().removeAllRanges(); }
    });
    doc.addEventListener('mouseup', () => { if (resize) { resize = null; sync(); } if (drag) { drag = null; refresh(); } });

    /* ---------- اختصار Tab / لصق ---------- */
    function cellMatrix(html, plain) {
      if (html) { const m = App.tables.parseTable(html); if (m) return m; }
      if (plain && (/\t/.test(plain) || /\n./.test(plain.replace(/\r/g, '').replace(/\n$/, '')))) return plain.replace(/\r/g, '').replace(/\n$/, '').split('\n').map(l => l.split('\t').map(t => ({ html: App.esc(t) })));
      return null;
    }
    function pasteGrid(c, mx) {
      const t = c.closest('table');
      let grid = gridOf(t), [r0, c0] = posOf(grid, c);
      const needRows = r0 + mx.length, needCols = c0 + Math.max(...mx.map(r => r.length));
      while (t.rows.length < needRows) { const nr = doc.createElement('tr'); for (let k = 0; k < ncols(gridOf(t)); k++) nr.appendChild(mkCell('td')); (t.tBodies[0] || t).appendChild(nr); }
      let cg = ncols(gridOf(t)); while (cg < needCols) { Array.from(t.rows).forEach(tr => tr.appendChild(mkCell('td'))); cg++; const g0 = t.querySelector('colgroup'); if (g0) g0.remove(); }
      grid = gridOf(t);
      mx.forEach((row, i) => row.forEach((cell, j) => { const x = grid[r0 + i] && grid[r0 + i][c0 + j]; if (!x) return; x.innerHTML = cell.html || '<br>'; ['backgroundColor', 'color', 'textAlign', 'verticalAlign', 'fontWeight'].forEach(k => { x.style[k] = (cell.st && cell.st[k]) || ''; }); }));
    }
    /* الإفلات (سحب نص من أي مكان): يُنظَّف كاللصق، ولا تدخل عناصر الواجهة */
    area.addEventListener('dragover', e => { if (e.dataTransfer && /text\/html|text\/plain/.test((e.dataTransfer.types || []).join())) e.preventDefault(); });
    area.addEventListener('drop', e => {
      const dt = e.dataTransfer; if (!dt || (dt.files && dt.files.length)) return;
      const html = dt.getData('text/html'), txt = dt.getData('text/plain'); if (!html && !txt) return;
      e.preventDefault(); e.stopPropagation();
      let r = null; if (doc.caretRangeFromPoint) r = doc.caretRangeFromPoint(e.clientX, e.clientY); else if (doc.caretPositionFromPoint) { const cp = doc.caretPositionFromPoint(e.clientX, e.clientY); if (cp) { r = doc.createRange(); r.setStart(cp.offsetNode, cp.offset); } }
      if (r && area.contains(r.startContainer)) { const s = g.getSelection(); s.removeAllRanges(); s.addRange(r); } else area.focus();
      doPaste(html, txt, false);
    });
    /* حارس: أي عنصر واجهة يتسلل إلى الصندوق يُحذف فورًا قبل الحفظ */
    area.addEventListener('input', () => { if (App.purgeUI(area)) sync(); });
    let plainNext = false;
    area.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'v') plainNext = true; });
    area.addEventListener('paste', e => {
      e.preventDefault(); e.stopImmediatePropagation();
      const cd = e.clipboardData || g.clipboardData, html = cd.getData('text/html'), txt = cd.getData('text/plain'), plain = plainNext; plainNext = false;
      doPaste(html, txt, plain);
    }, true);
    function doPaste(html, txt, plain) {
      const c = curCell();
      if (!plain && c) { const mx = cellMatrix(html, txt); if (mx && (mx.length > 1 || mx[0].length > 1)) { pasteGrid(c, mx); sync(); g.toast('تم لصق البيانات داخل الجدول'); return; } }
      if (plain || !html) { const parts = (txt || '').replace(/\r/g, '').split('\n'); const h = parts.map(l => '<p>' + (App.esc(l) || '<br>') + '</p>').join(''); doc.execCommand('insertHTML', false, c && parts.length === 1 ? App.esc(parts[0]) : h); sync(); return; }
      const clean = App.tables.cleanPaste(html); doc.execCommand('insertHTML', false, clean); sync();
    }
    bar._paste = doPaste;
    return { refresh, doPaste };
  }

  /* ---------- لصق بتنسيق المصدر: يحلّ أنماط المصدر (إكسل/وورد/ويب) بالأنماط المحسوبة ثم يبني HTML نظيفًا ---------- */
  function sandbox(html) {
    const f = doc.createElement('iframe'); f.setAttribute('sandbox', 'allow-same-origin'); f.style.cssText = 'position:fixed;left:-9999px;top:0;width:900px;height:600px;visibility:hidden';
    doc.body.appendChild(f); const d = f.contentDocument; d.open(); d.write(html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<img[^>]*>/gi, '')); d.close(); return { d, w: f.contentWindow, done: () => f.remove() };
  }
  function styleOf(el, w) {
    const cs = w.getComputedStyle(el), o = {};
    const col = App.cssColor(cs.color); if (col && col !== '#000000') o.color = col;
    const bg = App.cssColor(cs.backgroundColor); if (bg && bg !== '#ffffff') o.backgroundColor = bg;
    if (+cs.fontWeight >= 600 || cs.fontWeight === 'bold') o.fontWeight = '700'; if (cs.fontStyle === 'italic') o.fontStyle = 'italic';
    if (/underline/.test(cs.textDecorationLine || cs.textDecoration || '')) o.u = true;
    const ta = cs.textAlign; if (/^(center|left|right|justify)$/.test(ta)) o.textAlign = ta; else if (ta === 'start' || ta === 'end') { /* افتراضي */ }
    const va = (el.style && el.style.verticalAlign) || el.getAttribute('valign') || ''; if (/^(top|middle|bottom)$/.test(va)) o.verticalAlign = va;
    return o;
  }
  const cssOf = o => (o.color ? 'color:' + o.color + ';' : '') + (o.backgroundColor ? 'background-color:' + o.backgroundColor + ';' : '') + (o.textAlign ? 'text-align:' + o.textAlign + ';' : '') + (o.verticalAlign ? 'vertical-align:' + o.verticalAlign + ';' : '');
  /* نص بخط رموز (Wingdings/Symbol/Webdings…) يتحوّل عند اللصق إلى حروف لاتينية غريبة (À) فلا يُنقل */
  const SYM_FONT = /(^|[\s,"'])(symbol|wingdings(\s?[23])?|webdings|marlett|mt extra)($|[\s,"'])/i;
  const isSymbolRun = (n, w) => { const st = n.getAttribute('style') || ''; if (/mso-char-type:\s*symbol|mso-symbol-font-family/i.test(st)) return true; try { return SYM_FONT.test(w.getComputedStyle(n).fontFamily || ''); } catch (e) { return false; } };
  function inlineHTML(node, w, inheritCol) {
    let out = '';
    node.childNodes.forEach(n => {
      if (n.nodeType === 3) { out += App.esc(App.cleanText(n.nodeValue).replace(/[\r\n\t  ]+/g, ' ')); return; }
      if (n.nodeType !== 1) return; const tg = n.tagName;
      if (tg === 'BR') { out += '<br>'; return; }
      if (/^(META|LINK)$/.test(tg) || App.isUI(n) || /mso-list:\s*ignore/i.test(n.getAttribute('style') || '') || isSymbolRun(n, w)) return;
      if (/^(P|DIV|LI|H[1-6]|TR)$/.test(tg)) { out += inlineHTML(n, w) + '<br>'; return; }
      let r = inlineHTML(n, w); if (!r) return; const o = styleOf(n, w);
      const own = {}; if (tg === 'A') { o.color = ''; o.u = false; } if (o.color && o.color !== inheritCol) own.color = o.color; if (o.backgroundColor && !/^(TD|TH|TABLE|TR)$/.test(tg)) own.backgroundColor = o.backgroundColor;
      const css = (own.color ? 'color:' + own.color + ';' : '') + (own.backgroundColor ? 'background-color:' + own.backgroundColor + ';' : '');
      if (css) r = '<span style="' + css + '">' + r + '</span>'; if (o.u) r = '<u>' + r + '</u>'; if (o.fontStyle) r = '<i>' + r + '</i>'; if (o.fontWeight && (tg === 'B' || tg === 'STRONG' || tg === 'SPAN' || tg === 'FONT' || /^H/.test(tg))) r = '<b>' + r + '</b>';
      out += r;
    });
    return out.replace(/(<br>)+$/, '');
  }
  function blockHTML(node, w) {
    let out = '', buf = '';
    const flush = () => { if (buf.replace(/<br>|\s/g, '')) out += '<p>' + buf.replace(/^(<br>)+|(<br>)+$/g, '') + '</p>'; buf = ''; };
    node.childNodes.forEach(n => {
      if (n.nodeType === 3) { buf += App.esc(App.cleanText(n.nodeValue).replace(/[\r\n\t  ]+/g, ' ')); return; }
      if (n.nodeType !== 1) return; const tg = n.tagName;
      if (/^(META|LINK)$/.test(tg) || App.isUI(n) || /mso-list:\s*ignore/i.test(n.getAttribute('style') || '') || isSymbolRun(n, w)) return;
      if (tg === 'TABLE') { flush(); out += tableHTML(n, w); return; }
      if (/^(UL|OL)$/.test(tg)) { flush(); out += '<' + tg.toLowerCase() + '>' + Array.from(n.children).filter(x => x.tagName === 'LI').map(li => '<li>' + inlineHTML(li, w) + '</li>').join('') + '</' + tg.toLowerCase() + '>'; return; }
      if (/^(P|DIV|H[1-6]|LI|BLOCKQUOTE|SECTION|ARTICLE|CENTER)$/.test(tg)) { flush(); if (n.querySelector('table,ul,ol,p,div')) { out += blockHTML(n, w); } else { const o = styleOf(n, w), h = inlineHTML(n, w); if (h.replace(/<br>|\s/g, '')) { const al = o.textAlign && o.textAlign !== 'right' ? ' style="text-align:' + o.textAlign + '"' : ''; let hh = h; if (o.color) hh = '<span style="color:' + o.color + ';">' + hh + '</span>'; if (o.fontWeight || /^H/.test(tg)) hh = '<b>' + hh + '</b>'; out += '<p' + al + '>' + hh + '</p>'; } } return; }
      buf += inlineHTML({ childNodes: [n] }, w);
    });
    flush(); return out;
  }
  function tableHTML(t, w) {
    let out = '<table>';
    const cols = t.querySelectorAll('col'); 
    Array.from(t.rows).forEach(tr => {
      out += '<tr>';
      Array.from(tr.cells).forEach(c => {
        const o = styleOf(c, w), tag = c.tagName.toLowerCase(), cs = c.colSpan > 1 ? ' colspan="' + c.colSpan + '"' : '', rs = c.rowSpan > 1 ? ' rowspan="' + c.rowSpan + '"' : '';
        let h = inlineHTML(c, w, o.color) || '<br>'; if (o.fontWeight && tag === 'td') h = '<b>' + h + '</b>'; if (o.fontStyle) h = '<i>' + h + '</i>';
        const st = cssOf(Object.assign({}, o, { color: o.color })); out += '<' + tag + cs + rs + (st ? ' style="' + st + '"' : '') + '>' + h + '</' + tag + '>';
      });
      out += '</tr>';
    });
    return out + '</table><p><br></p>';
  }
  function cleanPaste(html) {
    const sb = sandbox(html);
    try { const bodyEl = sb.d.body, frag = sb.d.querySelector('body'); let h = blockHTML(frag, sb.w); if (!h) h = '<p>' + inlineHTML(frag, sb.w) + '</p>'; return h; } finally { sb.done(); }
  }
  /** مصفوفة خلايا من أول جدول في HTML الحافظة (للصق داخل جدول بنفس الشبكة) */
  function parseTable(html) {
    if (!/<table/i.test(html)) return null;
    const sb = sandbox(html);
    try { const t = sb.d.querySelector('table'); if (!t) return null;
      return Array.from(t.rows).map(tr => Array.from(tr.cells).map(c => { const o = styleOf(c, sb.w); let h = inlineHTML(c, sb.w, o.color) || ''; if (o.fontWeight) h = '<b>' + h + '</b>'; return { html: h, st: { backgroundColor: o.backgroundColor, color: o.color, textAlign: o.textAlign, verticalAlign: o.verticalAlign } }; })); } finally { sb.done(); }
  }

  g.App = Object.assign(App, { tables: { attach, cleanPaste, parseTable, num } });
})(window);
