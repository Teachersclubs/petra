/* ===== واجهة التطبيق: الربط والتبويبات والمعاينة والتصدير ===== */
(function () {
  'use strict';
  const App = window.App;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  let S = App.build(null);
  App.getState = () => S;
  const PAGE_H = 1122.52; // 297mm
  let zoom = 1, fitMode = true;

  /* ---------- تنبيه ---------- */
  let toastT;
  window.toast = function (msg, ms) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms || 2800);
  };

  /* ---------- الحفظ والعرض ---------- */
  let raf = 0;
  function changed() {
    App.save(S);
    if (App.rtePro) App.rtePro.refreshAll();
    if (S.activeDoc === 'edit') { App.editor.pull(); return; }
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(renderPreview);
  }

  window.addEventListener('wm-ready', () => { try { renderPreview(); } catch (e) { /* لا شيء */ } });

  function renderPreview() {
    const sheet = $('#sheet');
    const r = App.renderDoc(S, S.activeDoc);
    App.lastEff = r.eff;
    sheet.setAttribute('style', r.style);
    sheet.classList.toggle('land', !!r.land); sheet.classList.toggle('bare', !!r.bare);
    sheet.innerHTML = '<div class="sheet-main">' + r.main + '</div><div class="sheet-foot">' + r.foot + '</div>';
    $('#copySheets').innerHTML = App.variants(S, S.activeDoc).slice(1).map((v, i) => {
      const c = App.renderDoc(S, S.activeDoc, i + 1);
      return '<div class="sheet copy' + (c.land ? ' land' : '') + '" style="' + c.style.replace(/"/g, '&quot;') + '"><div class="sheet-main">' + c.main + '</div><div class="sheet-foot">' + c.foot + '</div></div>';
    }).join('');
    $('#attSheets').innerHTML = App.attachPagesHTML(App.attach.flat(S.activeDoc)).map(h => '<div class="sheet att">' + h + '</div>').join('');
    markSel();
    applyZoom(true);
  }

  function applyZoom(measure) {
    const sheet = $('#sheet'), holder = $('#sheetHolder');
    if (fitMode) {
      const avail = $('#previewScroll').clientWidth - 32;
      zoom = Math.max(0.3, Math.min(1, avail / (S.activeDoc === 'cert' ? 1123 : 794)));
    }
    if (measure && S.activeDoc === 'cert') {
      holder.style.zoom = 1; sheet.style.minHeight = '';
      $('#pageInfo') && ($('#pageInfo').textContent = '');
      $('.preview-bar > span').innerHTML = 'معاينة مباشرة · A4 أفقي';
    } else if (measure) {
      holder.style.zoom = 1; sheet.style.minHeight = '';
      const h = sheet.offsetHeight;
      const pages = Math.max(1, Math.ceil((h - 2) / PAGE_H));
      sheet.style.minHeight = (pages * PAGE_H) + 'px';
      $('#pageInfo') && ($('#pageInfo').textContent = pages > 1 ? pages + ' صفحات' : '');
      const bar = $('.preview-bar > span');
      const eff = App.lastEff;
      bar.innerHTML = 'معاينة مباشرة · A4' + (pages > 1 ? ' · ' + pages + ' صفحات' : '') +
        ((S.onePage || ((S.activeDoc === 'delegation' || S.activeDoc === 'members') && S[S.activeDoc].fitOne)) && eff ? (eff.fits ? (eff.scale < 1 ? ' · <small>ضُبط على صفحة واحدة</small>' : '') : ' · <span class="warn-fit">تعذّر حصر المستند في صفحة واحدة</span>') : '');
    }
    holder.style.zoom = zoom;
    $('#zoomVal').textContent = Math.round(zoom * 100) + '%';
  }

  /* ---------- ربط الحقول ---------- */
  function readEl(el) {
    if (el.type === 'checkbox') return el.checked;
    if (el.type === 'number' || el.type === 'range') return el.value === '' ? 0 : +el.value;
    return el.value;
  }
  function writeEl(el, v) {
    if (el.type === 'checkbox') el.checked = !!v;
    else if (el !== document.activeElement || el.value !== String(v)) el.value = v == null ? '' : v;
  }

  function refreshControls(skip) {
    $$('[data-bind]').forEach(el => { if (el !== skip) writeEl(el, App.getPath(S, el.dataset.bind)); });
    $$('[data-doc-bind]').forEach(el => { if (el !== skip) writeEl(el, App.getPath(S, el.dataset.docBind)); });
    $$('[data-out]').forEach(o => { o.textContent = S[o.dataset.out]; });
    $$('[data-cert-only]').forEach(el => { el.hidden = (S.cert.tpl === 'canva') !== (el.dataset.certOnly === 't2'); });
    { const ts = $('#certTplSel'); if (ts) ts.value = S.cert.tpl; $$('[data-cert-tpl]').forEach(b => b.classList.toggle('on', b.dataset.certTpl === S.cert.tpl)); }
    $$('[data-show-if]').forEach(el => { el.hidden = !App.getPath(S, el.dataset.showIf); });
    $$('[data-hide-if]').forEach(el => { el.hidden = !!App.getPath(S, el.dataset.hideIf); });
    renderHonorList();
    $$('[data-gender-hint]').forEach(el => { el.textContent = 'الصيغة المعتمدة الآن: ' + App.certGen.hintText(S); });
    $$('[data-auto-prev]').forEach(el => { const G = App.certGen, nm = S.cert.name; el.textContent = S.cert.tpl === 'canva' ? G.bodyAddr(S, nm, App.T2_TXT_DEF.body.replace('نادي معلمي البترا', App.certClub(S))).split('\n')[0] : G.classicBody(S, nm); });
    $$('[data-out-path]').forEach(o => { o.textContent = App.getPath(S, o.dataset.outPath); });
    $$('.people-card').forEach(card => {
      const P = S.people[card.dataset.person];
      $$('.img-slot', card).forEach(slot => {
        const url = slot.dataset.kind === 'sign' ? P.signImg : P.stampImg;
        const img = $('img', slot), em = $('em', slot);
        img.hidden = !url; em.hidden = !!url; if (url) img.src = url;
        $('[data-remove]', slot).hidden = !url;
        $('label.btn', slot).firstChild.nodeValue = (url ? 'استبدال ' : 'رفع ') + (slot.dataset.kind === 'sign' ? 'توقيع' : 'ختم');
      });
    });
    const ps = $('#persistState');
    if (ps) {
      ps.textContent = 'الحفظ الدائم مفعّل: تُحفظ البيانات تلقائيًا وتبقى بعد إغلاق الموقع' + (App.isPersisted() ? ' (تخزين محمي من المسح التلقائي).' : '.');
    }
    ['ministry', 'club'].forEach(k => {
      const card = $('.logo-card[data-logo="' + k + '"]');
      const L = S.logos[k], img = $('img', card), em = $('em', card);
      img.hidden = !L.data; em.hidden = !!L.data;
      if (L.data) img.src = L.data;
    });
    dgSync(); mbSync(); dsbSync();
  }

  function onInput(el, path) {
    const v = readEl(el);
    App.setPath(S, path, v);
    if (path === 'assign.assignDate') S.assign.assignDateText = '';
    if (path === 'claim.claimDate') S.claim.claimDateText = '';
    if (path === 'disburse.meetingDate') S.disburse.meetingDateText = '';
    if (path === 'disburse.cols') S.disburse.cols = +v || 3;
    if (path === 'leave.date') S.leave.dateManual = true;
    if (path === 'leave.days') S.leave.daysManual = true;
    if (/^leave\.(start|end|startTime|endTime)$/.test(path)) { const l = S.leave; if (!l.daysManual) l.days = App.leave.calcDays(l.start, l.end, l.startTime, l.endTime); }
    const m = /^(letter|internal|thanks|circular|assign|claim|disburse|delegation|members|cert)\.(date|hijri|showHijri)$/.exec(path);
    if (m) {
      const d = S[m[1]];
      if (m[2] === 'date') { d.dateManual = true; if (!d.hijriManual) d.hijri = App.formatHijri(v); }
      else if (m[2] === 'hijri') { d.hijriManual = v.trim() !== ''; if (!d.hijriManual) d.hijri = App.formatHijri(d.date); }
      else if (v && !d.hijri) d.hijri = App.formatHijri(d.date);
    }
    if (el.hasAttribute && el.hasAttribute('data-geo') && !acceptGeo(path === 'people.protect')) { refreshControls(); return; }
    if (path === 'cert.q_body_t') S.cert.bodyAuto = false;
    if (path === 'cert.textAuto' && !v) S.cert.text = App.certGen.classicBody(Object.assign({}, S, { cert: Object.assign({}, S.cert, { textAuto: true }) }), S.cert.name);
    if (path === 'cert.bodyAuto' && !v) S.cert.q_body_t = App.certGen.bodyAddr(S, S.cert.name, App.T2_TXT_DEF.body.replace('نادي معلمي البترا', App.certClub(S)));
    if (path === 'font' || path === 'footer.font' || /^(letter|internal|disburse)\.font[A-Z]/.test(path)) applyFonts();
    refreshControls(el);
    changed();
  }

  function bindNudge() {
    const lim0 = { 'thanks.toY': [-30, 80], 'thanks.toX': [-40, 40], 'cert.logoX': [-120, 120], 'cert.logoY': [-10, 120] };
    ['club', 'title', 'text', 'name', 'main'].forEach(k => { lim0['cert.' + k + 'X'] = [-120, 120]; lim0['cert.' + k + 'Y'] = [-60, 120]; });
    const lim = new Proxy(lim0, { get: (t, p) => t[p] || (/^cert\.q_.*_[xy]$/.test(p) || /^cert\.date[XY]$/.test(p) ? [-150, 150] : /\.(subY|salamY)$/.test(p) ? [-30, 80] : [-60, 60]) });
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-nudge]');
      if (b) {
        const p = b.dataset.nudge, st = +($('#posStep') && $('#posStep').value) || 1, [lo, hi] = lim[p];
        const v = Math.max(lo, Math.min(hi, Math.round(((+App.getPath(S, p) || 0) + (+b.dataset.d) * st) * 10) / 10));
        App.setPath(S, p, v); refreshControls(); changed(); return;
      }
      const rs = e.target.closest('[data-nudge-reset]');
      if (rs) { S.thanks.toX = 0; S.thanks.toY = 0; refreshControls(); changed(); return; }
      const ct = e.target.closest('[data-cert-tpl]');
      if (ct) { applyCertTpl(ct.dataset.certTpl); return; }
      const rc = e.target.closest('[data-cert-reset]');
      if (rc) { const k = rc.dataset.certReset || 'logo';  S.cert[k + 'X'] = k === 'date' ? -76 : 0; S.cert[k + 'Y'] = 0; refreshControls(); changed(); return; }
      const rt = e.target.closest('[data-t2-reset]');
      if (rt) { S.cert['q_' + rt.dataset.t2Reset + '_x'] = 0; S.cert['q_' + rt.dataset.t2Reset + '_y'] = 0; refreshControls(); changed(); return; }
      const rs2 = e.target.closest('[data-sub-reset]');
      if (rs2) { const d = S[rs2.dataset.subReset]; d.subX = 0; d.subY = 0; refreshControls(); changed(); }
    });
  }
  function applyCertTpl(id) {
    const t = App.CERT_TPLS.find(x => x.id === id); if (!t) return;
    S.cert.tpl = id; S.cert.clubColor = t.c.club; S.cert.titleColor = t.c.title; S.cert.textColor = t.c.text; S.cert.nameColor = t.c.text; S.cert.mainColor = t.c.text;
    refreshControls(); changed();
  }

  /* سحب عناصر القالب الذهبي بالفأرة على المعاينة */
  function setupT2Drag() {
    let st = null;
    document.addEventListener('pointerdown', e => {
      const el = e.target.closest && e.target.closest('.cert.t2 .t2e[data-el]');
      if (!el || e.button || !S) return;
      const sheet = el.closest('.cert'), rect = sheet.getBoundingClientRect(), id = el.dataset.el;
      st = { id, el, x: e.clientX, y: e.clientY, k: 297 / rect.width, ox: +S.cert['q_' + id + '_x'] || 0, oy: +S.cert['q_' + id + '_y'] || 0, l0: parseFloat(el.style.left), t0: parseFloat(el.style.top), dx: 0, dy: 0 };
      try { el.setPointerCapture(e.pointerId); } catch (x) { /* لا شيء */ }
      e.preventDefault();
    });
    document.addEventListener('pointermove', e => {
      if (!st) return;
      st.dx = (e.clientX - st.x) * st.k; st.dy = (e.clientY - st.y) * st.k;
      st.el.style.left = (st.l0 + st.dx) + 'mm'; st.el.style.top = (st.t0 + st.dy) + 'mm';
    });
    const end = () => {
      if (!st) return;
      const q = v => Math.round(v * 2) / 2, id = st.id;
      if (Math.abs(st.dx) + Math.abs(st.dy) > 0.2) {
        S.cert['q_' + id + '_x'] = q(st.ox + st.dx); S.cert['q_' + id + '_y'] = q(st.oy + st.dy);
        st = null; refreshControls(); changed();
      } else st = null;
    };
    document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
  }
  function bindAll() {
    setupT2Drag();
    bindNudge();
    document.addEventListener('input', e => {
      const el = e.target;
      if (el.dataset && el.dataset.bind) onInput(el, el.dataset.bind);
      else if (el.dataset && el.dataset.docBind) onInput(el, el.dataset.docBind);
    });
    document.addEventListener('change', e => {
      const el = e.target;
      if (el.id === 'certTplSel') { applyCertTpl(el.value); return; }
      if (el.type === 'checkbox' || el.tagName === 'SELECT') {
        if (el.dataset.bind) onInput(el, el.dataset.bind);
        else if (el.dataset.docBind) onInput(el, el.dataset.docBind);
      }
    });
  }

  /* ---------- محرر النص المنسق ---------- */
  /* أزرار الشريط الأساسي (الجدول/الصورة/الكشيدة)؛ بقية أدوات التنسيق تبنيها js/rte-pro.js بالعربية على طراز Atlantis */
  const RTE_BTNS = [
    ['table', '▦ جدول', 'إدراج جدول'],
    ['image', '🖼 صورة', 'إدراج صورة داخل النص'],
    ['kashida', 'ـــ كشيدة', 'مدّ الحرف (كشيدة): ضع المؤشر داخل الكلمة أو حدّد نصًا ثم اضغط'],
    ['unkashida', 'إزالة الكشيدة', 'إزالة الكشيدة من التحديد أو بجوار المؤشر']
  ];

  /* ---------- الكشيدة (التطويل) ---------- */
  let KLEVEL = 1;
  const AR = /[\u0621-\u064A]/;
  const NOJOIN = /[\u0621\u0622\u0623\u0624\u0625\u0627\u062F\u0630\u0631\u0632\u0648\u0629\u0649]/; // حروف لا تتصل بما بعدها
  function kashidaText(t, n) {
    n = n || KLEVEL;
    return t.replace(/[\u0621-\u064A\u0640\u064B-\u065F]{3,}/g, w => {
      const ch = Array.from(w); let best = -1, mid = ch.length / 2, bd = 1e9;
      for (let i = 0; i < ch.length - 1; i++) {
        const a = ch[i], b = ch[i + 1];
        if (!AR.test(a) || NOJOIN.test(a) || !AR.test(b) || b === '\u0640') continue;
        if (a === '\u0640' ) continue;
        const d = Math.abs(i + 0.5 - mid); if (d < bd) { bd = d; best = i; }
      }
      if (best < 0) return w;
      ch.splice(best + 1, 0, ...Array(n).fill('\u0640'));
      return ch.join('');
    });
  }
  function textNodesIn(range) {
    const out = [], root = range.commonAncestorContainer.nodeType === 3 ? range.commonAncestorContainer.parentNode : range.commonAncestorContainer;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) if (range.intersectsNode(n)) out.push(n);
    return out;
  }
  function applyKashida(area, remove) {
    const sel = getSelection();
    if (!sel.rangeCount || !area.contains(sel.anchorNode)) { area.focus(); return false; }
    const r = sel.getRangeAt(0);
    if (r.collapsed) {
      if (remove) {
        const n = r.startContainer, o = r.startOffset;
        if (n.nodeType !== 3) return false;
        const v = n.nodeValue;
        if (v[o - 1] === '\u0640') { n.nodeValue = v.slice(0, o - 1) + v.slice(o); r.setStart(n, o - 1); r.collapse(true); }
        else if (v[o] === '\u0640') { n.nodeValue = v.slice(0, o) + v.slice(o + 1); }
        else return false;
      } else document.execCommand('insertText', false, '\u0640'.repeat(KLEVEL));
      return true;
    }
    let changed = false, first = null, last = null, so = 0, eo = 0;
    textNodesIn(r).forEach(n => {
      const s = n === r.startContainer ? r.startOffset : 0, e = n === r.endContainer ? r.endOffset : n.nodeValue.length;
      const v = n.nodeValue, mid = v.slice(s, e);
      const nm = remove ? mid.replace(/\u0640/g, '') : kashidaText(mid);
      if (nm !== mid) { n.nodeValue = v.slice(0, s) + nm + v.slice(e); changed = true; }
      if (!first) { first = n; so = s; }
      last = n; eo = s + nm.length;
    });
    if (first) { try { const nr = document.createRange(); nr.setStart(first, so); nr.setEnd(last, Math.min(eo, last.nodeValue.length)); sel.removeAllRanges(); sel.addRange(nr); } catch (x) { /* لا شيء */ } }
    return changed;
  }

  /* ---------- صورة داخل النص ---------- */
  function readImageFile(file) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onerror = rej;
      fr.onload = () => {
        const im = new Image();
        im.onerror = rej;
        im.onload = () => {
          const k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight));
          const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
          const x = c.getContext('2d');
          const png = /png|gif|webp|svg/.test(file.type);
          if (!png) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
          x.drawImage(im, 0, 0, c.width, c.height);
          let url = png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.88);
          if (png && url.length > 1.8e6) url = c.toDataURL('image/jpeg', 0.85);
          res({ url, ar: c.height / c.width });
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  function cellOf(area) {
    const sel = getSelection();
    if (!sel.rangeCount) return null;
    let n = sel.anchorNode;
    if (!n || !area.contains(n)) return null;
    if (n.nodeType === 3) n = n.parentNode;
    return n.closest ? n.closest('td,th') : null;
  }
  function tableOp(area, op) {
    const c = cellOf(area); if (!c) return;
    const tr = c.parentElement, table = c.closest('table');
    if (op === 'del') { table.remove(); return; }
    if (op === 'row') {
      const nr = document.createElement('tr');
      Array.from(tr.children).forEach(() => { const td = document.createElement('td'); td.innerHTML = '<br>'; nr.appendChild(td); });
      tr.after(nr);
    } else {
      const idx = c.cellIndex;
      table.querySelectorAll('tr').forEach(r => { const td = document.createElement('td'); td.innerHTML = '<br>'; const ref = r.children[idx]; if (ref) ref.after(td); else r.appendChild(td); });
    }
  }
  function openTableDialog(area, sync) {
    const dlg = $('#tableDlg');
    const sel = getSelection();
    const saved = sel.rangeCount && area.contains(sel.anchorNode) ? sel.getRangeAt(0).cloneRange() : null;
    dlg.returnValue = '';
    dlg.onclose = () => {
      if (dlg.returnValue !== 'ok') return;
      const rows = Math.max(1, Math.min(30, +$('#tRows').value || 3)), cols = Math.max(1, Math.min(8, +$('#tCols').value || 3));
      const head = $('#tHead').checked;
      let h = '<table data-new="1"><tbody>';
      for (let r = 0; r < rows; r++) {
        h += '<tr>';
        for (let c = 0; c < cols; c++) h += (head && r === 0 ? '<th><br></th>' : '<td><br></td>');
        h += '</tr>';
      }
      h += '</tbody></table><p><br></p>';
      area.focus();
      // الإدراج دائمًا بعد الفقرة الحالية (وبعد الجدول إن كان المؤشر داخل جدول) لتفادي جداول متداخلة أو تقسيم الفقرة
      let blk = saved ? saved.startContainer : null;
      while (blk && blk.parentNode !== area) blk = blk.parentNode;
      const r2 = document.createRange();
      if (blk && blk.parentNode === area) r2.setStartAfter(blk); else { r2.selectNodeContents(area); r2.collapse(false); }
      r2.collapse(true);
      const s2 = getSelection(); s2.removeAllRanges(); s2.addRange(r2);
      let done = false;
      try { done = document.execCommand('insertHTML', false, h); } catch (e) { done = false; }
      let nt = area.querySelector('table[data-new]');
      if (!nt) { // احتياط: إدراج مباشر في DOM
        const tmp = document.createElement('div'); tmp.innerHTML = h;
        const ref = blk && blk.parentNode === area ? blk.nextSibling : null;
        Array.from(tmp.childNodes).forEach(n => area.insertBefore(n, ref));
        nt = area.querySelector('table[data-new]');
      }
      if (nt) {
        nt.removeAttribute('data-new');
        const first = nt.querySelector('th,td');
        const r3 = document.createRange(); r3.setStart(first, 0); r3.collapse(true);
        const s3 = getSelection(); s3.removeAllRanges(); s3.addRange(r3);
      }
      sync();
    };
    dlg.showModal();
  }

  function setupRte() {
    try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) { /* غير مدعوم */ }
    $$('.rte').forEach(rte => {
      const bar = $('.rte-bar', rte), area = $('.rte-area', rte), path = area.dataset.docRte;
      RTE_BTNS.forEach(b => {
        if (b === '|') { const s = document.createElement('span'); s.className = 'sep'; bar.appendChild(s); return; }
        const btn = document.createElement('button');
        btn.type = 'button'; btn.innerHTML = b[1]; btn.title = b[2]; btn.setAttribute('aria-label', b[2]); btn.dataset.act = b[0];
        btn.addEventListener('mousedown', e => e.preventDefault());
        if (/^(table|image|kashida|unkashida)$/.test(b[0])) btn.style.padding = '0 8px';
        btn.addEventListener('click', () => {
          if (b[0] === 'table') { openTableDialog(area, sync); return; }
          if (b[0] === 'image') { pickImage(); return; }
          if (b[0] === 'kashida' || b[0] === 'unkashida') { area.focus(); if (applyKashida(area, b[0] === 'unkashida')) sync(); else toast('ضع المؤشر داخل كلمة عربية أو حدّد نصًا أولًا'); return; }
          area.focus(); document.execCommand(b[0], false, null); sync();
        });
        bar.appendChild(btn);
        if (b[0] === 'kashida') {
          const sl = document.createElement('select'); sl.title = 'طول الكشيدة'; sl.className = 'k-level';
          sl.innerHTML = '<option value="1">قصيرة</option><option value="2">متوسطة</option><option value="3">طويلة</option><option value="5">ممتدة</option>';
          sl.addEventListener('change', () => { KLEVEL = +sl.value; }); bar.appendChild(sl);
        }
      });
      /* تكبير صندوق الكتابة بنافذة عائمة (قابلة للسحب وتغيير الحجم) دون تحريك بقية العناصر أو المعاينة */
      (() => {
        const head = document.createElement('div'); head.className = 'rte-fhead'; head.innerHTML = '<span>✎ تحرير النص — اسحب من هنا لتحريك النافذة، ومن الزاوية السفلية لتغيير حجمها</span><button type="button" title="تصغير وإعادة الصندوق (Esc)">✕ إغلاق</button>';
        rte.insertBefore(head, bar);
        let ph = null, drag = null;
        const open = () => {
          if (rte.classList.contains('rte-float')) return;
          ph = document.createElement('div'); ph.style.height = rte.offsetHeight + 'px'; rte.parentNode.insertBefore(ph, rte);
          rte.classList.add('rte-float'); area.focus();
        };
        const close = () => { if (!rte.classList.contains('rte-float')) return; rte.classList.remove('rte-float'); rte.style.cssText = ''; if (ph) { ph.remove(); ph = null; } };
        const eb = document.createElement('button'); eb.type = 'button'; eb.className = 'rte-expand'; eb.textContent = '⤢ تكبير صندوق الكتابة (نافذة عائمة)'; eb.title = 'فتح صندوق الكتابة بنافذة عائمة أكبر مع بقاء المعاينة ظاهرة';
        eb.addEventListener('mousedown', e => e.preventDefault()); eb.addEventListener('click', () => rte.classList.contains('rte-float') ? close() : open());
        eb.className = 'rte-expand rte-bigbtn'; rte.insertBefore(eb, head);
        head.querySelector('button').addEventListener('click', close);
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && rte.classList.contains('rte-float')) close(); });
        head.addEventListener('pointerdown', e => { if (e.target.tagName === 'BUTTON') return; const r = rte.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top }; head.setPointerCapture(e.pointerId); });
        head.addEventListener('pointermove', e => { if (!drag) return; rte.style.left = Math.max(0, Math.min(innerWidth - 100, e.clientX - drag.dx)) + 'px'; rte.style.top = Math.max(0, Math.min(innerHeight - 60, e.clientY - drag.dy)) + 'px'; rte.style.right = 'auto'; });
        head.addEventListener('pointerup', () => { drag = null; });
      })();
      const tools = document.createElement('span'); tools.className = 'tbl-tools';
      [['row', '+ صف'], ['col', '+ عمود'], ['del', 'حذف الجدول']].forEach(([k, t]) => {
        const tb = document.createElement('button'); tb.type = 'button'; tb.textContent = t;
        tb.addEventListener('mousedown', e => e.preventDefault());
        tb.addEventListener('click', () => { tableOp(area, k); sync(); });
        tools.appendChild(tb);
      });
      document.addEventListener('selectionchange', () => { tools.classList.toggle('on', !!cellOf(area)); const s = getSelection(); if (s.rangeCount && area.contains(s.anchorNode)) lastRange = s.getRangeAt(0).cloneRange(); });
      // صورة داخل النص: اختيار، تكبير/تصغير، حذف
      let lastRange = null, selImg = null;
      const imgTools = document.createElement('span'); imgTools.className = 'tbl-tools img-tools';
      const setImgSel = im => { area.querySelectorAll('img.rte-sel').forEach(x => x.classList.remove('rte-sel')); selImg = im; if (im) im.classList.add('rte-sel'); imgTools.classList.toggle('on', !!im); };
      const resizeImg = d => {
        if (!selImg) return;
        const w = Math.max(10, Math.min(170, (parseFloat(selImg.getAttribute('data-w')) || 60) + d));
        selImg.setAttribute('data-w', w); selImg.style.width = w + 'mm'; sync();
      };
      [['−  تصغير', () => resizeImg(-10)], ['+  تكبير', () => resizeImg(10)], ['حذف الصورة', () => { if (selImg) { selImg.remove(); setImgSel(null); sync(); } }]].forEach(([t, fn]) => {
        const tb = document.createElement('button'); tb.type = 'button'; tb.textContent = t;
        tb.addEventListener('mousedown', e => e.preventDefault()); tb.addEventListener('click', fn); imgTools.appendChild(tb);
      });
      bar.appendChild(imgTools);
      area.addEventListener('click', e => setImgSel(e.target.tagName === 'IMG' ? e.target : null));
      area.addEventListener('keydown', e => { if (selImg && (e.key === 'Delete' || e.key === 'Backspace') && getSelection().isCollapsed === false) { /* حذف عادي */ } });
      const picker = document.createElement('input'); picker.type = 'file'; picker.accept = 'image/*'; picker.hidden = true; bar.appendChild(picker);
      const pickImage = () => picker.click();
      picker.addEventListener('change', async () => {
        const f = picker.files[0]; picker.value = '';
        if (!f) return;
        if (!/^image\//.test(f.type)) { toast('الملف المختار ليس صورة'); return; }
        try {
          const { url, ar } = await readImageFile(f);
          area.focus();
          const s = getSelection();
          if (lastRange) { s.removeAllRanges(); s.addRange(lastRange); }
          else { const r = document.createRange(); r.selectNodeContents(area); r.collapse(false); s.removeAllRanges(); s.addRange(r); }
          const html = '<img src="' + url + '" data-w="60" data-ar="' + ar.toFixed(3) + '" style="width:60mm;max-width:100%;height:auto">';
          if (!document.execCommand('insertHTML', false, html)) area.insertAdjacentHTML('beforeend', html);
          sync(); toast('تم إدراج الصورة — انقر عليها للتكبير أو التصغير');
        } catch (err) { toast('تعذّر قراءة الصورة'); }
      });
      const sync = () => { App.purgeUI(area); App.setPath(S, path, App.sanitize(area.innerHTML)); changed(); };
      area.addEventListener('input', sync);
      if (App.rtePro) App.rtePro.mount({ rte, bar, area, sync });
      if (App.tables) App.tables.attach(area, sync, rte);
      area.addEventListener('keydown', e => {
        if (e.key !== 'Tab') return;
        const c = cellOf(area); if (!c) return;
        e.preventDefault();
        const cells = Array.from(c.closest('table').querySelectorAll('th,td')); let i = cells.indexOf(c) + (e.shiftKey ? -1 : 1);
        if (i >= cells.length) { tableOp(area, 'row'); sync(); i = cells.indexOf(c) + 1; const all = Array.from(c.closest('table').querySelectorAll('th,td')); i = Math.min(i, all.length - 1); cells.splice(0, cells.length, ...all); }
        if (i < 0) return;
        const r = document.createRange(); r.selectNodeContents(cells[i]); r.collapse(true);
        const s2 = getSelection(); s2.removeAllRanges(); s2.addRange(r);
      });
      area.innerHTML = App.sanitize(App.getPath(S, path) || '');
    });
  }

  /* ---------- الشعارات ---------- */
  function normalizeImage(file, keyWhite) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onerror = () => reject(new Error('read'));
      fr.onload = () => {
        const im = new Image();
        im.onerror = () => reject(new Error('img'));
        im.onload = () => {
          const w0 = im.naturalWidth || 300, h0 = im.naturalHeight || 300;
          const k = Math.min(1, 600 / Math.max(w0, h0));
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
          const cx = c.getContext('2d');
          cx.drawImage(im, 0, 0, c.width, c.height);
          if (keyWhite) {
            /* معالجة احترافية (js/imgclean.js): تقدير الخلفية محليًا، ألفا ناعمة، حذف الغبار، قصّ الهوامش */
            try {
              const k2 = Math.min(1, 1600 / Math.max(w0, h0)), full = document.createElement('canvas'); full.width = Math.max(1, Math.round(w0 * k2)); full.height = Math.max(1, Math.round(h0 * k2)); full.getContext('2d').drawImage(im, 0, 0, full.width, full.height);
              const out = App.imgClean && App.imgClean.fromCanvas(full, { level: (S.people && S.people.bgLevel) || 'auto' });
              if (out) { resolve(out.toDataURL('image/png')); return; }
            } catch (e) { /* نعود للطريقة البسيطة */ }
            const id = cx.getImageData(0, 0, c.width, c.height), px = id.data;
            for (let i = 0; i < px.length; i += 4) {
              const mn = Math.min(px[i], px[i + 1], px[i + 2]);
              if (mn >= 240) px[i + 3] = 0;
              else if (mn >= 200) px[i + 3] = Math.round(px[i + 3] * (240 - mn) / 40);
            }
            cx.putImageData(id, 0, 0);
          }
          resolve(c.toDataURL('image/png'));
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  function setupLogos() { /* الشعاران ثابتان: لا رفع ولا إزالة */ }

  /* ---------- التواقيع والأختام ---------- */
  function setupPeople() {
    $$('.people-card').forEach(card => {
      const key = card.dataset.person;
      $$('.img-slot', card).forEach(slot => {
        const field = slot.dataset.kind === 'sign' ? 'signImg' : 'stampImg', showF = slot.dataset.kind === 'sign' ? 'showSign' : 'showStamp';
        $('input[type=file]', slot).addEventListener('change', async e => {
          const f = e.target.files[0]; e.target.value = '';
          if (!f) return;
          if (!/^image\//.test(f.type)) { toast('الملف المختار ليس صورة'); return; }
          try { const url = await normalizeImage(f, S.people.removeBg); S.people[key][field] = url; S.people[key][field === 'signImg' ? 'signAR' : 'stampAR'] = Math.round((await probeAR(url)) * 1000) / 1000; S.people[key][showF] = true; refreshControls(); syncPos(); changed(); toast('تم الرفع'); }
          catch (err) { toast('تعذّر قراءة الصورة'); }
        });
        $('[data-remove]', slot).addEventListener('click', () => { S.people[key][field] = ''; S.people[key][field === 'signImg' ? 'signAR' : 'stampAR'] = 0; refreshControls(); syncPos(); changed(); });
      });
    });
  }

  /* ---------- الخطوط ---------- */
  function setupFonts() {
    $$('select[data-fonts]').forEach(sel => {
      sel.innerHTML = (sel.dataset.fonts === 'blank' ? '<option value="">الخط الافتراضي للمستند</option>' : '') +
        App.FONTS.map(f => '<option value="' + f[0] + '">' + f[1] + '</option>').join('');
    });
  }

  /** تحميل الخط المختار (للخطوط المضمّنة) ثم إعادة رسم المعاينة */
  function applyFonts() {
    if (!(document.fonts && document.fonts.load)) return;
    const names = [S.font, S.footer.font, S.circular.bodyFont].concat(['letter', 'internal', 'disburse'].flatMap(t => App.LETTER_FONT_KEYS.map(k => S[t][k])).filter(Boolean)).concat([S.cert.clubFont, S.cert.titleFont, S.cert.textFont]).concat(App.T2_SPEC.filter(e => e.k === 'txt').map(e => S.cert['q_' + e.id + '_f'])).concat(['Afeesh', '29LT Azer Bold', 'FS Albert Arabic', 'FS Albert Arabic Bold', 'MediaPro Medium'].filter(() => S.cert.tpl === 'canva')).filter(Boolean);
    Promise.all(names.map(n => Promise.all(['400', '700'].map(w => document.fonts.load(w + " 14px '" + n + "'").catch(() => {}))))).then(() => { if (S) renderPreview(); });
  }

  /* ---------- كتاب داخلي: نسخة من نموذج كتاب الوزارة ---------- */
  function cloneLetterForm(type) {
    const src = $('.doc-form[data-form="letter"]');
    const c = src.cloneNode(true);
    c.dataset.form = type; c.hidden = true;
    c.querySelectorAll('*').forEach(el => {
      ['data-doc-bind', 'data-doc-rte', 'data-show-if'].forEach(a => { const v = el.getAttribute(a); if (v && v.indexOf('letter.') === 0) el.setAttribute(a, type + '.' + v.slice(7)); });
      if (el.dataset.rte === 'letter') el.dataset.rte = type;
    });
    return { src, c };
  }
  function buildThanksForm() {
    const { src, c } = cloneLetterForm('thanks');
    $('.panel-title', c).textContent = 'بيانات كتاب الشكر';
    // الجهات الموجه إليها: مربع كتابة بدل الخيارات الثابتة + تكرار الكتاب
    const old = $('[data-doc-bind="thanks.to0"]', c).closest('fieldset');
    const wrap = document.createElement('div');
    wrap.innerHTML =
      '<fieldset class="group"><legend>الجهة الموجه إليها الكتاب</legend>' +
      '<label class="field"><span>اكتب الجهة <small>(كل سطر يظهر في سطر مستقل)</small></span>' +
      '<textarea rows="3" data-doc-bind="thanks.toText" placeholder="مثال: عطوفة مدير التربية والتعليم الأكرم"></textarea></label></fieldset>' +
      '<fieldset class="group"><legend>تكرار الكتاب</legend>' +
      '<label class="check"><input type="checkbox" data-doc-bind="thanks.copiesOn"> <span>تكرار الكتاب في صفحات جديدة لجهات أخرى</span></label>' +
      '<label class="field" data-show-if="thanks.copiesOn"><span>الجهات الإضافية <small>(اكتب كل جهة في سطر)</small></span>' +
      '<textarea rows="4" data-doc-bind="thanks.copiesText" placeholder="عطوفة مدير ... الأكرم&#10;عطوفة مدير ... الأكرم"></textarea>' +
      '<small class="hint" id="copiesCount"></small></label></fieldset>';
    old.replaceWith(...wrap.children);
    const posBox = document.createElement('fieldset'); posBox.className = 'group';
    posBox.innerHTML = '<legend>موضع صندوق «الجهة الموجه إليها»</legend>' +
      '<div class="pos-row"><b>تحريك الصندوق</b><div class="pos-pad">' +
      '<button type="button" data-nudge="thanks.toY" data-d="-1" title="للأعلى" aria-label="رفع الصندوق">▲</button>' +
      '<button type="button" data-nudge="thanks.toX" data-d="-1" title="يسار" aria-label="يسار">◀</button>' +
      '<button type="button" data-nudge="thanks.toX" data-d="1" title="يمين" aria-label="يمين">▶</button>' +
      '<button type="button" data-nudge="thanks.toY" data-d="1" title="للأسفل" aria-label="إنزال الصندوق">▼</button></div>' +
      '<label>رأسي <input type="number" min="-30" max="80" step="0.5" data-doc-bind="thanks.toY"></label>' +
      '<label>أفقي <input type="number" min="-40" max="40" step="0.5" data-doc-bind="thanks.toX"></label>' +
      '<button type="button" class="btn sm ghost" data-nudge-reset="thanks" title="إعادة ضبط">↺</button></div>' +
      '<p class="hint">الحركة بالمليمتر؛ إنزال الصندوق يزيح ما تحته، وتُطبَّق على المعاينة وWord وPDF والطباعة.</p>';
    wrap.children.length; c.querySelector('[data-doc-bind="thanks.toText"]').closest('fieldset').after(posBox);
    $('.doc-form[data-form="letter"]').after(c);
  }
  function buildInternalForm() {
    const { src, c } = cloneLetterForm('internal');
    $('.panel-title', c).textContent = 'بيانات الكتاب الداخلي';
    $('[data-recipients]', c).innerHTML = '<legend>الجهات الموجه إليها</legend>' +
      '<label class="check"><input type="checkbox" data-doc-bind="internal.toDir"> <span>عطوفة مدير التربية والتعليم الأكرم</span></label>' +
      '<label class="field" data-show-if="internal.toDir"><span>اسم مدير التربية والتعليم</span><input type="text" data-doc-bind="internal.dirName" placeholder="مثال: الدكتور محمد أحمد"></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="internal.to0"> <span>معالي وزير التربية والتعليم وتنمية الموارد البشرية الأكرم</span></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="internal.to1"> <span>عطوفة مدير ادارة شؤون المعلمين والطلبة الأكرم</span></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="internal.to3"> <span>عطوفة مدير مديرية النشاطات المدرسية الأكرم</span></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="internal.to2"> <span>عطوفة مدير أندية المعلمين والعاملين الأكرم</span></label>' +
      '<label class="field"><span>جهة أخرى <small>(كل سطر جهة)</small></span><textarea rows="2" data-doc-bind="internal.toCustom"></textarea></label>';
    src.after(c);
  }

  /* ---------- قرار التكليف والمطالبة المالية ---------- */
  const rteHtml = t => '<div class="field"><span>نص ' + (t === 'assign' ? 'القرار' : (t === 'delegation' || t === 'members') ? 'الكتاب' : 'المطالبة') + '</span><div class="rte" data-rte="' + t + '"><div class="rte-bar"></div><div class="rte-area" contenteditable="true" dir="rtl" data-doc-rte="' + t + '.body" spellcheck="true"></div></div></div>';
  const dateFields = (t, label) =>
    '<div class="row2"><label class="field"><span>' + label + '</span><input type="text" data-doc-bind="' + t + '.number" placeholder="مثال: 1/2026"></label>' +
    '<label class="field"><span>التاريخ (الموافق)</span><input type="date" data-doc-bind="' + t + '.date"></label></div>' +
    '<label class="check"><input type="checkbox" data-doc-bind="' + t + '.showHijri"> <span>إظهار التاريخ الهجري</span></label>' +
    '<label class="field" data-show-if="' + t + '.showHijri"><span>التاريخ الهجري <small>(يُحسب تلقائيًا ويمكن تعديله)</small></span><input type="text" data-doc-bind="' + t + '.hijri" placeholder="مثال: 30 جمادى الأولى 1448"></label>';
  function addForm(type, html) {
    const f = document.createElement('div');
    f.className = 'doc-form'; f.dataset.form = type; f.hidden = true; f.innerHTML = html;
    $('#sec-doc').insertBefore(f, $('#peopleBox'));
  }
  function buildLeaveForm() {
    addForm('leave',
      '<h2 class="panel-title">نموذج طلب إجازة سنوية</h2>' +
      '<label class="field"><span>اسم النادي <small>(يظهر في خانة القسم تلقائيًا)</small></span><input type="text" data-bind="clubName" placeholder="مثال: البتراء"></label>' +
      '<fieldset class="group"><legend>بيانات الموظف</legend>' +
      '<label class="field"><span>الاسم</span><input type="text" data-doc-bind="leave.name" placeholder="الاسم الكامل"></label>' +
      '<label class="field"><span>المسمى الوظيفي</span><input type="text" data-doc-bind="leave.job"></label>' +
      '<label class="field"><span>الإدارة</span><input type="text" data-doc-bind="leave.admin"></label>' +
      '<label class="field"><span>المديرية</span><input type="text" data-doc-bind="leave.dept"></label>' +
      '<label class="field"><span>القسم</span><input type="text" data-doc-bind="leave.section"></label>' +
      '<label class="field"><span>النادي <small>(اتركه فارغًا ليتبع «اسم النادي» أعلاه، أو اكتب اسمًا مخصصًا)</small></span><input type="text" data-doc-bind="leave.club" placeholder="تلقائي: نادي …"></label></fieldset>' +
      '<fieldset class="group"><legend>مكان الإجازة</legend>' +
      '<label class="field"><span>مكان تواجد الموظف أثناء الإجازة</span><select data-doc-bind="leave.place"><option value="in">داخل المملكة</option><option value="out">خارج المملكة</option></select></label>' +
      '<label class="field"><span>العنوان</span><input type="text" data-doc-bind="leave.address" placeholder="اكتب العنوان"></label>' +
      '<label class="field"><span>الهاتف الخلوي</span><input type="tel" inputmode="tel" dir="ltr" data-doc-bind="leave.phone" placeholder="07xxxxxxxx"></label></fieldset>' +
      '<fieldset class="group"><legend>مدة الإجازة</legend>' +
      '<div class="row2"><label class="field"><span>تاريخ بداية الإجازة</span><input type="date" data-doc-bind="leave.start"></label>' +
      '<label class="field"><span>تاريخ نهاية الإجازة</span><input type="date" data-doc-bind="leave.end"></label></div>' +
      '<div class="row2"><label class="field"><span>وقت البداية</span><input type="time" data-doc-bind="leave.startTime"></label>' +
      '<label class="field"><span>وقت النهاية <small>(23:59 = نهاية اليوم)</small></span><input type="time" data-doc-bind="leave.endTime"></label></div>' +
      '<div class="row2"><label class="field"><span>عدد الأيام <small id="lvDaysNote"></small></span><input type="text" inputmode="numeric" data-doc-bind="leave.days"></label>' +
      '<div class="field"><span>&nbsp;</span><button type="button" class="btn sm" id="lvRecalc">إعادة الحساب التلقائي</button></div></div>' +
      '<p class="hint">يُحسب العدد تلقائيًا بنظام كل 24 ساعة = يوم (من بداية الإجازة حتى نهايتها، والافتراضي من أول اليوم إلى آخره)، ويمكنك تعديله يدويًا (يتوقف الحساب التلقائي حتى تضغط «إعادة الحساب»).</p></fieldset>' +
      '<fieldset class="group"><legend>تاريخ تقديم الإجازة</legend><div class="row2">' +
      '<label class="field"><span>التاريخ <small id="lvDateNote"></small></span><input type="date" data-doc-bind="leave.date"></label>' +
      '<div class="field"><span>&nbsp;</span><button type="button" class="btn sm" id="lvToday">اليوم (تلقائي)</button></div></div></fieldset>' +
      '<div class="ed-btnrow"><button type="button" class="btn sm danger" id="lvClear">مسح الحقول وإعادة النموذج للوضع الافتراضي</button></div>');
    const form = $('.doc-form[data-form="leave"]');
    const note = () => {
      const l = S.leave, a = $('#lvDaysNote'), b = $('#lvDateNote');
      if (a) a.textContent = l.daysManual ? '(يدوي)' : '(تلقائي)';
      if (b) b.textContent = l.dateManual ? '(يدوي)' : '(تلقائي — يتبع اليوم)';
    };
    form.addEventListener('click', e => {
      if (e.target.closest('#lvRecalc')) { const l = S.leave; l.daysManual = false; l.days = App.leave.calcDays(l.start, l.end, l.startTime, l.endTime); refreshControls(); note(); changed(); }
      else if (e.target.closest('#lvToday')) { const l = S.leave; l.dateManual = false; l.date = App.todayISO(); refreshControls(); note(); changed(); }
      else if (e.target.closest('#lvClear')) { if (!confirm('مسح كل بيانات النموذج وإعادته للوضع الافتراضي؟')) return; S.leave = App.leaveDefaults(); refreshControls(); note(); changed(); }
    });
    form.addEventListener('input', note); form.addEventListener('change', note); note();
  }
  function buildAssignForm() {
    addForm('assign',
      '<h2 class="panel-title">بيانات قرار التكليف</h2>' +
      '<label class="field"><span>اسم النادي <small>(يظهر بعد كلمة «نادي»)</small></span><input type="text" data-bind="clubName" placeholder="مثال: البتراء"></label>' +
      dateFields('assign', 'رقم القرار') +
      '<fieldset class="group"><legend>المكلَّف</legend><div class="row2">' +
      '<label class="field"><span>الصفة</span><select data-doc-bind="assign.who"><option>السيدة</option><option>السيد</option><option>الآنسة</option><option>الأستاذ</option><option>الأستاذة</option></select></label>' +
      '<label class="field"><span>الاسم</span><input type="text" data-doc-bind="assign.assignee" placeholder="الاسم الكامل"></label></div></fieldset>' +
      '<fieldset class="group"><legend>تاريخ التكليف</legend>' +
      '<label class="field"><span>اختر التاريخ <small>(يدخل تلقائيًا في نص القرار)</small></span><input type="date" data-doc-bind="assign.assignDate"></label>' +
      '<label class="field"><span>أو اكتب التاريخ يدويًا <small>(اتركه فارغًا لاستخدام التاريخ المختار)</small></span><input type="text" data-doc-bind="assign.assignDateText" placeholder="مثال: 1/10/2026 أو 1 تشرين الأول 2026"></label>' +
      '<div class="inline-btns"><button type="button" class="btn sm" id="btnInsDate">إدراج التاريخ في النص عند المؤشر</button><button type="button" class="btn sm ghost" id="btnAssignToday">تاريخ اليوم</button></div>' +
      '<p class="hint">يظهر التاريخ في النص مكان الرمز <b>' + App.ASSIGN_TOKEN + '</b>؛ يمكنك نقله أو نسخه أو حذفه من النص، وتتحدّث الصفحة فورًا عند تغيير التاريخ.</p></fieldset>' +
      '<label class="field"><span>الموضوع <small>(اسم الملف عند التنزيل، ولا يُطبع)</small></span><input type="text" data-doc-bind="assign.subject" placeholder="مثال: تكليف بأعمال التنظيف"></label>' +
      rteHtml('assign') +
      '<fieldset class="group"><legend>التوقيع والاعتماد</legend>' +
      '<label class="check"><input type="checkbox" data-doc-bind="assign.showHead"> <span>إظهار رئيس الهيئة الإدارية</span></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="assign.showManager"> <span>إظهار مدير النادي</span></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="assign.showFinance"> <span>إظهار صندوق «اللجنة المالية» أسفل رئيس الهيئة</span></label>' +
      '<label class="field" data-show-if="assign.showFinance"><span>اللجنة المالية <small>(اسم في كل سطر)</small></span><textarea rows="3" data-doc-bind="assign.financeText" placeholder="أسماء أعضاء اللجنة المالية"></textarea></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="assign.showClosing"> <span>إظهار عبارة «واقبلوا فائق الاحترام والتقدير»</span></label></fieldset>');
  }
  function buildClaimForm() {
    addForm('claim',
      '<h2 class="panel-title">بيانات المطالبة المالية</h2>' +
      '<label class="field"><span>اسم النادي <small>(يظهر بعد كلمة «نادي»)</small></span><input type="text" data-bind="clubName" placeholder="مثال: البتراء"></label>' +
      '<label class="field"><span>عنوان المطالبة</span><input type="text" data-doc-bind="claim.title"></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="claim.showDateRow"> <span>إظهار شريط الرقم والتاريخ أسفل الترويسة</span></label>' +
      '<div data-show-if="claim.showDateRow">' + dateFields('claim', 'رقم المطالبة') + '</div>' +
      '<label class="field"><span>الموضوع <small>(اسم الملف عند التنزيل، ولا يُطبع)</small></span><input type="text" data-doc-bind="claim.subject" placeholder="مثال: مطالبة مالية عن شهر آذار"></label>' +
      rteHtml('claim') +
      '<label class="check"><input type="checkbox" data-doc-bind="claim.showClosing"> <span>إظهار عبارة الختام</span></label>' +
      '<label class="field" data-show-if="claim.showClosing"><span>عبارة الختام</span><input type="text" data-doc-bind="claim.closing"></label>' +
      '<fieldset class="group"><legend>صاحب الاستحقاق</legend>' +
      '<div class="row2"><label class="field"><span>عنوان الحقل</span><input type="text" data-doc-bind="claim.lblOwner"></label><label class="field"><span>الاسم</span><input type="text" data-doc-bind="claim.owner" placeholder="اسم صاحب الاستحقاق"></label></div>' +
      '<label class="field"><span>عنوان حقل التوقيع</span><input type="text" data-doc-bind="claim.lblSign"></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="claim.showClaimDate"> <span>إظهار حقل التاريخ</span></label>' +
      '<div data-show-if="claim.showClaimDate"><label class="field"><span>عنوان الحقل</span><input type="text" data-doc-bind="claim.lblDate"></label>' +
      '<div class="row2"><label class="field"><span>التاريخ</span><input type="date" data-doc-bind="claim.claimDate"></label><label class="field"><span>أو يدويًا</span><input type="text" data-doc-bind="claim.claimDateText"></label></div></div></fieldset>' +
      '<fieldset class="group"><legend>اعتماد إضافي</legend>' +
      '<label class="check"><input type="checkbox" data-doc-bind="claim.showHead"> <span>إظهار رئيس الهيئة الإدارية</span></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="claim.showManager"> <span>إظهار مدير النادي</span></label></fieldset>');
  }

  /* ---------- مستند صرف ---------- */
  let dsbSig = '';
  const dsbSigOf = () => JSON.stringify(S.disburse.members);
  function dsbEditorHTML() {
    const ms = S.disburse.members, n = ms.length;
    const rows = ms.map((m, i) => '<div class="dsb-row"><b>' + (i + 1) + '</b>' +
      '<label><small>الصفة</small><input type="text" list="dsbTitles" data-dsb="' + i + '.title" value="' + App.esc(m.title) + '" placeholder="الصفة"></label>' +
      '<label><small>الاسم</small><input type="text" data-dsb="' + i + '.name" value="' + App.esc(m.name) + '" placeholder="اسم العضو"></label>' +
      '<div class="dsb-ops"><label class="check"><input type="checkbox" data-dsb="' + i + '.bold"' + (m.bold ? ' checked' : '') + '> <span>عريض</span></label>' +
      '<button type="button" class="btn sm ghost" data-dsb-act="up" data-i="' + i + '" title="تقديم" aria-label="تقديم"' + (i === 0 ? ' disabled' : '') + '>▲</button>' +
      '<button type="button" class="btn sm ghost" data-dsb-act="down" data-i="' + i + '" title="تأخير" aria-label="تأخير"' + (i === n - 1 ? ' disabled' : '') + '>▼</button>' +
      '<button type="button" class="btn sm ghost" data-dsb-act="del" data-i="' + i + '" title="حذف العضو" aria-label="حذف العضو">✕</button></div></div>').join('');
    return rows || '<p class="hint">لا يوجد أعضاء. استخدم «+ عضو» لإضافة عضو.</p>';
  }
  function dsbSync(force) {
    const ed = $('#dsb-ed'); if (!ed) return;
    if (force || (dsbSigOf() !== dsbSig && !ed.contains(document.activeElement)) || ed.children.length !== Math.max(1, S.disburse.members.length)) { ed.innerHTML = dsbEditorHTML(); dsbSig = dsbSigOf(); }
  }
  function buildDisburseForm() {
    addForm('disburse',
      '<h2 class="panel-title">بيانات مستند الصرف</h2>' +
      '<label class="field"><span>اسم النادي <small>(يظهر بعد كلمة «نادي» في الترويسة)</small></span><input type="text" data-bind="clubName" placeholder="مثال: البتراء"></label>' +
      dateFields('disburse', 'رقم الكتاب') +
      '<label class="field"><span>الجهة الموجه إليها الكتاب</span><input type="text" data-doc-bind="disburse.to"></label>' +
      '<label class="field"><span>الموضوع <small>(يُستخدم أيضًا اسمًا للملف)</small></span><input type="text" data-doc-bind="disburse.subject" placeholder="قرار صرف"></label>' +
      '<fieldset class="group"><legend>قرار الهيئة الإدارية</legend>' +
      '<div class="row2"><label class="field"><span>رقم قرار الهيئة الإدارية</span><input type="text" data-doc-bind="disburse.decisionNo" placeholder="مثال: 5"></label>' +
      '<label class="field"><span>رقم الاجتماع</span><input type="text" data-doc-bind="disburse.meetingNo" placeholder="مثال: 3"></label></div>' +
      '<div class="row2"><label class="field"><span>تاريخ الاجتماع</span><input type="date" data-doc-bind="disburse.meetingDate"></label>' +
      '<label class="field"><span>أو اكتبه يدويًا <small>(يُقدَّم على المختار)</small></span><input type="text" data-doc-bind="disburse.meetingDateText" placeholder="مثال: 1/10/2026"></label></div>' +
      '<label class="field"><span>عرض خانة تاريخ الاجتماع عند تركه فارغًا (مم) <small>(مساحة تتسع لكتابة التاريخ بالقلم)</small></span><input type="number" min="15" max="100" step="1" data-doc-bind="disburse.blankW"></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="disburse.showArt7"> <span>إظهار سطر «أو استناداً إلى المادة السابعة فقرة ( أ ) من تعليمات مالية لأندية المعلمين رقم 6 لسنة 1995»</span></label></fieldset>' +
      '<label class="check"><input type="checkbox" data-doc-bind="disburse.boldVals"> <span>الخط المُضاف عريض <small>(رقم القرار والاجتماع والتاريخ وقيمة الشيك و«وذلك» وأسماء الأعضاء)</small></span></label>' +
      '<fieldset class="group"><legend>الشيك</legend>' +
      '<label class="field"><span>قيمة الشيك <small>(بعد «أرجو التكرم بصرف شيك بقيمة»)</small></span><input type="text" data-doc-bind="disburse.amount" placeholder="مثال: 500 دينار فقط خمسمائة دينار لا غير"></label>' +
      '<label class="field"><span>وذلك <small>(سبب الصرف؛ إن تُرك فارغًا تظهر سطور منقّطة للتعبئة بالقلم)</small></span><textarea rows="3" data-doc-bind="disburse.reason" placeholder="مثال: ثمن مستلزمات النشاط الرياضي"></textarea></label></fieldset>' +
      '<div class="field"><span>نص إضافي <small>(اختياري، يظهر بعد «وذلك» وقبل عبارة الختام)</small></span><div class="rte" data-rte="disburse"><div class="rte-bar"></div><div class="rte-area" contenteditable="true" dir="rtl" data-doc-rte="disburse.extra" spellcheck="true"></div></div></div>' +
      '<fieldset class="group"><legend>الختام والأعضاء</legend>' +
      '<label class="check"><input type="checkbox" data-doc-bind="disburse.showClosing"> <span>إظهار عبارة الختام</span></label>' +
      '<label class="field" data-show-if="disburse.showClosing"><span>عبارة الختام</span><input type="text" data-doc-bind="disburse.closing"></label>' +
      '<div class="row2"><label class="field"><span>عدد الأعمدة في صف الأعضاء</span><select data-doc-bind="disburse.cols"><option value="2">2</option><option value="3">3</option><option value="4">4</option></select></label>' +
      '<label class="field"><span>مسافة التوقيع بين الصفة والاسم (مم)</span><input type="number" min="0" max="40" step="1" data-doc-bind="disburse.signGap"></label></div>' +
      '<p class="hint">يظهر العضو الأول يمينًا ثم التالي نحو اليسار، وصف جديد بعد كل عمود مكتمل. لكل عضو صندوق للصفة وصندوق للاسم.</p>' +
      '<div class="dg-tools"><button type="button" class="btn sm primary" data-dsb-act="add">+ عضو</button>' +
      '<button type="button" class="btn sm" data-dsb-act="add3">+ 3 أعضاء</button>' +
      '<button type="button" class="btn sm ghost" data-dsb-act="clear">حذف كل الأعضاء</button>' +
      '<button type="button" class="btn sm ghost" data-dsb-act="reset">إعادة القائمة الافتراضية</button></div>' +
      '<datalist id="dsbTitles"><option value="رئيس الهيئة الإدارية"></option><option value="نائب الرئيس"></option><option value="أمين السر"></option><option value="أمين الصندوق"></option><option value="عضو"></option><option value="مدير النادي"></option></datalist>' +
      '<div class="dsb-ed" id="dsb-ed"></div></fieldset>');
    const form = $('.doc-form[data-form="disburse"]');
    const upd = e => {
      const el = e.target.closest && e.target.closest('[data-dsb]'); if (!el) return;
      const [i, f] = el.dataset.dsb.split('.'), m = S.disburse.members[+i]; if (!m) return;
      m[f] = f === 'bold' ? el.checked : el.value; dsbSig = dsbSigOf(); changed();
    };
    form.addEventListener('input', upd); form.addEventListener('change', upd);
    form.addEventListener('click', e => {
      const b = e.target.closest('[data-dsb-act]'); if (!b || b.disabled) return;
      const ms = S.disburse.members, act = b.dataset.dsbAct, i = +b.dataset.i;
      if (act === 'add') ms.push(App.dsbMember('عضو'));
      else if (act === 'add3') for (let n = 0; n < 3; n++) ms.push(App.dsbMember('عضو'));
      else if (act === 'del') ms.splice(i, 1);
      else if (act === 'up' && i > 0) ms.splice(i - 1, 0, ms.splice(i, 1)[0]);
      else if (act === 'down' && i < ms.length - 1) ms.splice(i + 1, 0, ms.splice(i, 1)[0]);
      else if (act === 'clear') { if (ms.length && !confirm('حذف كل الأعضاء؟')) return; ms.length = 0; }
      else if (act === 'reset') { if (ms.length && !confirm('استبدال القائمة بالقائمة الافتراضية (تُمسح الأسماء المكتوبة)؟')) return; S.disburse.members = App.disburseDefaults().members; }
      dsbSync(true); changed();
      if (act === 'add' || act === 'add3') { const el = $('[data-dsb="' + (S.disburse.members.length - (act === 'add' ? 1 : 3)) + '.name"]'); el && el.focus(); }
    });
    dsbSync();
  }

  /* ---------- الوفد المشارك ---------- */
  function dgFieldsFor(kind) {
    const has = id => App.dgCols(S, kind).some(c => c[0] === id), d = S.delegation, out = [];
    if (has('name')) out.push(['name', 'الاسم', 'wide']);
    if (has('ministryNo')) out.push(['ministryNo', 'الرقم الوزاري']);
    if (has('memberNo')) out.push(['memberNo', 'رقم العضوية']);
    if (has('nationalNo')) out.push(['nationalNo', 'الرقم الوطني']);
    if (has('joinDate') || has('duration')) out.push(['joinDate', 'تاريخ الانتساب', '', 'date']);
    if (has('role')) out.push(['role', 'الصفة', '', 'role']);
    d[kind === 'admins' ? 'customAdmins' : 'customPlayers'].forEach(c => { if (has(c.id)) out.push(['x:' + c.id, c.label, '', 'x']); });
    return out;
  }
  const DG_TITLE = { admins: 'المرافقون الإداريون', players: 'اللاعبون المشاركون' };
  let dgSig = '';
  const dgSigOf = () => { const d = S.delegation; return JSON.stringify([d.admins, d.players, d.colsAdmins, d.colsPlayers, d.customAdmins, d.customPlayers]); };
  function dgEditorHTML(kind) {
    const rows = S.delegation[kind].map((r, i) => {
      const f = dgFieldsFor(kind).map(([k, lbl, cls, type]) => {
        const id = ' data-dg="' + kind + '.' + i + '.' + k + '"';
        const val = type === 'x' ? ((r.x || {})[k.slice(2)] || '') : r[k];
        const inp = type === 'role'
          ? '<select' + id + '><option value="">— الصفة —</option>' + App.DG_ROLES.map(x => '<option' + (r[k] === x ? ' selected' : '') + '>' + x + '</option>').join('') + '</select>'
          : '<input type="' + (type === 'date' ? 'date' : 'text') + '"' + id + ' value="' + App.esc(val) + '" placeholder="' + lbl + '" title="' + lbl + '"' + (type === 'date' ? '' : '') + '>';
        let extra = '';
        if (type === 'role') {
          const on = /^(لاعب|لاعبة)$/.test(r.role);
          extra = '<label class="wide dg-game"' + (on ? '' : ' hidden') + '><small>اللعبة <span>(بعد كلمة ' + (r.role || 'لاعب') + ')</span></small><input type="text" data-dg="' + kind + '.' + i + '.game" value="' + App.esc(r.game || '') + '" placeholder="اسم اللعبة، مثال: كرة قدم (اتركه فارغًا ليظهر «' + (r.role || 'لاعب') + '» فقط)"></label>';
        }
        return '<label class="' + (cls || '') + '"><small>' + lbl + '</small>' + inp + '</label>' + extra;
      }).join('');
      return '<div class="dg-row"><div class="dg-rh"><b>' + (i + 1) + '</b>' + (kind === 'players' ? '<span class="dg-dur" data-dg-dur="' + i + '"></span>' : '<span class="dg-dur"></span>') +
        '<button type="button" class="btn sm ghost" data-dg-act="del" data-k="' + kind + '" data-i="' + i + '" title="حذف الصف" aria-label="حذف الصف">✕ حذف</button></div><div class="dg-fields">' + f + '</div></div>';
    }).join('');
    return rows || '<p class="hint">لا توجد صفوف. استخدم «+ صف» لإضافة مشارك.</p>';
  }
  function dgRender() {
    ['admins', 'players'].forEach(k => {
      const el = $('#dg-' + k); if (el) el.innerHTML = dgEditorHTML(k);
      const cols = App.dgCols(S, k), ch = $('#dgc-' + k), sel = $('#dgcSel-' + k);
      if (ch) ch.innerHTML = cols.map(c => '<span class="dg-chip">' + App.esc(c[1]) + ' <button type="button" data-dg-act="delcol" data-k="' + k + '" data-id="' + c[0] + '" title="إزالة العمود" aria-label="إزالة عمود ' + App.esc(c[1]) + '">✕</button></span>').join('');
      if (sel) sel.innerHTML = '<option value="">عمود جديد (اكتب اسمه)</option>' + App.DG_COLS[k].filter(c => !cols.some(x => x[0] === c[0])).map(c => '<option value="' + c[0] + '">استرجاع: ' + c[1] + '</option>').join('');
    });
    dgSig = dgSigOf();
  }
  function dgSync() {
    if (!$('#dg-players')) return;
    if (dgSigOf() !== dgSig) dgRender();
    const d = S.delegation;
    S.delegation.players.forEach((r, i) => { const el = $('[data-dg-dur="' + i + '"]'); if (el) { const t = App.durationText(r.joinDate, d.date, d.showDays); el.textContent = t ? 'مدة الانتساب: ' + t : (r.joinDate ? 'تاريخ الانتساب بعد تاريخ الكتاب' : ''); } });
    $$('[data-dg-kind]').forEach(b => { const on = b.dataset.dgKind === d.kind; b.classList.toggle('primary', on); b.setAttribute('aria-pressed', on); });
    const lbl = $('#dgKindLbl'); if (lbl) lbl.textContent = App.DG_KINDS[d.kind][1];
    const at = $('#dgAuto'); if (at) at.textContent = App.dgIntro(S);
  }
  function buildDelegationForm() {
    const ed = k => '<fieldset class="group"><legend>' + DG_TITLE[k] + '</legend>' +
      '<label class="check"><input type="checkbox" data-doc-bind="delegation.' + (k === 'admins' ? 'showAdmins' : 'showPlayers') + '"> <span>إظهار هذا الجدول في الكتاب <small>(ألغِ التأشير لإزالته)</small></span></label><div class="dg-tools">' +
      '<button type="button" class="btn sm primary" data-dg-act="add" data-k="' + k + '">+ صف</button>' +
      '<button type="button" class="btn sm" data-dg-act="add5" data-k="' + k + '">+ 5 صفوف</button>' +
      '<button type="button" class="btn sm ghost" data-dg-act="clear" data-k="' + k + '">حذف كل الصفوف</button></div>' +
      '<details class="dg-paste"><summary>الأعمدة: إضافة / إزالة</summary><div class="dg-chips" id="dgc-' + k + '"></div>' +
      '<div class="dg-addcol"><select id="dgcSel-' + k + '"></select><input type="text" id="dgcName-' + k + '" placeholder="اسم العمود الجديد"><button type="button" class="btn sm" data-dg-act="addcol" data-k="' + k + '">+ إضافة عمود</button></div></details>' +
      '<details class="dg-paste"><summary>إضافة أسماء دفعة واحدة</summary><textarea rows="4" id="dgPaste-' + k + '" placeholder="اكتب أو الصق الأسماء، اسم في كل سطر"></textarea>' +
      '<button type="button" class="btn sm" data-dg-act="paste" data-k="' + k + '">إضافة الأسماء كصفوف</button></details>' +
      '<div class="dg-ed" id="dg-' + k + '"></div></fieldset>';
    addForm('delegation',
      '<h2 class="panel-title">بيانات الوفد المشارك</h2>' +
      '<label class="field"><span>اسم النادي <small>(يظهر بعد كلمة «نادي» وفي نص الكتاب تلقائيًا)</small></span><input type="text" data-bind="clubName" placeholder="مثال: البتراء"></label>' +
      dateFields('delegation', 'رقم الكتاب') +
      '<fieldset class="group"><legend>الجهات الموجه إليها <small>(اختياري)</small></legend>' +
      '<label class="check"><input type="checkbox" data-doc-bind="delegation.to0"> <span>معالي وزير التربية والتعليم وتنمية الموارد البشرية الأكرم</span></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="delegation.to1"> <span>عطوفة مدير ادارة شؤون المعلمين والطلبة الأكرم</span></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="delegation.to3"> <span>عطوفة مدير مديرية النشاطات المدرسية الأكرم</span></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="delegation.to2"> <span>عطوفة مدير أندية المعلمين والعاملين الأكرم</span></label>' +
      '<label class="field"><span>جهة أخرى <small>(كل سطر جهة)</small></span><textarea rows="2" data-doc-bind="delegation.toCustom"></textarea></label></fieldset>' +
      '<label class="field"><span>الموضوع</span><input type="text" data-doc-bind="delegation.subject" placeholder="مثال: كشف أسماء الوفد المشارك (يُستخدم أيضًا اسمًا للملف)"></label>' +
      '<fieldset class="group"><legend>موضوع المشاركة</legend><div class="dg-seg">' +
      '<button type="button" class="btn sm" data-dg-kind="tournament">المشارك في بطولة</button>' +
      '<button type="button" class="btn sm" data-dg-kind="qualifiers">المشارك في تصفيات</button>' +
      '<button type="button" class="btn sm" data-dg-kind="game">المشارك في لعبة</button></div>' +
      '<label class="field"><span id="dgKindLbl">اسم التصفيات</span><input type="text" data-doc-bind="delegation.kindName"></label>' +
      '<label class="field"><span>ضمن فعاليات <small>(اتركه فارغًا لحذفها من الجملة)</small></span><input type="text" data-doc-bind="delegation.eventName"></label>' +
      '<label class="field"><span>مكان الإقامة</span><input type="text" data-doc-bind="delegation.venue" placeholder="مثال: مدينة العقبة"></label></fieldset>' +
      '<fieldset class="group"><legend>النص</legend>' +
      '<label class="check"><input type="checkbox" data-doc-bind="delegation.showIntro"> <span>إظهار الفقرة تحت «الموضوع»</span></label>' +
      '<p class="hint">الفقرة التلقائية: <b id="dgAuto"></b></p>' +
      '<label class="field"><span>نص مستقل <small>(إن كتبت فيه يظهر مكان الفقرة التلقائية)</small></span><textarea rows="3" data-doc-bind="delegation.introText" placeholder="اتركه فارغًا لاستخدام الفقرة التلقائية"></textarea></label>' +
      rteHtml('delegation') +
      '<div class="inline-btns"><button type="button" class="btn sm ghost" id="dgToBody">نقل الفقرة التلقائية إلى نص الكتاب للتعديل عليها</button></div></fieldset>' +
      '<fieldset class="group"><legend>عناوين الجداول</legend>' +
      '<label class="field"><span>عنوان الجدول الأول</span><input type="text" data-doc-bind="delegation.titleAdmin"></label>' +
      '<label class="field"><span>عنوان الجدول الثاني</span><input type="text" data-doc-bind="delegation.titlePlayers"></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="delegation.showDays"> <span>إظهار الأيام في مدة الانتساب</span></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="delegation.fitOne"> <span>إبقاء الكتاب والجدولين في صفحة واحدة <small>(يصغّر الخط والمسافات تلقائيًا ما أمكن)</small></span></label></fieldset>' +
      ed('admins') + ed('players') +
      '<fieldset class="group"><legend>الختام والتوقيع</legend>' +
      '<label class="check"><input type="checkbox" data-doc-bind="delegation.showClosing"> <span>إظهار عبارة «واقبلوا فائق الاحترام والتقدير»</span></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="delegation.showHead"> <span>إظهار رئيس الهيئة الإدارية</span></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="delegation.showManager"> <span>إظهار مدير النادي</span></label></fieldset>');
    const form = $('.doc-form[data-form="delegation"]');
    const upd = e => {
      const el = e.target.closest && e.target.closest('[data-dg]'); if (!el) return;
      const [k, i, f] = el.dataset.dg.split('.');
      const row = S.delegation[k][+i]; if (!row) return;
      if (f.startsWith('x:')) { row.x = row.x || {}; row.x[f.slice(2)] = el.value; } else row[f] = el.value;
      dgSig = dgSigOf();
      if (f === 'role') {
        const g = el.closest('.dg-fields').querySelector('.dg-game');
        if (g) { g.hidden = !/^(لاعب|لاعبة)$/.test(row.role); const sp = g.querySelector('small span'); if (sp) sp.textContent = '(بعد كلمة ' + (row.role || 'لاعب') + ')'; g.querySelector('input').placeholder = 'اسم اللعبة، مثال: كرة قدم (اتركه فارغًا ليظهر «' + (row.role || 'لاعب') + '» فقط)'; }
      }
      dgSync(); changed();
    };
    form.addEventListener('input', upd); form.addEventListener('change', upd);
    form.addEventListener('click', e => {
      const kb = e.target.closest('[data-dg-kind]');
      if (kb) { S.delegation.kind = kb.dataset.dgKind; dgSync(); changed(); return; }
      if (e.target.closest('#dgToBody')) {
        const area = $('[data-doc-rte="delegation.body"]');
        area.insertAdjacentHTML('beforeend', '<p>' + App.esc(App.dgIntro(S)) + '</p>');
        S.delegation.body = App.sanitize(area.innerHTML); S.delegation.showIntro = false; S.delegation.introText = '';
        refreshControls(); changed(); return;
      }
      const b = e.target.closest('[data-dg-act]'); if (!b) return;
      const k = b.dataset.k, mk = k === 'admins' ? () => App.dgAdmin('إداري') : () => App.dgPlayer('لاعب'), rows = S.delegation[k];
      const act = b.dataset.dgAct, d = S.delegation, ck = k === 'admins' ? 'colsAdmins' : 'colsPlayers', uk = k === 'admins' ? 'customAdmins' : 'customPlayers';
      if (act === 'delcol') {
        if (d[ck].length <= 1) { toast('يجب أن يبقى عمود واحد على الأقل'); return; }
        const id = b.dataset.id; d[ck] = d[ck].filter(x => x !== id);
        d[uk] = d[uk].filter(c => c.id !== id); rows.forEach(r => { if (r.x) delete r.x[id]; });
        dgRender(); dgSync(); changed(); return;
      }
      if (act === 'addcol') {
        const sel = $('#dgcSel-' + k).value, inp = $('#dgcName-' + k);
        if (sel) { const keep = new Set(d[ck].concat([sel])); d[ck] = App.DG_STD[k].filter(x => keep.has(x)).concat(d[ck].filter(x => !App.DG_STD[k].includes(x))); }
        else {
          const name = inp.value.trim(); if (!name) { toast('اكتب اسم العمود الجديد'); inp.focus(); return; }
          const id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
          d[uk].push({ id, label: name }); d[ck].push(id);
        }
        inp.value = ''; dgRender(); dgSync(); changed(); return;
      }
      if (act === 'add') rows.push(mk());
      else if (act === 'add5') for (let n = 0; n < 5; n++) rows.push(mk());
      else if (act === 'del') rows.splice(+b.dataset.i, 1);
      else if (act === 'clear') { if (rows.length && !confirm('حذف كل صفوف هذا الجدول؟')) return; rows.length = 0; }
      else if (act === 'paste') {
        const ta = $('#dgPaste-' + k), names = ta.value.split('\n').map(x => x.trim()).filter(Boolean);
        if (!names.length) { toast('اكتب اسمًا واحدًا على الأقل'); return; }
        names.forEach(n => { const r = mk(); r.name = n; rows.push(r); }); ta.value = '';
      }
      dgRender(); dgSync(); changed();
      if (act === 'add' || act === 'add5') { const el = $('[data-dg="' + k + '.' + (rows.length - (act === 'add' ? 1 : 5)) + '.name"]'); el && el.focus(); }
    });
    dgRender();
  }

  /* ---------- تقرير المنتسبين الجدد ---------- */
  let mbSig = '';
  const mbSigOf = () => JSON.stringify(S.members.rows);
  function mbEditorHTML() {
    const rows = S.members.rows.map((r, i) => '<div class="dg-row"><div class="dg-rh"><b>' + (i + 1) + '</b><span class="dg-dur" data-mb-warn="' + i + '"></span>' +
      '<button type="button" class="btn sm ghost" data-mb-act="del" data-i="' + i + '" title="حذف الصف" aria-label="حذف الصف">✕ حذف</button></div><div class="dg-fields">' +
      '<label class="wide"><small>الاسم</small><input type="text" data-mb="' + i + '.name" value="' + App.esc(r.name) + '" placeholder="الاسم"></label>' +
      '<label><small>الرقم الوزاري</small><input type="text" inputmode="numeric" data-mb="' + i + '.ministryNo" value="' + App.esc(r.ministryNo) + '" placeholder="الرقم الوزاري"></label>' +
      '<label><small>الرقم الوطني</small><input type="text" inputmode="numeric" data-mb="' + i + '.nationalNo" value="' + App.esc(r.nationalNo) + '" placeholder="الرقم الوطني (10 أرقام)"></label></div></div>').join('');
    return rows || '<p class="hint">لا توجد صفوف. استخدم «+ صف» أو الصق الأسماء في الصندوق أعلاه.</p>';
  }
  function mbSync() {
    const ed = $('#mb-ed'); if (!ed) return;
    if (mbSigOf() !== mbSig) { ed.innerHTML = mbEditorHTML(); mbSig = mbSigOf(); }
    S.members.rows.forEach((r, i) => { const el = $('[data-mb-warn="' + i + '"]'); if (el) el.textContent = r.nationalNo && !/^\d{10}$/.test(r.nationalNo) ? '⚠ الرقم الوطني ليس 10 أرقام' : ''; });
    const at = $('#mbAuto'); if (at) at.textContent = App.mbIntro(S);
  }
  function buildMembersForm() {
    addForm('members',
      '<h2 class="panel-title">بيانات تقرير المنتسبين الجدد</h2>' +
      '<label class="field"><span>اسم النادي <small>(يظهر بعد كلمة «نادي» وفي نص الكتاب تلقائيًا)</small></span><input type="text" data-bind="clubName" placeholder="مثال: البتراء"></label>' +
      dateFields('members', 'رقم الكتاب') +
      '<fieldset class="group"><legend>الجهات الموجه إليها <small>(اختياري)</small></legend>' +
      '<label class="check"><input type="checkbox" data-doc-bind="members.to0"> <span>معالي وزير التربية والتعليم وتنمية الموارد البشرية الأكرم</span></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="members.to1"> <span>عطوفة مدير ادارة شؤون المعلمين والطلبة الأكرم</span></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="members.to3"> <span>عطوفة مدير مديرية النشاطات المدرسية الأكرم</span></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="members.to2"> <span>عطوفة مدير أندية المعلمين والعاملين الأكرم</span></label>' +
      '<label class="field"><span>جهة أخرى <small>(كل سطر جهة)</small></span><textarea rows="2" data-doc-bind="members.toCustom"></textarea></label></fieldset>' +
      '<label class="field"><span>الموضوع</span><input type="text" data-doc-bind="members.subject" placeholder="يُستخدم أيضًا اسمًا للملف"></label>' +
      '<fieldset class="group"><legend>النص</legend>' +
      '<label class="field"><span>مبلغ الاقتطاع الشهري</span><input type="text" data-doc-bind="members.amount" placeholder="مثال: دينار واحد"></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="members.showIntro"> <span>إظهار الفقرة تحت «الموضوع»</span></label>' +
      '<p class="hint">الفقرة التلقائية: <b id="mbAuto"></b></p>' +
      '<label class="field"><span>نص مستقل <small>(إن كتبت فيه يظهر مكان الفقرة التلقائية)</small></span><textarea rows="3" data-doc-bind="members.introText" placeholder="اتركه فارغًا لاستخدام الفقرة التلقائية"></textarea></label>' +
      rteHtml('members') + '</fieldset>' +
      '<fieldset class="group"><legend>الجدول</legend>' +
      '<label class="field"><span>عنوان الجدول <small>(اختياري)</small></span><input type="text" data-doc-bind="members.tableTitle" placeholder="اتركه فارغًا بلا عنوان"></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="members.fitOne"> <span>إبقاء الكتاب والجدول في صفحة واحدة <small>(يصغّر الخط والمسافات تلقائيًا ما أمكن)</small></span></label>' +
      '<details class="dg-paste" open><summary>إدخال الأسماء تلقائيًا (لصق)</summary>' +
      '<textarea rows="5" id="mbPaste" placeholder="الصق الأسماء كما نُسخت: الاسم + الرقم الوزاري + الرقم الوطني (10 أرقام) في سطر لكل شخص. يُفرز كل جزء إلى خانته تلقائيًا"></textarea>' +
      '<button type="button" class="btn sm primary" data-mb-act="paste">إضافة إلى الجدول</button></details>' +
      '<div class="dg-tools"><button type="button" class="btn sm primary" data-mb-act="add">+ صف</button>' +
      '<button type="button" class="btn sm" data-mb-act="add5">+ 5 صفوف</button>' +
      '<button type="button" class="btn sm ghost" data-mb-act="clear">حذف كل الصفوف</button></div>' +
      '<div class="dg-ed" id="mb-ed"></div></fieldset>' +
      '<fieldset class="group"><legend>الختام والتوقيع</legend>' +
      '<label class="check"><input type="checkbox" data-doc-bind="members.showClosing"> <span>إظهار عبارة «واقبلوا فائق الاحترام والتقدير»</span></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="members.showHead"> <span>إظهار رئيس الهيئة الإدارية</span></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="members.showManager"> <span>إظهار مدير النادي</span></label></fieldset>');
    const form = $('.doc-form[data-form="members"]');
    const upd = e => {
      const el = e.target.closest && e.target.closest('[data-mb]'); if (!el) return;
      const [i, f] = el.dataset.mb.split('.'), row = S.members.rows[+i]; if (!row) return;
      row[f] = el.value; mbSig = mbSigOf(); mbSync(); changed();
    };
    form.addEventListener('input', upd); form.addEventListener('change', upd);
    const addParsed = () => {
      const ta = $('#mbPaste'), list = App.parseMembers(ta.value);
      if (!list.length) { toast('الصق اسمًا واحدًا على الأقل'); return; }
      const rows = S.members.rows;
      if (rows.length && rows.every(r => !r.name && !r.ministryNo && !r.nationalNo)) rows.length = 0;
      list.forEach(r => rows.push(Object.assign(App.mbRow(), r)));
      ta.value = ''; mbSync(); changed();
      const bad = list.filter(r => !r.nationalNo).length;
      toast('أُضيف ' + list.length + ' صف' + (bad ? ' · ' + bad + ' بلا رقم وطني' : ''));
    };
    $('#mbPaste').addEventListener('paste', () => setTimeout(addParsed, 0));
    form.addEventListener('click', e => {
      const b = e.target.closest('[data-mb-act]'); if (!b) return;
      const rows = S.members.rows, act = b.dataset.mbAct;
      if (act === 'paste') { addParsed(); return; }
      if (act === 'add') rows.push(App.mbRow());
      else if (act === 'add5') for (let n = 0; n < 5; n++) rows.push(App.mbRow());
      else if (act === 'del') rows.splice(+b.dataset.i, 1);
      else if (act === 'clear') { if (rows.length && !confirm('حذف كل صفوف الجدول؟')) return; rows.length = 0; }
      mbSync(); changed();
      if (act === 'add' || act === 'add5') { const el = $('[data-mb="' + (rows.length - (act === 'add' ? 1 : 5)) + '.name"]'); el && el.focus(); }
    });
    mbSync();
  }

  /* مربع تحريك كلمة «الموضوع» في التابات التي تطبعه */
  function buildSubjectPos() {
    ['letter', 'internal', 'thanks', 'circular', 'delegation', 'members', 'disburse'].forEach(t => {
      const inp = document.querySelector('[data-doc-bind="' + t + '.subject"]'); if (!inp) return;
      const box = document.createElement('fieldset'); box.className = 'group';
      box.innerHTML = '<legend>موضع كلمة «الموضوع»</legend><div class="pos-row"><b>تحريك السطر</b><div class="pos-pad">' +
        '<button type="button" data-nudge="' + t + '.subY" data-d="-1" title="للأعلى" aria-label="للأعلى">▲</button>' +
        '<button type="button" data-nudge="' + t + '.subX" data-d="-1" title="يسار" aria-label="يسار">◀</button>' +
        '<button type="button" data-nudge="' + t + '.subX" data-d="1" title="يمين" aria-label="يمين">▶</button>' +
        '<button type="button" data-nudge="' + t + '.subY" data-d="1" title="للأسفل" aria-label="للأسفل">▼</button></div>' +
        '<label>رأسي <input type="number" min="-30" max="80" step="0.5" data-doc-bind="' + t + '.subY"></label>' +
        '<label>أفقي <input type="number" min="-60" max="60" step="0.5" data-doc-bind="' + t + '.subX"></label>' +
        '<button type="button" class="btn sm ghost" data-sub-reset="' + t + '" title="إعادة ضبط">↺</button></div>' +
        '<div class="row2"><label class="field"><span>محاذاة سطر الموضوع</span><select data-doc-bind="' + t + '.subAlign"><option value="right">يمين</option><option value="center">وسط</option><option value="left">يسار</option></select></label>' +
        '<label class="field"><span>مكان نص الموضوع</span><select data-doc-bind="' + t + '.subPos"><option value="beside">بجانب كلمة «الموضوع»</option><option value="below">أسفل كلمة «الموضوع»</option></select></label></div>' +
        '<div class="row2"><label class="field"><span>الخط (التسطير)</span><select data-doc-bind="' + t + '.subLine"><option value="word">تحت كلمة «الموضوع» فقط</option><option value="text">تحت نص الموضوع (بعرض النص تلقائيًا)</option><option value="both">تحت الكلمة والنص معًا</option><option value="none">بدون خط</option></select></label>' +
        '<label class="field"><span>نمط الخط</span><select data-doc-bind="' + t + '.subLineStyle"><option value="solid">متصل</option><option value="dotted">منقّط</option><option value="dashed">متقطّع</option><option value="double">مزدوج</option></select></label></div>' +
        '<fieldset class="group"><legend>جملة «السلام عليكم ورحمة الله وبركاته»</legend>' +
        '<label class="check"><input type="checkbox" data-doc-bind="' + t + '.salam"> <span>إظهار الجملة بعد الموضوع</span></label>' +
        '<div class="row2"><label class="field"><span>المحاذاة</span><select data-doc-bind="' + t + '.salamAlign"><option value="right">يمين (الافتراضي)</option><option value="center">وسط</option><option value="left">يسار</option></select></label>' +
        '<div class="pos-row"><div class="pos-pad">' +
        '<button type="button" data-nudge="' + t + '.salamY" data-d="-1" title="للأعلى" aria-label="للأعلى">▲</button>' +
        '<button type="button" data-nudge="' + t + '.salamX" data-d="-1" title="يسار" aria-label="يسار">◀</button>' +
        '<button type="button" data-nudge="' + t + '.salamX" data-d="1" title="يمين" aria-label="يمين">▶</button>' +
        '<button type="button" data-nudge="' + t + '.salamY" data-d="1" title="للأسفل" aria-label="للأسفل">▼</button></div></div></div>' +
        '<div class="row2"><label class="field"><span>رأسي (مم)</span><input type="number" min="-30" max="80" step="0.5" data-doc-bind="' + t + '.salamY"></label>' +
        '<label class="field"><span>أفقي (مم)</span><input type="number" min="-60" max="60" step="0.5" data-doc-bind="' + t + '.salamX"></label></div></fieldset>' +
        '<p class="hint">بالمليمتر (الخطوة من «خطوة التحريك»)؛ ▲ للأعلى ▼ للأسفل ◀ يسار ▶ يمين. تُطبَّق على المعاينة وWord وPDF والطباعة.</p>';
      inp.closest('.field').after(box);
    });
  }

  /* ---------- خط مستقل لكل نص: كتاب الوزارة والكتاب الداخلي ---------- */
  const LETTER_FONT_ROWS = [
    ['fontHead', 'رأس الكتاب (الوزارة والنادي)'], ['fontNum', 'الرقم والتاريخ'], ['fontTo', 'الجهات الموجه إليها'], ['fontSub', 'سطر الموضوع'],
    ['fontSalam', 'جملة «السلام عليكم»'], ['fontBody', 'نص الكتاب'], ['fontClose', 'عبارة الاحترام الختامية'], ['fontSign', 'أسماء الموقّعين وصفاتهم']
  ];
  const DSB_FONT_LABELS = { fontTo: 'الجهة الموجه إليها (أمين الصندوق)', fontBody: 'نص الكتاب (القرار والشيك و«وذلك» والنص الإضافي)', fontSign: 'صفات الأعضاء وأسماؤهم' };
  const letterFontRows = t => LETTER_FONT_ROWS.map(r => [r[0], (t === 'disburse' && DSB_FONT_LABELS[r[0]]) || r[1]]);
  function buildLetterFonts() {
    ['letter', 'internal', 'disburse'].forEach(t => {
      const form = document.querySelector('.doc-form[data-form="' + t + '"]'); if (!form) return;
      const box = document.createElement('fieldset'); box.className = 'group fonts-box';
      box.innerHTML = '<legend>الخط لكل نص</legend>' +
        '<p class="hint">اختر خطًا مستقلًا لأي نص، أو اتركه «الخط الافتراضي للمستند» ليتبع الخط العام. يُطبَّق على المعاينة وWord وPDF والطباعة.</p>' +
        '<div class="row2">' + letterFontRows(t).map(r => '<label class="field"><span>' + r[1] + '</span><select data-fonts="blank" data-doc-bind="' + t + '.' + r[0] + '"></select></label>').join('') + '</div>' +
        '<button type="button" class="btn sm ghost font-reset" data-fonts-reset="' + t + '" title="إعادة كل الخطوط للخط الافتراضي">↺ إعادة كل النصوص للخط الافتراضي</button>';
      const sig = form.querySelector('[data-doc-bind="' + t + '.showHead"]');
      (sig ? sig.closest('fieldset') : form.lastElementChild).after(box);
    });
    document.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-fonts-reset]'); if (!b) return;
      const t = b.dataset.fontsReset; LETTER_FONT_ROWS.forEach(r => { S[t][r[0]] = ''; });
      refreshControls(); applyFonts(); changed();
    });
  }

  /* ---------- شهادة شكر وتقدير ---------- */
  function certPos(k, label) {
    return '<div class="pos-row"><b>' + label + '</b><div class="pos-pad">' +
      '<button type="button" data-nudge="cert.' + k + 'Y" data-d="-1" title="للأعلى" aria-label="للأعلى">▲</button>' +
      '<button type="button" data-nudge="cert.' + k + 'X" data-d="-1" title="يسار" aria-label="يسار">◀</button>' +
      '<button type="button" data-nudge="cert.' + k + 'X" data-d="1" title="يمين" aria-label="يمين">▶</button>' +
      '<button type="button" data-nudge="cert.' + k + 'Y" data-d="1" title="للأسفل" aria-label="للأسفل">▼</button></div>' +
      '<label>رأسي <input type="number" min="-60" max="120" step="0.5" data-doc-bind="cert.' + k + 'Y"></label>' +
      '<label>أفقي <input type="number" min="-120" max="120" step="0.5" data-doc-bind="cert.' + k + 'X"></label>' +
      '<button type="button" class="btn sm ghost" data-cert-reset="' + k + '" title="إعادة ضبط">↺</button></div>';
  }
  function certStyle(k, hasSize) {
    return '<div class="row2"><label class="field"><span>الحجم (نقطة)</span><input type="number" min="8" max="120" step="1" data-doc-bind="cert.' + k + 'Size"></label>' +
      '<label class="field"><span>اللون</span><input type="color" data-doc-bind="cert.' + k + 'Color"></label></div>' +
      '<label class="field"><span>نوع الخط</span><select data-fonts="blank" data-doc-bind="cert.' + k + 'Font"></select></label>';
  }
  /* قالب الشهادة الذهبي: نموذج عناصره */
  function t2Pos(id) {
    const k = 'cert.q_' + id + '_';
    return '<div class="pos-row"><b>المكان</b><div class="pos-pad">' +
      '<button type="button" data-nudge="' + k + 'y" data-d="-1" title="للأعلى" aria-label="للأعلى">▲</button>' +
      '<button type="button" data-nudge="' + k + 'x" data-d="-1" title="يسار" aria-label="يسار">◀</button>' +
      '<button type="button" data-nudge="' + k + 'x" data-d="1" title="يمين" aria-label="يمين">▶</button>' +
      '<button type="button" data-nudge="' + k + 'y" data-d="1" title="للأسفل" aria-label="للأسفل">▼</button></div>' +
      '<label>رأسي <input type="number" min="-150" max="150" step="0.5" data-doc-bind="' + k + 'y"></label>' +
      '<label>أفقي <input type="number" min="-150" max="150" step="0.5" data-doc-bind="' + k + 'x"></label>' +
      '<button type="button" class="btn sm ghost" data-t2-reset="' + id + '" title="إعادة ضبط">↺</button></div>';
  }
  function certT2Form() {
    const els = App.T2_SPEC.map(e => {
      const k = 'cert.q_' + e.id + '_';
      let f = '';
      if (e.k === 'txt') {
        if (e.id === 'name') f += '<p class="hint">يُكتب الاسم والصفة من خانة «المكرَّم» أعلاه.</p>';
        else if (e.id === 'date') f += '<label class="field"><span>النص <small>(اتركه فارغًا للتاريخ التلقائي، وتُعدَّل التواريخ من خانة «المكرَّم»)</small></span><input type="text" data-doc-bind="' + k + 't"></label>';
        else if (e.id === 'lead') f += '<label class="field"><span>النص <small>(اتركه فارغًا للجملة التلقائية «يتقدم نادي … بخالص الشكر والتقدير إلى»)</small></span><input type="text" data-doc-bind="' + k + 't"></label>';
        else f += '<label class="field"><span>النص</span><textarea rows="' + (e.id === 'body' ? 5 : 2) + '" data-doc-bind="' + k + 't"></textarea></label>';
        f += '<div class="row2"><label class="field"><span>الحجم (نقطة)</span><input type="number" min="6" max="120" step="0.5" data-doc-bind="' + k + 's"></label>' +
          '<label class="field"><span>العرض (مم)</span><input type="number" min="10" max="300" step="1" data-doc-bind="' + k + 'w"></label></div>' +
          '<div class="row2"><label class="field"><span>اللون</span><input type="color" data-doc-bind="' + k + 'c"></label>' +
          '<label class="check"><input type="checkbox" data-doc-bind="' + k + 'b"> <span>خط عريض</span></label></div>' +
          '<label class="field"><span>نوع الخط</span><select data-fonts2 data-doc-bind="' + k + 'f"></select></label>';
      } else if (e.k === 'img') {
        f += '<label class="field"><span>الحجم (العرض بالمم): <b data-out-path="' + k + 'w"></b></span><input type="range" min="' + e.wmin + '" max="' + e.wmax + '" step="0.5" data-doc-bind="' + k + 'w"></label>';
        if (e.id === 'logo') f += '<p class="hint">الشعار نفسه يُغيَّر من تبويب «الشعارات».</p>';
      } else if (e.k === 'sign') {
        f += '<label class="field"><span>العرض (مم)</span><input type="number" min="60" max="280" step="1" data-doc-bind="' + k + 'w"></label><p class="hint">الأسماء والتواقيع والأختام من تبويب «الإعدادات»، بنفس تصميم باقي الشهادات.</p>';
      } else {
        f += '<div class="row2"><label class="field"><span>الطول (مم)</span><input type="number" min="5" max="280" step="1" data-doc-bind="' + k + 'w"></label>' +
          '<label class="field"><span>اللون</span><input type="color" data-doc-bind="' + k + 'c"></label></div>';
      }
      return '<details class="t2-el"><summary>' + e.label + '</summary><div>' +
        '<label class="check"><input type="checkbox" data-doc-bind="' + k + 'on"> <span>إظهار</span></label>' + f + t2Pos(e.id) + '</div></details>';
    }).join('');
    return '<fieldset class="group"><legend>المكرَّم</legend>' +
      '<div class="row2"><label class="field"><span>الصفة</span><select data-doc-bind="cert.q_honor"><option value="">بدون</option><option>المعلم</option><option>المعلمة</option><option>السيد</option><option>السيدة</option><option>الطالب</option><option>الطالبة</option><option>المدير</option><option>المديرة</option><option>المشرف التربوي</option><option>المشرفة التربوية</option><option>الدكتور</option><option>الدكتورة</option><option>المشارك</option><option>المشاركة</option></select></label>' +
      '<label class="field"><span>الاسم</span><input type="text" data-doc-bind="cert.name" placeholder="اسم المكرَّم"></label></div>' +
      '<label class="field"><span>الفاصل بعد الصفة</span><select data-doc-bind="cert.honorSep"><option value="">بدون فاصل (مسافة)</option><option value=":">نقطتان ( : )</option><option value="/">شرطة مائلة ( / )</option><option value="-">شرطة ( - )</option></select></label>' +
      '<label class="field"><span>نوع الشهادة</span><select data-doc-bind="cert.kind"><option value="thanks">شكر وتقدير</option><option value="excel">شهادة تفوق</option><option value="participation">شهادة مشاركة</option><option value="custom">نص آخر (عنوان من عنصر «عنوان الشهادة»)</option></select></label>' +
      '<label class="field"><span>المخاطبة (مذكر / مؤنث)</span><select data-doc-bind="cert.gender"><option value="auto">تلقائي بحسب الاسم والصفة</option><option value="m">مذكر دائمًا</option><option value="f">مؤنث دائمًا</option></select><small data-gender-hint></small></label>' +
      '<label class="field"><span>النشاط / الفعالية <small>(يظهر في «شهادة مشاركة»: شارك في …)</small></span><input type="text" data-doc-bind="cert.activity" placeholder="مثال: الدورة التدريبية للتعلّم النشط"></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="cert.bodyAuto"> <span>نص الشهادة تلقائي بحسب النوع ومذكر/مؤنث الاسم</span></label>' +
      '<p class="hint" data-show-if="cert.bodyAuto">بداية النص: <b data-auto-prev></b></p><p class="hint" data-hide-if="cert.bodyAuto">تستخدم نصك من عنصر «نص الشهادة» أدناه (يمكنك كتابة {له|لها} للتبديل التلقائي).</p>' +
      '<label class="check"><input type="checkbox" data-doc-bind="cert.q_suffix"> <span>إضافة «المحترم/المحترمة،» بعد الاسم</span></label>' +
      '<div class="row2"><label class="field"><span>التاريخ (الموافق)</span><input type="date" data-doc-bind="cert.date"></label>' +
      '<label class="field"><span>الهجري <small>(فارغ = تلقائي)</small></span><input type="text" data-doc-bind="cert.hijri"></label></div></fieldset>' +
      '<fieldset class="group"><legend>عناصر القالب</legend><p class="hint">لكل عنصر إظهار/إخفاء وحجم وخط ولون ومكان. ويمكنك أيضًا سحب أي عنصر بالفأرة مباشرة على المعاينة.</p>' + els + '</fieldset>';
  }
  /* الصفة لكل اسم: تخصيص لاسم واحد أو تطبيق صفة على الجميع */
  let hnSig = '';
  function certNames() { const o = [(S.cert.name || '').trim()]; if (S.cert.copiesOn) (S.cert.copiesText || '').split('\n').map(x => x.trim()).filter(Boolean).forEach(x => o.push(x)); return o; }
  function renderHonorList(force) {
    const host = $('#certHonorList'); if (!host) return;
    const names = certNames(), ov = App.certGen.ovMap(S), sig = JSON.stringify([names, ov, S.cert.honorific, S.cert.q_honor, S.cert.tpl]);
    if (!force && sig === hnSig) return; hnSig = sig;
    const opts = sel => '<option value="__"' + (sel === '__' ? ' selected' : '') + '>الصفة العامة</option><option value="-"' + (sel === '-' ? ' selected' : '') + '>بدون صفة</option>' + '<option>المعلم</option><option>المعلمة</option><option>السيد</option><option>السيدة</option><option>الطالب</option><option>الطالبة</option><option>المدير</option><option>المديرة</option><option>المشرف التربوي</option><option>المشرفة التربوية</option><option>الدكتور</option><option>الدكتورة</option><option>المشارك</option><option>المشاركة</option>'.replace(/<option>([^<]+)<\/option>/g, (m, t) => '<option' + (sel === t ? ' selected' : '') + '>' + t + '</option>');
    host.innerHTML = names.map((n, i) => '<div class="hn-row"><span class="hn-n">' + (i ? (i + 1) + '. ' : '1. ') + (n ? App.esc(n) : '<i>(الاسم الأساسي فارغ)</i>') + '</span><select data-hn="' + i + '" title="صفة هذا الاسم فقط">' + opts(ov[n] || '__') + '</select></div>').join('');
  }
  function setOverrides(o) { S.cert.honorOv = JSON.stringify(o); renderHonorList(true); changed(); }
  function initHonorList() {
    document.addEventListener('change', e => {
      const sel = e.target.closest && e.target.closest('select[data-hn]'); if (!sel) return;
      const n = certNames()[+sel.dataset.hn], o = Object.assign({}, App.certGen.ovMap(S));
      if (sel.value === '__') delete o[n]; else o[n] = sel.value;
      setOverrides(o);
    });
    document.addEventListener('click', e => {
      if (!e.target.closest || !e.target.closest('#hnAllBtn')) return;
      const v = $('#hnAll').value; if (v === '__') { toast('اختر الصفة أولًا'); return; }
      S.cert.honorific = v === '-' ? '' : v; S.cert.q_honor = v === '-' ? '' : v; setOverrides({}); refreshControls(); toast('تم تطبيق الصفة على جميع الأسماء');
    });
  }
  function buildCertForm() {
    addForm('cert',
      '<h2 class="panel-title">شهادة شكر وتقدير</h2>' +
      '<label class="field"><span>اسم النادي <small>(يظهر في سطر النادي والجملة التمهيدية تلقائيًا)</small></span><input type="text" data-bind="clubName" placeholder="مثال: البتراء"></label>' +
      '<fieldset class="group"><legend>جودة التحميل للطباعة</legend>' +
      '<label class="field"><span>دقة ملف PDF والصورة <small>(300 نقطة/بوصة = جودة الطباعة المعتمدة)</small></span><select data-doc-bind="cert.dpi"><option value="150">عادية — 150 dpi (ملف أخف)</option><option value="300">عالية للطباعة — 300 dpi (موصى بها)</option><option value="450">فائقة — 450 dpi (ملف كبير)</option></select></label>' +
      '<div class="ed-btnrow"><button type="button" class="btn sm primary" id="certPng">تنزيل صورة PNG بأعلى جودة</button></div>' +
      '<p class="hint">زر «طباعة» يطبع مباشرة من المتصفح بأعلى جودة متجهة (نصوص حادة). يُحفظ ملف Word بخلفية 300 dpi.</p></fieldset>' +
      '<fieldset class="group"><legend>قالب التصميم</legend>' +
      '<label class="field"><span>اختر قالبًا <small>(يضبط الإطار وألوان النصوص، ويمكنك تعديل أي لون بعده)</small></span><select id="certTplSel">' + App.CERT_TPLS.map(t => '<option value="' + t.id + '">' + t.name + '</option>').join('') + '</select></label>' +
      '<div class="tpl-grid" id="certTplGrid">' + App.CERT_TPLS.map(t => '<button type="button" class="tpl" data-cert-tpl="' + t.id + '" title="' + t.name + '"><img alt="" src="' + t.url + '"><span>' + t.name + '</span></button>').join('') + '</div></fieldset>' +
      '<div data-cert-only="classic">' +
      '<fieldset class="group"><legend>١) الشعار</legend>' +
      '<label class="switch block"><input type="checkbox" data-doc-bind="cert.logoShow"><i></i><span>إظهار شعار النادي</span></label>' +
      '<label class="field"><span>حجم الشعار: <b data-out-path="cert.logoSize"></b> مم</span><input type="range" min="15" max="80" step="1" data-doc-bind="cert.logoSize"></label>' +
      certPos('logo', 'مكان الشعار') +
      '<p class="hint">الشعار نفسه يُغيَّر من تبويب «الشعارات».</p></fieldset>' +
      '<fieldset class="group"><legend>٢) اسم النادي</legend>' +
      '<label class="field"><span>السطر <small>(اتركه فارغًا ليُكتب تلقائيًا «نادي معلمي …»)</small></span><input type="text" data-doc-bind="cert.clubText" placeholder="نادي معلمي ..."></label>' +
      certStyle('club') + certPos('club', 'مكان اسم النادي') + '</fieldset>' +
      '<fieldset class="group"><legend>٣) العنوان</legend>' +
      '<label class="field"><span>نوع الشهادة</span><select data-doc-bind="cert.kind"><option value="thanks">شكر وتقدير</option><option value="excel">شهادة تفوق</option><option value="participation">شهادة مشاركة</option><option value="custom">نص آخر (اكتبه أدناه)</option></select></label>' +
      '<label class="field"><span>نص العنوان الاختياري <small>(عند اختيار «نص آخر»)</small></span><input type="text" data-doc-bind="cert.customTitle" placeholder="مثال: شهادة مشاركة"></label>' +
      certStyle('title') + certPos('title', 'مكان العنوان') + '</fieldset>' +
      '<fieldset class="group"><legend>٤) النص</legend>' +
      '<label class="check"><input type="checkbox" data-doc-bind="cert.leadOn"> <span>إظهار الجملة التمهيدية «يتقدّم نادي … بالشكر والتقدير إلى»</span></label>' +
      '<label class="field"><span>تعديل الجملة التمهيدية <small>(اتركه فارغًا للجملة التلقائية)</small></span><input type="text" data-doc-bind="cert.leadText" placeholder="يتقدّم نادي معلمي ... بالشكر والتقدير إلى"></label>' +
      '<div class="row2"><label class="field"><span>الصفة</span><select data-doc-bind="cert.honorific"><option value="">بدون</option><option>المعلم</option><option>المعلمة</option><option>السيد</option><option>السيدة</option><option>الطالبة</option><option>الطالب</option><option>المدير</option><option>المديرة</option><option>المشرف التربوي</option><option>المشرفة التربوية</option><option>الدكتور</option><option>الدكتورة</option><option>المشارك</option><option>المشاركة</option></select></label>' +
      '<label class="field"><span>الاسم</span><input type="text" data-doc-bind="cert.name" placeholder="اسم المكرَّم"></label></div>' +
      '<label class="field"><span>الفاصل بعد الصفة</span><select data-doc-bind="cert.honorSep"><option value="">بدون فاصل (مسافة)</option><option value=":">نقطتان ( : )</option><option value="/">شرطة مائلة ( / )</option><option value="-">شرطة ( - )</option></select></label>' +
      '<details class="t2-el" open><summary>الجملة التمهيدية (الخط والمكان)</summary><div>' + certStyle('text') +
      '<div class="row2"><label class="field"><span>المحاذاة</span><select data-doc-bind="cert.textAlign"><option value="center">وسط</option><option value="right">يمين</option><option value="left">يسار</option><option value="justify">ضبط</option></select></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="cert.textBold"> <span>خط عريض</span></label></div>' +
      certPos('text', 'مكان الجملة التمهيدية والاسم والنص (معًا)') + '</div></details>' +
      '<details class="t2-el" open><summary>اسم المكرَّم — سطر مستقل (الخط والمكان)</summary><div>' + certStyle('name') +
      '<label class="check"><input type="checkbox" data-doc-bind="cert.nameBold"> <span>خط عريض (سماكة الخط)</span></label>' +
      certPos('name', 'مكان اسم المكرَّم') + '</div></details>' +
      '<fieldset class="group"><legend>المخاطبة ونص التكريم</legend>' + '<label class="field"><span>المخاطبة (مذكر / مؤنث)</span><select data-doc-bind="cert.gender"><option value="auto">تلقائي بحسب الاسم والصفة</option><option value="m">مذكر دائمًا</option><option value="f">مؤنث دائمًا</option></select><small data-gender-hint></small></label>' +
      '<label class="field"><span>النشاط / الفعالية <small>(يظهر في «شهادة مشاركة»: شارك في …)</small></span><input type="text" data-doc-bind="cert.activity" placeholder="مثال: الدورة التدريبية للتعلّم النشط"></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="cert.textAuto"> <span>نص التكريم تلقائي (يتغيّر بحسب نوع الشهادة ومذكر/مؤنث الاسم)</span></label>' +
      '<p class="hint" data-show-if="cert.textAuto">النص الحالي: <b data-auto-prev></b></p>' +
      '<label class="field" data-hide-if="cert.textAuto"><span>النص أسفل الاسم <small>(للتبديل التلقائي اكتب {له|لها} أو {ه|ها} وسيُختار المناسب)</small></span><textarea rows="4" data-doc-bind="cert.text"></textarea></label></fieldset>' +
      '<details class="t2-el" open><summary>النص أسفل الاسم (الخط والمكان)</summary><div>' + certStyle('main') +
      '<label class="check"><input type="checkbox" data-doc-bind="cert.mainBold"> <span>خط عريض (سماكة الخط)</span></label>' +
      certPos('main', 'مكان النص أسفل الاسم') + '</div></details>' +
      '</fieldset>' +
      '<fieldset class="group"><legend>٥) التاريخ (ميلادي وهجري تلقائي)</legend>' +
      '<label class="check"><input type="checkbox" data-doc-bind="cert.dateOn"> <span>إظهار التاريخ أسفل توقيع مدير النادي</span></label>' +
      '<label class="field"><span>التاريخ (الموافق)</span><input type="date" data-doc-bind="cert.date"></label>' +
      '<label class="field"><span>الهجري <small>(اتركه فارغًا ليُحسب تلقائيًا)</small></span><input type="text" data-doc-bind="cert.hijri"></label>' +
      certStyle('date') + '<label class="check"><input type="checkbox" data-doc-bind="cert.dateBold"> <span>خط عريض</span></label>' + certPos('date', 'مكان التاريخ') + '</fieldset></div>' +
      '<div data-cert-only="t2">' + certT2Form() + '</div>' +
      '<fieldset class="group"><legend>تكرار الشهادة</legend>' +
      '<label class="check"><input type="checkbox" data-doc-bind="cert.copiesOn"> <span>تكرار الشهادة في صفحات جديدة لأسماء أخرى</span></label>' +
      '<label class="field" data-show-if="cert.copiesOn"><span>الأسماء الإضافية <small>(اكتب كل اسم في سطر؛ تُستخدم مع الصفة نفسها)</small></span>' +
      '<textarea rows="4" data-doc-bind="cert.copiesText" placeholder="الاسم الأول&#10;الاسم الثاني"></textarea></label>' +
      '<div class="hn-panel" data-show-if="cert.copiesOn"><p class="hint"><b>الصفة لكل اسم:</b> الصفة العامة أعلاه تُطبَّق على الجميع، ويمكنك هنا تخصيص صفة لاسم واحد فقط.</p>' +
      '<div class="row2"><label class="field"><span>تطبيق صفة على الجميع</span><select id="hnAll"><option value="__">اختر الصفة…</option><option value="-">بدون صفة</option><option>المعلم</option><option>المعلمة</option><option>السيد</option><option>السيدة</option><option>الطالب</option><option>الطالبة</option><option>المدير</option><option>المديرة</option><option>المشرف التربوي</option><option>المشرفة التربوية</option><option>الدكتور</option><option>الدكتورة</option><option>المشارك</option><option>المشاركة</option></select></label><button type="button" class="btn sm" id="hnAllBtn">طبّق على الجميع</button></div>' +
      '<div id="certHonorList"></div></div></fieldset>' +
      '<fieldset class="group"><legend>التوقيع</legend>' +
      '<label class="check"><input type="checkbox" data-doc-bind="cert.showHead"> <span>إظهار رئيس الهيئة الإدارية (واسمه)</span></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="cert.showManager"> <span>إظهار مدير النادي (واسمه)</span></label>' +
      '<label class="check"><input type="checkbox" data-doc-bind="cert.stampOver"> <span>وضع ختم مدير النادي فوق اسمه</span></label>' +
      '<div class="row2"><label class="field"><span>إزاحة الختم أفقيًا (مم)</span><input type="number" min="-40" max="40" step="0.5" data-doc-bind="cert.stampOverX"></label><label class="field"><span>إزاحة الختم رأسيًا (مم)</span><input type="number" min="-40" max="40" step="0.5" data-doc-bind="cert.stampOverY"></label></div>' +
      '<p class="hint">أسماء الرئيس والمدير وتواقيعهم وأختامهم تُعدَّل من تبويب «الإعدادات».</p></fieldset>');
    $$('.doc-form[data-form="cert"] select[data-fonts2]').forEach(sel => {
      sel.innerHTML = '<option value="">خط القالب</option>' + App.FONTS.map(f => '<option value="' + f[0] + '">' + f[1] + '</option>').join('');
    });
    $$('.doc-form[data-form="cert"] select[data-fonts]:not([data-fonts2])').forEach(sel => {
      sel.innerHTML = '<option value="">الخط الافتراضي للمستند</option>' + App.FONTS.map(f => '<option value="' + f[0] + '">' + f[1] + '</option>').join('');
    });
  }

  function setupAssign() {
    $('#btnInsDate').addEventListener('mousedown', e => e.preventDefault());
    $('#btnInsDate').addEventListener('click', () => {
      const area = $('[data-doc-rte="assign.body"]');
      const sel = getSelection();
      if (!(sel.rangeCount && area.contains(sel.anchorNode))) { area.focus(); const r = document.createRange(); r.selectNodeContents(area); r.collapse(false); sel.removeAllRanges(); sel.addRange(r); }
      document.execCommand('insertText', false, App.ASSIGN_TOKEN);
      S.assign.body = App.sanitize(area.innerHTML); changed();
    });
    $('#btnAssignToday').addEventListener('click', () => {
      S.assign.assignDate = App.todayISO(); S.assign.assignDateText = ''; refreshControls(); changed();
    });
  }

  /* ---------- مواضع الختم والتوقيع والأسماء ---------- */
  const POS_ELS = [
    ['head', 'sign', 'توقيع رئيس الهيئة'], ['head', 'stamp', 'ختم رئيس الهيئة'], ['head', 'name', 'الاسم + الصفة (رئيس الهيئة)'],
    ['manager', 'sign', 'توقيع المدير'], ['manager', 'stamp', 'ختم المدير'], ['manager', 'name', 'الاسم + الصفة (المدير)']
  ];
  let geoSnap = null;
  function snapPeople() {
    const P = S.people;
    return JSON.stringify({ a: [P.signSize, P.stampSize, P.stampPos, P.mode, P.gapName, P.gapImg, P.protect], h: P.head.pos, m: P.manager.pos });
  }
  function restorePeople(js) {
    const o = JSON.parse(js), P = S.people;
    [P.signSize, P.stampSize, P.stampPos, P.mode, P.gapName, P.gapImg, P.protect] = o.a;
    P.head.pos = o.h; P.manager.pos = o.m;
  }
  /** فحص مواضع الأختام/التواقيع/الأسماء بعد تغيير؛ يتراجع عنه إن سبّب تداخلًا أو خروجًا عن الصفحة */
  function issuesCount() {
    const both = { showHead: true, showManager: true };
    const cur = S[S.activeDoc] || both;
    const types = ['assign'];
    let n = App.signIssues(S, both, 'letter').length;
    if (cur !== both) n += App.signIssues(S, cur, S.activeDoc).length;
    if (S.activeDoc === 'assign') n += App.signIssues(S, Object.assign({}, S.assign), 'assign').length;
    return { n, msgs: App.signIssues(S, both, 'letter').concat(cur !== both ? App.signIssues(S, cur, S.activeDoc) : []) };
  }
  function acceptGeo(skipCheck) {
    if (skipCheck) { geoSnap = snapPeople(); return true; }
    const after = issuesCount();
    const prev = geoSnap; const keep = snapPeople();
    if (prev) {
      restorePeople(prev); const before = issuesCount(); restorePeople(keep);
      if (S.people.protect && after.n > before.n) {
        restorePeople(prev); toast(after.msgs[0] || 'لا يمكن تنفيذ هذه الحركة'); return false;
      }
    }
    geoSnap = keep; return true;
  }
  function setupPositions() {
    const list = $('#posList');
    list.innerHTML = POS_ELS.map(([who, el, label]) =>
      '<div class="pos-row" data-pos="' + who + '.' + el + '"><b>' + label + '</b>' +
      '<div class="pos-pad">' +
      '<button type="button" data-mv="0,-1" title="أعلى" aria-label="رفع ' + label + '">▲</button>' +
      '<button type="button" data-mv="-1,0" title="يسار" aria-label="تحريك ' + label + ' لليسار">◀</button>' +
      '<button type="button" data-mv="1,0" title="يمين" aria-label="تحريك ' + label + ' لليمين">▶</button>' +
      '<button type="button" data-mv="0,1" title="أسفل" aria-label="إنزال ' + label + '">▼</button></div>' +
      '<label>س <input type="number" step="0.5" min="-80" max="80" data-px="x" aria-label="الإزاحة الأفقية ' + label + '"></label>' +
      '<label>ص <input type="number" step="0.5" min="-80" max="80" data-px="y" aria-label="الإزاحة الرأسية ' + label + '"></label>' +
      '<button type="button" class="btn sm ghost" data-rst title="إعادة ضبط">↺</button></div>').join('');
    const q = row => { const [who, el] = row.dataset.pos.split('.'); return S.people[who].pos[el]; };
    const move = (row, dx, dy) => {
      const o = q(row), old = [o.x, o.y];
      o.x = Math.round((o.x + dx) * 10) / 10; o.y = Math.round((o.y + dy) * 10) / 10;
      if (!acceptGeo()) { o.x = old[0]; o.y = old[1]; }
      syncPos(); changed();
    };
    const step = () => +$('#posStep').value || 1;
    let timer = null, rep = null;
    const stop = () => { clearTimeout(timer); clearInterval(rep); };
    list.addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-mv]'); if (!b) return;
      e.preventDefault();
      const [dx, dy] = b.dataset.mv.split(',').map(Number), row = b.closest('.pos-row');
      move(row, dx * step(), dy * step());
      timer = setTimeout(() => { rep = setInterval(() => move(row, dx * step(), dy * step()), 90); }, 400);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => list.addEventListener(ev, stop));
    list.addEventListener('keydown', e => { // تفعيل الأزرار بلوحة المفاتيح
      const b = e.target.closest('[data-mv]');
      if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const [dx, dy] = b.dataset.mv.split(',').map(Number); move(b.closest('.pos-row'), dx * step(), dy * step()); }
    });
    list.addEventListener('change', e => {
      const inp = e.target.closest('[data-px]'); if (!inp) return;
      const row = inp.closest('.pos-row'), o = q(row), old = [o.x, o.y];
      const v = Math.max(-80, Math.min(80, +inp.value || 0));
      o[inp.dataset.px] = v;
      if (!acceptGeo()) { o.x = old[0]; o.y = old[1]; }
      syncPos(); changed();
    });
    list.addEventListener('click', e => {
      const b = e.target.closest('[data-rst]'); if (!b) return;
      const o = q(b.closest('.pos-row')); o.x = 0; o.y = 0; geoSnap = snapPeople(); syncPos(); changed();
    });
    $('#posReset').addEventListener('click', () => {
      ['head', 'manager'].forEach(k => { S.people[k].pos = { sign: { x: 0, y: 0 }, stamp: { x: 0, y: 0 }, name: { x: 0, y: 0 } }; });
      geoSnap = snapPeople(); syncPos(); changed(); toast('أُعيد ضبط جميع المواضع');
    });
    geoSnap = snapPeople();
  }
  /* ---------- سحب مباشر على المعاينة + تحديد بالنقر وتحريك بالأسهم ---------- */
  let sel = null; // { key, el }
  function markSel() {
    $$('#sheet .sg-mv').forEach(e => e.classList.toggle('sg-sel', !!sel && e.dataset.key === sel.key && e.dataset.el === sel.el));
  }
  function moveSel(dx, dy) {
    if (!sel) return;
    const o = S.people[sel.key].pos[sel.el], old = [o.x, o.y];
    o.x = Math.max(-80, Math.min(80, Math.round((o.x + dx) * 10) / 10)); o.y = Math.max(-80, Math.min(80, Math.round((o.y + dy) * 10) / 10));
    if (!acceptGeo()) { o.x = old[0]; o.y = old[1]; }
    syncPos(); changed();
  }
  function setupDrag() {
    const scroll = $('#previewScroll');
    let d = null;
    scroll.addEventListener('pointerdown', e => {
      const t = e.target.closest('.sg-mv');
      if (!t || !$('#sheet').contains(t)) { if (!e.target.closest('#sheet')) { sel = null; markSel(); } return; }
      e.preventDefault();
      const key = t.dataset.key, el = t.dataset.el, box = t.closest('.sign-box');
      sel = { key, el }; markSel();
      const o = S.people[key].pos[el];
      d = { key, el, x0: e.clientX, y0: e.clientY, ox: o.x, oy: o.y, k: box.getBoundingClientRect().width / App.SG.W, els: $$('.sg-mv[data-key="' + key + '"][data-el="' + el + '"]', box), moved: false, dx: 0, dy: 0 };
      d.els.forEach(n => n.classList.add('sg-drag'));
      try { t.setPointerCapture(e.pointerId); } catch (x) { /* لا شيء */ }
    });
    scroll.addEventListener('pointermove', e => {
      if (!d) return;
      let dx = (e.clientX - d.x0) / d.k, dy = (e.clientY - d.y0) / d.k;
      if (!d.moved && Math.abs(dx) + Math.abs(dy) < 0.6) return;
      d.moved = true;
      dx = Math.round(dx * 10) / 10; dy = Math.round(dy * 10) / 10;
      d.dx = dx; d.dy = dy;
      d.els.forEach(n => { n.style.transform = 'translate(' + dx + 'mm,' + dy + 'mm)'; });
    });
    const end = () => {
      if (!d) return;
      const c = d; d = null;
      c.els.forEach(n => { n.style.transform = ''; n.classList.remove('sg-drag'); });
      if (!c.moved) return;
      const o = S.people[c.key].pos[c.el];
      o.x = Math.max(-80, Math.min(80, Math.round((c.ox + c.dx) * 10) / 10)); o.y = Math.max(-80, Math.min(80, Math.round((c.oy + c.dy) * 10) / 10));
      if (!acceptGeo()) { o.x = c.ox; o.y = c.oy; }
      syncPos(); changed();
    };
    scroll.addEventListener('pointerup', end);
    scroll.addEventListener('pointercancel', end);
    document.addEventListener('keydown', e => {
      if (!sel) return;
      const a = e.target, tag = a && a.tagName;
      if (a && (a.isContentEditable || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT')) return;
      const st = (+$('#posStep').value || 1) * (e.shiftKey ? 5 : 1);
      const m = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
      if (m) { e.preventDefault(); moveSel(m[0], m[1]); }
      else if (e.key === 'Escape') { sel = null; markSel(); }
    });
  }
  function syncPos() {
    $$('#posList .pos-row').forEach(row => {
      const [who, el] = row.dataset.pos.split('.'), o = S.people[who].pos[el];
      const p = S.people[who];
      $('[data-px=x]', row).value = o.x; $('[data-px=y]', row).value = o.y;
      const has = el === 'name' || (el === 'sign' ? p.signImg : p.stampImg);
      row.classList.toggle('dim', !has);
    });
  }

  /* نسبة أبعاد التوقيع والختم (لحساب المواضع بدقة) */
  function probeAR(url) {
    return new Promise(res => { const im = new Image(); im.onload = () => res((im.naturalWidth || 1) / (im.naturalHeight || 1)); im.onerror = () => res(0); im.src = url; });
  }
  async function fillAR() {
    let ch = false;
    for (const k of ['head', 'manager']) {
      const p = S.people[k];
      if (p.signImg && !p.signAR) { p.signAR = Math.round((await probeAR(p.signImg)) * 1000) / 1000; ch = ch || !!p.signAR; }
      if (p.stampImg && !p.stampAR) { p.stampAR = Math.round((await probeAR(p.stampImg)) * 1000) / 1000; ch = ch || !!p.stampAR; }
    }
    if (ch) changed();
  }

  /* ---------- التبويبات ---------- */
  function setDoc(type) {
    S.activeDoc = type;
    App.attach.renderList();
    App.editor.show(type === 'edit'); document.body.classList.toggle('mode-leave', type === 'leave');
    $$('.doc-tab').forEach(b => { const on = b.dataset.doc === type; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
    $$('.doc-form').forEach(f => { f.hidden = f.dataset.form !== type; });
    const at = $('.doc-tab.active'); if (at && at.scrollIntoView) at.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    changed();
  }
  function setSection(sec) {
    $$('.side-tab').forEach(b => b.classList.toggle('active', b.dataset.sec === sec));
    const sa = $('.side-tab.active'); if (sa && sa.scrollIntoView) { try { sa.scrollIntoView({ inline: 'nearest', block: 'nearest' }); } catch (e) { /* لا شيء */ } }
    $$('.panel').forEach(p => { p.hidden = p.id !== 'sec-' + sec; p.classList.toggle('active', !p.hidden); });
  }
  /* ---------- التصدير ---------- */
  const download = (blob, name) => App.saveFile(blob, name);

  /** تذكير الاعتماد قبل التنزيل أو الإرسال أو الطباعة */
  function approve(act) {
    const dlg = $('#apprDlg');
    $('#apAct').textContent = act;
    return new Promise(res => {
      const done = () => { dlg.removeEventListener('close', done); res(dlg.returnValue === 'yes'); };
      dlg.returnValue = 'no';
      dlg.addEventListener('close', done);
      dlg.showModal();
      setTimeout(() => { const y = $('#apYes'); y && y.focus(); }, 30);
    });
  }
  App.approve = approve;

  /* ---------- مكتبة الكتب: لقطة من التاب الحالي واستعادتها (الواجهة في library.js) ---------- */
  App.libSnapshot = withAtt => {
    const doc = S.activeDoc;
    if (doc === 'edit') return null;
    return { doc, data: JSON.parse(JSON.stringify(S[doc])), att: withAtt ? JSON.parse(JSON.stringify(App.attach.store[doc] || [])) : null };
  };
  App.libApply = rec => {
    const doc = rec.doc, tmp = JSON.parse(JSON.stringify(S));
    tmp[doc] = JSON.parse(JSON.stringify(rec.data));
    S[doc] = App.build(tmp)[doc];
    if (Array.isArray(rec.att)) App.attach.setType(doc, JSON.parse(JSON.stringify(rec.att)));
    setDoc(doc);
    $$('.rte-area').forEach(a => { a.innerHTML = App.getPath(S, a.dataset.docRte) || ''; });
    refreshControls(); changed();
  };

  function setupActions() {
    const exportAs = fmt => approve('التنزيل').then(ok => ok && App.run(fmt === 'pdf' ? 'جارٍ تجهيز ملف PDF…' : 'جارٍ تجهيز ملف Word…', async () => {
      const f = S.activeDoc === 'edit' ? await App.editor.getFile(fmt) : await App.getFile(S, S.activeDoc, fmt);
      if (await App.saveFile(f.blob, f.name)) toast('تم تنزيل الملف: ' + f.name);
    }));
    const pngBtn = () => approve('التنزيل').then(ok => ok && App.run('جارٍ تجهيز صورة الشهادة بدقة الطباعة…', async () => {
      const r = await App.buildCertPng(S, 'cert'), nm = App.fileName(S, 'cert') + '.' + r.ext;
      if (await App.saveFile(r.blob, nm)) toast('تم تنزيل الملف: ' + nm);
    }));
    document.addEventListener('click', e => { if (e.target.closest('#certPng')) pngBtn(); });
    $('#btnWord').addEventListener('click', () => exportAs('docx'));
    $('#btnPdf').addEventListener('click', () => exportAs('pdf'));
    $('#btnPrint').addEventListener('click', async () => { if (await approve('الطباعة')) { if (S.activeDoc === 'edit') App.editor.print(); else App.printDoc(S, S.activeDoc); } });

    $('#btnClearDoc').addEventListener('click', () => {
      if (!confirm('سيتم مسح بيانات هذا المستند فقط (الإعدادات والشعارات تبقى). متابعة؟')) return;
      const d = App.defaults()[S.activeDoc];
      if (d.date && d.hijri !== undefined) d.hijri = App.formatHijri(d.date);
      S[S.activeDoc] = d;
      $$('.rte-area').forEach(a => { a.innerHTML = App.getPath(S, a.dataset.docRte) || ''; });
      refreshControls(); changed();
    });

    $('#btnResetAll').addEventListener('click', async () => {
      if (!confirm('سيتم حذف جميع البيانات والشعارات والتواقيع والمرفقات المحفوظة في هذا المتصفح. متابعة؟')) return;
      await App.wipe();
      location.reload();
    });
    $('#btnExportSettings').addEventListener('click', () => {
      const copy = JSON.parse(JSON.stringify(S));
      download(new Blob([JSON.stringify(copy)], { type: 'application/json' }), 'teachers-clubs-settings.json');
    });
    $('#fileImportSettings').addEventListener('change', async e => {
      const f = e.target.files[0]; e.target.value = '';
      if (!f) return;
      try {
        const obj = JSON.parse(await f.text());
        if (!obj || typeof obj !== 'object' || !obj.v) throw new Error('bad');
        S = App.build(obj);
        $$('.rte-area').forEach(a => { a.innerHTML = App.getPath(S, a.dataset.docRte) || ''; });
        setDoc(S.activeDoc); refreshControls(); changed(); toast('تمت استعادة الإعدادات');
      } catch (err) { toast('ملف الإعدادات غير صالح'); }
    });
  }

  /* ---------- التكبير ---------- */
  function setupZoom() {
    $('#zoomIn').addEventListener('click', () => { fitMode = false; zoom = Math.min(1.6, zoom + 0.1); applyZoom(false); });
    $('#zoomOut').addEventListener('click', () => { fitMode = false; zoom = Math.max(0.3, zoom - 0.1); applyZoom(false); });
    $('#zoomFit').addEventListener('click', () => { fitMode = true; applyZoom(false); });
    window.addEventListener('resize', () => { if (fitMode) applyZoom(false); });
  }

  /* ---------- الوضع الليلي ---------- */
  function applyTheme() {
    const t = S.theme || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.dataset.theme = t;
  }
  function setupTheme() {
    $('#btnTheme').addEventListener('click', () => {
      S.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(); changed();
    });
  }

  /* ---------- وضع الشاشة الكاملة للمتصفح ---------- */
  function setupFullscreen() {
    const b = $('#btnFull'); if (!b) return;
    const de = document.documentElement;
    const enter = de.requestFullscreen || de.webkitRequestFullscreen || de.msRequestFullscreen;
    if (!enter) { b.hidden = true; return; } // مثل Safari على iPhone: لا يدعم الشاشة الكاملة للصفحات
    const cur = () => document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement || null;
    const sync = () => {
      const on = !!cur(), t = on ? 'الخروج من وضع الشاشة الكاملة' : 'وضع الشاشة الكاملة';
      b.classList.toggle('on', on); b.title = t; b.setAttribute('aria-label', t); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    };
    const fail = () => toast('تعذّر تفعيل الشاشة الكاملة هنا — افتح الموقع في تبويب مستقل أو اضغط F11');
    b.addEventListener('click', () => {
      try {
        if (cur()) { const x = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen; const r = x.call(document); if (r && r.catch) r.catch(() => {}); }
        else { const r = enter.call(de); if (r && r.catch) r.catch(fail); }
      } catch (e) { fail(); }
    });
    ['fullscreenchange', 'webkitfullscreenchange', 'MSFullscreenChange'].forEach(ev => document.addEventListener(ev, sync));
    sync();
  }

  /* ---------- البدء ---------- */
  /* التاريخ التلقائي: ما لم يُعدَّل التاريخ يدوياً يتبع تاريخ اليوم (عند الفتح وعند العودة للصفحة وعبر منتصف الليل) */
  function syncToday() {
    if (!S) return false;
    const t = App.todayISO(); let ch = false;
    Object.keys(S).forEach(k => {
      const d = S[k];
      if (d && typeof d === 'object' && 'dateManual' in d && !d.dateManual && d.date !== t) {
        d.date = t; if (!d.hijriManual && 'hijri' in d) d.hijri = App.formatHijri(t); ch = true;
      }
    });
    return ch;
  }
  function tickToday() { if (syncToday()) { refreshControls(); changed(); } }
  function setupAutoDate() {
    tickToday();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tickToday(); });
    window.addEventListener('focus', tickToday);
    setInterval(tickToday, 30000);
    // زر «اليوم» بجانب كل حقل تاريخ لإعادته للوضع التلقائي
    $$('input[type="date"][data-doc-bind$=".date"]').forEach(inp => {
      if (inp.parentElement.querySelector('.btn-today')) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm ghost btn-today'; b.textContent = 'اليوم (تلقائي)';
      b.title = 'إعادة التاريخ إلى تاريخ اليوم وتحديثه تلقائياً كل يوم';
      b.addEventListener('click', () => { const doc = inp.dataset.docBind.split('.')[0]; if (S[doc]) { S[doc].dateManual = false; tickToday(); } });
      inp.parentElement.appendChild(b);
    });
  }
  function init() {
    const bl = document.getElementById('brandLogo'); if (bl && window.DEFAULT_CLUB_LOGO) bl.src = window.DEFAULT_CLUB_LOGO;
    buildInternalForm(); buildThanksForm(); buildAssignForm(); buildLeaveForm(); buildClaimForm(); buildDisburseForm(); buildDelegationForm(); buildMembersForm(); buildCertForm(); initHonorList(); buildSubjectPos(); buildLetterFonts(); setupAssign(); setupAutoDate();
    bindAll(); setupRte(); setupLogos(); setupPeople(); setupFonts(); setupPositions(); setupDrag(); syncPos(); fillAR(); setupActions(); setupZoom(); setupTheme(); setupFullscreen(); applyTheme();
    App.attach.init(() => S.activeDoc, changed); App.editor.init(); App.initSend(() => S); App.drive.init(() => S);
    $$('.doc-tab').forEach(b => b.addEventListener('click', () => setDoc(b.dataset.doc)));
    $$('.side-tab').forEach(b => b.addEventListener('click', () => setSection(b.dataset.sec)));
    applyFonts();
    refreshControls();
    setDoc(S.activeDoc);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { renderPreview(); });
    window.__ready = true;
  }
  App.loadAsync().then(r => { S = r.state; App.attach.setAll(r.attachments); init(); });
  window.__state = () => S; // للاختبار
})();
