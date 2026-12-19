/* تسجيل الدخول وصفحة المشرف الرئيسي.
 * الموقع ثابت بلا خادم، لذلك:
 *  - الحسابات (اسم المستخدم + رقم سري مشفّر PBKDF2) تُحفظ في ملف accounts.json يُنشر مع الموقع،
 *    ويحتفظ المشرف بنسخة عمل في متصفحه (localStorage) يعدّلها من لوحة المشرف ثم يصدّرها.
 *  - هذا حاجز وصول للاستخدام العادي وليس حماية كاملة أمام من يملك خبرة تقنية. */
(function (g) {
  'use strict';
  const App = g.App = g.App || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => { try { if (g.toast) g.toast(m); } catch (e) { /* تجاهل */ } };
  function say(m) {            // رسالة قصيرة: تظهر أيضاً داخل لوحة المشرف لأن النوافذ المنبثقة تغطي الإشعار العام
    toast(m);
    const d = document.getElementById('adminDlg'), f = d && d.open ? $('.adm-flash', d) : null;
    if (f) { f.textContent = m; f.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => { f.hidden = true; }, 3500); }
  }

  const K = { local: 'tceAccLocal', pub: 'tceAccPub', gate: 'tceGate', sess: 'tceSess', fail: 'tceFail', fetched: 'tceAccAt' };
  const ITER = 200000;               // عدد دورات PBKDF2
  const REMEMBER_MS = 30 * 864e5;    // «تذكّرني»: 30 يومًا

  /* ---------- تخزين آمن (احتياط في الذاكرة إن مُنع التخزين) ---------- */
  function store(kind) {
    const mem = {};
    return {
      get(k) { try { const v = g[kind].getItem(k); return v === null ? (k in mem ? mem[k] : null) : v; } catch (e) { return k in mem ? mem[k] : null; } },
      set(k, v) { try { g[kind].setItem(k, v); } catch (e) { mem[k] = v; } },
      del(k) { try { g[kind].removeItem(k); } catch (e) { /* تجاهل */ } delete mem[k]; }
    };
  }
  const ls = store('localStorage'), ss = store('sessionStorage');
  const readJSON = (k, st) => { try { const v = st.get(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };

  /* ---------- التشفير ---------- */
  const enc = new TextEncoder();
  const b64 = u8 => { let s = ''; u8.forEach(b => { s += String.fromCharCode(b); }); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const hasCrypto = () => !!(g.crypto && g.crypto.subtle && g.crypto.getRandomValues);
  const digits = s => s.replace(/[\u0660-\u0669]/g, d => d.charCodeAt(0) - 0x660).replace(/[\u06F0-\u06F9]/g, d => d.charCodeAt(0) - 0x6F0);
  const normPw = s => digits(String(s == null ? '' : s).normalize('NFKC'));
  const normUser = s => normPw(s).trim().toLowerCase();
  async function derive(pw, saltB64, iter) {
    if (!hasCrypto()) throw new Error('nocrypto');
    const key = await g.crypto.subtle.importKey('raw', enc.encode(normPw(pw)), 'PBKDF2', false, ['deriveBits']);
    const bits = await g.crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(saltB64), iterations: iter }, key, 256);
    return b64(new Uint8Array(bits));
  }
  async function makeCred(pw) {
    if (!hasCrypto()) throw new Error('nocrypto');
    const s = b64(g.crypto.getRandomValues(new Uint8Array(16)));
    return { s, i: ITER, h: await derive(pw, s, ITER) };
  }
  function same(a, b) { a = String(a); b = String(b); let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return d === 0; }
  const uid = () => Array.from(g.crypto.getRandomValues(new Uint8Array(6))).map(b => b.toString(16).padStart(2, '0')).join('');
  function genPass(n) {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    let s = ''; g.crypto.getRandomValues(new Uint8Array(n || 10)).forEach(x => { s += A[x % A.length]; }); return s;
  }

  /* ---------- بيانات الحسابات ---------- */
  let PUB = null;                    // المنشور: accounts.json
  let CUR = null;                    // الجلسة الحالية
  let decided = ls.get(K.gate) !== null;
  const emptyAcc = () => ({ v: 1, rev: 0, gate: false, admin: null, users: [] });
  function cleanAcc(a) {
    if (!a || a.v !== 1 || !Array.isArray(a.users)) return null;
    const ok = r => r && typeof r.u === 'string' && r.u && typeof r.s === 'string' && typeof r.h === 'string' && (r.i | 0) > 0;
    const out = { v: 1, rev: a.rev | 0, gate: !!a.gate, admin: ok(a.admin) ? { u: a.admin.u, n: String(a.admin.n || a.admin.u), s: a.admin.s, h: a.admin.h, i: a.admin.i | 0 } : null, users: [] };
    a.users.forEach(x => {
      if (!ok(x) || !x.id) return;
      out.users.push({ id: String(x.id), u: x.u, n: String(x.n || x.u), s: x.s, h: x.h, i: x.i | 0, on: x.on !== false, tabs: Array.isArray(x.tabs) ? x.tabs.map(String) : null, c: x.c | 0 });
    });
    return out;
  }
  const loadLocal = () => cleanAcc(readJSON(K.local, ls));
  function eff() {
    const L = loadLocal(), P = PUB;
    if (L && (!P || L.rev >= P.rev)) return L;
    return P || L || null;
  }
  function commit(fn) {
    const base = eff();
    const A = base ? JSON.parse(JSON.stringify(base)) : emptyAcc();
    fn(A);
    const L = loadLocal();
    A.rev = Math.max(A.rev | 0, L ? L.rev : 0, PUB ? PUB.rev : 0) + 1;
    A.v = 1; A.upd = Date.now();
    ls.set(K.local, JSON.stringify(A));
    refreshSess();
    apply();
    return A;
  }
  async function fetchPub() {
    let ctl = null, timer = null;
    try {
      if (!g.fetch) return;
      if (g.AbortController) { ctl = new AbortController(); timer = setTimeout(() => ctl.abort(), 3500); }
      const r = await fetch('accounts.json?_=' + Date.now(), { cache: 'no-store', signal: ctl ? ctl.signal : undefined });
      if (r.ok) {
        const txt = await r.text();
        const a = cleanAcc(JSON.parse(txt));
        if (a) { PUB = a; ls.set(K.pub, JSON.stringify(a)); }
      } else if (r.status === 404) { PUB = null; ls.del(K.pub); }
    } catch (e) { /* بلا اتصال أو غير متاح: نبقي النسخة المخزّنة */ }
    finally { if (timer) clearTimeout(timer); ls.set(K.fetched, String(Date.now())); }
  }
  PUB = cleanAcc(readJSON(K.pub, ls));

  /* ---------- الجلسة ---------- */
  const readSess = () => readJSON(K.sess, ss) || readJSON(K.sess, ls);
  function clearSess() { ss.del(K.sess); ls.del(K.sess); }
  function startSess(id, u, h, remember) {
    const rec = { id, u, f: String(h).slice(0, 12), ex: remember ? Date.now() + REMEMBER_MS : 0, rm: remember ? 1 : 0 };
    ss.set(K.sess, JSON.stringify(rec));
    if (remember) ls.set(K.sess, JSON.stringify(rec)); else ls.del(K.sess);
  }
  function refreshSess() {              // بعد تعديل المشرف لبياناته: نحدّث بصمة الجلسة
    const s = readSess(), A = eff();
    if (s && s.id === 'admin' && A && A.admin) startSess('admin', A.admin.u, A.admin.h, !!s.rm);
  }
  function resolveSess() {
    const s = readSess(), A = eff();
    if (!s || !A) return null;
    if (s.ex && Date.now() > s.ex) { clearSess(); return null; }
    if (s.id === 'admin') {
      if (A.admin && A.admin.u === s.u && A.admin.h.slice(0, 12) === s.f) return { id: 'admin', role: 'admin', user: A.admin.u, name: A.admin.n || A.admin.u, tabs: null };
      return null;
    }
    const u = A.users.find(x => x.id === s.id);
    if (u && u.on !== false && u.h.slice(0, 12) === s.f) return { id: u.id, role: 'user', user: u.u, name: u.n || u.u, tabs: u.tabs };
    return null;
  }

  /* ---------- تحديد المحاولات الخاطئة ---------- */
  function waitSecs() {
    const f = readJSON(K.fail, ls); if (!f || f.n < 3) return 0;
    const lock = Math.min(300, 5 * Math.pow(2, f.n - 3)) * 1000;
    return Math.max(0, Math.ceil((f.t + lock - Date.now()) / 1000));
  }
  function addFail() {
    const f = readJSON(K.fail, ls) || { n: 0, t: 0 };
    if (Date.now() - f.t > 15 * 60 * 1000) f.n = 0;
    f.n++; f.t = Date.now(); ls.set(K.fail, JSON.stringify(f));
  }

  /* ---------- الدخول والخروج ---------- */
  async function login(userRaw, pw, remember) {
    const A = eff();
    if (!A || !A.admin) throw new Error('none');
    const w = waitSecs(); if (w > 0) { const e = new Error('wait'); e.secs = w; throw e; }
    const un = normUser(userRaw);
    let rec = null, isAdmin = false;
    if (normUser(A.admin.u) === un) { rec = A.admin; isAdmin = true; }
    else rec = A.users.find(x => normUser(x.u) === un) || null;
    const h = await derive(pw, rec ? rec.s : b64(new Uint8Array(16)), rec ? rec.i : ITER);
    if (!rec || !same(h, rec.h)) { addFail(); throw new Error('bad'); }
    if (!isAdmin && rec.on === false) throw new Error('off');
    ls.del(K.fail);
    startSess(isAdmin ? 'admin' : rec.id, rec.u, rec.h, !!remember);
    apply();
  }
  function logout() {
    clearSess(); apply(); say('تم تسجيل الخروج');
  }
  const errMsg = e => ({
    bad: 'اسم المستخدم أو الرقم السري غير صحيح.',
    off: 'هذا الحساب موقوف. تواصل مع مشرف الموقع.',
    none: 'لا توجد حسابات بعد.',
    nocrypto: 'هذا المتصفح لا يدعم التشفير المطلوب. افتح الموقع عبر رابط https.',
    wait: e && e.secs ? 'محاولات خاطئة كثيرة. حاول بعد ' + e.secs + ' ثانية.' : ''
  }[e && e.message] || 'تعذّر إكمال العملية.');

  /* ---------- التبويبات المسموحة ---------- */
  const tabInfo = () => $$('.doc-tab[data-doc]').map(b => ({ id: b.dataset.doc, label: ($('span', b) || b).textContent.trim() }));
  function canDoc(id) { return !(CUR && CUR.tabs) || CUR.tabs.indexOf(id) >= 0; }
  function firstDoc() { const t = tabInfo().find(x => canDoc(x.id)); return t ? t.id : null; }
  function applyTabs() {
    $$('.doc-tab[data-doc]').forEach(b => { b.hidden = !canDoc(b.dataset.doc); });
    const act = $('.doc-tab.active');
    if (act && act.hidden) { const f = $$('.doc-tab[data-doc]').find(b => !b.hidden); if (f) f.click(); }
  }

  /* ---------- تطبيق الحالة على الواجهة ---------- */
  function apply() {
    const A = eff();
    const gateOn = !!(A && A.admin && A.gate);
    if (decided) ls.set(K.gate, gateOn ? '1' : '0');
    CUR = resolveSess();
    const locked = gateOn && !CUR;
    document.documentElement.classList.toggle('auth-lock', locked || !decided);
    if (locked && decided) showGate(); else hideGate();
    applyTabs();
    const b = $('#btnAuth');
    if (b) {
      b.classList.toggle('on', !!CUR); b.classList.toggle('admin', !!(CUR && CUR.role === 'admin'));
      const t = CUR ? CUR.name + (CUR.role === 'admin' ? ' — المشرف الرئيسي' : '') : 'تسجيل الدخول / المشرف';
      b.title = t; b.setAttribute('aria-label', t);
    }
    const adm = document.getElementById('adminDlg');
    if (adm && adm.open && !(CUR && CUR.role === 'admin')) adm.close();
  }

  /* ---------- مكوّنات الواجهة ---------- */
  const EYE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg>';
  const pwField = (name, label, ac, extra) => '<label class="au-f"><span>' + label + '</span><span class="au-pw"><input type="password" name="' + name + '" autocomplete="' + ac + '" ' + (extra || '') + '><button type="button" class="au-eye" data-eye aria-label="إظهار أو إخفاء الرقم السري" title="إظهار / إخفاء">' + EYE + '</button></span></label>';
  const userField = (name, label, val, extra) => '<label class="au-f"><span>' + label + '</span><input type="text" name="' + name + '" value="' + esc(val || '') + '" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" dir="auto" ' + (extra || '') + '></label>';
  const errP = '<p class="au-err" role="alert" hidden></p>';
  const showErr = (f, m) => { const p = $('.au-err', f); if (!p) return; p.textContent = m || ''; p.hidden = !m; };

  const loginHTML = () => '<form class="au-form" data-f="login" novalidate>' + userField('u', 'اسم المستخدم') + pwField('p', 'الرقم السري', 'current-password') +
    '<label class="au-chk"><input type="checkbox" name="r"><span>تذكّرني على هذا الجهاز</span></label>' + errP +
    '<button class="btn primary au-go" type="submit">دخول</button></form>';

  /* شاشة الدخول (عند اشتراط تسجيل الدخول) */
  function showGate() {
    let el = document.getElementById('authGate');
    if (!el) {
      el = document.createElement('div'); el.id = 'authGate'; el.className = 'au-gate'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'auGT');
      const logo = g.DEFAULT_CLUB_LOGO ? '<img class="au-logo" alt="" src="' + g.DEFAULT_CLUB_LOGO + '">' : '';
      el.innerHTML = '<div class="au-card">' + logo + '<h2 id="auGT">أندية المعلمين والعاملين</h2><p class="au-sub">محرر الكتب الرسمية — سجّل الدخول للمتابعة</p>' + loginHTML() +
        '<p class="au-foot">للحصول على حساب تواصل مع مشرف الموقع.</p></div>';
      document.body.appendChild(el);
    }
    if (el.hidden) { el.hidden = false; const i = $('input[name=u]', el); if (i) i.focus(); }
  }
  function hideGate() { const el = document.getElementById('authGate'); if (el && !el.hidden) el.hidden = true; }

  function dlg(id, cls) {
    let d = document.getElementById(id);
    if (!d) { d = document.createElement('dialog'); d.id = id; d.className = 'dlg au-dlg ' + (cls || ''); document.body.appendChild(d); }
    return d;
  }
  function openModal(d) { if (!d.open) { try { d.showModal(); } catch (e) { d.setAttribute('open', ''); } } }

  /* ---------- نافذة الحساب (زر الشريط) ---------- */
  function showAuth(view) {
    const d = dlg('authDlg');
    const A = eff();
    let h = '';
    if (view === 'account' && CUR) {
      const tabs = tabInfo();
      const allow = CUR.tabs ? tabs.filter(t => CUR.tabs.indexOf(t.id) >= 0).map(t => t.label) : null;
      h = '<h3>حسابي</h3><p class="au-me"><b>' + esc(CUR.name) + '</b> <span class="au-id" dir="ltr">@' + esc(CUR.user) + '</span></p>' +
        '<p class="hint">' + (allow ? 'التبويبات المتاحة لك: ' + esc(allow.join('، ')) : 'جميع التبويبات متاحة لك.') + '</p>' +
        '<div class="dlg-btns"><button class="btn danger" type="button" data-a="out">تسجيل الخروج</button><button class="btn" type="button" data-close>إغلاق</button></div>';
    } else if (view === 'setup') {
      h = '<h3>إنشاء حساب المشرف الرئيسي</h3><p class="hint">هذه أول خطوة: أنشئ اسم مستخدم ورقماً سرياً للمشرف. بعدها تضيف المستخدمين من لوحة المشرف.</p>' +
        '<form class="au-form" data-f="setup" novalidate>' + userField('n', 'الاسم الظاهر (اختياري)', '', 'autocomplete="name"').replace('autocomplete="username"', '') +
        userField('u', 'اسم المستخدم (أحرف وأرقام بلا مسافات)', '') + pwField('p', 'الرقم السري (6 خانات فأكثر)', 'new-password') + pwField('p2', 'تأكيد الرقم السري', 'new-password') + errP +
        '<div class="dlg-btns"><button class="btn primary" type="submit">إنشاء الحساب</button><button class="btn" type="button" data-a="import">لديّ ملف حسابات — استيراد</button><button class="btn ghost" type="button" data-close>إلغاء</button></div></form>';
    } else {
      h = '<h3>تسجيل الدخول</h3>' + loginHTML() + (A && A.admin ? '' : '<p class="hint" style="margin-top:10px">لم يُنشأ حساب مشرف بعد. <a href="#" data-a="setup">إنشاء حساب المشرف الرئيسي</a></p>') +
        '<div class="dlg-btns"><button class="btn" type="button" data-close>إغلاق</button></div>';
    }
    d.innerHTML = h; openModal(d);
    const first = $('input:not([type=checkbox])', d); if (first && view !== 'account') first.focus();
  }
  function onBtn() {
    if (CUR && CUR.role === 'admin') return openPanel();
    if (CUR) return showAuth('account');
    const A = eff();
    showAuth(A && A.admin ? 'login' : 'setup');
  }

  /* ---------- لوحة المشرف ---------- */
  function tabsSummary(u, tabs) {
    if (!u.tabs) return 'كل التبويبات';
    const names = tabs.filter(t => u.tabs.indexOf(t.id) >= 0).map(t => t.label);
    return names.length > 4 ? names.slice(0, 4).join('، ') + '… و' + (names.length - 4) + ' أخرى' : (names.join('، ') || 'لا شيء');
  }
  function renderPanel() {
    const d = dlg('adminDlg', 'adm'); const A = eff(); if (!A || !A.admin) return;
    const body = $('.adm-body', d), sc = body ? body.scrollTop : 0;
    const tabs = tabInfo();
    const pub = PUB ? PUB.rev : 0;
    const dirty = A.rev > pub;
    const stat = dirty
      ? '<div class="adm-stat warn"><b>تغييراتك محفوظة على هذا المتصفح فقط</b> (النسخة ' + A.rev + (PUB ? '، المنشورة ' + PUB.rev : '، ولم يُنشر ملف الحسابات بعد') + '). لتعمل الحسابات والصلاحيات على كل الأجهزة: صدّر الملف من قسم «النشر» أدناه وارفعه مع الموقع.</div>'
      : '<div class="adm-stat ok">ملف الحسابات المنشور محدّث (النسخة ' + pub + ') ويعمل على كل الأجهزة.</div>';
    const users = A.users.map(u => '<div class="adm-u' + (u.on === false ? ' off' : '') + '" data-id="' + esc(u.id) + '">' +
      '<div class="adm-u-main"><b>' + esc(u.n) + '</b><span class="au-id" dir="ltr">@' + esc(u.u) + '</span><span class="adm-badge ' + (u.on === false ? 'off' : 'on') + '">' + (u.on === false ? 'موقوف' : 'فعّال') + '</span></div>' +
      '<div class="adm-u-tabs">' + esc(tabsSummary(u, tabs)) + '</div>' +
      '<div class="adm-u-act"><button class="btn sm" type="button" data-a="edit">تعديل</button><button class="btn sm" type="button" data-a="reset">رقم سري جديد</button>' +
      '<button class="btn sm" type="button" data-a="toggle">' + (u.on === false ? 'تفعيل' : 'إيقاف') + '</button><button class="btn sm danger" type="button" data-a="del">حذف</button></div></div>').join('');
    d.innerHTML = '<div class="adm-head"><div><h3>لوحة المشرف الرئيسي</h3><small>المشرف: ' + esc(A.admin.n || A.admin.u) + ' <span dir="ltr">@' + esc(A.admin.u) + '</span></small></div>' +
      '<div class="adm-head-b"><button class="btn sm" type="button" data-a="out">تسجيل الخروج</button><button class="btn sm primary" type="button" data-a="close">إغلاق</button></div></div>' +
      '<div class="adm-flash" role="status" hidden></div><div class="adm-body">' + stat +
      '<section class="adm-sec"><div class="adm-sh"><h4>المستخدمون (' + A.users.length + ')</h4><button class="btn primary sm" type="button" data-a="add">+ إضافة مستخدم</button></div>' +
      (users || '<p class="hint">لا يوجد مستخدمون بعد. اضغط «إضافة مستخدم» لإنشاء اسم مستخدم ورقم سري وتحديد التبويبات المسموحة له.</p>') + '</section>' +
      '<section class="adm-sec"><h4>إعدادات الدخول</h4>' +
      '<label class="switch block"><input type="checkbox" id="admGate"' + (A.gate ? ' checked' : '') + '><i></i><span>اشتراط تسجيل الدخول لفتح الموقع</span></label>' +
      '<p class="hint">عند التفعيل لا يُفتح المحرر إلا بعد إدخال اسم مستخدم ورقم سري صحيحين، وتظهر لكل مستخدم التبويبات التي حدّدتها له فقط. عند الإيقاف يبقى الموقع مفتوحاً للجميع ويكون زر الدخول اختيارياً.</p>' +
      '<button class="btn sm" type="button" data-a="self">تعديل بيانات المشرف (الاسم / اسم المستخدم / الرقم السري)</button></section>' +
      '<section class="adm-sec"><h4>النشر والنسخ الاحتياطي</h4>' +
      '<p class="hint">الموقع ثابت بلا خادم، فتُحفظ الحسابات في ملف <b dir="ltr">accounts.json</b> يُرفع مع الموقع. بعد أي تعديل:</p>' +
      '<ol class="adm-steps"><li>اضغط «تصدير accounts.json».</li><li>ارفع الملف إلى المجلد الرئيسي للموقع (المستودع) بنفس الاسم واستبدل القديم، أو سلّمه لمن يدير الموقع.</li><li>بعد دقائق من النشر تعمل الحسابات على كل الأجهزة.</li></ol>' +
      '<div class="adm-btns"><button class="btn primary sm" type="button" data-a="export">تصدير accounts.json</button><button class="btn sm" type="button" data-a="import">استيراد ملف حسابات</button></div>' +
      '<details class="adm-note"><summary>ملاحظات أمنية مهمة</summary><ul><li>تسجيل الدخول هنا يمنع الاستخدام العادي لكنه ليس حماية كاملة أمام من يملك خبرة تقنية، لأن الموقع لا يملك خادماً.</li><li>الأرقام السرية مخزّنة مشفّرة (PBKDF2 مع ملح)، لكن ملف accounts.json يستطيع أي شخص تنزيله، فاستخدم أرقاماً سرية قوية (10 خانات فأكثر).</li><li>لا يوجد استرجاع لرقم المشرف المنسي: احذف accounts.json من المستودع وامسح بيانات الموقع من المتصفح ثم أنشئ حساب مشرف جديداً.</li><li>الكتب المحفوظة في المتصفح لا تُفصل بين المستخدمين على نفس الجهاز.</li></ul></details></section></div>';
    const nb = $('.adm-body', d); if (nb) nb.scrollTop = sc;
  }
  async function openPanel() {
    const A = eff(); if (!A || !A.admin || !(CUR && CUR.role === 'admin')) return;
    await fetchPub(); renderPanel(); openModal(dlg('adminDlg', 'adm'));
  }

  /* نافذة بيانات الدخول بعد إنشاء/تغيير رقم سري */
  function showCred(user, pw, name) {
    const d = dlg('credDlg');
    const url = /^https?:/.test(location.protocol) ? location.href.split('#')[0].split('?')[0] : '';
    const txt = 'بيانات الدخول إلى محرر الكتب الرسمية\n' + (url ? 'الرابط: ' + url + '\n' : '') + 'اسم المستخدم: ' + user + '\nالرقم السري: ' + pw;
    d.innerHTML = '<h3>بيانات الدخول' + (name ? ' — ' + esc(name) : '') + '</h3><p class="hint"><b>احتفظ بها الآن:</b> الرقم السري مخزّن مشفّراً ولا يمكن عرضه لاحقاً (يمكنك فقط إنشاء رقم جديد).</p>' +
      '<div class="au-cred"><div><span>اسم المستخدم</span><code dir="ltr">' + esc(user) + '</code></div><div><span>الرقم السري</span><code dir="ltr">' + esc(pw) + '</code></div></div>' +
      '<textarea class="au-copy" readonly rows="4" aria-hidden="true" tabindex="-1">' + esc(txt) + '</textarea>' +
      '<div class="dlg-btns"><button class="btn primary" type="button" data-copy>نسخ البيانات للمشاركة</button><button class="btn" type="button" data-close>تم</button></div>';
    d._txt = txt; openModal(d);
  }
  async function copyText(t) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); return true; } } catch (e) { /* احتياط */ }
    try { const ta = $('#credDlg .au-copy'); ta.select(); return document.execCommand('copy'); } catch (e) { return false; }
  }

  /* نافذة إضافة/تعديل مستخدم */
  function showUser(id) {
    const A = eff(); const u = id ? A.users.find(x => x.id === id) : null;
    const d = dlg('userDlg'); const tabs = tabInfo();
    const chk = t => !u || !u.tabs || u.tabs.indexOf(t.id) >= 0;
    d.innerHTML = '<h3>' + (u ? 'تعديل مستخدم' : 'إضافة مستخدم') + '</h3><form class="au-form" data-f="user" data-id="' + esc(id || '') + '" novalidate>' +
      '<div class="row2"><label class="au-f"><span>الاسم الكامل</span><input type="text" name="n" value="' + esc(u ? u.n : '') + '" autocomplete="off"></label>' +
      userField('u', 'اسم المستخدم', u ? u.u : '').replace('autocomplete="username"', 'autocomplete="off"') + '</div>' +
      '<div class="au-pwrow">' + pwField('p', u ? 'رقم سري جديد <small>(اتركه فارغاً للإبقاء على الحالي)</small>' : 'الرقم السري (6 خانات فأكثر)', 'new-password') + '<button class="btn sm" type="button" data-a="gen">توليد رقم عشوائي</button></div>' +
      '<label class="switch block"><input type="checkbox" name="on"' + (!u || u.on !== false ? ' checked' : '') + '><i></i><span>الحساب فعّال</span></label>' +
      '<div class="au-tabs-h"><b>التبويبات المسموحة</b><span><button class="btn sm ghost" type="button" data-a="all">تحديد الكل</button><button class="btn sm ghost" type="button" data-a="none">إلغاء الكل</button></span></div>' +
      '<div class="au-tabs">' + tabs.map(t => '<label class="au-chk"><input type="checkbox" name="t" value="' + esc(t.id) + '"' + (chk(t) ? ' checked' : '') + '><span>' + esc(t.label) + '</span></label>').join('') + '</div>' + errP +
      '<div class="dlg-btns"><button class="btn primary" type="submit">حفظ</button><button class="btn" type="button" data-close>إلغاء</button></div></form>';
    openModal(d); const f = $('input[name=n]', d); if (f) f.focus();
  }
  function showSelf() {
    const A = eff(), d = dlg('selfDlg');
    d.innerHTML = '<h3>تعديل بيانات المشرف</h3><form class="au-form" data-f="self" novalidate><div class="row2"><label class="au-f"><span>الاسم الظاهر</span><input type="text" name="n" value="' + esc(A.admin.n || '') + '" autocomplete="off"></label>' +
      userField('u', 'اسم المستخدم', A.admin.u).replace('autocomplete="username"', 'autocomplete="off"') + '</div>' +
      pwField('cur', 'الرقم السري الحالي (مطلوب للتأكيد)', 'current-password') +
      pwField('np', 'رقم سري جديد <small>(اختياري، 6 خانات فأكثر)</small>', 'new-password') + pwField('np2', 'تأكيد الرقم السري الجديد', 'new-password') + errP +
      '<div class="dlg-btns"><button class="btn primary" type="submit">حفظ</button><button class="btn" type="button" data-close>إلغاء</button></div></form>';
    openModal(d);
  }

  /* ---------- معالجات النماذج ---------- */
  const USER_RE = /^\S{3,32}$/;
  async function guarded(f, fn) {
    const btn = $('button[type=submit]', f), t = btn ? btn.textContent : '';
    showErr(f, ''); if (btn) { btn.disabled = true; btn.textContent = 'جارٍ المعالجة…'; }
    try { await fn(); } catch (e) { showErr(f, e && e.user ? e.message : errMsg(e)); }
    finally { if (btn) { btn.disabled = false; btn.textContent = t; } }
  }
  const bad = m => { const e = new Error(m); e.user = true; return e; };

  function onLogin(f) {
    return guarded(f, async () => {
      const fromGate = !!f.closest('#authGate');
      await login(f.elements.u.value, f.elements.p.value, f.elements.r.checked);
      f.elements.p.value = '';
      const d = document.getElementById('authDlg'); if (d && d.open) d.close();
      say('أهلاً ' + (CUR ? CUR.name : ''));
      if (!fromGate && CUR && CUR.role === 'admin') openPanel();
    });
  }
  function onSetup(f) {
    return guarded(f, async () => {
      const n = f.elements.n.value.trim(), u = normUser(f.elements.u.value), p = f.elements.p.value;
      if (!USER_RE.test(u)) throw bad('اسم المستخدم من 3 إلى 32 حرفاً بلا مسافات.');
      if (p.length < 6) throw bad('الرقم السري 6 خانات على الأقل.');
      if (p !== f.elements.p2.value) throw bad('تأكيد الرقم السري غير مطابق.');
      const cred = await makeCred(p);
      commit(A => { A.admin = Object.assign({ u, n: n || u }, cred); });
      startSess('admin', u, cred.h, false); apply();
      const d = document.getElementById('authDlg'); if (d && d.open) d.close();
      say('تم إنشاء حساب المشرف'); openPanel();
    });
  }
  function onUser(f) {
    return guarded(f, async () => {
      const id = f.dataset.id || null, A0 = eff();
      const n = f.elements.n.value.trim(), u = normUser(f.elements.u.value), p = f.elements.p.value, on = f.elements.on.checked;
      const all = $$('input[name=t]', f), picked = all.filter(c => c.checked).map(c => c.value);
      if (!n) throw bad('اكتب اسم المستخدم الكامل.');
      if (!USER_RE.test(u)) throw bad('اسم المستخدم من 3 إلى 32 حرفاً بلا مسافات.');
      if (normUser(A0.admin.u) === u || A0.users.some(x => x.id !== id && normUser(x.u) === u)) throw bad('اسم المستخدم مستخدم مسبقاً، اختر اسماً آخر.');
      if (!id && p.length < 6) throw bad('الرقم السري 6 خانات على الأقل.');
      if (id && p && p.length < 6) throw bad('الرقم السري الجديد 6 خانات على الأقل.');
      if (!picked.length) throw bad('اختر تبويباً واحداً على الأقل.');
      const tabs = picked.length === all.length ? null : picked;
      const cred = p ? await makeCred(p) : null;
      commit(A => {
        if (id) { const x = A.users.find(z => z.id === id); if (x) { Object.assign(x, { n, u, on, tabs }); if (cred) Object.assign(x, cred); } }
        else A.users.push(Object.assign({ id: uid(), n, u, on, tabs, c: Date.now() }, cred));
      });
      $('#userDlg').close(); renderPanel(); say(id ? 'تم حفظ التعديلات' : 'تمت إضافة المستخدم');
      if (p) showCred(u, p, n);
    });
  }
  function onSelf(f) {
    return guarded(f, async () => {
      const A0 = eff(), n = f.elements.n.value.trim(), u = normUser(f.elements.u.value), np = f.elements.np.value;
      if (!same(await derive(f.elements.cur.value, A0.admin.s, A0.admin.i), A0.admin.h)) throw bad('الرقم السري الحالي غير صحيح.');
      if (!USER_RE.test(u)) throw bad('اسم المستخدم من 3 إلى 32 حرفاً بلا مسافات.');
      if (A0.users.some(x => normUser(x.u) === u)) throw bad('اسم المستخدم مستخدم لدى أحد المستخدمين.');
      if (np && np.length < 6) throw bad('الرقم السري الجديد 6 خانات على الأقل.');
      if (np && np !== f.elements.np2.value) throw bad('تأكيد الرقم السري الجديد غير مطابق.');
      const cred = np ? await makeCred(np) : null;
      commit(A => { A.admin.u = u; A.admin.n = n || u; if (cred) Object.assign(A.admin, cred); });
      $('#selfDlg').close(); renderPanel(); say('تم حفظ بيانات المشرف');
    });
  }

  /* ---------- تصدير واستيراد ---------- */
  async function doExport() {
    const A = eff(); if (!A) return;
    const out = JSON.stringify(A, null, 2);
    const blob = new Blob([out], { type: 'application/json' });
    if (App.saveFile) { if (await App.saveFile(blob, 'accounts.json')) say('تم تصدير accounts.json — ارفعه مع الموقع'); }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'accounts.json'; document.body.appendChild(a); a.click(); a.remove(); }
  }
  function doImport() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.addEventListener('change', async () => {
      const file = inp.files && inp.files[0]; if (!file) return;
      let j = null; try { j = cleanAcc(JSON.parse(await file.text())); } catch (e) { j = null; }
      if (!j || !j.admin) { alert('الملف غير صالح: ليس ملف حسابات من هذا الموقع.'); return; }
      if (!confirm('سيُستبدل كل ما في هذا المتصفح من حسابات بمحتوى الملف (' + j.users.length + ' مستخدم). قد تحتاج لتسجيل الدخول من جديد. متابعة؟')) return;
      const L = loadLocal();
      j.rev = Math.max(j.rev, L ? L.rev : 0, PUB ? PUB.rev : 0) + 1;
      ls.set(K.local, JSON.stringify(j));
      const d = document.getElementById('authDlg'); if (d && d.open) d.close();
      apply(); if (CUR && CUR.role === 'admin') renderPanel(); say('تم استيراد الحسابات');
    });
    inp.click();
  }

  /* ---------- الأحداث (تفويض) ---------- */
  function bind() {
    document.addEventListener('submit', e => {
      const f = e.target.closest && e.target.closest('form.au-form'); if (!f) return;
      e.preventDefault();
      ({ login: onLogin, setup: onSetup, user: onUser, self: onSelf })[f.dataset.f](f);
    });
    document.addEventListener('click', e => {
      const eye = e.target.closest('[data-eye]');
      if (eye) { const i = $('input', eye.parentNode); i.type = i.type === 'password' ? 'text' : 'password'; return; }
      const dl = e.target.closest('dialog.au-dlg');
      if (dl && e.target.closest('[data-close]')) { dl.close(); return; }
      if (dl && e.target.closest('[data-copy]')) { copyText(dl._txt || '').then(ok => say(ok ? 'تم النسخ' : 'تعذّر النسخ، انسخ يدوياً')); return; }
      const b = e.target.closest('[data-a]'); if (!b || !(dl || b.id === 'btnAuth')) return;
      const a = b.dataset.a, row = b.closest('[data-id]'), id = row ? row.dataset.id : null;
      if (a === 'setup') { e.preventDefault(); showAuth('setup'); }
      else if (a === 'out') { if (dl) dl.close(); logout(); }
      else if (a === 'close') $('#adminDlg').close();
      else if (a === 'add') showUser(null);
      else if (a === 'edit') showUser(id);
      else if (a === 'self') showSelf();
      else if (a === 'export') doExport();
      else if (a === 'import') doImport();
      else if (a === 'gen') { const f = b.closest('form'), i = $('input[name=p]', f); i.value = genPass(10); i.type = 'text'; }
      else if (a === 'all' || a === 'none') $$('input[name=t]', b.closest('form')).forEach(c => { c.checked = a === 'all'; });
      else if (a === 'toggle') { commit(A => { const x = A.users.find(z => z.id === id); if (x) x.on = x.on === false; }); renderPanel(); }
      else if (a === 'del') {
        const A = eff(), u = A.users.find(z => z.id === id);
        if (u && confirm('حذف المستخدم «' + u.n + '» نهائياً؟')) { commit(A2 => { A2.users = A2.users.filter(z => z.id !== id); }); renderPanel(); say('تم الحذف'); }
      } else if (a === 'reset') {
        const A = eff(), u = A.users.find(z => z.id === id);
        if (u && confirm('إنشاء رقم سري جديد للمستخدم «' + u.n + '»؟ سيتوقف رقمه الحالي عن العمل.')) {
          const p = genPass(10);
          makeCred(p).then(cred => { commit(A2 => { const x = A2.users.find(z => z.id === id); if (x) Object.assign(x, cred); }); renderPanel(); showCred(u.u, p, u.n); }).catch(er => say(errMsg(er)));
        }
      }
    });
    document.addEventListener('change', e => {
      if (e.target.id !== 'admGate') return;
      const on = e.target.checked;
      if (on && !confirm('سيُطلب تسجيل الدخول من كل من يفتح الموقع (على الأجهزة التي تصلها نسخة الحسابات المحدّثة). متابعة؟')) { e.target.checked = false; return; }
      commit(A => { A.gate = on; }); renderPanel();
    });
    const btn = $('#btnAuth'); if (btn) btn.addEventListener('click', onBtn);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      const at = +ls.get(K.fetched) || 0;
      if (Date.now() - at > 10 * 60 * 1000) fetchPub().then(apply);
    });
  }

  /* ---------- الإقلاع ---------- */
  function boot() {
    bind();
    apply();
    fetchPub().then(() => { decided = true; apply(); g.__authReady = true; });
  }
  App.auth = { canDoc, firstDoc, user: () => CUR, isAdmin: () => !!(CUR && CUR.role === 'admin'), open: onBtn, logout, boot };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(window);
