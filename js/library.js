/* ===== مكتبة الكتب: ذاكرة تخزين داخل الموقع لحفظ كل كتاب باسم مستقل واستعادته لاحقًا =====
   - التخزين في IndexedDB (قاعدة مستقلة عن الحفظ التلقائي) داخل هذا المتصفح، وتبقى بعد إغلاق الموقع.
   - يُحفظ محتوى التاب الحالي (وكل مرفقاته اختياريًا) ولا تُمَسّ الإعدادات العامة (الشعارات/التواقيع/الذيل).
   - تصدير/استيراد ملف واحد للمكتبة لنقلها بين المتصفحات أو الأجهزة. */
(function (g) {
  'use strict';
  const App = g.App;
  const $ = (s, r) => (r || document).querySelector(s);
  const DB = 'teachers-clubs-library', STORE = 'books';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- التخزين ---------- */
  let dbp = null;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      if (!g.indexedDB) return rej(new Error('no idb'));
      const rq = indexedDB.open(DB, 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore(STORE, { keyPath: 'id' });
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => rej(rq.error);
    });
    dbp.catch(() => { dbp = null; });
    return dbp;
  }
  const tx = async (mode, fn) => {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction(STORE, mode), st = t.objectStore(STORE); let out;
      try { out = fn(st); } catch (e) { return rej(e); }
      t.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
      t.onerror = t.onabort = () => rej(t.error || new Error('tx'));
    });
  };
  const all = () => tx('readonly', st => st.getAll()).then(r => (r || []).sort((a, b) => b.ts - a.ts));
  const put = rec => tx('readwrite', st => st.put(rec));
  const del = id => tx('readwrite', st => st.delete(id));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  const title = d => (App.DOC_TITLES && App.DOC_TITLES[d]) || d;
  const fmtDate = ts => { try { return new Date(ts).toLocaleString('ar-JO', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
  const fmtSize = n => n >= 1048576 ? (n / 1048576).toFixed(1) + ' م.ب' : Math.max(1, Math.round(n / 1024)) + ' ك.ب';

  /* ---------- الواجهة ---------- */
  let dlg, list = [], filter = '', q = '', ready = true;
  function build() {
    if (dlg) return;
    dlg = document.createElement('dialog'); dlg.className = 'dlg'; dlg.id = 'libDlg'; dlg.setAttribute('aria-labelledby', 'libT');
    dlg.innerHTML =
      '<div class="lib">' +
      '<div class="lib-head"><h3 id="libT">مكتبة الكتب المحفوظة</h3><button type="button" class="btn ghost" id="libClose" aria-label="إغلاق">إغلاق</button></div>' +
      '<p class="hint">تُحفظ الكتب هنا داخل متصفحك فقط (ذاكرة الموقع)، وتبقى بعد إغلاق الموقع. لا تُحذف إلا إذا حذفتها أو مسحت بيانات المتصفح، فاحتفظ بنسخة بزر «تصدير المكتبة».</p>' +
      '<fieldset class="group lib-save"><legend>حفظ الكتاب الحالي</legend>' +
      '<div id="libCur" class="hint"></div>' +
      '<label class="field"><span>اسم الكتاب في المكتبة</span><input type="text" id="libName" maxlength="120"></label>' +
      '<label class="switch block"><input type="checkbox" id="libAtt" checked><i></i><span>حفظ المرفقات (صور وملفات PDF) مع الكتاب</span></label>' +
      '<button type="button" class="btn primary" id="libSave">حفظ في المكتبة</button></fieldset>' +
      '<div class="lib-tools"><input type="text" id="libQ" placeholder="بحث بالاسم…" aria-label="بحث"><select id="libF" aria-label="نوع الكتاب"></select></div>' +
      '<div id="libList" class="lib-list" aria-live="polite"></div>' +
      '<div class="dlg-btns lib-foot"><button type="button" class="btn" id="libExp">تصدير المكتبة</button>' +
      '<label class="btn">استيراد مكتبة<input type="file" id="libImp" accept="application/json" hidden></label>' +
      '<span class="lib-count" id="libCount"></span></div></div>';
    document.body.appendChild(dlg);
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    $('#libClose').addEventListener('click', () => dlg.close());
    $('#libSave').addEventListener('click', save);
    $('#libQ').addEventListener('input', e => { q = e.target.value.trim(); render(); });
    $('#libF').addEventListener('change', e => { filter = e.target.value; render(); });
    $('#libList').addEventListener('click', onItem);
    $('#libExp').addEventListener('click', exportAll);
    $('#libImp').addEventListener('change', importAll);
  }

  function curInfo() {
    const S = App.getState(), doc = S.activeDoc, el = $('#libCur'), btn = $('#libSave'), nm = $('#libName');
    if (doc === 'edit') {
      el.textContent = 'تاب «تحميل كتاب للتعديل» يعمل على ملفاتك مباشرة، ولا يُحفظ هنا. افتح تابًا من تابات الكتب لحفظه في المكتبة.';
      btn.disabled = true; nm.disabled = true; return;
    }
    btn.disabled = !ready; nm.disabled = false;
    el.innerHTML = 'التاب الحالي: <b>' + esc(title(doc)) + '</b>';
    if (!nm.dataset.touched) nm.value = App.fileName(S, doc);
  }

  function render() {
    const sel = $('#libF'), docs = Array.from(new Set(list.map(b => b.doc)));
    sel.innerHTML = '<option value="">كل الأنواع</option>' + docs.map(d => '<option value="' + esc(d) + '">' + esc(title(d)) + '</option>').join('');
    if (filter && !docs.includes(filter)) filter = '';
    sel.value = filter;
    const items = list.filter(b => (!filter || b.doc === filter) && (!q || (b.name || '').includes(q)));
    const S = App.getState();
    $('#libList').innerHTML = items.length ? items.map(b =>
      '<div class="lib-item" data-id="' + esc(b.id) + '">' +
      '<div class="lib-meta"><span class="lib-chip">' + esc(title(b.doc)) + '</span><b class="lib-name">' + esc(b.name) + '</b>' +
      '<small>' + esc(fmtDate(b.ts)) + ' · ' + esc(fmtSize(b.size || 0)) + (b.att && b.att.length ? ' · ' + b.att.length + ' مرفق' : '') + '</small></div>' +
      '<div class="lib-act"><button type="button" class="btn primary" data-a="open">استعادة</button>' +
      (S.activeDoc === b.doc ? '<button type="button" class="btn" data-a="upd" title="استبدال المحفوظ بالمحتوى الحالي">تحديث</button>' : '') +
      '<button type="button" class="btn ghost danger" data-a="del">حذف</button></div></div>').join('')
      : '<p class="hint lib-empty">' + (list.length ? 'لا نتائج مطابقة.' : 'لا توجد كتب محفوظة بعد. اكتب كتابك ثم اضغط «حفظ في المكتبة».') + '</p>';
    $('#libCount').textContent = list.length ? list.length + ' كتاب محفوظ' : '';
  }

  async function refresh() {
    try { list = await all(); ready = true; } catch (e) { list = []; ready = false; }
    if (!ready) $('#libList').innerHTML = '<p class="hint lib-empty">التخزين غير متاح في هذا المتصفح (قد تكون النافذة خاصة أو التخزين معطّلًا). يمكنك استخدام «النسخ الاحتياطي» من إعدادات الموقع.</p>';
    else render();
    curInfo();
  }

  async function snapshotRec(name, withAtt, id) {
    const snap = App.libSnapshot(withAtt); if (!snap) return null;
    const rec = { id: id || uid(), v: 1, doc: snap.doc, name, ts: Date.now(), data: snap.data, att: snap.att };
    rec.size = JSON.stringify(rec).length;
    return rec;
  }

  async function save() {
    const S = App.getState(); if (S.activeDoc === 'edit') return;
    const nmEl = $('#libName'), name = (nmEl.value || '').trim() || App.fileName(S, S.activeDoc);
    try {
      const same = list.find(b => b.doc === S.activeDoc && b.name === name);
      if (same && !confirm('يوجد كتاب محفوظ بنفس الاسم «' + name + '». هل تريد استبداله بالمحتوى الحالي؟')) return;
      const rec = await snapshotRec(name, $('#libAtt').checked, same && same.id);
      await put(rec);
      nmEl.dataset.touched = ''; g.toast('تم حفظ «' + name + '» في المكتبة');
      await refresh();
    } catch (e) { console.error(e); g.toast('تعذّر الحفظ في المكتبة (التخزين ممتلئ أو غير متاح)'); }
  }

  async function onItem(e) {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const id = b.closest('.lib-item').dataset.id, rec = list.find(x => x.id === id); if (!rec) return;
    try {
      if (b.dataset.a === 'open') {
        if (!confirm('سيحلّ الكتاب المحفوظ «' + rec.name + '» محل محتوى تاب «' + title(rec.doc) + '» الحالي (الإعدادات العامة والشعارات تبقى كما هي). متابعة؟')) return;
        App.libApply(rec); dlg.close(); g.toast('تمت استعادة «' + rec.name + '»');
      } else if (b.dataset.a === 'upd') {
        if (!confirm('هل تريد استبدال المحفوظ «' + rec.name + '» بالمحتوى الحالي؟')) return;
        const keepAtt = !!(rec.att && rec.att.length) || $('#libAtt').checked;
        const nrec = await snapshotRec(rec.name, keepAtt, rec.id); await put(nrec); g.toast('تم تحديث «' + rec.name + '»'); await refresh();
      } else if (b.dataset.a === 'del') {
        if (!confirm('حذف «' + rec.name + '» من المكتبة نهائيًا؟')) return;
        await del(id); g.toast('تم الحذف'); await refresh();
      }
    } catch (err) { console.error(err); g.toast('تعذّر تنفيذ العملية'); }
  }

  async function exportAll() {
    if (!list.length) return g.toast('المكتبة فارغة');
    const blob = new Blob([JSON.stringify({ kind: 'tc-library', v: 1, ts: Date.now(), books: list })], { type: 'application/json' });
    if (await App.saveFile(blob, 'teachers-clubs-library.json')) g.toast('تم تصدير المكتبة (' + list.length + ' كتاب)');
  }
  async function importAll(e) {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const obj = JSON.parse(await f.text());
      if (!obj || obj.kind !== 'tc-library' || !Array.isArray(obj.books)) throw new Error('bad');
      const have = new Map(list.map(b => [b.id, b])); let n = 0;
      for (const b of obj.books) {
        if (!b || typeof b !== 'object' || typeof b.doc !== 'string' || !b.data || typeof b.data !== 'object' || b.doc === 'edit') continue;
        const ex = b.id && have.get(b.id);
        if (ex && !((b.ts || 0) > (ex.ts || 0))) continue; // نفس الكتاب موجود (وأحدث أو مساوٍ): لا تكرار
        const rec = Object.assign({}, b, { id: b.id || uid(), name: String(b.name || 'كتاب مستورد').slice(0, 120) });
        await put(rec); have.set(rec.id, rec); n++;
      }
      g.toast(n ? 'تم استيراد ' + n + ' كتاب' : 'لا توجد كتب جديدة للاستيراد (الموجود لديك مطابق أو أحدث)'); await refresh();
    } catch (err) { g.toast('ملف المكتبة غير صالح'); }
  }

  function show() {
    build();
    const nm = $('#libName'); nm.dataset.touched = ''; nm.addEventListener('input', () => { nm.dataset.touched = '1'; }, { once: true });
    q = ''; $('#libQ').value = ''; filter = '';
    if (!dlg.open) dlg.showModal();
    refresh();
  }

  document.addEventListener('click', e => { if (e.target.closest('#btnLib')) show(); });
  g.App = Object.assign(App, { library: { show, list: all } });
})(window);
