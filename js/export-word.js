/* ===== تصدير Word (.docx) — ملف حقيقي بصيغة OOXML مع دعم RTL ===== */
(function (g) {
  'use strict';
  const App = g.App;
  const PX_PER_MM = 96 / 25.4;
  const TW_PER_MM = 56.6929;
  const mm = v => Math.round(v * TW_PER_MM);

  /* المكتبة تعكس left/right في الفقرات ثنائية الاتجاه (bidi)، والتحقق أُجري بالتحويل إلى PDF */
  function align(a) {
    const A = docx.AlignmentType;
    return { right: A.RIGHT, left: A.LEFT, center: A.CENTER, justify: A.BOTH }[a] || A.RIGHT;
  }

  function fontOf(name) { return { ascii: name, hAnsi: name, cs: name, eastAsia: name }; }

  function mkRun(text, o) {
    return new docx.TextRun({
      text, font: fontOf(o.font), size: Math.round(o.size * 2), sizeComplexScript: Math.round(o.size * 2),
      bold: !!o.b, boldComplexScript: !!o.b, italics: !!o.i, italicsComplexScript: !!o.i,
      underline: o.u ? { type: o.ut || docx.UnderlineType.SINGLE } : undefined,
      strike: o.strike ? true : undefined, subScript: o.sub ? true : undefined, superScript: o.sup ? true : undefined,
      shading: o.hl ? { type: docx.ShadingType.CLEAR, fill: o.hl.replace('#', '').toUpperCase(), color: 'auto' } : undefined,
      rightToLeft: o.rtl !== false, color: o.color ? o.color.replace('#', '') : undefined,
      break: o.br ? 1 : undefined
    });
  }

  function mkPara(runs, o) {
    o = o || {};
    return new docx.Paragraph({
      children: runs, bidirectional: true, alignment: align(o.align || 'right'),
      spacing: { before: o.before || 0, after: o.after == null ? 0 : o.after, line: o.line, lineRule: o.line ? (o.exact ? docx.LineRuleType.EXACT : docx.LineRuleType.AUTO) : undefined },
      indent: o.indent, border: o.border, keepNext: o.keepNext, keepLines: o.keepLines,
      tabStops: o.tabStops
    });
  }

  /** سطر «الموضوع» (+ السلام): الموضع بجانب الكلمة أو أسفلها، التسطير ونمطه، المحاذاة والإزاحة */
  function subjectParas(d, f, size, paren, sp, mm, fs) {
    fs = fs || f;
    const U = docx.UnderlineType, ut = { solid: U.SINGLE, dotted: U.DOTTED, dashed: U.DASH, double: U.DOUBLE }[d.subLineStyle] || U.SINGLE, ln = d.subLine || 'word';
    const wordU = ln === 'word' || ln === 'both', txtU = (ln === 'text' || ln === 'both') && !!d.subject, below = d.subPos === 'below';
    const sy = +d.subY || 0, sx = +d.subX || 0, al = /^(center|left)$/.test(d.subAlign) ? d.subAlign : 'right';
    const base = { align: al, before: sy > 0 ? mm(sy) : 0, indent: sx ? { start: -mm(sx) } : undefined, keepNext: true };
    const txtRuns = d.subject ? (paren ? [mkRun('( ', { font: f, size, b: true }), mkRun(d.subject, { font: f, size, b: true, u: txtU, ut }), mkRun(' )', { font: f, size, b: true })] : [mkRun(d.subject, { font: f, size, b: true, u: txtU, ut })]) : (paren ? [mkRun('(        )', { font: f, size, b: true })] : []);
    const word = mkRun('الموضوع:', { font: f, size, b: true, u: wordU, ut });
    const out = below ? [mkPara([word], Object.assign({}, base, { after: 0 })), mkPara(txtRuns.length ? txtRuns : [mkRun(' ', { font: f, size })], { align: al, after: sp(3), keepNext: true, indent: base.indent })]
      : [mkPara([word, mkRun('  ', { font: f, size, b: true })].concat(txtRuns), Object.assign({}, base, { after: sp(3) }))];
    if (d.salam !== false) {
      const y = +d.salamY || 0, x = +d.salamX || 0;
      out.push(mkPara([mkRun('السلام عليكم ورحمة الله وبركاته', { font: fs, size, b: true })], { align: /^(center|left)$/.test(d.salamAlign) ? d.salamAlign : 'right', before: y > 0 ? mm(y) : 0, indent: x ? { start: -mm(x) } : undefined, after: sp(3), keepNext: true }));
    }
    return out;
  }

  /* --- HTML نص المستند ← فقرات --- */
  function alignOf(n) {
    const a = (n.style && n.style.textAlign) || '';
    return /^(right|left|center|justify)$/.test(a) ? a : null;
  }
  /** تباعد الأسطر وإزاحة الفقرة ومسافة أول السطر لفقرة من نص المستند */
  function paraProps(n) {
    const o = {}, lh = /^\d*\.?\d+$/.test((n.style && n.style.lineHeight) || '') ? parseFloat(n.style.lineHeight) : 0;
    if (lh >= 0.8 && lh <= 3.5) o.lh = lh;
    const ind = Math.max(0, Math.min(10, parseInt(n.getAttribute('data-in')) || 0)); if (ind) o.ind = ind;
    if (n.getAttribute('data-fi') === '1') o.fi = true;
    return o;
  }
  function hasBlockChild(n) { return !!n.querySelector('p,div,ul,ol,table'); }

  function inlineNode(n, fmt, para) {
    if (n.nodeType === 3) {
      const t = n.nodeValue.replace(/[\r\n\t ]+/g, ' ');
      if (t) para.runs.push(Object.assign({ text: t }, fmt));
      return;
    }
    if (n.nodeType !== 1) return;
    if (n.tagName === 'BR') { para.runs.push({ br: true }); return; }
    if (n.tagName === 'IMG') { para.runs.push({ img: { src: n.getAttribute('src') || '', w: parseFloat(n.getAttribute('data-w')) || 60, ar: parseFloat(n.getAttribute('data-ar')) || 0.75 } }); return; }
    const f = Object.assign({}, fmt);
    if (n.tagName === 'B') f.b = true;
    if (n.tagName === 'I') f.i = true;
    if (n.tagName === 'U') f.u = true;
    if (n.tagName === 'S') f.strike = true;
    if (n.tagName === 'SUB') { f.sub = true; f.sup = false; }
    if (n.tagName === 'SUP') { f.sup = true; f.sub = false; }
    if (n.style) {
      const c = App.cssColor ? App.cssColor(n.style.color) : ''; if (c) f.color = c;
      const m = /([\d.]+)pt/.exec(n.style.fontSize || ''); if (m) f.size = parseFloat(m[1]);
      const hl = App.cssColor ? App.cssColor(n.style.backgroundColor) : ''; if (hl) f.hl = hl;
      const fn = (n.style.fontFamily || '').split(',')[0].replace(/["']/g, '').trim(); if (fn) f.font = fn;
    }
    n.childNodes.forEach(c => inlineNode(c, f, para));
  }

  function walkBlocks(container, out, inherit) {
    let cur = null;
    container.childNodes.forEach(n => {
      if (n.nodeType === 3 && !n.nodeValue.trim() && !cur) return;
      const tag = n.nodeType === 1 ? n.tagName : '';
      if (tag === 'P' || tag === 'DIV') {
        cur = null;
        const al = alignOf(n) || inherit;
        if (hasBlockChild(n)) walkBlocks(n, out, al);
        else { const p = Object.assign({ runs: [], align: al }, paraProps(n)); inlineNode(n, {}, p); out.push(p); }
      } else if (tag === 'TABLE') {
        cur = null;
        const rows = [], cg = Array.from(n.querySelectorAll(':scope > colgroup > col')).map(c => parseFloat(c.style.width) || 0);
        n.querySelectorAll('tr').forEach(tr => {
          const cells = [];
          Array.from(tr.children).forEach(c => {
            if (!/^(TD|TH)$/.test(c.tagName)) return;
            const blocks = []; walkBlocks(c, blocks, c.style.textAlign || 'right');
            if (!blocks.length) blocks.push({ runs: [], align: 'right' });
            const st = c.style, sz = /([\d.]+)pt/.exec(st.fontSize || '');
            cells.push({ blocks, head: c.tagName === 'TH', cs: c.colSpan || 1, rs: c.rowSpan || 1, bg: App.cssColor ? App.cssColor(st.backgroundColor) : '', color: App.cssColor ? App.cssColor(st.color) : '', size: sz ? parseFloat(sz[1]) : 0, bold: st.fontWeight === '700' || st.fontWeight === 'bold', va: st.verticalAlign || '' });
          });
          if (cells.length) rows.push(cells);
        });
        if (rows.length) out.push({ table: rows, widths: cg, bd: n.getAttribute('data-bd') || 'all' });
      } else if (tag === 'UL' || tag === 'OL') {
        cur = null; let i = 0;
        n.childNodes.forEach(li => {
          if (li.tagName !== 'LI') return;
          i++;
          const p = Object.assign({ runs: [], align: alignOf(li) || inherit, list: tag === 'OL' ? i + '.' : '•' }, paraProps(li));
          inlineNode(li, {}, p); out.push(p);
        });
      } else {
        if (!cur) { cur = { runs: [], align: inherit }; out.push(cur); }
        inlineNode(n, {}, cur);
      }
    });
  }

  function blockToPara(b, S, line, bold, maxMm) {
    while (b.runs.length && b.runs[b.runs.length - 1].br) b.runs.pop();
    const base = { font: S.bodyFont || S.font, size: S.bodySize, b: !!bold };
    const runs = [];
    if (b.list) runs.push(mkRun(b.list + '\t', base));
    b.runs.forEach(r => {
      if (r.br) runs.push(new docx.TextRun({ break: 1 }));
      else if (r.img) {
        const wmm = Math.min(r.img.w, maxMm || 168), wpx = Math.max(8, Math.round(wmm * PX_PER_MM));
        try {
          runs.push(new docx.ImageRun({ type: /^data:image\/jpe?g/.test(r.img.src) ? 'jpg' : /^data:image\/gif/.test(r.img.src) ? 'gif' : 'png', data: dataUrlToBytes(r.img.src), transformation: { width: wpx, height: Math.max(8, Math.round(wpx * r.img.ar)) } }));
        } catch (e) { /* صورة غير صالحة: تُتجاهل */ }
      }
      else runs.push(mkRun(r.text, Object.assign({}, base, r)));
    });
    const inTw = b.ind ? Math.round(b.ind * 10 * 56.693) : 0; // كل مستوى إزاحة = 10مم
    return mkPara(runs, {
      align: b.align, after: 80, line: b.lh ? Math.round(b.lh * 240) : line,
      indent: b.list ? { start: 567 + inTw, hanging: 340 } : ((inTw || b.fi) ? { start: inTw || undefined, firstLine: b.fi ? 567 : undefined } : undefined),
      tabStops: b.list ? [{ type: docx.TabStopType.LEFT, position: 567 + inTw }] : undefined
    });
  }

  function tableFromRows(rows, S, line, tb) {
    tb = tb || {};
    // عدد الأعمدة الفعلي مع مراعاة الدمج
    const occ = []; let cols = 0;
    rows.forEach((r, ri) => { let c = 0; occ[ri] = occ[ri] || [];
      r.forEach(cell => { while (occ[ri][c]) c++; for (let i = 0; i < cell.rs; i++) for (let j = 0; j < cell.cs; j++) { occ[ri + i] = occ[ri + i] || []; occ[ri + i][c + j] = 1; } c += cell.cs; });
      cols = Math.max(cols, c, (occ[ri] || []).length); });
    let ws = (tb.widths && tb.widths.length === cols && tb.widths.every(x => x > 0)) ? tb.widths.slice() : Array(cols).fill(100 / cols);
    const tot = ws.reduce((a, b) => a + b, 0); let cw = ws.map(x => Math.max(300, Math.floor(CONTENT_W * x / tot)));
    const sum = cw.reduce((a, b) => a + b, 0), W = CONTENT_W; cw[cw.length - 1] += W - sum;
    const bd = tb.bd || 'all', sz = bd === 'thick' ? 12 : 4, NONE = { style: docx.BorderStyle.NONE, size: 0, color: 'FFFFFF' };
    const B = { style: docx.BorderStyle.SINGLE, size: sz, color: '000000' }, inner = bd === 'all' || bd === 'thick' ? B : NONE, outer = bd === 'none' ? NONE : B;
    return new docx.Table({
      width: { size: W, type: docx.WidthType.DXA }, columnWidths: cw,
      layout: docx.TableLayoutType.FIXED, visuallyRightToLeft: true,
      borders: { top: outer, bottom: outer, left: outer, right: outer, insideHorizontal: inner, insideVertical: inner },
      rows: rows.map((r, ri) => { 
        return new docx.TableRow({
          cantSplit: true,
          children: r.map((cell, idx) => {
            let w = 0; // موضع بداية الخلية
            const startCol = (() => { const rowCells = r.slice(0, idx); let pos = 0; const taken = {}; 
              for (let rr = 0; rr < ri; rr++) { let p = 0; rows[rr].forEach(cc => { while (taken[rr + ':' + p]) p++; for (let a = 0; a < cc.rs; a++) for (let b = 0; b < cc.cs; b++) taken[(rr + a) + ':' + (p + b)] = 1; p += cc.cs; }); }
              let p = 0; for (let k = 0; k <= idx; k++) { while (taken[ri + ':' + p]) p++; if (k === idx) return p; p += r[k].cs; } return p; })();
            for (let k = 0; k < cell.cs; k++) w += cw[startCol + k] || 0; w = w || cw[0];
            const fill = cell.bg || (cell.head ? 'F0F0F0' : '');
            const bold = cell.head || cell.bold;
            const va = { top: docx.VerticalAlign.TOP, middle: docx.VerticalAlign.CENTER, bottom: docx.VerticalAlign.BOTTOM }[cell.va] || undefined;
            return new docx.TableCell({
              width: { size: w, type: docx.WidthType.DXA }, columnSpan: cell.cs > 1 ? cell.cs : undefined, rowSpan: cell.rs > 1 ? cell.rs : undefined, verticalAlign: va,
              shading: fill ? { type: docx.ShadingType.CLEAR, fill: fill.replace('#', '').toUpperCase(), color: 'auto' } : undefined,
              margins: { top: 50, bottom: 50, left: 80, right: 80 },
              children: cell.blocks.map(b => { const bb = Object.assign({}, b, { align: b.align === 'justify' ? 'right' : b.align });
                if (cell.color || cell.size) bb.runs = (b.runs || []).map(x => x.text != null ? Object.assign({}, cell.color ? { color: cell.color } : {}, cell.size ? { size: cell.size } : {}, x) : x);
                return blockToPara(bb, S, line, bold, w / 56.69 - 4); })
            });
          })
        });
      })
    });
  }

  function bodyParagraphs(html, S, defAlign) {
    const t = document.createElement('template');
    t.innerHTML = App.sanitize(html);
    const blocks = [];
    walkBlocks(t.content, blocks, defAlign || 'justify');
    const line = Math.round(S.lineHeight * 240);
    const out = [];
    blocks.forEach(b => {
      if (b.table) { out.push(tableFromRows(b.table, S, line, b)); out.push(mkPara([], { after: 80 })); }
      else out.push(blockToPara(b, S, line));
    });
    return out;
  }

  /* --- الصور --- */
  function dataUrlToBytes(url) {
    const b64 = url.split(',')[1]; const bin = atob(b64);
    const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  function imgSize(url) {
    return new Promise(res => { const im = new Image(); im.onload = () => res([im.naturalWidth, im.naturalHeight]); im.onerror = () => res([1, 1]); im.src = url; });
  }
  async function logoRun(L, sizeMm) {
    if (!L.show || !L.data) return null;
    return fitImage(L.data, sizeMm, sizeMm);
  }
  async function fitImage(url, wMm, hMm) {
    const [w, h] = await imgSize(url);
    const k = Math.min(wMm * PX_PER_MM / w, hMm * PX_PER_MM / h);
    return new docx.ImageRun({
      type: /^data:image\/jpe?g/.test(url) ? 'jpg' : 'png', data: dataUrlToBytes(url),
      transformation: { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) }
    });
  }

  /* --- جداول --- */
  const NONE = { style: docx.BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const NOBORDERS = { top: NONE, bottom: NONE, left: NONE, right: NONE };
  const LINE = { style: docx.BorderStyle.SINGLE, size: 6, color: '000000' };

  function mkTable(widths, cells, opt) {
    opt = opt || {};
    const total = widths.reduce((a, b) => a + b, 0);
    return new docx.Table({
      width: { size: total, type: docx.WidthType.DXA }, columnWidths: widths,
      layout: docx.TableLayoutType.FIXED, visuallyRightToLeft: true,
      borders: { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE },
      rows: [new docx.TableRow({
        cantSplit: true,
        children: cells.map((c, i) => new docx.TableCell({
          width: { size: widths[i], type: docx.WidthType.DXA },
          verticalAlign: opt.valign || docx.VerticalAlign.CENTER,
          borders: opt.rule ? { top: LINE, bottom: LINE, left: NONE, right: NONE } : NOBORDERS,
          margins: opt.rule ? { top: mm(2), bottom: mm(2), left: 60, right: 60 } : (opt.nomargin ? { top: 0, bottom: 0, left: 0, right: 0 } : undefined),
          children: c
        }))
      })]
    });
  }

  const CONTENT_W = mm(176); // 210 - 2×17

  async function headerBlock(S, hf) {
    const C = App.CONST, f = hf || S.font;
    const hs = (S.headerScale || 100) / 100, hz = v => Math.round(v * hs * 2) / 2, LS = Math.round(S.logoSize * hs * 10) / 10;
    const [r, l] = await Promise.all([logoRun(S.logos.ministry, LS), logoRun(S.logos.club, LS)]);
    const both = r || l || (S.logos.ministry.show && S.logos.ministry.data) || (S.logos.club.show && S.logos.club.data);
    const t = (text, size, b) => mkPara([mkRun(text, { font: f, size: hz(size), b })], { align: 'center', line: 300 });
    const club = mkPara([mkRun(C.CLUB_PREFIX + (S.clubName ? ' ' + S.clubName : ''), { font: f, size: hz(22), b: true })], { align: 'center', before: 60 });
    const textCell = [t(C.MINISTRY, 11.5), t(C.DEPT, 13), t(C.DEPT2, 13), t(C.CLUBS, 13, true), club];
    if (!both) return [mkTable([CONTENT_W], [textCell])];
    const lw = mm(LS + 4);
    const logoCell = run => [mkPara(run ? [run] : [], { align: 'center' })];
    return [mkTable([lw, CONTENT_W - 2 * lw, lw], [logoCell(r), textCell, logoCell(l)])];
  }

  function spacer(twips) { return mkPara([], { after: twips }); }

  const EMU_MM = 36000;
  async function floatImg(url, rect) {
    const w = Math.max(1, Math.round(rect.w * PX_PER_MM)), h = Math.max(1, Math.round(rect.h * PX_PER_MM));
    return new docx.ImageRun({
      type: /^data:image\/jpe?g/.test(url) ? 'jpg' : 'png', data: dataUrlToBytes(url),
      transformation: { width: w, height: h },
      floating: {
        horizontalPosition: { relative: docx.HorizontalPositionRelativeFrom.COLUMN, offset: Math.round(rect.x * EMU_MM) },
        verticalPosition: { relative: docx.VerticalPositionRelativeFrom.PARAGRAPH, offset: Math.round(rect.y * EMU_MM) },
        behindDocument: false, allowOverlap: true, lockAnchor: true,
        wrap: { type: docx.TextWrappingType.NONE }
      }
    });
  }
  function gapPara(h) { return docx.Paragraph ? new docx.Paragraph({ children: [], spacing: { before: 0, after: 0, line: Math.max(20, mm(h)), lineRule: docx.LineRuleType.EXACT } }) : null; }

  /** صندوق موقّع واحد بنفس الهندسة المستخدمة في المعاينة */
  async function signCell(S, key, who, fin) {
    const SG = App.SG, f = ((S._ctx && S[S._ctx] && S[S._ctx].fontSign) || S.font), size = S.bodySize, p = S.people[key];
    const g = App.signGeomSafe(S, key, who, fin), R = g.rects;
    const imgs = [];
    if (R.sign) imgs.push(await floatImg(p.signImg, R.sign));
    if (R.stamp) imgs.push(await floatImg(p.stampImg, R.stamp));
    const ind = r => { const dx = r.x + r.w / 2 - SG.W / 2; if (Math.abs(dx) <= 0.05) return undefined; const v = Math.round(mm(Math.abs(dx))); return dx > 0 ? { end: v, start: -v } : { start: v, end: -v }; };
    const out = [];
    let y = 0; // موضع الصفة من أعلى الصندوق
    const T = R.title, N = R.name;
    if (T.y > 0.3) {
      // فقرة فارغة تحمل الصور (تبدأ من أعلى الصندوق) ثم الصفة
      out.push(new docx.Paragraph({ children: imgs.splice(0), spacing: { before: 0, after: 0, line: Math.max(20, mm(T.y)), lineRule: docx.LineRuleType.EXACT } }));
    }
    out.push(mkPara([mkRun(App.TITLES[key], { font: f, size, b: true }), ...imgs], { align: 'center', line: mm(SG.TITLE_H), exact: true, keepNext: true, indent: ind(T) }));
    const gap = N.y - (T.y + SG.TITLE_H);
    if (gap > 0.3) out.push(gapPara(gap));
    out.push(mkPara([mkRun(p.name || ' ', { font: f, size })], { align: 'center', line: mm(SG.NAME_H), exact: true, indent: ind(N) }));
    const tail = g.H - N.y - SG.NAME_H;
    if (tail > 0.3) out.push(gapPara(tail));
    return out;
  }
  function finCell(S, d) {
    const f = S.font, size = S.bodySize;
    const out = [gapPara(2), mkPara([mkRun('اللجنة المالية:', { font: f, size, b: true })], { align: 'center', line: 300 })];
    const lines = (d.financeText || '').split('\n').map(x => x.trim()).filter(Boolean);
    (lines.length ? lines : [' ']).forEach(l => out.push(mkPara([mkRun(l, { font: f, size })], { align: 'center', line: 300 })));
    return out;
  }

  async function signatureBlock(S, type) { S._ctx = type; try { return await signatureBlock0(S, type); } finally { delete S._ctx; } }
  async function signatureBlock0(S, type) {
    const w = mm(App.SG.W), d = S[type], who = App.signers(d), fin = type === 'assign' && !!d.showFinance;
    if (!who.length && !fin) return mkPara([], {});
    const O = { valign: docx.VerticalAlign.TOP, nomargin: true };
    const cellFor = async k => {
      const c = [];
      if (who.includes(k)) c.push(...await signCell(S, k, who, fin));
      if (k === 'head' && fin) c.push(...finCell(S, d));
      return c.length ? c : [mkPara([], {})];
    };
    const empty = [mkPara([], {})];
    if (fin && !who.includes('head')) return mkTable([w, CONTENT_W - 2 * w, w], [await cellFor('head'), empty, who.includes('manager') ? await cellFor('manager') : empty], O);
    if (who.length === 2) return mkTable([w, CONTENT_W - 2 * w, w], [await cellFor('head'), empty, await cellFor('manager')], O);
    if (fin) return mkTable([w, CONTENT_W - w], [await cellFor('head'), empty], O);
    return mkTable([CONTENT_W - w, w], [empty, await cellFor(who[0])], O);
  }

  /** جدول الوفد: صف عنوان رمادي + صف رؤوس (يتكرّران في كل صفحة) + صفوف لا تنقسم */
  function delegationTable(S, kind, title) {
    const mem = kind === 'members'; S = mem ? App.memView(S) : S; if (mem) kind = 'admins';
    const cols = App.dgCols(S, kind), rows = S.delegation[kind], f = S.font;
    const fit = App.dgFit(S, kind), w = fit.w.map(v => Math.round(v * 56.693)), F = fit.f;
    if (mem) { // خطوط Word البديلة أعرض: نوسّع أعمدة الأرقام على حساب الاسم حتى لا ينكسر الرقم
      const ni = cols.findIndex(c => c[0] === 'name');
      cols.forEach((c, i) => { if (/^(ministryNo|nationalNo)$/.test(c[0])) { const add = Math.round(w[i] * 0.22); w[i] += add; w[ni] -= add; } });
    }
    const total = w.reduce((a, b) => a + b, 0), sz = Math.max(6, Math.round(S.bodySize * 0.8 * F * 2) / 2);
    const B = { style: docx.BorderStyle.SINGLE, size: 6, color: '000000' }, BB = { top: B, bottom: B, left: B, right: B };
    const cell = (txt, i, o) => new docx.TableCell({
      width: { size: w[i], type: docx.WidthType.DXA }, borders: BB, verticalAlign: docx.VerticalAlign.CENTER,
      margins: { top: 40, bottom: 40, left: 70, right: 70 },
      shading: o.fill ? { type: docx.ShadingType.CLEAR, fill: o.fill, color: 'auto' } : undefined,
      children: [mkPara([mkRun(txt || '', { font: f, size: o.size || sz, b: o.b })], { align: o.align || 'center' })]
    });
    const trs = [
      title == null ? null : new docx.TableRow({ cantSplit: true, tableHeader: true, children: [new docx.TableCell({
        columnSpan: cols.length, width: { size: total, type: docx.WidthType.DXA }, borders: BB, verticalAlign: docx.VerticalAlign.CENTER,
        shading: { type: docx.ShadingType.CLEAR, fill: 'D9D9D9', color: 'auto' }, margins: { top: 50, bottom: 50, left: 70, right: 70 },
        children: [mkPara([mkRun(title || ' ', { font: f, size: Math.round(S.bodySize * 1.05 * F * 2) / 2, b: true })], { align: 'center', keepNext: true })]
      })] }),
      new docx.TableRow({ cantSplit: true, tableHeader: true, children: cols.map((c, i) => cell(c[1], i, { b: true, size: Math.max(6, Math.round(S.bodySize * 0.72 * F * 2) / 2) })) })
    ].filter(Boolean);
    rows.forEach((r, ri) => trs.push(new docx.TableRow({
      cantSplit: true, height: { value: Math.round(454 * F), rule: docx.HeightRule.ATLEAST },
      children: cols.map((c, i) => cell(App.dgCell(S, kind, r, ri, c[0]), i, { align: c[0] === 'name' ? 'right' : 'center' }))
    })));
    return new docx.Table({
      width: { size: total, type: docx.WidthType.DXA }, columnWidths: w, layout: docx.TableLayoutType.FIXED, visuallyRightToLeft: true,
      borders: { top: B, bottom: B, left: B, right: B, insideHorizontal: B, insideVertical: B }, rows: trs
    });
  }

  /** مستند صرف: أمين الصندوق + قرار الهيئة + الشيك + «وذلك» + عبارة الختام + جدول أعضاء (صفة/توقيع/اسم) */
  const hasContent = h => !!(h && h.replace(/<[^>]*>|&nbsp;|\s/g, ''));
  function disburseParas(S, d, out, labDate, F) {
    const f = S.font, size = S.bodySize, sp = v => mm(v), lh = Math.round(S.lineHeight * 240), CW = CONTENT_W / 56.6929;
    const fb = F('fontBody'), bold = !!d.boldVals;
    out.push(spacer(sp(3))); out.push(labDate(d)); out.push(spacer(sp(3)));
    if (d.to.trim()) { out.push(mkPara([mkRun(d.to.trim(), { font: F('fontTo'), size })], { align: 'center', line: 300 })); out.push(spacer(sp(4))); }
    out.push(...subjectParas(d, F('fontSub'), size, false, sp, mm, F('fontSalam')));
    const P = (runs, o) => mkPara(runs, Object.assign({ align: 'right', after: sp(3.5), line: lh }, o));
    const R = (t, o) => mkRun(t, Object.assign({ font: fb, size }, o));
    const spW = textMm('\u00A0'.repeat(10), fb, size, false) / 10 || 1.2;
    // قيمة مكتوبة (عريضة إن فُعّل الخيار) أو خانة فارغة بعرض مناسب لكتابة القيمة بالقلم
    const V = (x, w) => { x = (x || '').trim(); return x ? R(x, { b: bold }) : R('\u00A0'.repeat(Math.max(3, Math.round(w / spW)))); };
    out.push(P([R('استناداً إلى قرار الهيئة الإدارية رقم ('), V(d.decisionNo, 20), R(') في اجتماعها رقم ('), V(d.meetingNo, 20), R(') بتاريخ\u00A0('), V(App.dsbMeetDate(d), +d.blankW || 38), R(')')], { before: sp(2) }));
    if (d.showArt7) out.push(P([R(App.DSB_ART7)]));
    // سطر تعبئة: النص ثم قيمة، أو (إن كان فارغًا) خلية بحدّ سفلي منقّط تملأ بقية السطر؛ لا نقاط نصية فلا ينكسر السطر بتغيّر الخط
    const DOT = { style: docx.BorderStyle.DOTTED, size: 6, color: '000000', space: 0 };
    const leaderRow = lbl => {
      const lw = Math.min(CONTENT_W - mm(30), mm(textMm(lbl, fb, size, false) * 1.3 + 4)), rw = CONTENT_W - lw;
      const cell = (w, kids, bb) => new docx.TableCell({ width: { size: w, type: docx.WidthType.DXA }, verticalAlign: docx.VerticalAlign.BOTTOM, borders: { top: NONE, left: NONE, right: NONE, bottom: bb ? DOT : NONE }, margins: { top: 0, bottom: 0, left: 0, right: 0 }, children: kids });
      out.push(new docx.Table({
        width: { size: CONTENT_W, type: docx.WidthType.DXA }, columnWidths: [lw, rw], layout: docx.TableLayoutType.FIXED, visuallyRightToLeft: true,
        borders: { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE },
        rows: [new docx.TableRow({ cantSplit: true, children: [cell(lw, [P([R(lbl)], { after: 0 })]), cell(rw, [P([R(' ')], { after: 0 })], true)] })]
      }));
      out.push(spacer(sp(3.5)));
    };
    const fillLine = (lbl, v) => { if ((v || '').trim()) out.push(P([R(lbl + ' '), R(v.trim(), { b: bold })])); else leaderRow(lbl); };
    fillLine('أرجو التكرم بصرف شيك بقيمة', d.amount);
    const reason = (d.reason || '').trim();
    if (reason) out.push(P([R('وذلك ')].concat(reason.split('\n').map((x, i) => R(x, { br: i > 0, b: bold }))), { align: 'justify' }));
    else { fillLine('وذلك', ''); out.push(mkPara([R(' ')], { border: { bottom: DOT }, after: sp(3.5), line: lh })); }
    if (hasContent(d.extra)) out.push(...bodyParagraphs(d.extra, Object.assign({}, S, { bodyFont: fb }), 'justify'));
    if (d.showClosing && (d.closing || '').trim()) out.push(mkPara([R(d.closing.trim(), { b: true, font: F('fontClose') })], { align: 'right', before: sp(6), after: sp(8), keepNext: true }));
    else out.push(spacer(sp(6)));
    const ms = d.members || [];
    if (ms.length) {
      const n = [2, 3, 4].includes(+d.cols) ? +d.cols : 3, w = Math.floor(CONTENT_W / n), gap = +d.signGap || 0, rows = [];
      for (let i = 0; i < ms.length; i += n) {
        const cells = [];
        for (let j = 0; j < n; j++) {
          const m = ms[i + j], ch = [];
          if (m) {
            ch.push(mkPara([R((m.title || '').trim() || ' ', { b: !!m.bold, font: F('fontSign') })], { align: 'center', line: lh, keepNext: true }));
            if (gap > 0.3) ch.push(gapPara(gap));
            ch.push(mkPara([R((m.name || '').trim() || ' ', { b: bold, font: F('fontSign') })], { align: 'center', line: lh }));
          } else ch.push(mkPara([], {}));
          cells.push(new docx.TableCell({ width: { size: w, type: docx.WidthType.DXA }, borders: NOBORDERS, verticalAlign: docx.VerticalAlign.TOP, margins: { top: 0, bottom: sp(5), left: 40, right: 40 }, children: ch }));
        }
        rows.push(new docx.TableRow({ cantSplit: true, children: cells }));
      }
      out.push(new docx.Table({
        width: { size: w * n, type: docx.WidthType.DXA }, columnWidths: Array(n).fill(w), layout: docx.TableLayoutType.FIXED, visuallyRightToLeft: true,
        borders: { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE }, rows
      }));
    }
    out.push(mkPara([], {}));
    return out;
  }

  async function buildMain(S, type, variant) {
    const C = App.CONST, f = S.font, size = S.bodySize;
    const d = S[type];
    const F = k => d[k] || f; // خط مستقل لكل نص (كتاب الوزارة والداخلي)؛ غير ذلك يتبع خط المستند
    const out = await headerBlock(S, F('fontHead'));
    const sp = v => mm(v);

    const labDate = (d) => {
      const lab = (t, v, a) => [mkPara([mkRun(t + ' ', { font: F('fontNum'), size: 11, b: true }), mkRun(v || '', { font: F('fontNum'), size: 11 })], { align: a })];
      const greg = App.formatGregorian(d.date);
      const w = [Math.round(CONTENT_W * 0.25), Math.round(CONTENT_W * 0.32)]; w.push(CONTENT_W - w[0] - w[1]);
      return mkTable(w, [
        lab('الرقم:', d.number, 'right'),
        d.showHijri ? lab('التاريخ:', d.hijri, 'center') : [mkPara([], {})],
        d.showHijri ? lab('الموافق:', greg, 'left') : lab('التاريخ:', greg, 'left')
      ], { rule: true });
    };
    if (type === 'disburse') return disburseParas(S, d, out, labDate, F);
    if (type === 'assign' || type === 'claim') {
      out.push(spacer(sp(type === 'assign' || d.showDateRow ? 3 : 6)));
      if (type === 'assign' || d.showDateRow) { out.push(labDate(d)); out.push(spacer(sp(3))); }
      out.push(mkPara([mkRun(type === 'assign' ? 'قرار تكليف' : d.title, { font: f, size: 17, b: true })], { align: 'center', before: sp(5), after: sp(4) }));
      let html = d.body;
      if (type === 'assign') {
        out.push(mkPara([mkRun(d.who + ': ', { font: f, size, b: true }), mkRun(d.assignee || '................', { font: f, size, b: true })], { align: 'right', after: sp(4) }));
        const val = App.assignDateStr(d) || '................';
        html = (html || '').split(App.ASSIGN_TOKEN).join('<b>' + App.esc(val) + '</b>');
      }
      out.push(...bodyParagraphs(html, S, 'justify'));
      if (type === 'assign') {
        if (d.showClosing) out.push(mkPara([mkRun(C.CLOSING, { font: f, size })], { align: 'center', before: sp(5), after: sp(6), keepNext: true }));
        else out.push(spacer(sp(8)));
      } else {
        if (d.showClosing) out.push(mkPara([mkRun(d.closing, { font: f, size })], { align: 'center', before: sp(4), after: sp(8), keepNext: true }));
        const dv = (d.claimDateText || '').trim() || App.shortDate(d.claimDate);
        const ln = (lbl, val) => mkPara([mkRun(lbl + ' ', { font: f, size, b: true }), mkRun(val || '............................', { font: f, size })], { align: 'center', line: 400, keepNext: true });
        out.push(ln(d.lblOwner, d.owner)); out.push(ln(d.lblSign, ''));
        if (d.showClaimDate) out.push(ln(d.lblDate, dv));
        out.push(spacer(sp(6)));
      }
      out.push(await signatureBlock(S, type));
      out.push(mkPara([], {}));
      return out;
    }
    if (App.isLetter(type) || type === 'delegation' || type === 'members') {
      const lab = (t, v, a) => [mkPara([mkRun(t + ' ', { font: F('fontNum'), size: 11, b: true }), mkRun(v || '', { font: F('fontNum'), size: 11 })], { align: a })];
      const greg = App.formatGregorian(d.date);
      const w = [Math.round(CONTENT_W * 0.25), Math.round(CONTENT_W * 0.32)]; w.push(CONTENT_W - w[0] - w[1]);
      out.push(spacer(sp(3)));
      out.push(mkTable(w, [
        lab('الرقم:', d.number, 'right'),
        d.showHijri ? lab('التاريخ:', d.hijri, 'center') : [mkPara([], {})],
        d.showHijri ? lab('الموافق:', greg, 'left') : lab('التاريخ:', greg, 'left')
      ], { rule: true }));
      const ty = type === 'thanks' ? (+d.toY || 0) : 0, tx = type === 'thanks' ? (+d.toX || 0) : 0;
      out.push(spacer(Math.max(0, sp(3) + (ty < 0 ? mm(ty) : 0))));
      const to = [];
      if (type === 'internal' && d.toDir) {
        to.push(mkPara([mkRun(C.DIRECTOR + ' الأكرم', { font: F('fontTo'), size })], { align: 'center', line: 300 }));
        if (d.dirName.trim()) to.push(mkPara([mkRun(d.dirName.trim(), { font: F('fontTo'), size, b: true })], { align: 'center', line: 300 }));
      }
      if (type === 'thanks') App.toLines(S, variant).forEach((x, i) => to.push(mkPara([mkRun(x, { font: F('fontTo'), size })], { align: 'center', line: 300, before: i === 0 && ty > 0 ? mm(ty) : 0, indent: tx ? (tx > 0 ? { end: mm(2 * tx) } : { start: mm(-2 * tx) }) : undefined })));
      [d.to0, d.to1, d.to3, d.to2].forEach((on, i) => { if (on && type !== 'thanks') to.push(mkPara([mkRun(C.RECIPIENTS[i], { font: F('fontTo'), size })], { align: 'center', line: 300 })); });
      if ((type === 'internal' || type === 'delegation' || type === 'members') && d.toCustom.trim()) d.toCustom.split('\n').filter(x => x.trim()).forEach(x => to.push(mkPara([mkRun(x.trim(), { font: F('fontTo'), size })], { align: 'center', line: 300 })));
      out.push(...to);
      const sy = +d.subY || 0, sx = +d.subX || 0;
      if (to.length) out.push(spacer(Math.max(0, sp(3) + (sy < 0 ? mm(sy) : 0))));
      out.push(...subjectParas(d, F('fontSub'), size, true, sp, mm, F('fontSalam')));
    } else {
      if (d.lineShow) {
        const dash = { solid: docx.BorderStyle.SINGLE, dashed: docx.BorderStyle.DASHED, dotted: docx.BorderStyle.DOTTED, double: docx.BorderStyle.DOUBLE }[d.lineStyle] || docx.BorderStyle.SINGLE;
        const ind = Math.round((100 - d.linePct) / 100 * CONTENT_W / 2);
        out.push(new docx.Paragraph({
          children: [], bidirectional: true, spacing: { before: sp(d.lineBefore), after: sp(d.lineAfter), line: 20, lineRule: docx.LineRuleType.EXACT },
          indent: ind > 0 ? { start: ind, end: ind } : undefined,
          border: { top: { style: dash, size: Math.max(2, Math.round(d.lineWidth * 8)), space: 0, color: d.lineColor.replace('#', '') } }
        }));
      } else out.push(spacer(sp(3)));
      if (d.showDate || d.showNumUnder) {
        const dl = d.showHijri ? { h: d.hijri, g: App.formatGregorian(d.date) } : { h: '', g: App.formatGregorian(d.date) };
        const dp = (t, v) => mkPara([mkRun(t + ' ', { font: f, size: 11, b: true }), mkRun(v, { font: f, size: 11 })], { align: 'right', line: 276 });
        if (d.showDate) {
          if (dl.h) { out.push(dp('التاريخ:', dl.h + 'هـ')); out.push(dp('الموافق:', dl.g + 'م')); } else out.push(dp('التاريخ:', dl.g + 'م'));
        }
        if (d.showNumUnder) out.push(dp('الرقم:', d.number || ' '));
      }
      out.push(spacer(sp(3)));
      out.push(mkPara([mkRun(App.circTitle(S), { font: f, size: d.titleSize, b: true })], { align: d.titleAlign }));
      if (d.showTitleNum) out.push(mkPara([mkRun('تعميم رقم ' + (d.number || ''), { font: f, size: 14, b: true })], { align: d.titleAlign, after: sp(6) }));
      else out.push(spacer(Math.max(0, sp(4) + ((+d.subY || 0) < 0 ? mm(+d.subY) : 0))));
      out.push(...subjectParas(d, f, size, false, sp, mm));
    }

    if (type === 'members') {
      if (d.showIntro) {
        const t = d.introText.trim() ? d.introText.trim() : App.mbIntro(S);
        out.push(mkPara(t.split('\n').map((x, i) => mkRun(x, { font: f, size, br: i > 0 })), { align: 'justify', after: sp(3), line: Math.round(S.lineHeight * 240) }));
      }
      if (d.body && d.body.replace(/<[^>]*>|&nbsp;|\s/g, '')) out.push(...bodyParagraphs(d.body, S, 'justify'));
      out.push(spacer(sp(3)));
      out.push(delegationTable(S, 'members', d.tableTitle.trim() ? d.tableTitle : null)); out.push(spacer(sp(6)));
      if (d.showClosing) out.push(mkPara([mkRun(C.CLOSING, { font: f, size })], { align: 'center', before: sp(2), after: sp(6), keepNext: true }));
      out.push(await signatureBlock(S, type));
      out.push(mkPara([], {}));
      return out;
    }
    if (type === 'delegation') {
      if (d.showIntro) {
        const t = d.introText.trim() ? d.introText.trim() : App.dgIntro(S);
        out.push(mkPara(t.split('\n').map((x, i) => mkRun(x, { font: f, size, br: i > 0 })), { align: 'justify', after: sp(3), line: Math.round(S.lineHeight * 240) }));
      }
      if (d.body && d.body.replace(/<[^>]*>|&nbsp;|\s/g, '')) out.push(...bodyParagraphs(d.body, S, 'justify'));
      out.push(spacer(sp(3)));
      if (d.showAdmins) { out.push(delegationTable(S, 'admins', d.titleAdmin)); out.push(spacer(sp(6))); }
      if (d.showPlayers) { out.push(delegationTable(S, 'players', d.titlePlayers)); out.push(spacer(sp(6))); }
      if (d.showClosing) out.push(mkPara([mkRun(C.CLOSING, { font: f, size })], { align: 'center', before: sp(2), after: sp(6), keepNext: true }));
      out.push(await signatureBlock(S, type));
      out.push(mkPara([], {}));
      return out;
    }
    out.push(...bodyParagraphs(d.body, d.fontBody ? Object.assign({}, S, { bodyFont: d.fontBody }) : S, type === 'circular' ? d.bodyAlign : 'justify'));
    out.push(mkPara([mkRun(C.CLOSING, { font: F('fontClose'), size })], { align: 'center', before: sp(7), after: sp(8), keepNext: true }));
    out.push(await signatureBlock(S, type));
    out.push(mkPara([], {}));
    return out;
  }

  function iconPng(name, color, px) {
    return new Promise(res => {
      const k = 4, svg = App.iconSVG(name, color, px * k, 'px');
      const im = new Image();
      im.onload = () => {
        const c = document.createElement('canvas'); c.width = px * k; c.height = px * k;
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        res(c.toDataURL('image/png'));
      };
      im.onerror = () => res('');
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }

  async function buildFooter(S) {
    const f = S.footer;
    if (!f.show || !App.footHasContent(S)) return null;
    const jc = f.align;
    const base = { font: f.font, size: f.size, b: f.bold, color: f.color };
    const paras = [];
    const border = f.line ? { top: { style: docx.BorderStyle.SINGLE, size: Math.max(2, Math.round(f.lineWidth * 8)), space: 4, color: '000000' } } : undefined;
    let first = true;
    if (f.name.trim()) {
      paras.push(mkPara([mkRun(f.name.trim(), { font: f.font, size: f.nameSize, b: f.nameBold, color: f.color })], { align: f.nameAlign, line: 276, border, after: 20 }));
      first = false;
    }
    const items = App.footItems(S);
    if (items.length) {
      const px = Math.max(8, Math.round(f.iconSize * 96 / 72));
      const mmPx = v => Math.round(v * PX_PER_MM);
      const runs = [];
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (i > 0) runs.push(mkRun(' '.repeat(Math.max(2, Math.round(f.gap * 1.6))), base));
        let ic = null;
        if (it.icon) {
          const url = await iconPng(it.icon, f.color, px);
          if (url) ic = new docx.ImageRun({ type: 'png', data: dataUrlToBytes(url), transformation: { width: px, height: px } });
        }
        const txt = mkRun((it.icon || !it.label ? '' : it.label + ': ') + it.value, Object.assign({}, base, { rtl: !it.ltr }));
        if (ic && f.iconPos === 'after') { runs.push(txt); runs.push(mkRun(' ', base)); runs.push(ic); }
        else if (ic) { runs.push(ic); runs.push(mkRun(' ', base)); runs.push(txt); }
        else runs.push(txt);
      }
      paras.push(mkPara(runs, { align: jc, line: 276, border: first ? border : undefined }));
      first = false;
    }
    App.footExtra(S).forEach(x => { paras.push(mkPara([mkRun(x, base)], { align: jc, line: 276, border: first ? border : undefined })); first = false; });
    return new docx.Footer({ children: paras });
  }

  /* ===== شهادة: تخطيط بارتفاعات ثابتة (exact) كي تبقى صفحة واحدة في Word كما في المعاينة ===== */
  const PT_MM = 0.3528;
  let _mcx = null;
  function textMm(txt, font, pt, bold) {
    try {
      _mcx = _mcx || document.createElement('canvas').getContext('2d');
      _mcx.font = (bold ? '700 ' : '400 ') + (pt * 96 / 72) + "px '" + (font || 'Tahoma') + "', Tahoma, Arial, sans-serif";
      return _mcx.measureText(txt).width * 25.4 / 96;
    } catch (e) { return String(txt).length * pt * PT_MM * 0.5; }
  }
  /** عدد أسطر نص بعرض معيّن (مم) بنفس خط المعاينة مع هامش أمان صغير */
  function wrapCount(txt, wMm, font, pt, bold) {
    const W = wMm * 0.97;
    return String(txt == null ? '' : txt).split('\n').reduce((n, ln) => {
      const ws = ln.split(/\s+/).filter(Boolean);
      if (ws.length < 2) return n + 1;
      let cur = '', c = 1;
      ws.forEach(w => { const t = cur ? cur + ' ' + w : w; if (cur && textMm(t, font, pt, bold) > W) { c++; cur = w; } else cur = t; });
      return n + c;
    }, 0);
  }
  /** فقرة بارتفاع 1pt: آخر فقرة في كل قسم (تحمل فاصل القسم في المكتبة) وفقرة التذييل، فلا تدفع المحتوى لصفحة ثانية */
  const tinyPara = () => gapPara(0);
  function certHeader(bg) {
    return new docx.Header({ children: [new docx.Paragraph({
      spacing: { before: 0, after: 0, line: 20, lineRule: docx.LineRuleType.EXACT },
      children: [new docx.ImageRun({
        type: 'png', data: dataUrlToBytes(bg), transformation: { width: Math.round(297 * PX_PER_MM), height: Math.round(210 * PX_PER_MM) },
        floating: {
          horizontalPosition: { relative: docx.HorizontalPositionRelativeFrom.PAGE, offset: 0 },
          verticalPosition: { relative: docx.VerticalPositionRelativeFrom.PAGE, offset: 0 },
          behindDocument: true, allowOverlap: true, wrap: { type: docx.TextWrappingType.NONE }
        }
      })]
    })] });
  }
  const certFooter = () => new docx.Footer({ children: [tinyPara()] });
  const certPage = () => ({ page: { size: { width: 11906, height: 16838, orientation: docx.PageOrientation.LANDSCAPE }, margin: { top: 0, bottom: 0, left: mm(60), right: mm(60), footer: 0, header: 0 } }, bidi: true });
  /** ارتفاع كتلة التوقيع (مم) كما يبنيها signatureBlock: أعلى صندوق بين الموقّعين */
  function sigHeight(S) {
    S._ctx = 'cert';
    try {
      const who = App.signers(S.cert); if (!who.length) return 0;
      return Math.max(8, ...who.map(k => App.signGeomSafe(S, k, who, false).H));
    } finally { delete S._ctx; }
  }

  /** قالب الشهادة الذهبي في Word: الخلفية والصور والخطوط في صورة الترويسة، والنصوص فقرات بمسافات تطابق مواضعها */
  async function certSectionT2(S, variant) {
    const d = S.cert, bg = await App.certBgPng(S);
    const MARG = 60, CW = 297 - 2 * MARG, PT = PT_MM;
    const sp = id => App.T2_SPEC.find(e => e.id === id);
    const hx = c => (c || '#000000').replace('#', '');
    const on = id => !!d['q_' + id + '_on'];
    const bold = id => d['q_' + id + '_b'] && !/bold/i.test(d['q_' + id + '_f'] || sp(id).f);
    let cur = 0; // الارتفاع الحالي (مم) من أعلى الصفحة
    const out = [];
    const gp = h => { if (h > 0.35) out.push(gapPara(h)); };
    const para = (id, txt) => {
      const e = sp(id), [l, t, w0] = App.t2Box(S, e), sz = +d['q_' + id + '_s'] || e.s, w = (id === 'body') ? w0 : Math.min(270, w0 + (id === 'title' ? 14 : 40)), dx = l + w0 / 2 - 148.5;
      const fnt = d['q_' + id + '_f'] || e.f;
      const gap = Math.max(0, t - cur), h = wrapCount(txt, w, fnt, sz, !!d['q_' + id + '_b']) * sz * 1.4 * PT;
      cur = Math.max(cur, t) + h;
      const ind = { start: mm((CW - w) / 2 - dx), end: mm((CW - w) / 2 + dx) };
      const runs = String(txt).split('\n').map((x, i) => mkRun(x, { font: fnt, size: sz, b: bold(id), color: hx(d['q_' + id + '_c']), br: i > 0 }));
      gp(gap);
      out.push(mkPara(runs, { align: 'center', line: Math.round(sz * 1.4 * 20), exact: true, indent: ind }));
    };
    ['title', 'lead', 'name', 'body', 'thanks'].forEach(id => {
      if (!on(id)) return;
      const txt = App.t2Text(S, id, variant);
      if (txt) para(id, txt);
    });
    let end = cur;
    const sigH = on('sign') ? sigHeight(S) : 0;
    if (sigH) {
      const g0 = Math.max(0, App.t2Box(S, sp('sign'))[1] - cur);
      gp(g0); out.push(await signatureBlock(S, 'cert')); end = cur + g0 + sigH;
    }
    if (on('date')) {
      const e = sp('date'), dx = App.t2Box(S, e), dsz = +d.q_date_s || e.s;
      const dp = certDatePara(S, dx[0] + dx[2] / 2 - 148.5, { width: dx[2], font: d.q_date_f || e.f, size: dsz, bold: d.q_date_b, color: d.q_date_c, text: App.t2Text(S, 'date') });
      if (dp) { const y = dx[1] - (1.5 - 1.4) * dsz * PT / 2; gp(Math.max(0, y - end)); out.push(dp); }
    }
    out.push(tinyPara());
    return { properties: certPage(), headers: { default: certHeader(bg) }, footers: { default: certFooter() }, children: out };
  }

  /** فقرة التاريخ بارتفاع ثابت؛ الفراغ الرأسي قبلها يُضاف خارجها */
  function certDatePara(S, x, o) {
    const d = S.cert;
    const txt = o.text || App.certDateText(d); if (!txt) return null;
    const run = mkRun(txt, { font: o.font, size: o.size, b: o.bold, color: (o.color || '#000000').replace('#', '') });
    // المنتصف عند x مم من منتصف الصفحة: إزاحتان متقابلتان على الفقرة (سالبتان عند الحاجة) بدل جدول
    const w = Math.max(60, o.width || 100), half = (177 - w) / 2;
    return mkPara([run], { align: 'center', line: Math.round(o.size * 1.5 * 20), exact: true, indent: Math.abs(x) > 0.5 ? { start: mm(half - x), end: mm(half + x) } : undefined });
  }

  /** شعار النادي عائم بموضع مطلق على الصفحة (مثل المعاينة) فلا يؤثر في ارتفاع الفقرات */
  async function logoFloat(url, wMm, cxMm, topMm) {
    const [w, h] = await imgSize(url), hMm = wMm * h / w;
    return new docx.ImageRun({
      type: /^data:image\/jpe?g/.test(url) ? 'jpg' : 'png', data: dataUrlToBytes(url),
      transformation: { width: Math.max(1, Math.round(wMm * PX_PER_MM)), height: Math.max(1, Math.round(hMm * PX_PER_MM)) },
      floating: {
        horizontalPosition: { relative: docx.HorizontalPositionRelativeFrom.PAGE, offset: Math.round((cxMm - wMm / 2) * EMU_MM) },
        verticalPosition: { relative: docx.VerticalPositionRelativeFrom.PAGE, offset: Math.round(topMm * EMU_MM) },
        behindDocument: false, allowOverlap: true, lockAnchor: true, wrap: { type: docx.TextWrappingType.NONE }
      }
    });
  }

  async function certSection(S, variant) {
    if (S.cert.tpl === 'canva') return certSectionT2(S, variant);
    const d = S.cert, f = S.font, PT = PT_MM;
    const bg = await App.certBgPng(S);
    const hx = c => (c || '#000000').replace('#', '');
    const fnt = x => x || f;
    const nm = variant || d.name;
    const num = v => +v || 0;
    const L = S.logos.club, hasLogo = !!(d.logoShow && L && L.data);
    const cs = num(d.clubSize), tz = num(d.titleSize), ts = num(d.textSize), ns = num(d.nameSize), ms = num(d.mainSize);
    const clubTxt = App.certClub(S), titleTxt = App.certTitle(d) || ' ', leadTxt = d.leadOn ? App.certLead(S) : '';
    const nameTxt = (App.certGen.honorPrefix(S, nm) + (nm || '')) || ' ';
    const bodyTxt = App.certGen.classicBody(S, nm) || ' ';
    const WT = 215, WC = 233; // عرض نص الشهادة وعرض سطر النادي/العنوان في المعاينة (مم)
    const nC = wrapCount(clubTxt, WC, fnt(d.clubFont), cs, true), nT = wrapCount(titleTxt, WC, fnt(d.titleFont), tz, true);
    const nL = leadTxt ? wrapCount(leadTxt, WT, fnt(d.textFont), ts, !!d.textBold) : 0;
    const nN = wrapCount(nameTxt, WT, fnt(d.nameFont), ns, !!d.nameBold), nM = wrapCount(bodyTxt, WT, fnt(d.mainFont), ms, !!d.mainBold);
    const sigH = sigHeight(S);
    const dsz = num(d.dateSize) || 11;
    const dp = d.dateOn ? certDatePara(S, num(d.dateX), { font: d.dateFont || S.font, size: dsz, bold: d.dateBold, color: d.dateColor }) : null;
    const dX = d.dateOn ? num(d.dateY) : 0;

    // تخطيط عمودي: مواضع المعاينة (مم من أعلى الصفحة) بارتفاعات أسطر ثابتة؛ k<1 يضغط الأسطر إن لم يتسع المحتوى
    const plan = k => {
      const q = (v, fl) => Math.max(v * k, fl);
      const P = { club: q(1.3, 1.05), title: q(1.25, 1.05), text: q(1.9, 1.12), name: q(1.7, 1.12) };
      const W = { club: Math.max(1.5 * k, 1.15), title: Math.max(1.5 * k, 1.15), text: P.text, name: P.name };
      const hCP = nC * P.club * cs * PT, hTP = nT * P.title * tz * PT;
      const yC = 56, yT = yC + hCP + 3, yX = yT + hTP + 3 + 2;
      const hLP = nL * P.text * ts * PT, hNP = nN * P.name * ns * PT;
      const items = []; let cur = 0;
      const put = (id, yP, hP, mult, sz, n) => {
        const hW = n * mult * sz * PT, y = yP - (hW - hP) / 2;
        items.push({ id, gap: Math.max(0, y - cur), mult }); cur = Math.max(cur, y) + hW;
      };
      put('club', yC + num(d.clubY), hCP, W.club, cs, nC);
      put('title', yT + num(d.titleY), hTP, W.title, tz, nT);
      if (nL) put('lead', yX + num(d.textY), hLP, W.text, ts, nL);
      put('name', yX + hLP + num(d.textY) + num(d.nameY), hNP, W.name, ns, nN);
      put('main', yX + hLP + hNP + 1 + num(d.textY) + num(d.mainY), nM * P.text * ms * PT, W.text, ms, nM);
      let end = cur, sg = 0, dg = 0;
      if (sigH) { sg = Math.max(0, 210 - (d.dateOn ? 25 : 12) - sigH - cur); end = cur + sg + sigH; }
      if (dp) { const hD = 1.5 * dsz * PT, y = 210 - 16.5 + dX - 1.3 * dsz * PT - (hD - 1.3 * dsz * PT) / 2; dg = Math.max(0, y - end); end += dg + hD; }
      return { items, sg, dg, end };
    };
    let k = 1, pl = plan(1);
    while (pl.end > 207 && k > 0.4) { k = Math.round((k - 0.04) * 100) / 100; pl = plan(k); }

    // إزاحة أفقية: الفقرة أعرض من هامش الصفحة بمقدار extra على كل جانب، والإزاحة x تحرّك المنتصف
    const wide = (extra, x) => ({ start: mm(-extra + (x < 0 ? -2 * x : 0)), end: mm(-extra + (x > 0 ? 2 * x : 0)) });
    const logo = hasLogo ? await logoFloat(L.data, num(d.logoSize), 148.5 + num(d.logoX), 14 + num(d.logoY)) : null;
    const ta = d.textAlign, tx = num(d.textX);
    const spec = {
      club: { runs: () => (logo ? [logo] : []).concat([mkRun(clubTxt, { font: fnt(d.clubFont), size: cs, b: true, color: hx(d.clubColor) })]), align: 'center', ind: wide(28, num(d.clubX)), sz: cs },
      title: { runs: () => [mkRun(titleTxt, { font: fnt(d.titleFont), size: tz, b: true, color: hx(d.titleColor) })], align: 'center', ind: wide(28, num(d.titleX)), sz: tz },
      lead: { runs: () => [mkRun(leadTxt, { font: fnt(d.textFont), size: ts, b: d.textBold, color: hx(d.textColor) })], align: ta, ind: wide(19, tx), sz: ts },
      name: { runs: () => [mkRun(nameTxt, { font: fnt(d.nameFont), size: ns, b: d.nameBold, color: hx(d.nameColor) })], align: 'center', ind: wide(19, tx + num(d.nameX)), sz: ns },
      main: { runs: () => bodyTxt.split('\n').map((x, i) => mkRun(x, { font: fnt(d.mainFont), size: ms, b: d.mainBold, color: hx(d.mainColor), br: i > 0 })), align: ta, ind: wide(19, tx + num(d.mainX)), sz: ms }
    };
    const out = [];
    const gp = h => { if (h > 0.35) out.push(gapPara(h)); };
    pl.items.forEach(it => {
      const c = spec[it.id];
      gp(it.gap);
      out.push(mkPara(c.runs(), { align: c.align, line: Math.round(it.mult * c.sz * 20), exact: true, indent: c.ind }));
    });
    if (sigH) { gp(pl.sg); out.push(await signatureBlock(S, 'cert')); }
    if (dp) { gp(pl.dg); out.push(dp); }
    out.push(tinyPara());
    return { properties: certPage(), headers: { default: certHeader(bg) }, footers: { default: certFooter() }, children: out };
  }

  async function buildDocx(S0, type) {
    if (type === 'leave') return App.leave.docx(App.withEffective(S0, type));
    const S = App.withEffective(S0, type);
    const vars = App.variants(S, type);
    const bodySections = [];
    const wm = App.wmLogo(S);
    let wmHeader = null;
    if (wm) {
      const [wpx, hpx] = await imgSize(wm.url), k = (wm.wMm * PX_PER_MM) / wpx;
      wmHeader = () => new docx.Header({ children: [new docx.Paragraph({ children: [new docx.ImageRun({
        type: 'png', data: dataUrlToBytes(wm.url), transformation: { width: Math.round(wpx * k), height: Math.round(hpx * k) },
        floating: {
          horizontalPosition: { relative: docx.HorizontalPositionRelativeFrom.PAGE, align: docx.HorizontalPositionAlign.CENTER },
          verticalPosition: { relative: docx.VerticalPositionRelativeFrom.PAGE, align: docx.VerticalPositionAlign.CENTER },
          behindDocument: true, allowOverlap: true, wrap: { type: docx.TextWrappingType.NONE }
        }
      })] })] });
    }
    for (let i = 0; i < vars.length; i++) {
      if (type === 'cert') { bodySections.push(await certSection(S, vars[i])); continue; }
      const children = await buildMain(S, type, vars[i]);
      const footer = await buildFooter(S);
      bodySections.push({
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: mm(10), bottom: footer ? mm(20) : mm(12), left: mm(17), right: mm(17), footer: mm(7), header: 0 }
          },
          bidi: true
        },
        headers: wmHeader ? { default: wmHeader() } : undefined,
        footers: footer ? { default: footer } : undefined,
        children
      });
    }
    const attSections = [];
    for (const p of App.attach.flat(type)) {
      const img = await fitImage(p.url, 178, 250);
      attSections.push({
        properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: mm(10), bottom: mm(10), left: mm(15), right: mm(15), footer: 0, header: 0 } }, bidi: true },
        footers: { default: new docx.Footer({ children: [new docx.Paragraph({ children: [] })] }) },
        children: [
          mkPara([mkRun(p.cap, { font: S.font, size: 10 })], { align: 'center', after: 120 }),
          mkPara([img], { align: 'center' })
        ]
      });
    }
    const doc = new docx.Document({
      creator: 'أندية المعلمين والعاملين',
      title: S[type].subject || DOC_TITLES[type],
      styles: { default: { document: { run: { font: fontOf(S.font), size: Math.round(S.bodySize * 2), rightToLeft: true, language: { value: 'ar-JO', bidirectional: 'ar-JO' } } } } },
      sections: bodySections.concat(attSections)
    });
    return docx.Packer.toBlob(doc);
  }

  const DOC_TITLES = { leave: 'نموذج طلب إجازة سنوية', cert: 'شهادة شكر وتقدير', letter: 'كتاب للوزارة', internal: 'كتاب داخلي', thanks: 'كتاب شكر', circular: 'تعميم هيئة عامة', assign: 'قرار تكليف', claim: 'مطالبة مالية', disburse: 'مستند صرف', delegation: 'الوفد المشارك', members: 'تقرير المنتسبين الجدد' };
  const LATIN = { cert: 'thanks-certificate', letter: 'ministry-letter', internal: 'internal-letter', thanks: 'thanks-letter', circular: 'general-circular', assign: 'assignment-decision', claim: 'financial-claim', disburse: 'disbursement-document', delegation: 'participating-delegation', members: 'new-members-report' };
  /** اسم الملف = موضوع الكتاب: عربي ومسافات مسموحان، وتُزال المحارف الممنوعة والتحكّمية فقط */
  function cleanName(t) {
    let n = String(t || '').normalize('NFC')
      .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
      .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]+/g, ' ')
      .replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '');
    if (n.length > 80) n = n.slice(0, 80).trim();
    if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(n)) n = '_' + n;
    return n;
  }
  function fileName(S, type) {
    const d = S[type];
    if (type === 'leave') return cleanName('نموذج طلب إجازة سنوية' + (d.name ? ' - ' + d.name : '')) || 'annual-leave';
    const n = type === 'cert' ? cleanName((d.kind === 'excel' ? 'شهادة تفوق' : d.kind === 'participation' ? 'شهادة مشاركة' : 'شهادة شكر وتقدير') + (d.name ? ' - ' + d.name : '')) : cleanName(d.subject);
    if (n) return n;
    const extra = type === 'assign' ? d.assignee : type === 'claim' ? d.owner : '';
    const fb = cleanName(DOC_TITLES[type] + (extra ? ' - ' + extra : '') + (d.number ? ' ' + d.number : ''));
    return fb || LATIN[type];
  }

  g.App = Object.assign(App, { buildFooter, buildDocx, fileName, cleanName, DOC_TITLES });
})(window);
