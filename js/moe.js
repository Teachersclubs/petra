/* ===== تبويب «الكتاب الرسمي لوزارة التعليم وتنمية الموارد البشرية»: ورقة رسمية مطابقة للأصل (معاينة + طباعة + PDF + Word) ===== */
(function (g) {
  'use strict';
  const App = g.App;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const NB = ' ', BODY_MIN_MM = 94;
  const TXT = { ph: 'المملكة الأردنية الهاشمية', addr: 'هاتف 96265607181+ فاكس: 96265666019+ ص.ب 1646 عمان 11118 الأردن. الموقع الإلكتروني www.moe.gov.jo' };
  const gregNum = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? (+m[3]) + ' / ' + (+m[2]) + ' / ' + m[1] + 'م' : ''; };
  const hijri = d => { const h = (d.hijri || '').trim() || App.formatHijri(d.date); return h && !/هـ|ه$/.test(h) ? h + 'هـ' : h; };
  const copyLines = d => (d.copiesOn ? d.copies : []).map(x => 'نسخة/ ' + (x || '').trim());

  function html(S) {
    const d = S.moe, al = d.bodyAlign || 'right';
    const body = (d.body || '').trim() ? esc(d.body).replace(/\n/g, '<br>') : '';
    return '<div class="moe">' +
      (d.showHead ? '<img class="moe-head" alt="" src="' + g.MOE_HEAD + '">' : '') +
      '<div class="moe-f"><span>الرقم:</span> ' + esc(d.number) + '</div>' +
      '<div class="moe-f b"><span>التـاريخ:</span> ' + esc(hijri(d)) + '</div>' +
      '<div class="moe-f b"><span>الموافق:</span> ' + esc(gregNum(d.date)) + '</div>' +
      '<div class="moe-flow"><div class="moe-body" style="min-height:' + BODY_MIN_MM + 'mm;font-size:' + d.bodySize + 'pt;line-height:' + d.lineHeight + ';text-align:' + al + ';font-weight:' + (d.bodyBold ? 700 : 400) + '">' + (body || '&nbsp;') + '</div>' +
      '<div class="moe-copies">' + copyLines(d).map(c => '<div>' + esc(c) + '</div>').join('') + '</div></div>' +
      (d.showFoot ? '<div class="moe-foot"><i></i><i></i><i class="s"></i><div>' + TXT.ph + '</div><div>' + TXT.addr + '</div></div>' : '') + '</div>';
  }

  const dataBytes = u => { const b = atob(u.split(',')[1]), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
  async function docxBlob(S) {
    const D = g.docx, d = S.moe, f = 'Arial', mm = v => Math.round(v / 25.4 * 1440), none = { style: D.BorderStyle.NONE, size: 0, color: 'auto' };
    const AR = /[؀-ۿ]/, run = (t, o) => new D.TextRun(Object.assign({ text: t, font: f, size: 24, rightToLeft: AR.test(t) || undefined }, o || {}));
    const P = (runs, o) => new D.Paragraph(Object.assign({ bidirectional: true, alignment: D.AlignmentType.START, spacing: { before: 0, after: 0, line: 276 }, children: runs }, o || {}));
    const fld = (lbl, val, bold) => P([run(lbl + ' ', { bold }), run(val || '', { bold })], { indent: { start: -758, end: -758 } });
    const kids = [fld('الرقم:', d.number, false), fld('التـاريخ:', hijri(d), true), fld('الموافق:', gregNum(d.date), true), P([])];
    const al = { right: D.AlignmentType.START, left: D.AlignmentType.END, center: D.AlignmentType.CENTER, justify: D.AlignmentType.BOTH }[d.bodyAlign] || D.AlignmentType.START;
    const lines = (d.body || '').split('\n'), bs = Math.round(d.bodySize * 2), ln = Math.round(240 * (+d.lineHeight || 1.5) * 0.9);
    const bodyKids = lines.map(t => P([run(t || ' ', { size: bs, bold: !!d.bodyBold })], { alignment: al, spacing: { before: 0, after: 0, line: ln } }));
    const w = 11906 - 758 - 758 - 100;
    kids.push(new D.Table({ width: { size: w, type: D.WidthType.DXA }, columnWidths: [w], visuallyRightToLeft: true, borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
      rows: [new D.TableRow({ height: { value: mm(BODY_MIN_MM), rule: D.HeightRule.ATLEAST }, children: [new D.TableCell({ width: { size: w, type: D.WidthType.DXA }, borders: { top: none, bottom: none, left: none, right: none }, margins: { top: 0, bottom: 0, left: 0, right: 0 }, children: bodyKids })] })] }));
    kids.push(P([]));
    copyLines(d).forEach(c => kids.push(P([run(c, { bold: true })])));
    const header = new D.Header({ children: [new D.Paragraph({ alignment: D.AlignmentType.CENTER, spacing: { before: 0, after: 0 }, children: d.showHead ? [new D.ImageRun({ type: 'png', data: dataBytes(g.MOE_HEAD), transformation: { width: 218, height: 130 } })] : [] })] });
    const rule = { style: D.BorderStyle.SINGLE, size: 8, color: '000000', space: 1 };
    const fc = t => P([run(t)], { alignment: D.AlignmentType.CENTER });
    const footer = new D.Footer({ children: d.showFoot ? [
      new D.Paragraph({ border: { bottom: Object.assign({}, rule, { size: 9 }) }, spacing: { before: 0, after: 20, line: 120, lineRule: D.LineRuleType.EXACT }, children: [] }),
      new D.Paragraph({ border: { bottom: rule }, spacing: { before: 0, after: 20, line: 120, lineRule: D.LineRuleType.EXACT }, children: [] }),
      new D.Paragraph({ border: { bottom: rule }, indent: { start: 2400, end: 2400 }, spacing: { before: 0, after: 40, line: 120, lineRule: D.LineRuleType.EXACT }, children: [] }),
      fc(TXT.ph), fc(TXT.addr)] : [new D.Paragraph({ children: [] })] });
    const doc = new D.Document({ creator: 'نادي المعلمين', title: 'الكتاب الرسمي لوزارة التربية والتعليم وتنمية الموارد البشرية', styles: { default: { document: { run: { font: f, size: 24 } } } },
      sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: d.showHead ? 2200 : 700, bottom: d.showFoot ? 1700 : 700, left: 900, right: 991, header: 284, footer: 304 } }, bidi: true }, headers: { default: header }, footers: { default: footer }, children: kids }] });
    return D.Packer.toBlob(doc);
  }
  g.App = Object.assign(App, { moe: { html, docx: docxBlob } });
})(window);
