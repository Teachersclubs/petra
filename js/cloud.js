/* طبقة Firebase (REST) المشتركة بين الموقع وتطبيق المشرف.
 * بلا مكتبات: Firestore REST + Identity Toolkit (دخول المشرف فقط).
 *
 * فكرة الأمان (بلا خادم):
 *  - لا تُخزَّن كلمات السر ولا بصماتها في أي مكان قابل للقراءة العامة.
 *  - مفتاح الحساب k = PBKDF2( اسم الدخول + كلمة السر ) ويكون هو «رقم المستند» cred/{k}.
 *    القراءة العامة مسموحة لمستند واحد فقط (get) ولا توجد قائمة (list)، فلا يمكن معرفة الحسابات إلا بتخمين الاسم + كلمة السر معًا.
 *  - المشرف وحده (حساب Firebase Auth واحد) يقرأ القوائم ويكتب ويحذف. */
(function (g) {
  'use strict';
  const C = g.TCECloud = {};
  const enc = new TextEncoder();
  const ITER = 150000;

  /* ---------- الإعدادات ---------- */
  let CFG = null;
  C.setConfig = c => { CFG = c && c.projectId && c.apiKey ? { projectId: String(c.projectId).trim(), apiKey: String(c.apiKey).trim() } : null; return CFG; };
  C.config = () => CFG;
  C.setConfig(g.TCE_CLOUD);

  /* ---------- تطبيع النصوص ---------- */
  const digits = s => s.replace(/[\u0660-\u0669]/g, d => d.charCodeAt(0) - 0x660).replace(/[\u06F0-\u06F9]/g, d => d.charCodeAt(0) - 0x6F0);
  const norm = s => digits(String(s == null ? '' : s).normalize('NFKC'));
  C.normUser = s => norm(s).trim().toLowerCase();
  C.normPass = s => norm(s).trim();

  /* ---------- مفتاح الحساب ---------- */
  const b64url = u8 => { let s = ''; u8.forEach(b => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  C.hasCrypto = () => !!(g.crypto && g.crypto.subtle && g.crypto.getRandomValues);
  C.deriveKey = async function (user, pass) {
    if (!C.hasCrypto()) throw new CloudError('nocrypto');
    if (!CFG) throw new CloudError('nocfg');
    const key = await g.crypto.subtle.importKey('raw', enc.encode(C.normUser(user) + '\u0000' + C.normPass(pass)), 'PBKDF2', false, ['deriveBits']);
    const bits = await g.crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('tce-login-v1\u0000' + CFG.projectId), iterations: ITER }, key, 256);
    return b64url(new Uint8Array(bits));
  };
  const pick = (alphabet, n) => { let s = ''; g.crypto.getRandomValues(new Uint8Array(n)).forEach(x => { s += alphabet[x % alphabet.length]; }); return s; };
  C.genPass = (n) => pick('ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', n || 10);
  C.genUser = () => 'u' + pick('abcdefghjkmnpqrstuvwxyz23456789', 5);
  C.rid = () => pick('0123456789abcdef', 20);

  /* ---------- أخطاء ---------- */
  function CloudError(code, status, msg) { const e = new Error(msg || code); e.name = 'CloudError'; e.code = code; e.status = status || 0; return e; }
  C.Error = CloudError;

  /* ---------- ترميز قيم Firestore ---------- */
  function toValue(v) {
    if (v === null || v === undefined) return { nullValue: null };
    if (typeof v === 'boolean') return { booleanValue: v };
    if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (typeof v === 'object' && v.ts) return { timestampValue: v.ts };      // {ts:'2026-…Z'} = طابع زمني من الخادم
    return { stringValue: String(v) };
  }
  function fromValue(v) {
    if (!v) return null;
    if ('stringValue' in v) return v.stringValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('booleanValue' in v) return v.booleanValue;
    if ('doubleValue' in v) return v.doubleValue;
    if ('timestampValue' in v) return Date.parse(v.timestampValue);
    return null;
  }
  const toFields = o => { const f = {}; Object.keys(o).forEach(k => { f[k] = toValue(o[k]); }); return f; };
  const fromDoc = d => {
    const o = { id: String(d.name).split('/').pop(), _ts: {} }, f = d.fields || {};
    Object.keys(f).forEach(k => { o[k] = fromValue(f[k]); if (f[k] && f[k].timestampValue) o._ts[k] = f[k].timestampValue; });
    return o;
  };

  /* ---------- طلب REST ---------- */
  const base = () => 'https://firestore.googleapis.com/v1/projects/' + CFG.projectId + '/databases/(default)/documents';
  async function http(url, opt, timeout) {
    let ctl = null, timer = null;
    try {
      if (g.AbortController) { ctl = new AbortController(); timer = setTimeout(() => ctl.abort(), timeout || 12000); opt.signal = ctl.signal; }
      return await fetch(url, opt);
    } catch (e) { throw CloudError('net', 0, 'network'); }
    finally { if (timer) clearTimeout(timer); }
  }
  async function readJSON(r) { try { return await r.json(); } catch (e) { return null; } }
  C.fs = async function (method, path, o) {
    o = o || {};
    if (!CFG) throw CloudError('nocfg');
    const q = (o.query || []).concat([['key', CFG.apiKey]]).map(p => encodeURIComponent(p[0]) + '=' + encodeURIComponent(p[1])).join('&');
    const headers = {};
    if (o.token) headers.Authorization = 'Bearer ' + o.token;
    if (o.body) headers['Content-Type'] = 'application/json';
    const r = await http(base() + path + (path.indexOf('?') >= 0 ? '&' : '?') + q, { method, headers, body: o.body ? JSON.stringify(o.body) : undefined, keepalive: !!o.keepalive }, o.timeout);
    const j = await readJSON(r);
    if (!r.ok) { const er = (j && j.error) || (Array.isArray(j) && j[0] && j[0].error) || {}; throw CloudError(er.status || 'HTTP_' + r.status, r.status, er.message); }
    return j;
  };

  /* ---------- عمليات المستندات ---------- */
  C.getDoc = async (col, id, token) => {
    try { return fromDoc(await C.fs('GET', '/' + col + '/' + encodeURIComponent(id), { token })); }
    catch (e) { if (e.status === 404) return null; throw e; }
  };
  C.createDoc = (col, id, data, token) => C.fs('POST', '/' + col, { query: [['documentId', id]], body: { fields: toFields(data) }, token });
  C.patchDoc = (col, id, data, token, opt) => {
    opt = opt || {};
    const q = Object.keys(data).map(k => ['updateMask.fieldPaths', k]);
    if (opt.mustExist) q.push(['currentDocument.exists', 'true']);
    return C.fs('PATCH', '/' + col + '/' + encodeURIComponent(id), { query: q, body: { fields: toFields(data) }, token, keepalive: opt.keepalive });
  };
  /* كتابة مع طابع زمني من الخادم (لا تتأثر بساعة جهاز المستخدم) */
  const docName = (col, id) => 'projects/' + CFG.projectId + '/databases/(default)/documents/' + col + '/' + id;
  const stamps = f => f.map(x => ({ fieldPath: x, setToServerValue: 'REQUEST_TIME' }));
  C.createStamped = (col, id, data, stampFields, token) => C.fs('POST', ':commit', { token, body: { writes: [{
    update: { name: docName(col, id), fields: toFields(data) }, updateTransforms: stamps(stampFields), currentDocument: { exists: false } }] } });
  C.patchStamped = (col, id, data, stampFields, token, opt) => C.fs('POST', ':commit', { token, keepalive: !!(opt && opt.keepalive), body: { writes: [{
    update: { name: docName(col, id), fields: toFields(data) }, updateMask: { fieldPaths: Object.keys(data) }, updateTransforms: stamps(stampFields), currentDocument: { exists: true } }] } });
  C.deleteDoc = (col, id, token) => C.fs('DELETE', '/' + col + '/' + encodeURIComponent(id), { token });
  C.listDocs = async (col, token) => {
    const out = []; let page = '';
    for (let i = 0; i < 20; i++) {
      const j = await C.fs('GET', '/' + col, { token, query: [['pageSize', '300']].concat(page ? [['pageToken', page]] : []) });
      (j.documents || []).forEach(d => out.push(fromDoc(d)));
      page = j.nextPageToken; if (!page) break;
    }
    return out;
  };
  const OPS = { '>': 'GREATER_THAN', '>=': 'GREATER_THAN_OR_EQUAL', '<': 'LESS_THAN', '==': 'EQUAL' };
  C.query = async (col, o, token) => {
    o = o || {};
    const q = { from: [{ collectionId: col }] };
    if (o.where) q.where = { fieldFilter: { field: { fieldPath: o.where[0] }, op: OPS[o.where[1]], value: toValue(o.where[2]) } };
    if (o.orderBy) q.orderBy = [{ field: { fieldPath: o.orderBy[0] }, direction: o.orderBy[1] === 'asc' ? 'ASCENDING' : 'DESCENDING' }];
    if (o.limit) q.limit = o.limit;
    const j = await C.fs('POST', ':runQuery', { body: { structuredQuery: q }, token });
    return (j || []).filter(x => x.document).map(x => fromDoc(x.document));
  };

  /* ---------- دخول المشرف (Firebase Auth) ---------- */
  async function authPost(url, body, form) {
    const r = await http(url + '?key=' + encodeURIComponent(CFG.apiKey), form
      ? { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form }
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await readJSON(r);
    if (!r.ok) { const er = (j && j.error) || {}; throw CloudError(String(er.message || 'HTTP_' + r.status).split(' ')[0], r.status, er.message); }
    return j;
  }
  C.adminSignIn = async (email, password) => {
    if (!CFG) throw CloudError('nocfg');
    const j = await authPost('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword', { email, password, returnSecureToken: true });
    return { idToken: j.idToken, refreshToken: j.refreshToken, exp: Date.now() + (Number(j.expiresIn) || 3600) * 1000, email: j.email };
  };
  C.adminRefresh = async refreshToken => {
    if (!CFG) throw CloudError('nocfg');
    const j = await authPost('https://securetoken.googleapis.com/v1/token', null, 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(refreshToken));
    return { idToken: j.id_token, refreshToken: j.refresh_token, exp: Date.now() + (Number(j.expires_in) || 3600) * 1000 };
  };
})(window);
