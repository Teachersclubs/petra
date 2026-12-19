/* تطبيق المشرف (مستقل، للهاتف): إدارة المستخدمين ومتابعة الدخول لحظيًا.
 * يعتمد على Firebase (Firestore + Authentication) عبر js/cloud.js — انظر قواعد الأمان في شاشة الإعداد. */
(function (g) {
  'use strict';
  const C = g.TCECloud, doc = document;
  const $ = (s, r) => (r || doc).querySelector(s);
  const $$ = (s, r) => Array.from((r || doc).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- تخزين ---------- */
  const mem = {};
  const LS = {
    get(k) { try { const v = localStorage.getItem(k); return v === null && k in mem ? mem[k] : v; } catch (e) { return k in mem ? mem[k] : null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { mem[k] = v; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* تجاهل */ } delete mem[k]; }
  };
  const jget = (k, d) => { try { const v = LS.get(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const KEY = { cfg: 'tceAdminCfg', email: 'tceAdminEmail', tok: 'tceAdminTok', seen: 'tceAdminSeen', pref: 'tceAdminPrefs', site: 'tceAdminSite' };

  /* ---------- حالة التطبيق ---------- */
  const S = { stage: 'boot', tab: 'users', users: [], sess: new Map(), cursor: '', bootMs: 0, gate: true, q: '', filter: 'all', unseen: 0, lastSeen: 0, seenAtOpen: 0, tok: null, live: false, prefs: Object.assign({ sound: true, vibrate: true, notify: false }, jget(KEY.pref, {})), installEv: null };
  let cfg = null;
  function loadCfg() {
    const j = jget(KEY.cfg, null), site = g.TCE_CLOUD;
    cfg = j && j.projectId && j.apiKey ? j : (site && site.projectId && site.apiKey ? { projectId: site.projectId, apiKey: site.apiKey } : null);
    C.setConfig(cfg);
  }

  /* ---------- أدوات ---------- */
  const plural = (n, f) => n + ' ' + (n === 1 ? f[0] : n === 2 ? f[1] : n <= 10 ? f[2] : f[3]);
  function ago(ms) {
    if (!ms) return '—';
    const s = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (s < 60) return 'الآن';
    const m = Math.floor(s / 60); if (m < 60) return 'منذ ' + (m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتين' : plural(m, ['', '', 'دقائق', 'دقيقة']));
    const h = Math.floor(m / 60); if (h < 24) return 'منذ ' + (h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : plural(h, ['', '', 'ساعات', 'ساعة']));
    const d = Math.floor(h / 24); if (d < 30) return 'منذ ' + (d === 1 ? 'يوم' : d === 2 ? 'يومين' : plural(d, ['', '', 'أيام', 'يومًا']));
    return fmt(ms);
  }
  const fmt = ms => ms ? new Date(ms).toLocaleString('ar-u-nu-latn', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—';
  const normTs = s => { s = String(s || ''); const m = s.match(/^(.*?)(?:\.(\d+))?Z$/); return m ? m[1] + '.' + (m[2] || '').padEnd(9, '0') + 'Z' : s; };
  const normSite = v => { v = String(v || '').trim(); if (!v) return ''; if (!/^https?:\/\//i.test(v)) v = 'https://' + v; return v.replace(/index\.html$/, '').replace(/\/?$/, '/'); };
  const siteUrl = () => {
    const saved = LS.get(KEY.site); if (saved) return saved;
    if (g.TCE_ADMIN_STANDALONE) return g.TCE_ADMIN_SITE || '';
    try { return /^https?:$/.test(g.location.protocol) ? new URL('../', g.location.href).href.replace(/index\.html$/, '') : ''; } catch (e) { return ''; }
  };
  const initial = n => (String(n || '?').trim()[0] || '?');
  let toastT = 0;
  function toast(m) { const t = $('#toast'); t.innerHTML = '<span>' + esc(m) + '</span>'; clearTimeout(toastT); toastT = setTimeout(() => { t.innerHTML = ''; }, 2600); }
  async function copy(t) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); toast('تم النسخ'); return true; } } catch (e) { /* احتياط */ }
    const ta = doc.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0'; doc.body.appendChild(ta); ta.select();
    let ok = false; try { ok = doc.execCommand('copy'); } catch (e) { /* تجاهل */ } ta.remove(); toast(ok ? 'تم النسخ' : 'تعذّر النسخ'); return ok;
  }
  const ICON = {
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.3"/><path d="M2.8 20c0-3.4 2.8-5.6 6.2-5.6s6.2 2.2 6.2 5.6"/><path d="M16.2 4.9a3.2 3.2 0 0 1 0 6.2M18 14.7c2 .7 3.2 2.5 3.2 5.3"/></svg>',
    act: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l2.5-7 5 14 2.5-7h4"/></svg>',
    set: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 14.5a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h0a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5h0a1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v0a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/></svg>',
    plus: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    dots: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>',
    dice: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><circle cx="8.5" cy="8.5" r="1" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/></svg>',
    eye: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg>'
  };

  /* ---------- نص قواعد الأمان ---------- */
  function rulesText(email) {
    return "rules_version = '2';\nservice cloud.firestore {\n  match /databases/{database}/documents {\n\n" +
      "    function isAdmin() {\n      return request.auth != null && request.auth.token.email == '" + (email || 'ضع-بريد-المشرف-هنا') + "';\n    }\n\n" +
      "    // حسابات المستخدمين: رقم المستند = مفتاح مشتق من (اسم الدخول + كلمة السر)\n    match /cred/{k} {\n      allow get: if true;\n      allow list, create, update, delete: if isAdmin();\n    }\n\n" +
      "    // إعداد عام: هل الدخول مطلوب؟\n    match /config/{d} {\n      allow get: if true;\n      allow list, create, update, delete: if isAdmin();\n    }\n\n" +
      "    // سجل الدخول\n    match /sessions/{sid} {\n      allow create: if request.resource.data.keys().hasOnly(['k','u','n','at','last','out','dev'])\n" +
      "        && request.resource.data.k is string\n        && exists(/databases/$(database)/documents/cred/$(request.resource.data.k))\n" +
      "        && get(/databases/$(database)/documents/cred/$(request.resource.data.k)).data.u == request.resource.data.u\n" +
      "        && get(/databases/$(database)/documents/cred/$(request.resource.data.k)).data.off != true\n" +
      "        && request.resource.data.at == request.time\n        && request.resource.data.last == request.time\n        && request.resource.data.out == 0\n" +
      "        && request.resource.data.n is string && request.resource.data.n.size() <= 80\n        && request.resource.data.dev is string && request.resource.data.dev.size() <= 60;\n" +
      "      allow update: if request.resource.data.diff(resource.data).affectedKeys().hasOnly(['last','out'])\n" +
      "        && (request.resource.data.last == resource.data.last || request.resource.data.last == request.time)\n" +
      "        && (request.resource.data.out == resource.data.out || request.resource.data.out == request.time);\n" +
      "      allow get, list, delete: if isAdmin();\n    }\n  }\n}\n";
  }

  /* ---------- دخول المشرف وإدارة الرمز ---------- */
  function persistTok() { if (S.tok && S.tok.remember) LS.set(KEY.tok, JSON.stringify({ refreshToken: S.tok.refreshToken })); }
  async function token() {
    if (!S.tok) throw new C.Error('noauth');
    if (S.tok.exp - Date.now() < 120000) {
      try { const r = await C.adminRefresh(S.tok.refreshToken); S.tok = Object.assign(S.tok, r); persistTok(); }
      catch (e) { if (e.code === 'net' && S.tok.exp > Date.now()) return S.tok.idToken; signOut(); throw e; }
    }
    return S.tok.idToken;
  }
  async function api(fn) {
    try { return await fn(await token()); }
    catch (e) { if (e.status === 401 && S.tok) { S.tok.exp = 0; return await fn(await token()); } throw e; }
  }
  function signOut() { S.tok = null; LS.del(KEY.tok); stopPoll(); S.stage = 'login'; render(); }
  const authMsg = e => ({
    INVALID_LOGIN_CREDENTIALS: 'البريد أو كلمة السر غير صحيحة.', INVALID_PASSWORD: 'البريد أو كلمة السر غير صحيحة.', EMAIL_NOT_FOUND: 'البريد أو كلمة السر غير صحيحة.',
    INVALID_EMAIL: 'صيغة البريد غير صحيحة.', USER_DISABLED: 'هذا الحساب معطّل في Firebase.', OPERATION_NOT_ALLOWED: 'فعّل طريقة Email/Password من Authentication ← Sign-in method.',
    TOO_MANY_ATTEMPTS_TRY_LATER: 'محاولات كثيرة. انتظر قليلًا ثم أعد المحاولة.', net: 'تعذّر الاتصال بالإنترنت.', nocfg: 'إعدادات المشروع غير مكتملة.'
  }[e && e.code] || (e && /API key/i.test(e.message || '') ? 'مفتاح API غير صحيح. راجع إعدادات المشروع.' : 'تعذّر تسجيل الدخول (' + ((e && (e.code || e.status)) || '؟') + ').'));
  const dataMsg = e => e && e.status === 403 ? 'مرفوض (403): قواعد الأمان غير منشورة أو بريد المشرف فيها لا يطابق حسابك. افتح «الإعدادات ← اختبار الاتصال».'
    : e && e.code === 'net' ? 'تعذّر الاتصال بالإنترنت.' : 'تعذّر تنفيذ العملية (' + ((e && (e.code || e.status)) || '؟') + ').';

  /* ---------- تحميل البيانات ---------- */
  const lastMs = r => r.last || r.at || 0;
  async function loadAll() {
    const [users, rows, gateDoc] = await Promise.all([
      api(t => C.listDocs('cred', t)), api(t => C.query('sessions', { orderBy: ['at', 'desc'], limit: 150 }, t)), C.getDoc('config', 'site').catch(() => null)]);
    S.users = users.sort((a, b) => (b.c || 0) - (a.c || 0));
    S.sess = new Map(rows.map(r => [r.id, r]));
    S.cursor = rows.reduce((m, r) => { const v = normTs(r._ts.last); return v > m ? v : m; }, '');
    S.bootMs = rows.reduce((m, r) => Math.max(m, r.at || 0), 0);
    S.gate = !(gateDoc && gateDoc.gate === false);
    if (!S.lastSeen) { S.lastSeen = Date.now(); LS.set(KEY.seen, String(S.lastSeen)); }
    S.unseen = rows.filter(r => (r.at || 0) > S.lastSeen).length;
  }
  let pollT = 0, polling = false;
  async function poll() {
    if (polling || !S.tok || S.stage !== 'main') return; polling = true;
    try {
      const rows = await api(t => C.query('sessions', { where: ['last', '>', { ts: S.cursor || '1970-01-01T00:00:00.000000000Z' }], orderBy: ['last', 'asc'], limit: 100 }, t));
      let changed = false;
      rows.forEach(r => {
        const isNew = !S.sess.has(r.id); S.sess.set(r.id, r); changed = true;
        const c = normTs(r._ts.last); if (c > S.cursor) S.cursor = c;
        if (isNew && (r.at || 0) > S.bootMs) onLogin(r);
      });
      setLive(true); if (changed) renderLive();
    } catch (e) { setLive(false); }
    finally { polling = false; }
  }
  function schedule() { clearTimeout(pollT); pollT = setTimeout(async () => { await poll(); schedule(); }, doc.hidden ? 30000 : 7000); }
  function startPoll() { stopPoll(); schedule(); }
  function stopPoll() { clearTimeout(pollT); pollT = 0; }
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden && S.stage === 'main') { poll(); schedule(); } });
  function setLive(v) { S.live = v; const d = $('#syncDot'); if (d) { d.classList.toggle('on', v); d.classList.toggle('off', !v); d.title = v ? 'متصل' : 'لا يوجد اتصال'; } }

  /* ---------- إشعار دخول مستخدم ---------- */
  function onLogin(r) {
    if (S.tab !== 'act') S.unseen++;
    const name = r.n || r.u;
    const bn = $('#banner'); bn.innerHTML = '<div class="bn" role="alert"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8M13.7 20a2 2 0 0 1-3.4 0"/></svg><div><b>' + esc(name) + ' دخل الموقع</b><small>@' + esc(r.u) + ' · ' + esc(r.dev || '') + '</small></div></div>';
    clearTimeout(onLogin.t); onLogin.t = setTimeout(() => { bn.innerHTML = ''; }, 6500);
    if (S.prefs.sound) beep();
    if (S.prefs.vibrate && navigator.vibrate) navigator.vibrate([120, 60, 120]);
    if (S.prefs.notify && g.Notification && Notification.permission === 'granted') {
      const o = { body: '@' + r.u + (r.dev ? ' · ' + r.dev : ''), icon: 'icon-192.png', tag: 'login-' + r.id, lang: 'ar', dir: 'rtl' };
      if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then(reg => reg.showNotification(name + ' دخل الموقع', o)).catch(() => { try { new Notification(name + ' دخل الموقع', o); } catch (e) { /* تجاهل */ } });
      else try { new Notification(name + ' دخل الموقع', o); } catch (e) { /* تجاهل */ }
    }
    renderNav();
  }
  function beep() {
    try {
      const A = g.AudioContext || g.webkitAudioContext; const a = new A(), o = a.createOscillator(), v = a.createGain();
      o.type = 'sine'; o.frequency.value = 880; v.gain.value = .12; o.connect(v); v.connect(a.destination); o.start();
      setTimeout(() => { o.frequency.value = 1175; }, 130); setTimeout(() => { o.stop(); a.close(); }, 300);
    } catch (e) { /* تجاهل */ }
  }

  /* ---------- مشتقات ---------- */
  const isLive = r => !!r && r.out === 0 && Date.now() - lastMs(r) < 5 * 60 * 1000;
  function userStats(u) {
    let at = 0, live = false;
    S.sess.forEach(r => { if (r.u === u.u) { if ((r.at || 0) > at) at = r.at; if (isLive(r)) live = true; } });
    return { at, live };
  }

  /* ---------- الرسم ---------- */
  const app = () => $('#app');
  function render() {
    const a = app();
    if (S.stage === 'boot') { a.innerHTML = '<div class="spin"></div>'; return; }
    if (S.stage === 'setup') return renderSetup();
    if (S.stage === 'login') return renderLogin();
    renderMain();
  }

  /* --- الإعداد --- */
  function renderSetup(prefill) {
    const p = prefill || { projectId: (cfg && cfg.projectId) || '', apiKey: (cfg && cfg.apiKey) || '', email: LS.get(KEY.email) || '' };
    app().innerHTML = '<div class="auth"><div class="hero"><img src="icon-192.png" alt=""><h1>إعداد الاتصال بقاعدة البيانات</h1><p>خطوة واحدة تُجرى مرة واحدة فقط</p></div>' +
      '<div class="card"><h2>الخطوات (على موقع Firebase المجاني)</h2><ol class="steps">' +
      '<li>افتح <a href="https://console.firebase.google.com" target="_blank" rel="noopener">console.firebase.google.com</a> بحساب Google وأنشئ <b>مشروعًا جديدًا</b> (عطّل Analytics).</li>' +
      '<li><b>Build ← Firestore Database ← Create database</b> ← اختر أي منطقة ← ابدأ بوضع <b>Production</b>.</li>' +
      '<li><b>Authentication ← Get started ← Sign-in method</b> ← فعّل <b>Email/Password</b>. ثم تبويب <b>Users ← Add user</b>: ضع بريدك وكلمة سر قوية (هذا حساب المشرف).</li>' +
      '<li>ارجع إلى Firestore ← تبويب <b>Rules</b> ← امسح ما فيه والصق القواعد أدناه ← <b>Publish</b>.</li>' +
      '<li><b>⚙ Project settings ← General ← Your apps ← أيقونة ‎&lt;/&gt;‎ (Web)</b> ← سجّل التطبيق، ثم انسخ <b>apiKey</b> و<b>projectId</b> (أو الصق كل firebaseConfig).</li></ol></div>' +
      '<div class="card"><h2>بيانات المشروع</h2>' +
      '<label class="field"><span>الصق كود firebaseConfig هنا (اختياري)</span><textarea id="fcfg" class="ltr" placeholder="const firebaseConfig = { apiKey: &quot;…&quot;, projectId: &quot;…&quot; }"></textarea></label>' +
      '<label class="field"><span>Project ID</span><input id="pid" class="ltr" autocapitalize="off" spellcheck="false" value="' + esc(p.projectId) + '"></label>' +
      '<label class="field"><span>API Key</span><input id="akey" class="ltr" autocapitalize="off" spellcheck="false" value="' + esc(p.apiKey) + '"></label>' +
      '<label class="field"><span>بريد المشرف (الذي أضفته في Authentication)</span><input id="aemail" type="email" class="ltr" autocapitalize="off" spellcheck="false" value="' + esc(p.email) + '"></label>' +
      '<label class="field"><span>رابط الموقع (اختياري — يُرسل مع بيانات الدخول)</span><input id="asite" class="ltr" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://…" value="' + esc(siteUrl()) + '"></label>' +
      '<div id="serr"></div></div>' +
      '<div class="card"><h2>قواعد الأمان</h2><p class="hint">تُحدَّث تلقائيًا ببريد المشرف الذي كتبته. انسخها والصقها في Rules ثم Publish.</p><pre class="code" id="rules"></pre><button class="btn block" data-a="copyrules">نسخ القواعد</button></div>' +
      '<button class="btn primary block" data-a="savecfg">حفظ ومتابعة</button></div>';
    updRules();
  }
  function updRules() { const r = $('#rules'); if (r) r.textContent = rulesText(($('#aemail') || {}).value && $('#aemail').value.trim()); }
  function parseFirebaseCfg(t) {
    const a = /apiKey\s*["']?\s*[:=]\s*["']([^"']+)["']/.exec(t), p = /projectId\s*["']?\s*[:=]\s*["']([^"']+)["']/.exec(t);
    return { apiKey: a && a[1], projectId: p && p[1] };
  }

  /* --- الدخول --- */
  function renderLogin(msg) {
    app().innerHTML = '<div class="auth"><div class="hero"><img src="icon-192.png" alt=""><h1>مشرف الأندية</h1><p>إدارة مستخدمي موقع أندية المعلمين والعاملين</p></div>' +
      '<form class="card" id="lf" novalidate><label class="field"><span>بريد المشرف</span><input name="e" type="email" class="ltr" autocomplete="username" autocapitalize="off" spellcheck="false" value="' + esc(LS.get(KEY.email) || '') + '"></label>' +
      '<label class="field"><span>كلمة السر</span><div class="inp-row"><input name="p" type="password" class="ltr" autocomplete="current-password"><button type="button" class="btn" data-a="eye" aria-label="إظهار">' + ICON.eye + '</button></div></label>' +
      '<label class="chk"><input type="checkbox" name="r" checked>أبقني مسجّلًا على هذا الهاتف</label>' + (msg ? '<div class="err">' + esc(msg) + '</div>' : '') +
      '<button class="btn primary block" type="submit" style="margin-top:8px">دخول</button></form>' +
      '<p class="hint" style="text-align:center"><a href="#" data-a="cfg">تغيير إعدادات المشروع</a></p></div>';
  }

  /* --- الرئيسية --- */
  function renderMain() {
    app().innerHTML = '<header class="top"><h1>مشرف الأندية<small>' + esc((cfg && cfg.projectId) || '') + '</small></h1><span class="dot" id="syncDot"></span></header>' +
      '<div class="view" id="view"></div><nav class="nav" id="nav"></nav>';
    setLive(S.live); renderNav(); renderView();
  }
  function renderNav() {
    const n = $('#nav'); if (!n) return;
    const b = (id, label, ic, badge) => '<button data-a="tab" data-t="' + id + '" class="' + (S.tab === id ? 'on' : '') + '">' + ICON[ic] + label + (badge ? '<span class="badge-n">' + badge + '</span>' : '') + '</button>';
    n.innerHTML = b('users', 'المستخدمون', 'users') + b('act', 'النشاط', 'act', S.unseen > 0 && S.tab !== 'act' ? (S.unseen > 99 ? '99+' : S.unseen) : 0) + b('set', 'الإعدادات', 'set');
  }
  function renderView() {
    const v = $('#view'); if (!v) return;
    if (S.tab === 'users') v.innerHTML = usersHTML() + '<button class="fab" data-a="add">' + ICON.plus + 'مستخدم جديد</button>';
    else if (S.tab === 'act') { v.innerHTML = actHTML(); }
    else v.innerHTML = settingsHTML();
    if (S.tab === 'users') renderList();
    if (S.tab === 'act') renderEvents();
  }
  function renderLive() { if (S.tab === 'users') { renderStats(); renderList(); } else if (S.tab === 'act') renderEvents(); renderNav(); }

  /* المستخدمون */
  function usersHTML() { return '<div class="stats" id="stats"></div><input class="search" id="q" type="search" placeholder="بحث بالاسم أو اسم الدخول" value="' + esc(S.q) + '"><div id="list"></div>'; }
  function renderStats() {
    const el = $('#stats'); if (!el) return;
    const total = S.users.length, off = S.users.filter(u => u.off).length, live = S.users.filter(u => userStats(u).live).length;
    el.innerHTML = [[total, 'الكل'], [total - off, 'فعّال'], [off, 'موقوف'], [live, 'متصل الآن']].map(x => '<div class="stat"><b>' + x[0] + '</b><span>' + x[1] + '</span></div>').join('');
  }
  function renderList() {
    renderStats();
    const el = $('#list'); if (!el) return;
    const q = S.q.trim().toLowerCase();
    const rows = S.users.filter(u => !q || (u.n || '').toLowerCase().includes(q) || (u.u || '').includes(q));
    if (!rows.length) { el.innerHTML = '<div class="empty">' + ICON.users + '<p>' + (S.users.length ? 'لا نتائج مطابقة.' : 'لا يوجد مستخدمون بعد.<br>اضغط «مستخدم جديد» لإنشاء اسم دخول وكلمة سر.') + '</p></div>'; return; }
    el.innerHTML = rows.map(u => {
      const st = userStats(u);
      return '<div class="u' + (u.off ? ' off' : '') + '" data-a="menu" data-k="' + esc(u.id) + '"><div class="av">' + esc(initial(u.n)) + (st.live ? '<span class="dot on"></span>' : '') + '</div>' +
        '<div class="ub"><b>' + esc(u.n) + '</b><span class="id">@' + esc(u.u) + '</span><div class="sub"><span class="tag ' + (u.off ? 'off' : 'ok') + '">' + (u.off ? 'موقوف' : 'فعّال') + '</span>' + (st.live ? 'متصل الآن' : st.at ? 'آخر دخول ' + ago(st.at) : 'لم يدخل بعد') + '</div></div>' +
        '<button class="more" aria-label="خيارات">' + ICON.dots + '</button></div>';
    }).join('');
  }

  /* النشاط */
  function actHTML() { return '<div class="chips"><button class="chip ' + (S.filter === 'all' ? 'on' : '') + '" data-a="flt" data-f="all">كل الدخول</button><button class="chip ' + (S.filter === 'live' ? 'on' : '') + '" data-a="flt" data-f="live">متصلون الآن</button></div><div id="events"></div>'; }
  function renderEvents() {
    const el = $('#events'); if (!el) return;
    let rows = Array.from(S.sess.values()).sort((a, b) => (b.at || 0) - (a.at || 0));
    if (S.filter === 'live') rows = rows.filter(isLive);
    rows = rows.slice(0, 120);
    if (!rows.length) { el.innerHTML = '<div class="empty">' + ICON.act + '<p>' + (S.filter === 'live' ? 'لا أحد متصل الآن.' : 'لا يوجد دخول مسجّل بعد.<br>سيظهر هنا فور دخول أي مستخدم للموقع.') + '</p></div>'; return; }
    el.innerHTML = rows.map(r => {
      const live = isLive(r), isNew = (r.at || 0) > S.seenAtOpen;
      return '<div class="ev' + (isNew ? ' new' : '') + '"><div class="av">' + esc(initial(r.n || r.u)) + (live ? '<span class="dot on"></span>' : '') + '</div><div class="ub"><b>' + esc(r.n || r.u) + '</b><span class="id">@' + esc(r.u) + '</span>' +
        '<div class="sub"><span class="tag ' + (live ? 'live' : 'end') + '">' + (live ? 'متصل الآن' : 'انتهت الجلسة') + '</span>دخل ' + ago(r.at) + '</div><div class="t">' + esc(fmt(r.at)) + (r.dev ? ' · ' + esc(r.dev) : '') + '</div></div></div>';
    }).join('');
  }
  function markSeen() { S.seenAtOpen = S.lastSeen; S.lastSeen = Date.now(); LS.set(KEY.seen, String(S.lastSeen)); S.unseen = 0; }

  /* الإعدادات */
  function settingsHTML() {
    const sw = (id, label, on) => '<label class="switch"><span>' + label + '</span><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '><i></i></label>';
    const notifState = g.Notification ? Notification.permission : 'unsupported';
    return '<div class="card"><h2>الموقع</h2>' + sw('swGate', 'اشتراط تسجيل الدخول لفتح الموقع', S.gate) + '<p class="hint">عند الإيقاف يفتح الموقع للجميع بلا دخول (مفيد في الطوارئ).</p><label class="field"><span>رابط الموقع (يُرسل مع بيانات الدخول)</span><input id="siteUrl" class="ltr" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://…" value="' + esc(siteUrl()) + '"></label></div>' +
      '<div class="card"><h2>التنبيهات عند دخول مستخدم</h2>' + sw('swSound', 'صوت تنبيه', S.prefs.sound) + sw('swVib', 'اهتزاز', S.prefs.vibrate) + sw('swNot', 'إشعار النظام' + (notifState === 'denied' ? ' (محظور من المتصفح)' : ''), S.prefs.notify && notifState === 'granted') +
      '<p class="hint">تصلك التنبيهات والتطبيق مفتوح (أو في الخلفية). فتحه يعرض أي دخول حدث أثناء غيابك في تبويب «النشاط».</p></div>' +
      '<div class="card"><h2>الاتصال والأمان</h2><p class="hint">المشروع: <b dir="ltr">' + esc((cfg && cfg.projectId) || '') + '</b></p><button class="btn block" data-a="diag">اختبار الاتصال والقواعد</button></div>' +
      '<div class="card"><h2>إعدادات الموقع</h2><p class="hint">يضعها مطوّر الموقع في <b dir="ltr">js/cloud-config.js</b> لتفعيل بوابة الدخول:</p><pre class="code" id="siteCfg">' + esc("window.TCE_CLOUD = { projectId: '" + ((cfg && cfg.projectId) || '') + "', apiKey: '" + ((cfg && cfg.apiKey) || '') + "' };") + '</pre><div class="row"><button class="btn grow" data-a="copycfg">نسخ السطر</button><button class="btn grow" data-a="copyrules2">نسخ القواعد</button></div></div>' +
      '<div class="card"><h2>التطبيق</h2><p class="hint">لتثبيته كتطبيق على هاتفك: من قائمة المتصفح اختر «إضافة إلى الشاشة الرئيسية» (آيفون: زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»).</p>' + (S.installEv ? '<button class="btn primary block" data-a="install">تثبيت التطبيق الآن</button>' : '') + '</div>' +
      '<div class="card"><button class="btn block" data-a="signout">تسجيل خروج المشرف</button><button class="btn danger block" style="margin-top:8px" data-a="resetcfg">مسح إعدادات المشروع من هذا الهاتف</button></div>';
  }

  /* ---------- الأوراق السفلية ---------- */
  function sheet(html, onOpen) {
    closeSheet();
    const bg = doc.createElement('div'); bg.className = 'sh-bg'; bg.id = 'sheet';
    bg.innerHTML = '<div class="sh" role="dialog" aria-modal="true"><div class="grab"></div>' + html + '</div>';
    bg.addEventListener('click', e => { if (e.target === bg) closeSheet(); });
    doc.body.appendChild(bg); if (onOpen) onOpen(bg);
    return bg;
  }
  function closeSheet() { const s = $('#sheet'); if (s) s.remove(); }
  const busy = (btn, on, label) => { if (!btn) return; btn.disabled = on; if (on) { btn.dataset.l = btn.textContent; btn.textContent = label || 'جارٍ التنفيذ…'; } else if (btn.dataset.l) btn.textContent = btn.dataset.l; };
  const shErr = (el, m) => { let e = $('.err', el); if (!e) { e = doc.createElement('div'); e.className = 'err'; $('.acts', el) ? $('.acts', el).before(e) : $('.sh', el).appendChild(e); } e.textContent = m; };
  const userBy = id => S.users.find(u => u.id === id);

  function menuSheet(u) {
    sheet('<h3>' + esc(u.n) + ' <span class="id">@' + esc(u.u) + '</span></h3><div class="acts">' +
      '<button class="btn" data-a="editname" data-k="' + esc(u.id) + '">✏️ تعديل الاسم</button>' +
      '<button class="btn" data-a="resetpw" data-k="' + esc(u.id) + '">🔑 كلمة سر جديدة</button>' +
      '<button class="btn" data-a="renameu" data-k="' + esc(u.id) + '">🆔 تغيير اسم الدخول</button>' +
      '<button class="btn" data-a="ban" data-k="' + esc(u.id) + '">' + (u.off ? '✅ إلغاء الحظر' : '⛔ حظر المستخدم') + '</button>' +
      '<button class="btn danger" data-a="del" data-k="' + esc(u.id) + '">🗑 حذف المستخدم</button>' +
      '<button class="btn ghost" data-a="close">إغلاق</button></div>');
  }

  function addSheet() {
    sheet('<h3>مستخدم جديد</h3>' +
      '<label class="field"><span>اسم المستخدم (يظهر لك في السجل)</span><input id="nn" autocomplete="off" placeholder="مثال: أحمد العلي"></label>' +
      '<label class="field"><span>اسم الدخول (يُولَّد تلقائيًا)</span><div class="inp-row"><input id="nu" class="ltr" autocapitalize="off" spellcheck="false" value="' + esc(C.genUser()) + '"><button class="btn" data-a="gu" aria-label="توليد">' + ICON.dice + '</button></div></label>' +
      '<label class="field"><span>كلمة السر (تُولَّد تلقائيًا)</span><div class="inp-row"><input id="np" class="ltr" autocapitalize="off" spellcheck="false" value="' + esc(C.genPass(10)) + '"><button class="btn" data-a="gp" aria-label="توليد">' + ICON.dice + '</button></div></label>' +
      '<div class="acts"><button class="btn primary" id="saveNew" data-a="savenew" style="justify-content:center">إنشاء وعرض بيانات الدخول</button><button class="btn ghost" data-a="close" style="justify-content:center">إلغاء</button></div>', b => { $('#nn', b).focus(); });
  }
  function credSheet(u, pass, title) {
    const text = 'بيانات الدخول إلى محرر الكتب الرسمية — أندية المعلمين والعاملين' + (siteUrl() ? '\nالرابط: ' + siteUrl() : '') + '\nاسم الدخول: ' + u + '\nكلمة السر: ' + pass;
    const bg = sheet('<h3>' + esc(title || 'بيانات الدخول') + '</h3><p class="hint"><b>انسخها الآن وأرسلها للمستخدم:</b> كلمة السر لا تُحفظ ولا يمكن عرضها لاحقًا (يمكنك فقط إنشاء كلمة جديدة).</p>' +
      '<div class="cred"><div><span>اسم الدخول</span><code>' + esc(u) + '</code></div><div><span>كلمة السر</span><code>' + esc(pass) + '</code></div></div>' +
      '<div class="acts"><button class="btn primary" data-a="copyall" style="justify-content:center">نسخ البيانات مع الرابط</button>' + (navigator.share ? '<button class="btn" data-a="share" style="justify-content:center">مشاركة (واتساب…)</button>' : '') + '<button class="btn ghost" data-a="close" style="justify-content:center">تم</button></div>');
    bg._text = text;
  }

  /* ---------- العمليات ---------- */
  const USER_RE = /^[a-z0-9._-]{3,32}$/;
  async function createUser(btn) {
    const n = $('#nn').value.trim(), u = C.normUser($('#nu').value), p = C.normPass($('#np').value);
    const sh = $('#sheet'); const old = $('.err', sh); if (old) old.remove();
    if (!n) return shErr(sh, 'اكتب اسم المستخدم.');
    if (!USER_RE.test(u)) return shErr(sh, 'اسم الدخول: من 3 إلى 32 حرفًا إنجليزيًا أو أرقامًا (يسمح بـ . _ -).');
    if (p.length < 8) return shErr(sh, 'كلمة السر 8 خانات على الأقل.');
    if (S.users.some(x => x.u === u)) return shErr(sh, 'اسم الدخول مستخدم مسبقًا.');
    busy(btn, true);
    try {
      const k = await C.deriveKey(u, p);
      const rec = { u, n, off: false, c: Date.now() };
      await api(t => C.createDoc('cred', k, rec, t));
      S.users.unshift(Object.assign({ id: k }, rec)); renderList(); renderNav();
      credSheet(u, p, 'تم إنشاء المستخدم «' + n + '»');
    } catch (e) { busy(btn, false); shErr(sh, e.status === 409 ? 'هذه البيانات مستخدمة مسبقًا، ولّد كلمة سر جديدة.' : dataMsg(e)); }
  }
  async function replaceCred(u, newName, newUser, pass) {
    const k2 = await C.deriveKey(newUser, pass);
    const rec = { u: newUser, n: newName, off: !!u.off, c: u.c || Date.now() };
    await api(t => C.createDoc('cred', k2, rec, t));
    await api(t => C.deleteDoc('cred', u.id, t));
    const i = S.users.findIndex(x => x.id === u.id); S.users[i] = Object.assign({ id: k2 }, rec);
    renderList(); return rec;
  }
  async function doReset(u, btn) {
    const p = C.genPass(10); busy(btn, true);
    try { await replaceCred(u, u.n, u.u, p); credSheet(u.u, p, 'كلمة سر جديدة لـ «' + u.n + '»'); }
    catch (e) { busy(btn, false); shErr($('#sheet'), dataMsg(e)); }
  }
  async function toggleBan(u) {
    try { await api(t => C.patchDoc('cred', u.id, { off: !u.off }, t, { mustExist: true })); u.off = !u.off; closeSheet(); renderList(); toast(u.off ? 'تم حظر ' + u.n + ' — يخرج من الموقع خلال دقيقتين' : 'تم إلغاء حظر ' + u.n); }
    catch (e) { toast(dataMsg(e)); }
  }
  async function doDelete(u, btn) {
    busy(btn, true);
    try { await api(t => C.deleteDoc('cred', u.id, t)); S.users = S.users.filter(x => x.id !== u.id); closeSheet(); renderList(); toast('تم حذف ' + u.n); }
    catch (e) { busy(btn, false); shErr($('#sheet'), dataMsg(e)); }
  }
  function editNameSheet(u) {
    sheet('<h3>تعديل الاسم</h3><label class="field"><span>الاسم</span><input id="en" value="' + esc(u.n) + '"></label><div class="acts"><button class="btn primary" data-a="savename" data-k="' + esc(u.id) + '" style="justify-content:center">حفظ</button><button class="btn ghost" data-a="close" style="justify-content:center">إلغاء</button></div>', b => { const i = $('#en', b); i.focus(); i.select(); });
  }
  async function saveName(u, btn) {
    const n = $('#en').value.trim(); if (!n) return shErr($('#sheet'), 'الاسم مطلوب.');
    busy(btn, true);
    try { await api(t => C.patchDoc('cred', u.id, { n }, t, { mustExist: true })); u.n = n; closeSheet(); renderList(); toast('تم الحفظ'); }
    catch (e) { busy(btn, false); shErr($('#sheet'), dataMsg(e)); }
  }
  function renameSheet(u) {
    sheet('<h3>تغيير اسم الدخول</h3><p class="hint">يتغيّر اسم الدخول، ولذلك تُولَّد كلمة سر جديدة (يخرج المستخدم ويدخل بالبيانات الجديدة).</p><label class="field"><span>اسم الدخول الجديد</span><div class="inp-row"><input id="ru" class="ltr" autocapitalize="off" spellcheck="false" value="' + esc(C.genUser()) + '"><button class="btn" data-a="gu2" aria-label="توليد">' + ICON.dice + '</button></div></label><div class="acts"><button class="btn primary" data-a="saverename" data-k="' + esc(u.id) + '" style="justify-content:center">تغيير وتوليد كلمة سر</button><button class="btn ghost" data-a="close" style="justify-content:center">إلغاء</button></div>');
  }
  async function saveRename(u, btn) {
    const nu = C.normUser($('#ru').value), sh = $('#sheet');
    if (!USER_RE.test(nu)) return shErr(sh, 'اسم الدخول: من 3 إلى 32 حرفًا إنجليزيًا أو أرقامًا.');
    if (S.users.some(x => x.u === nu && x.id !== u.id)) return shErr(sh, 'اسم الدخول مستخدم مسبقًا.');
    const p = C.genPass(10); busy(btn, true);
    try { await replaceCred(u, u.n, nu, p); credSheet(nu, p, 'بيانات الدخول الجديدة لـ «' + u.n + '»'); }
    catch (e) { busy(btn, false); shErr(sh, dataMsg(e)); }
  }
  async function setGate(on, el) {
    try { await api(t => C.patchDoc('config', 'site', { gate: on }, t)); S.gate = on; toast(on ? 'الدخول مطلوب الآن لفتح الموقع' : 'الموقع مفتوح للجميع الآن'); }
    catch (e) { el.checked = !on; toast(dataMsg(e)); }
  }

  /* ---------- اختبار الاتصال والقواعد ---------- */
  async function diagnostics() {
    const bg = sheet('<h3>اختبار الاتصال والقواعد</h3><div id="tests"><div class="spin"></div></div><div class="acts"><button class="btn ghost" data-a="close" style="justify-content:center">إغلاق</button></div>');
    const out = [];
    const step = async (name, fn, hint) => { let ok = false, note = ''; try { const r = await fn(); ok = r === true || r === undefined; if (!ok) note = String(r); } catch (e) { note = (e && (e.code || e.status)) + ''; } out.push({ name, ok, hint: ok ? '' : hint + (note ? ' [' + note + ']' : '') }); $('#tests', bg).innerHTML = out.map(testHTML).join('') + '<div class="spin"></div>'; };
    const expectDenied = async (fn) => { try { await fn(); return 'نجح الطلب رغم أنه يجب أن يُرفض'; } catch (e) { return e.status === 403 ? true : 'رُفض بسبب مختلف'; } };
    const tk = await token().catch(() => null);
    await step('إعدادات المشروع وتسجيل دخول المشرف', async () => !!tk, 'سجّل الدخول من جديد.');
    await step('المشرف يكتب ويقرأ ويحذف', async () => { await C.createDoc('config', '_diag', { t: 1 }, tk); const d = await C.getDoc('config', '_diag', tk); await C.deleteDoc('config', '_diag', tk); return !!d; }, 'انشر القواعد وتأكد أن البريد داخلها هو بريد المشرف نفسه تمامًا.');
    await step('قراءة حساب واحد مسموحة للموقع (get)', async () => { await C.getDoc('cred', 'diagprobe'); return true; }, 'قاعدة get للحسابات غير منشورة أو غير صحيحة.');
    await step('قائمة الحسابات محمية', () => expectDenied(() => C.listDocs('cred')), 'القواعد مفتوحة! تأكد أنك نشرت القواعد المعروضة في الإعدادات وليست «وضع الاختبار».');
    await step('الكتابة في الحسابات محمية', () => expectDenied(() => C.createDoc('cred', 'diagprobe', { u: 'x' })), 'القواعد تسمح للجميع بالكتابة! انشر القواعد الصحيحة.');
    await step('قراءة سجل الدخول محمية', () => expectDenied(() => C.query('sessions', { limit: 1 })), 'سجل الدخول مكشوف للعامة! انشر القواعد الصحيحة.');
    await step('تسجيل دخول وهمي (بلا حساب) مرفوض', () => expectDenied(() => C.createStamped('sessions', C.rid(), { k: 'nope', u: 'x', n: 'x', out: 0, dev: 'diag' }, ['at', 'last'])), 'يمكن لأي أحد كتابة دخول وهمي! انشر القواعد الصحيحة.');
    await step('مسار دخول مستخدم حقيقي يعمل', async () => {
      const u = 'diag' + C.rid().slice(0, 6), p = C.genPass(10), k = await C.deriveKey(u, p), sid = C.rid();
      await C.createDoc('cred', k, { u, n: 'اختبار', off: false, c: Date.now() }, tk);
      try {
        await C.createStamped('sessions', sid, { k, u, n: 'اختبار', out: 0, dev: 'اختبار' }, ['at', 'last']);
        await C.patchStamped('sessions', sid, {}, ['last']);
        const r = await C.getDoc('sessions', sid, tk); await C.deleteDoc('sessions', sid, tk);
        return !!r && !!r._ts.at;
      } finally { await C.deleteDoc('cred', k, tk).catch(() => {}); await C.deleteDoc('sessions', sid, tk).catch(() => {}); }
    }, 'قاعدة إنشاء/تحديث الدخول لا تعمل. انسخ القواعد من جديد بدقة وانشرها.');
    const all = out.every(x => x.ok);
    $('#tests', bg).innerHTML = out.map(testHTML).join('') + '<div class="' + (all ? 'okmsg' : 'err') + '">' + (all ? 'كل شيء يعمل! يمكنك وضع إعدادات الموقع في js/cloud-config.js.' : 'يوجد ما يحتاج إصلاحًا (الأسطر الحمراء).') + '</div>';
  }
  const testHTML = t => '<div class="test ' + (t.ok ? 'pass' : 'fail') + '"><span class="mk">' + (t.ok ? '✓' : '✕') + '</span><div>' + esc(t.name) + (t.hint ? '<small>' + esc(t.hint) + '</small>' : '') + '</div></div>';

  /* ---------- الأحداث ---------- */
  doc.addEventListener('submit', async e => {
    if (e.target.id !== 'lf') return;
    e.preventDefault();
    const f = e.target, email = f.elements.e.value.trim(), pw = f.elements.p.value, btn = $('button[type=submit]', f);
    if (!email || !pw) return renderLoginKeep(f, 'اكتب البريد وكلمة السر.');
    busy(btn, true, 'جارٍ الدخول…');
    try {
      const t = await C.adminSignIn(email, pw);
      S.tok = Object.assign(t, { remember: f.elements.r.checked }); LS.set(KEY.email, email); persistTok(); if (!S.tok.remember) LS.del(KEY.tok);
      await enterMain();
    } catch (er) { busy(btn, false); renderLoginKeep(f, authMsg(er)); }
  });
  function renderLoginKeep(f, msg) { let e = $('.err', f); if (!e) { e = doc.createElement('div'); e.className = 'err'; $('button[type=submit]', f).before(e); } e.textContent = msg; }

  async function enterMain() {
    S.stage = 'boot'; render();
    try { await loadAll(); }
    catch (e) { S.stage = 'main'; S.tab = 'set'; render(); toast(dataMsg(e)); return startPoll(); }
    S.stage = 'main'; if (S.tab === 'act') markSeen(); render(); poll(); startPoll();
  }

  doc.addEventListener('input', e => {
    if (e.target.id === 'q') { S.q = e.target.value; renderList(); }
    else if (e.target.id === 'aemail') updRules();
    else if (e.target.id === 'fcfg') { const p = parseFirebaseCfg(e.target.value); if (p.apiKey) $('#akey').value = p.apiKey; if (p.projectId) $('#pid').value = p.projectId; }
  });
  doc.addEventListener('change', async e => {
    const t = e.target;
    if (t.id === 'swGate') setGate(t.checked, t);
    else if (t.id === 'siteUrl') { const v = normSite(t.value); if (v) LS.set(KEY.site, v); else LS.del(KEY.site); t.value = siteUrl(); toast('تم حفظ رابط الموقع'); }
    else if (t.id === 'swSound') { S.prefs.sound = t.checked; LS.set(KEY.pref, JSON.stringify(S.prefs)); if (t.checked) beep(); }
    else if (t.id === 'swVib') { S.prefs.vibrate = t.checked; LS.set(KEY.pref, JSON.stringify(S.prefs)); if (t.checked && navigator.vibrate) navigator.vibrate(80); }
    else if (t.id === 'swNot') {
      if (!t.checked) { S.prefs.notify = false; LS.set(KEY.pref, JSON.stringify(S.prefs)); return; }
      if (!g.Notification) { t.checked = false; return toast('المتصفح لا يدعم الإشعارات'); }
      const r = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      S.prefs.notify = r === 'granted'; t.checked = S.prefs.notify; LS.set(KEY.pref, JSON.stringify(S.prefs));
      if (r !== 'granted') toast('لم يُسمح بالإشعارات');
    }
  });
  doc.addEventListener('click', async e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a, u = b.dataset.k ? userBy(b.dataset.k) : null;
    if (b.tagName === 'A') e.preventDefault();
    switch (a) {
      case 'tab': S.tab = b.dataset.t; if (S.tab === 'act') markSeen(); renderNav(); renderView(); break;
      case 'flt': S.filter = b.dataset.f; renderView(); break;
      case 'add': addSheet(); break;
      case 'menu': if (u) menuSheet(u); break;
      case 'close': closeSheet(); break;
      case 'gu': $('#nu').value = C.genUser(); break;
      case 'gu2': $('#ru').value = C.genUser(); break;
      case 'gp': $('#np').value = C.genPass(10); break;
      case 'savenew': createUser(b); break;
      case 'copyall': copy($('#sheet')._text); break;
      case 'share': try { await navigator.share({ text: $('#sheet')._text }); } catch (er) { /* أُلغيت */ } break;
      case 'editname': if (u) editNameSheet(u); break;
      case 'savename': if (u) saveName(u, b); break;
      case 'resetpw': if (u) sheet('<h3>كلمة سر جديدة</h3><p class="hint">ستتوقف كلمة سر «' + esc(u.n) + '» الحالية عن العمل فورًا، وتُولَّد كلمة جديدة تعرضها لك.</p><div class="acts"><button class="btn primary" data-a="doreset" data-k="' + esc(u.id) + '" style="justify-content:center">توليد كلمة سر جديدة</button><button class="btn ghost" data-a="close" style="justify-content:center">إلغاء</button></div>'); break;
      case 'doreset': if (u) doReset(u, b); break;
      case 'renameu': if (u) renameSheet(u); break;
      case 'saverename': if (u) saveRename(u, b); break;
      case 'ban': if (u) toggleBan(u); break;
      case 'del': if (u) sheet('<h3>حذف «' + esc(u.n) + '»؟</h3><p class="hint">يُحذف الحساب نهائيًا ولا يستطيع الدخول بعدها. (يبقى سجل دخوله القديم).</p><div class="acts"><button class="btn danger" data-a="dodel" data-k="' + esc(u.id) + '" style="justify-content:center">نعم، احذف</button><button class="btn ghost" data-a="close" style="justify-content:center">إلغاء</button></div>'); break;
      case 'dodel': if (u) doDelete(u, b); break;
      case 'diag': diagnostics(); break;
      case 'copycfg': copy($('#siteCfg').textContent); break;
      case 'copyrules': copy($('#rules').textContent); break;
      case 'copyrules2': copy(rulesText(LS.get(KEY.email) || '')); break;
      case 'install': if (S.installEv) { S.installEv.prompt(); S.installEv = null; } break;
      case 'signout': signOut(); break;
      case 'resetcfg': if (g.confirm('مسح إعدادات المشروع وتسجيل الخروج من هذا الهاتف؟')) { LS.del(KEY.cfg); LS.del(KEY.tok); S.tok = null; stopPoll(); cfg = null; C.setConfig(null); S.stage = 'setup'; render(); } break;
      case 'eye': { const i = $('input[name=p]'); i.type = i.type === 'password' ? 'text' : 'password'; break; }
      case 'cfg': S.stage = 'setup'; render(); break;
      case 'savecfg': {
        const pid = $('#pid').value.trim(), key = $('#akey').value.trim(), em = $('#aemail').value.trim();
        const err = !pid ? 'اكتب Project ID.' : !key ? 'اكتب API Key.' : !/^\S+@\S+\.\S+$/.test(em) ? 'اكتب بريد المشرف بصيغة صحيحة.' : '';
        if (err) { $('#serr').innerHTML = '<div class="err">' + err + '</div>'; return; }
        LS.set(KEY.cfg, JSON.stringify({ projectId: pid, apiKey: key })); LS.set(KEY.email, em); { const sv = normSite($('#asite') ? $('#asite').value : ''); if (sv) LS.set(KEY.site, sv); } loadCfg(); S.stage = 'login'; render(); break;
      }
      default: break;
    }
  });
  g.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.installEv = e; });

  /* ---------- الإقلاع ---------- */
  (async function boot() {
    if ('serviceWorker' in navigator && /^https?:$/.test(g.location.protocol) && !g.TCE_ADMIN_STANDALONE) navigator.serviceWorker.register('sw.js').catch(() => {});
    S.lastSeen = +LS.get(KEY.seen) || 0;
    loadCfg();
    render();
    if (!cfg) { S.stage = 'setup'; return render(); }
    const saved = jget(KEY.tok, null);
    if (saved && saved.refreshToken) {
      try { S.tok = Object.assign(await C.adminRefresh(saved.refreshToken), { remember: true }); return enterMain(); }
      catch (e) { if (e.code === 'net') { S.stage = 'login'; return renderLogin('تعذّر الاتصال بالإنترنت.'); } LS.del(KEY.tok); }
    }
    S.stage = 'login'; render();
  })();
  g.TCEAdmin = { S, rulesText };
})(window);
