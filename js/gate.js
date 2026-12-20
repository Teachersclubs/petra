/* بوابة دخول الموقع: تطلب اسم الدخول وكلمة السر (التي يولّدها المشرف من تطبيقه المستقل)،
 * وتُبلغ قاعدة البيانات بكل دخول ليظهر للمشرف فورًا، وتتحقق دوريًا من الحظر/الحذف.
 * إن كانت إعدادات Firebase فارغة (js/cloud-config.js) فلا تفعل شيئًا والموقع يبقى مفتوحًا.
 * ملاحظة: الموقع ثابت (كوده عام)، فهذا حاجز دخول للاستخدام العادي وليس حماية مطلقة. */
(function (g) {
  'use strict';
  const C = g.TCECloud;
  if (!C || !C.config()) return;                      // غير مُفعّل
  const doc = document, root = doc.documentElement;
  const K = { sess: 'tceCloudSess', cfg: 'tceGateCfg', fail: 'tceGateFail' };
  const HEART = 120000, GRACE = 7 * 864e5;

  /* ---------- تخزين آمن ---------- */
  const mk = kind => { const mem = {}; return {
    get(k) { try { const v = g[kind].getItem(k); return v === null && k in mem ? mem[k] : v; } catch (e) { return k in mem ? mem[k] : null; } },
    set(k, v) { try { g[kind].setItem(k, v); } catch (e) { mem[k] = v; } },
    del(k) { try { g[kind].removeItem(k); } catch (e) { /* تجاهل */ } delete mem[k]; } }; };
  const ls = mk('localStorage'), ss = mk('sessionStorage');
  const jget = (k, st) => { try { const v = st.get(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };

  /* ---------- القفل البصري ---------- */
  const st = doc.createElement('style');
  st.textContent = 'html.tg-lock body > *:not(#tgGate){visibility:hidden!important}' +
    '#tgGate{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:16px;overflow:auto;font-family:Tajawal,"Segoe UI",Tahoma,sans-serif;direction:rtl;background:linear-gradient(180deg,#1f4e5f 0,#1f4e5f 34%,#edf0f4 34%);color:#1b2530}' +
    '#tgGate .c{width:min(410px,100%);background:#fff;border:1px solid #dbe1e8;border-radius:16px;padding:26px 24px 20px;box-shadow:0 18px 50px rgba(0,0,0,.25);text-align:center}' +
    '#tgGate img{width:72px;height:72px;object-fit:contain;display:block;margin:-62px auto 10px;background:#fff;border-radius:18px;padding:6px;border:1px solid #dbe1e8;box-shadow:0 6px 18px rgba(0,0,0,.16)}' +
    '#tgGate h2{margin:0 0 4px;font-size:20px}#tgGate p.s{margin:0 0 16px;color:#5a6878;font-size:13px}' +
    '#tgGate form{text-align:start}#tgGate label.f{display:block;margin-bottom:10px;font-size:12.5px;font-weight:700}' +
    '#tgGate input[type=text],#tgGate input[type=password]{width:100%;box-sizing:border-box;min-height:46px;margin-top:4px;padding:8px 12px;border:1px solid #dbe1e8;border-radius:10px;background:#fff;color:#1b2530;font:inherit;font-size:16px;font-weight:400}' +
    '#tgGate .pw{position:relative;display:block}#tgGate .pw input{padding-inline-end:46px}' +
    '#tgGate .eye{position:absolute;inset-inline-end:3px;bottom:3px;width:40px;height:40px;border:0;border-radius:8px;background:transparent;color:#5a6878;cursor:pointer;display:grid;place-items:center}' +
    '#tgGate .chk{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:400;cursor:pointer;margin:2px 0 6px}#tgGate .chk input{width:18px;height:18px;accent-color:#1f4e5f}' +
    '#tgGate .err{margin:8px 0;padding:9px 11px;border-radius:9px;background:#fde8e4;color:#b3321f;font-size:13px;font-weight:700}#tgGate .err[hidden]{display:none}' +
    '#tgGate button.go{width:100%;min-height:48px;margin-top:6px;border:0;border-radius:10px;background:#1f4e5f;color:#fff;font:inherit;font-size:16px;font-weight:700;cursor:pointer}' +
    '#tgGate button.go:disabled{opacity:.6;cursor:wait}#tgGate .ft{margin:14px 0 0;color:#5a6878;font-size:12px}' +
    '#tgGate .sp{width:34px;height:34px;margin:6px auto 12px;border:4px solid #dbe1e8;border-top-color:#1f4e5f;border-radius:50%;animation:tgs 1s linear infinite}@keyframes tgs{to{transform:rotate(360deg)}}' +
    '@media (prefers-color-scheme:dark){#tgGate{background:linear-gradient(180deg,#0a1a20 0,#0a1a20 34%,#0f1419 34%);color:#e8edf2}#tgGate .c{background:#182029;border-color:#2c3946}#tgGate input[type=text],#tgGate input[type=password]{background:#1e2833;border-color:#2c3946;color:#e8edf2}#tgGate p.s,#tgGate .ft{color:#9aa9b8}#tgGate button.go{background:#6fb6cc;color:#0a1a20}#tgGate .err{background:#3a1f1b;color:#ff8a78}}';
  (doc.head || root).appendChild(st);
  root.classList.add('tg-lock');

  const whenBody = fn => { if (doc.body) fn(); else doc.addEventListener('DOMContentLoaded', fn, { once: true }); };
  let seq = 0;
  const unlock = () => { seq++; root.classList.remove('tg-lock'); const e = doc.getElementById('tgGate'); if (e) e.remove(); };   // seq++ يلغي أي رسم مؤجَّل
  function paint(html, after) {
    const my = ++seq;                       // لا نسمح لرسمٍ مؤجَّل قديم بأن يطغى على رسمٍ أحدث
    whenBody(() => {
      if (my !== seq) return;
      let e = doc.getElementById('tgGate');
      if (!e) { e = doc.createElement('div'); e.id = 'tgGate'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); doc.body.appendChild(e); }
      e.innerHTML = '<div class="c"><img alt="" src="img/icon-192.png"><h2>أندية المعلمين والعاملين</h2>' + html + '</div>';
      if (after) after(e);
    });
  }
  const showLoading = msg => paint('<p class="s">' + (msg || 'جارٍ التحقق…') + '</p><div class="sp"></div>');

  /* ---------- الجلسة ---------- */
  let S = jget(K.sess, ss) || jget(K.sess, ls);
  let remember = !!jget(K.sess, ls);
  const saveS = () => { const v = JSON.stringify(S); ss.set(K.sess, v); if (remember) ls.set(K.sess, v); };
  const clearS = () => { ss.del(K.sess); ls.del(K.sess); S = null; };
  const dev = () => { const u = navigator.userAgent || ''; const os = /Android/.test(u) ? 'Android' : /iPhone|iPad|iPod/.test(u) ? 'iOS' : /Windows/.test(u) ? 'Windows' : /Mac OS/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux' : 'جهاز';
    const br = /Edg\//.test(u) ? 'Edge' : /OPR\/|Opera/.test(u) ? 'Opera' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : ''; return (os + (br ? ' · ' + br : '')).slice(0, 40); };

  /* ---------- إعداد البوابة العام (هل الدخول مطلوب؟) ---------- */
  async function gateOn() {
    try {
      let on = true;
      try {
        const d = await C.fs('GET', '/config/site');
        const gv = d && d.fields && d.fields.gate;
        on = !(gv && gv.booleanValue === false);
      } catch (e) {
        if (e.status === 404 && !/database/i.test(e.message || '')) on = true;          // المستند غير موجود: الدخول مطلوب افتراضيًا
        else throw e;
      }
      ls.set(K.cfg, JSON.stringify({ on, at: Date.now() })); return on;
    } catch (e) {
      // إعداد Firebase غير مكتمل (قواعد غير منشورة أو قاعدة بيانات غير منشأة): لا نُقفل الموقع على الجميع
      if (e.status === 403 || e.status === 404 || e.status === 400) return false;
      const c = jget(K.cfg, ls); return c ? !!c.on : true;     // بلا اتصال/خطأ مؤقت: آخر قيمة معروفة، وإلا نطلب الدخول
    }
  }

  /* ---------- نموذج الدخول ---------- */
  const EYE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg>';
  function showLogin(msg) {
    paint('<p class="s">سجّل الدخول لاستخدام محرر الكتب الرسمية</p>' +
      '<form novalidate><label class="f">اسم الدخول<input type="text" name="u" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" dir="ltr"></label>' +
      '<label class="f">كلمة السر<span class="pw"><input type="password" name="p" autocomplete="current-password" dir="ltr"><button class="eye" type="button" aria-label="إظهار أو إخفاء كلمة السر">' + EYE + '</button></span></label>' +
      '<label class="chk"><input type="checkbox" name="r" checked>تذكّرني على هذا الجهاز</label><p class="err" role="alert"' + (msg ? '' : ' hidden') + '>' + (msg || '') + '</p>' +
      '<button class="go" type="submit">دخول</button></form><p class="ft">اسم الدخول وكلمة السر يعطيهما لك مشرف الموقع.</p>', e => {
        const f = e.querySelector('form'), err = e.querySelector('.err'), btn = e.querySelector('.go');
        e.querySelector('.eye').addEventListener('click', () => { const i = f.elements.p; i.type = i.type === 'password' ? 'text' : 'password'; });
        const first = f.elements.u; if (first) first.focus();
        f.addEventListener('submit', async ev => {
          ev.preventDefault(); err.hidden = true; btn.disabled = true; btn.textContent = 'جارٍ التحقق…';
          try { await login(f.elements.u.value, f.elements.p.value, f.elements.r.checked); }
          catch (x) { err.textContent = x && x.ui ? x.message : 'تعذّر إكمال الدخول، حاول مجددًا.'; err.hidden = false; btn.disabled = false; btn.textContent = 'دخول'; }
        });
      });
  }
  const bad = m => { const e = new Error(m); e.ui = true; return e; };
  function waitSecs() { const f = jget(K.fail, ls); if (!f || f.n < 4) return 0; return Math.max(0, Math.ceil((f.t + Math.min(300, 5 * Math.pow(2, f.n - 4)) * 1000 - Date.now()) / 1000)); }

  async function login(userRaw, passRaw, rem) {
    const u = C.normUser(userRaw), p = C.normPass(passRaw);
    if (!u || !p) throw bad('اكتب اسم الدخول وكلمة السر.');
    const w = waitSecs(); if (w > 0) throw bad('محاولات خاطئة كثيرة. حاول بعد ' + w + ' ثانية.');
    if (!C.hasCrypto()) throw bad('هذا المتصفح لا يدعم التشفير المطلوب. افتح الموقع عبر رابط https.');
    const k = await C.deriveKey(u, p);
    let rec;
    try { rec = await C.getDoc('cred', k); }
    catch (e) { throw bad(e.code === 'net' ? 'تعذّر الاتصال بالخادم. تحقق من الإنترنت وحاول مجددًا.' : 'تعذّر التحقق الآن (' + (e.status || e.code) + '). أبلغ مشرف الموقع.'); }
    if (!rec) { const f = jget(K.fail, ls) || { n: 0, t: 0 }; if (Date.now() - f.t > 15 * 60 * 1000) f.n = 0; f.n++; f.t = Date.now(); ls.set(K.fail, JSON.stringify(f)); throw bad('اسم الدخول أو كلمة السر غير صحيحة.'); }
    if (rec.off) throw bad('هذا الحساب موقوف. تواصل مع مشرف الموقع.');
    ls.del(K.fail);
    remember = !!rem;
    S = { k, u: rec.u, n: rec.n, sid: C.rid(), at: Date.now(), chk: Date.now(), lt: Date.now() };
    saveS();
    announce();
    enter();
  }

  /* ---------- إبلاغ المشرف ونبض الاتصال ---------- */
  function announce() {
    const s = S; if (!s) return;
    const mkDoc = () => C.createStamped('sessions', s.sid, { k: s.k, u: s.u, n: s.n || s.u, out: 0, dev: dev() }, ['at', 'last']);
    mkDoc().catch(e => { if (e.code === 'net') setTimeout(() => S === s && mkDoc().catch(() => {}), 15000); });
  }
  let timer = 0, lastTick = 0;
  async function tick() {
    const s = S; if (!s) return; lastTick = Date.now();
    let rec;
    try { rec = await C.getDoc('cred', s.k); } catch (e) { return; }           // بلا اتصال: نسمح (سماح 7 أيام)
    if (S !== s) return;
    if (!rec) return kick('لم يعد حسابك موجودًا. تواصل مع مشرف الموقع.');
    if (rec.off) return kick('تم إيقاف حسابك. تواصل مع مشرف الموقع.');
    s.chk = Date.now(); s.lt = Date.now(); s.n = rec.n; saveS();
    C.patchStamped('sessions', s.sid, {}, ['last']).catch(e => { if (e.status === 404 || e.code === 'NOT_FOUND') C.createStamped('sessions', s.sid, { k: s.k, u: s.u, n: s.n || s.u, out: 0, dev: dev() }, ['at', 'last']).catch(() => {}); });
  }
  function kick(msg) {
    stop(); clearS(); removeBtn(); root.classList.add('tg-lock'); showLogin(msg);
  }
  function stop() { if (timer) { clearInterval(timer); timer = 0; } }
  function start() { stop(); timer = setInterval(tick, HEART); }
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden && S && Date.now() - lastTick > 30000) tick(); });

  function logout() {
    const s = S; if (!s) return;
    stop(); clearS(); removeBtn();
    C.patchStamped('sessions', s.sid, {}, ['out'], null, { keepalive: true }).catch(() => {});
    root.classList.add('tg-lock'); showLogin('');
  }

  /* ---------- زر الخروج في شريط الأدوات ---------- */
  function addBtn() {
    whenBody(() => {
      if (doc.getElementById('btnGateOut') || !S) return;
      const anchor = doc.getElementById('btnFull') || doc.getElementById('btnTheme'); if (!anchor) return;
      const b = doc.createElement('button');
      b.className = 'btn icon'; b.id = 'btnGateOut'; b.type = 'button';
      b.title = 'تسجيل الخروج — ' + (S.n || S.u); b.setAttribute('aria-label', b.title);
      b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4.5H6.5A2 2 0 0 0 4.5 6.5v11a2 2 0 0 0 2 2H9"/><path d="M15 8l4 4-4 4M19 12H9.5"/></svg>';
      b.addEventListener('click', () => { if (g.confirm('تسجيل الخروج من الموقع؟')) logout(); });
      anchor.parentNode.insertBefore(b, anchor.nextSibling);
    });
  }
  const removeBtn = () => { const b = doc.getElementById('btnGateOut'); if (b) b.remove(); };

  function enter() { unlock(); addBtn(); start(); }

  /* ---------- الإقلاع ---------- */
  (async function boot() {
    showLoading();
    const on = await gateOn();
    if (!on) { unlock(); return; }                      // المشرف عطّل اشتراط الدخول
    if (S && S.k) {
      let rec = null, net = false;
      try { rec = await C.getDoc('cred', S.k); } catch (e) { net = true; }
      if (net) {
        if (Date.now() - (S.chk || 0) < GRACE) { enter(); announce(); return; }        // بلا اتصال: سماح مؤقت
        showLogin('تعذّر الاتصال بالخادم. تحقق من الإنترنت.'); return;
      }
      if (rec && !rec.off) {
        S.chk = Date.now(); S.n = rec.n;
        if (!S.lt || Date.now() - S.lt > 10 * 60 * 1000) { S.sid = C.rid(); S.lt = Date.now(); saveS(); announce(); enter(); }   // زيارة جديدة تظهر للمشرف
        else { saveS(); enter(); tick(); }                                                                                     // متابعة نفس الزيارة (إعادة تحميل)
        return;
      }
      const msg = rec ? 'تم إيقاف حسابك. تواصل مع مشرف الموقع.' : 'انتهت جلستك. سجّل الدخول من جديد.';
      clearS(); showLogin(msg); return;
    }
    showLogin('');
  })();

  g.TCEGate = { logout, tick, user: () => S };
})(window);
