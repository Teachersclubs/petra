/* ===== Google Drive: تنزيل الملف ثم فتح صفحة Drive لرفعه (بدون إعدادات أو حسابات) ===== */
(function (g) {
  'use strict';
  const App = g.App;
  const DRIVE_URL = 'https://drive.google.com/drive/my-drive';

  async function go(S, btn) {
    if (!(await App.approve('الرفع إلى Drive'))) return;
    // تُفتح النافذة فورًا من نقرة المستخدم حتى لا يحجبها المتصفح
    const win = window.open('about:blank', '_blank');
    let ok = false;
    try {
      ok = await App.run('جارٍ تجهيز الملف لرفعه إلى Drive…', async () => {
        const f = await App.getFile(S, S.activeDoc, S.send.format === 'docx' ? 'docx' : 'pdf');
        if (!(await App.saveFile(f.blob, f.name))) throw new Error('أُلغي التنزيل');
        g.toast('نُزّل الملف — في صفحة Drive اختر «جديد ← رفع ملف» أو اسحب الملف إليها');
      });
    } finally {
      if (ok) { if (win) win.location.href = DRIVE_URL; else window.open(DRIVE_URL, '_blank'); }
      else if (win) win.close();
    }
  }

  /* تحرير مباشر في Google Docs: يرفع ملف Word إلى Drive الخاص بالمستخدم مع التحويل إلى مستند Google ثم يفتحه.
     يحتاج «معرّف عميل OAuth» مجانيًا من Google Cloud (يُحفظ في هذا المتصفح فقط). */
  const DOCS_NEW = 'https://docs.google.com/document/create';
  const LS_ID = 'gdocsClientId';
  const getId = () => { try { return localStorage.getItem(LS_ID) || ''; } catch (e) { return ''; } };
  const setId = v => { try { v ? localStorage.setItem(LS_ID, v) : localStorage.removeItem(LS_ID); } catch (e) { /* لا شيء */ } };
  let tokenClient = null, tokenId = '', token = null, tokenExp = 0;

  function loadGis() {
    if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
    return new Promise((res, rej) => {
      const sc = document.createElement('script');
      sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true;
      sc.onload = () => res(); sc.onerror = () => rej(new Error('تعذّر تحميل خدمة تسجيل الدخول من Google (تحقق من الاتصال بالإنترنت)'));
      document.head.appendChild(sc);
    });
  }
  // يجب استدعاؤها مباشرةً بعد نقرة المستخدم حتى لا تُحجب نافذة الإذن
  function getToken(clientId) {
    if (token && Date.now() < tokenExp && tokenId === clientId) return Promise.resolve(token);
    return loadGis().then(() => new Promise((res, rej) => {
      tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: clientId, scope: 'https://www.googleapis.com/auth/drive.file',
        callback: r => {
          if (r.error) return rej(new Error(r.error === 'access_denied' ? 'لم يتم منح الإذن' : 'تعذّر تسجيل الدخول: ' + r.error));
          token = r.access_token; tokenId = clientId; tokenExp = Date.now() + (r.expires_in - 60) * 1000; res(token);
        },
        error_callback: e => rej(new Error(e && e.type === 'popup_closed' ? 'أُغلقت نافذة تسجيل الدخول' : 'تعذّر فتح نافذة تسجيل الدخول (اسمح بالنوافذ المنبثقة)'))
      });
      tokenClient.requestAccessToken({ prompt: token ? '' : undefined });
    }));
  }
  async function uploadAsDoc(blob, name, tk) {
    const B = 'tce' + Math.random().toString(36).slice(2);
    const meta = JSON.stringify({ name: name.replace(/\.docx$/i, ''), mimeType: 'application/vnd.google-apps.document' });
    const body = new Blob(['--' + B + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + meta + '\r\n--' + B +
      '\r\nContent-Type: application/vnd.openxmlformats-officedocument.wordprocessingml.document\r\n\r\n', blob, '\r\n--' + B + '--']);
    const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {
      method: 'POST', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'multipart/related; boundary=' + B }, body
    });
    if (!r.ok) { if (r.status === 401) token = null; throw new Error('فشل الرفع إلى Drive (' + r.status + ')'); }
    return (await r.json()).id;
  }

  /* ===== النسخ الاحتياطي التلقائي: مجلد لكل تاب ثم مجلد التاريخ، والملف باسم موضوع الكتاب ===== */
  const MIME = { docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', pdf: 'application/pdf', png: 'image/png' };
  const API = 'https://www.googleapis.com/drive/v3/', UP = 'https://www.googleapis.com/upload/drive/v3/files';
  const bk = S => Object.assign({ on: false, root: 'نسخ كتب الأندية', by: 'day', fmt: 'same' }, S.backup || {});
  const tabLabel = type => { const b = document.querySelector('.doc-tab[data-doc="' + type + '"] span'); return (b && b.textContent.trim()) || type; };
  const safeName = t => String(t || '').replace(/[\/\\]+/g, '-').replace(/\s+/g, ' ').trim();
  function dateFolder(by) {
    const d = new Date(), p = n => String(n).padStart(2, '0'), y = d.getFullYear(), m = p(d.getMonth() + 1);
    return by === 'day' ? y + '-' + m + '-' + p(d.getDate()) : by === 'month' ? y + '-' + m : by === 'year' ? String(y) : '';
  }
  const qs = v => String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  async function gcall(tk, url, init) {
    const r = await fetch(url, Object.assign({}, init, { headers: Object.assign({ Authorization: 'Bearer ' + tk }, (init && init.headers) || {}) }));
    if (!r.ok) {
      if (r.status === 401) token = null;
      let m = ''; try { m = ((await r.json()).error || {}).message || ''; } catch (e) { /* لا شيء */ }
      throw new Error(r.status === 401 ? 'انتهت صلاحية الربط مع Google — أعد المحاولة' : r.status === 403 ? 'رفضت Google الطلب (تأكد من تفعيل Google Drive API ومن منح الإذن)' : 'خطأ من Drive (' + r.status + ')' + (m ? ': ' + m : ''));
    }
    return r.json();
  }
  const folderCache = new Map();
  async function folder(tk, name, parent) {
    const key = parent + '/' + name;
    if (folderCache.has(key)) return folderCache.get(key);
    const q = "mimeType='application/vnd.google-apps.folder' and name='" + qs(name) + "' and '" + parent + "' in parents and trashed=false";
    const r = await gcall(tk, API + 'files?q=' + encodeURIComponent(q) + '&fields=files(id)&pageSize=1&spaces=drive');
    let id = r.files && r.files[0] && r.files[0].id;
    if (!id) id = (await gcall(tk, API + 'files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', parents: [parent] }) })).id;
    folderCache.set(key, id); return id;
  }
  async function targetFolder(tk, S, type) {
    const c = bk(S), names = [safeName(c.root) || 'نسخ كتب الأندية', safeName(tabLabel(type))], df = dateFolder(c.by);
    if (df) names.push(df);
    let parent = 'root', rootId = '';
    for (let i = 0; i < names.length; i++) { parent = await folder(tk, names[i], parent); if (i === 0) rootId = parent; }
    try { localStorage.setItem('gdriveRootId', rootId); } catch (e) { /* لا شيء */ }
    return { id: parent, path: names };
  }
  async function putFile(tk, parent, name, blob, mime) {
    const q = "name='" + qs(name) + "' and '" + parent + "' in parents and trashed=false and mimeType!='application/vnd.google-apps.folder'";
    const ex = (await gcall(tk, API + 'files?q=' + encodeURIComponent(q) + '&fields=files(id)&pageSize=1&spaces=drive')).files;
    if (ex && ex[0]) return gcall(tk, UP + '/' + ex[0].id + '?uploadType=media&fields=id', { method: 'PATCH', headers: { 'Content-Type': mime }, body: blob });
    const B = 'tcb' + Math.random().toString(36).slice(2);
    const body = new Blob(['--' + B + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({ name, parents: [parent], mimeType: mime }) + '\r\n--' + B + '\r\nContent-Type: ' + mime + '\r\n\r\n', blob, '\r\n--' + B + '--']);
    return gcall(tk, UP + '?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + B }, body });
  }

  /** يُستدعى فور نقرة المستخدم (قبل أي عمل طويل) كي لا تُحجب نافذة إذن Google؛ يعيد null إن كان النسخ الاحتياطي معطّلًا أو تعذّر الاتصال */
  async function backupPrepare(S) {
    if (!bk(S).on) return null;
    const id = getId();
    // الخطأ يُعرض بعد انتهاء التنزيل (حتى لا تحجبه رسالة «تم تنزيل الملف»)
    if (!id) return { err: 'النسخ الاحتياطي مفعّل لكن Drive غير مربوط — من الإعدادات (الموقع) اضغط «ربط واختبار الاتصال»' };
    try { return { tk: await getToken(id) }; }
    catch (e) { return { err: 'تعذّر الاتصال بـ Drive، لم تُحفظ نسخة احتياطية: ' + ((e && e.message) || '') }; }
  }
  /** got = الملف الذي نُزّل للتو {blob,name,ext} أو null (الطباعة: تُنشأ نسخة PDF) */
  async function backupSave(S, type, ctx, got) {
    if (!ctx) return;
    if (ctx.err) { g.toast(ctx.err, 8000); return; }
    try {
      const c = bk(S), want = got && got.ext === 'png' ? ['png'] : c.fmt === 'both' ? ['docx', 'pdf'] : c.fmt === 'pdf' ? ['pdf'] : c.fmt === 'docx' ? ['docx'] : [got ? got.ext : 'pdf'];
      g.toast('جارٍ حفظ نسخة في Google Drive…', 4000);
      const files = [];
      for (const ext of want) {
        if (got && got.ext === ext) { files.push({ blob: got.blob, name: got.name, ext }); continue; }
        let f = null;
        const ok = await App.run('جارٍ تجهيز نسخة ' + (ext === 'pdf' ? 'PDF' : 'Word') + ' لـ Drive…', async () => { f = type === 'edit' ? await App.editor.getFile(ext) : await App.getFile(S, type, ext); });
        if (!ok || !f) throw new Error('تعذّر تجهيز ملف ' + (ext === 'pdf' ? 'PDF' : 'Word') + ' للنسخة الاحتياطية');
        files.push({ blob: f.blob, name: f.name, ext });
      }
      const dest = await targetFolder(ctx.tk, S, type);
      for (const f of files) await putFile(ctx.tk, dest.id, f.name, f.blob, MIME[f.ext] || 'application/octet-stream');
      g.toast('حُفظت نسخة في Drive: ' + dest.path.join(' / ') + (files.length === 1 ? ' / ' + files[0].name : ''), 6000);
    } catch (e) {
      folderCache.clear();
      g.toast('تعذّر حفظ النسخة في Drive (التنزيل لم يتأثر): ' + ((e && e.message) || ''), 8000);
    }
  }
  function bkState(msg) { const el = document.getElementById('bkState'); if (el) el.textContent = msg; }
  function bkRefresh() {
    const open = document.getElementById('bkOpen'); let rid = ''; try { rid = localStorage.getItem('gdriveRootId') || ''; } catch (e) { /* لا شيء */ }
    if (open) open.hidden = !rid;
    bkState(getId() ? (token && Date.now() < tokenExp ? 'الحالة: متصل بـ Drive ✓' : 'الحالة: المعرّف محفوظ — اضغط «ربط واختبار الاتصال» للتحقق') : 'الحالة: غير مربوط — اضغط «ربط واختبار الاتصال» لإدخال المعرّف (مرة واحدة)');
  }
  async function bkConnect(getS) {
    const id = getId(); if (!id) { openDlg(); return; }
    bkState('الحالة: جارٍ الاتصال…');
    try {
      const tk = await getToken(id), S = getS();
      const root = await folder(tk, safeName(bk(S).root) || 'نسخ كتب الأندية', 'root');
      try { localStorage.setItem('gdriveRootId', root); } catch (e) { /* لا شيء */ }
      g.toast('تم الاتصال — جُهّز مجلد «' + (safeName(bk(S).root) || 'نسخ كتب الأندية') + '» في Drive', 5000);
    } catch (e) { bkState('الحالة: فشل الاتصال — ' + ((e && e.message) || '')); return; }
    bkRefresh();
  }

  async function editInDocs(S) {
    const id = getId();
    if (!id) { openDlg(); return; }
    if (!(await App.approve('التحرير في Google Docs'))) return;
    const win = window.open('about:blank', '_blank');
    let url = '';
    try {
      const tk = await getToken(id);               // أولًا: الإذن (من نقرة المستخدم)
      url = await App.run('جارٍ فتح الكتاب في Google Docs…', async () => {
        const f = await App.getFile(S, S.activeDoc, 'docx');
        const fid = await uploadAsDoc(f.blob, f.name, tk);
        return 'https://docs.google.com/document/d/' + fid + '/edit';
      });
    } catch (e) {
      g.toast((e && e.message) || 'تعذّر الفتح في Google Docs', 7000);
    } finally {
      if (url) { if (win) win.location.href = url; else window.open(url, '_blank'); }
      else if (win) win.close();
    }
  }

  /* ---- نافذة إعداد معرّف العميل ---- */
  function openDlg() {
    const d = document.getElementById('gdocsDlg'); document.getElementById('gdId').value = getId();
    document.getElementById('gdOrigin').textContent = location.origin === 'null' ? '(افتح الموقع من رابط https وليس من ملف)' : location.origin;
    d.showModal();
  }
  function setupDlg(getS) {
    const d = document.getElementById('gdocsDlg');
    document.getElementById('gdSave').addEventListener('click', () => {
      const v = document.getElementById('gdId').value.trim();
      if (v && !/\.apps\.googleusercontent\.com$/.test(v)) { g.toast('المعرّف يجب أن ينتهي بـ apps.googleusercontent.com'); return; }
      setId(v); d.close(); bkRefresh(); g.toast(v ? 'تم حفظ المعرّف — اضغط أيقونة Google Docs أو «ربط واختبار الاتصال» في الإعدادات' : 'تم حذف المعرّف');
    });
    document.getElementById('gdCancel').addEventListener('click', () => d.close());
    document.getElementById('gdManual').addEventListener('click', async () => {
      d.close();
      const S = getS(); if (!(await App.approve('التحرير في Google Docs'))) return;
      const win = window.open('about:blank', '_blank'); let ok = false;
      try {
        ok = await App.run('جارٍ تجهيز ملف Word…', async () => {
          const f = await App.getFile(S, S.activeDoc, 'docx');
          if (!(await App.saveFile(f.blob, f.name))) throw new Error('أُلغي التنزيل');
          g.toast('نُزّل الملف — في المحرر: ملف ← فتح (Ctrl+O) ← تحميل ← اختر الملف', 9000);
        });
      } finally { if (ok) { if (win) win.location.href = DOCS_NEW; else window.open(DOCS_NEW, '_blank'); } else if (win) win.close(); }
    });
    const b = document.getElementById('btnGdocsSetup'); if (b) b.addEventListener('click', openDlg);
  }

  function init(getS) {
    document.getElementById('btnDrive').addEventListener('click', e => go(getS(), e.currentTarget));
    document.getElementById('btnGdocs').addEventListener('click', () => editInDocs(getS()));
    setupDlg(getS);
    const c = document.getElementById('bkConnect'); if (c) c.addEventListener('click', () => bkConnect(getS));
    const o = document.getElementById('bkOpen'); if (o) o.addEventListener('click', () => { let rid = ''; try { rid = localStorage.getItem('gdriveRootId') || ''; } catch (e) { /* لا شيء */ } window.open(rid ? 'https://drive.google.com/drive/folders/' + rid : DRIVE_URL, '_blank'); });
    bkRefresh();
  }
  g.App = Object.assign(App, { drive: { init, backupPrepare, backupSave } });
})(window);
