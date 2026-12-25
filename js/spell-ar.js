/* ===== المدقق الإملائي واللغوي العربي (يعمل دون اتصال) =====
   - الإملاء: قاموس Ayaspell (مضغوط بصيغة DAWG، يُحمَّل عند أول استخدام) + قاعدة كلمات المستخدم والمستند.
   - اللغة: أخطاء شائعة (لاكن، هاذا، ذالك، اللذي…)، كلمات عامية لها بديل فصيح، عبارات (إن شاء الله، حيث إنّ…).
   - الترقيم: مسافات زائدة/ناقصة حول العلامات، علامات لاتينية (, ; ?) داخل نص عربي، تكرار الكلمة.
   ملاحظة صريحة: هذا تدقيق إملائي وقواعد أخطاء شائعة، وليس إعرابًا نحويًا كاملًا. */
(function (g) {
  'use strict';
  const App = g.App = g.App || {};

  /* ---------- أدوات الحروف ---------- */
  const TASH = /[\u064B-\u0652\u0670\u0640]/g;               // تشكيل + ألف خنجرية + تطويل
  const AR_CH = '\\u0621-\\u063A\\u0641-\\u064A\\u0671\\u064B-\\u0652\\u0670\\u0640\\u067E\\u0686\\u0698\\u06A9\\u06AF\\u06CC\\u06A4\\u06C1\\u06D2';
  const TOKEN = new RegExp('[' + AR_CH + ']+', 'g');
  const FOREIGN_AR = /[\u067E\u0686\u0698\u06AF\u06A4\u06C1\u06D2]/;   // پ چ ژ گ ڤ ہ ے: أسماء أجنبية → لا تُدقَّق
  const PERSIAN = { '\u06A9': '\u0643', '\u06CC': '\u064A' };         // ک→ك ی→ي
  const strip = w => w.replace(TASH, '').replace(/[\u06A9\u06CC]/g, c => PERSIAN[c]).replace(/\u0671/g, '\u0627');
  const isDia = c => { const k = c.charCodeAt(0); return (k >= 0x064B && k <= 0x0652) || k === 0x0670 || k === 0x0640; };

  /* ---------- القاموس: DAWG ---------- */
  class Dawg {
    constructor(buf) {
      const dv = new DataView(buf);
      if (String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3)) !== 'ADW1') throw new Error('قاموس غير صالح');
      const na = dv.getUint16(4, true); this.root = dv.getUint32(12, true);
      let a = ''; for (let i = 0; i < na; i++) a += String.fromCharCode(dv.getUint16(16 + i * 2, true));
      this.alpha = [''].concat(Array.from(a)); this.idx = new Map(); this.alpha.forEach((c, i) => { if (i) this.idx.set(c, i); });
      this.E = new Uint32Array(buf.slice(16 + na * 2)); // نسخة محاذاة (البداية ليست مضاعف 4)
    }
    has(word) {
      const E = this.E; let p = this.root, eow = false; const n = word.length;
      for (let k = 0; k < n; k++) {
        const ci = this.idx.get(word[k]); if (!ci || p === 0) return false;
        let hit = false;
        for (let e = p; ; e++) {
          const v = E[e];
          if ((v >>> 26) === ci) { eow = ((v >>> 25) & 1) === 1; p = v & 0xFFFFFF; hit = true; break; }
          if ((v >>> 24) & 1) break;
        }
        if (!hit) return false;
      }
      return eow;
    }
  }

  /* ---------- كلفة التحويل بين الحروف المتشابهة (للاقتراحات) ---------- */
  const GROUP = [['ا', 'أ', 'إ', 'آ'], ['ة', 'ه'], ['ى', 'ي'], ['ؤ', 'و', 'ء'], ['ئ', 'ي', 'ء', 'ى']];
  const PAIRS = {};
  const pair = (a, b, c) => { PAIRS[a + b] = c; PAIRS[b + a] = c; };
  GROUP.forEach((gr, gi) => gr.forEach(a => gr.forEach(b => { if (a !== b) pair(a, b, gi === 0 ? 0.25 : gi <= 2 ? 0.3 : 0.45); })));
  pair('ا', 'أ', 0.2); pair('ا', 'إ', 0.25); pair('ا', 'آ', 0.4); pair('أ', 'إ', 0.35); pair('أ', 'آ', 0.4); pair('إ', 'آ', 0.45);
  [['ض', 'ظ', 0.6], ['ز', 'ذ', 0.6], ['س', 'ص', 0.6], ['ت', 'ط', 0.7], ['ث', 'س', 0.7], ['ث', 'ذ', 0.7], ['ت', 'ة', 0.5], ['ح', 'خ', 0.8], ['ع', 'غ', 0.8], ['ق', 'ك', 0.8], ['د', 'ذ', 0.8], ['ه', 'ح', 0.9], ['ج', 'ح', 0.9]].forEach(x => pair(x[0], x[1], x[2]));
  const subCost = (a, b) => a === b ? 0 : (PAIRS[a + b] != null ? PAIRS[a + b] : 1);
  const gapCost = (c, adj) => c === 'ا' ? 0.5 : (c === 'ء' || c === 'ؤ' || c === 'ئ') ? 0.6 : c === adj ? 0.6 : 1;

  /* ---------- كلمات إضافية مقبولة (مصطلحات الأندية والمعلمين والتعليم الأردني، أسماء أماكن وأعلام شائعة) ---------- */
  const EXTRA_TXT = 'نادي أندية المعلمين المعلم والعاملين العاملين التربية والتعليم وزارة مديرية مديريات الأردن الأردنية الأردني عمّان عمان إربد اربد الزرقاء العقبة الكرك معان مأدبا مادبا جرش عجلون المفرق الطفيلة البلقاء السلط الرمثا الأغوار القويسمة الهاشمية الهاشمي هاشمية المملكة الملك الأمير الملكة الحسين عبدالله عبدالرحمن عبدالعزيز عبدالكريم عبدالقادر عبدالرزاق عبدالحميد عبدالمجيد عبدالمنعم عبدالسلام عبدالرحيم عبدالفتاح عبدالمالك عبدالباسط عبدالناصر عبدالهادي محمد أحمد محمود مصطفى إبراهيم ابراهيم يوسف خالد طلال فيصل سلطان ماجد سامي عماد زياد رائد باسم نضال هاني ناصر نايف سالم سليمان عثمان عمر علي حسن حسين صالح جمال كمال وليد وائل مروان مازن سمير سمر هبة ريم رنا دينا لينا ميساء منى سناء هدى ولاء إيمان آمنة فاطمة عائشة خديجة مريم زينب رقية نور رشا ريما بسمة سهى لمى غادة عبير ابتسام انتصار الأسبوع الاثنين الثلاثاء الأربعاء الخميس الجمعة السبت الأحد كانون تشرين شباط آذار نيسان أيار حزيران تموز آب أيلول الأول الثاني هـ م ص ب هاتف فاكس بريد إلكتروني إلكترونية رقم تاريخ الموضوع المرفقات مرفق مرفقات نسخة نسخ صورة الأخ الأخت السيد السيدة السادة الدكتور الدكتورة الأستاذ الأستاذة المهندس المهندسة المحترم المحترمة المحترمين الفاضل الفاضلة الكرام الأفاضل تحية طيبة وبعد وبركاته ورحمة عليكم السلام فائق الاحترام التقدير والاحترام مع وتفضلوا بقبول احترامي ملاحظة المرجع الإشارة الصادر الوارد رئيس رئيسة نائب أمين الصندوق السر عضو أعضاء الهيئة الإدارية الإداري الهيئة العامة الاجتماع اجتماع اجتماعات محضر محاضر جلسة جلسات قرار قرارات تفويض مفوض مفوضين المفوض الوفد وفد وفود المشاركة المشاركين المشارك المشاركون دورة دورات ورشة ورش مؤتمر مؤتمرات ملتقى ملتقيات مهرجان بطولة بطولات رياضية رحلة رحلات ترفيهية ثقافية اجتماعية تربوية تعليمية مالية سلفة سلف صرف مطالبة مطالبات مستحقات استقطاع استقطاعات اشتراك اشتراكات رسوم تبرع تبرعات إيصال إيصالات فاتورة فواتير شيك شيكات';
  const EXTRA = new Set(EXTRA_TXT.split(/\s+/).filter(Boolean).map(strip));

  /* ---------- أخطاء شائعة: كلمة خاطئة → المقابل الصحيح (المفتاح بلا تشكيل) ---------- */
  const COMMON = {
    'لاكن': ['لكن'], 'لاكنه': ['لكنه'], 'لاكنها': ['لكنها'], 'لاكنهم': ['لكنهم'], 'لاكنني': ['لكنني'], 'لاكنك': ['لكنك'],
    'هاذا': ['هذا'], 'هاذه': ['هذه'], 'هاذي': ['هذه'], 'هاذان': ['هذان'], 'هاذين': ['هذين'], 'هاؤلاء': ['هؤلاء'], 'هؤلا': ['هؤلاء'], 'هذة': ['هذه'], 'هذى': ['هذا'],
    'ذالك': ['ذلك'], 'ذالكم': ['ذلكم'], 'كذالك': ['كذلك'], 'وذالك': ['وذلك'],
    'اللذي': ['الذي'], 'اللتي': ['التي'], 'اللذى': ['الذي'], 'اللتى': ['التي'], 'الذى': ['الذي'], 'التى': ['التي'],
    'يرجي': ['يرجى'], 'نرجي': ['نرجو'], 'أرجوا': ['أرجو'], 'ارجوا': ['أرجو'], 'نرجوا': ['نرجو'], 'يرجوا': ['يرجو'],
    'فى': ['في'], 'اللة': ['الله'],
    'لذى': ['لدى'], 'لدا': ['لدى'], 'حتي': ['حتى'], 'متي': ['متى'],
    'الى': ['إلى'], 'اذا': ['إذا'], 'اذ': ['إذ'], 'او': ['أو'], 'اي': ['أي'], 'ايضا': ['أيضًا'], 'لان': ['لأن'], 'لانه': ['لأنه'], 'لانها': ['لأنها'], 'لانهم': ['لأنهم'], 'انا': ['أنا'], 'انت': ['أنت'], 'انتم': ['أنتم'], 'اننا': ['إننا'], 'انني': ['إنني'], 'انما': ['إنما'], 'اليه': ['إليه'], 'اليها': ['إليها'], 'اليهم': ['إليهم'], 'اليك': ['إليك'], 'اليكم': ['إليكم'], 'الينا': ['إلينا'], 'الا': ['إلا', 'ألا'],
    'مسؤل': ['مسؤول'], 'مسئوليه': ['مسؤولية'], 'مسؤوليه': ['مسؤولية'],
    'انشاءالله': ['إن شاء الله'], 'ماشاءالله': ['ما شاء الله'], 'ماشاء': ['ما شاء'],
    'شو': ['ماذا'], 'ليش': ['لماذا'], 'لشو': ['لماذا'], 'ايش': ['ماذا'], 'إيش': ['ماذا'], 'هسا': ['الآن'], 'هسه': ['الآن'], 'هلق': ['الآن'], 'هلأ': ['الآن'],
    'كمان': ['أيضًا'], 'هيك': ['هكذا'], 'هيدا': ['هذا'], 'هاد': ['هذا'], 'هادا': ['هذا'], 'هاي': ['هذه'], 'هادي': ['هذه'], 'مش': ['ليس'], 'اللي': ['الذي', 'التي'], 'عشان': ['من أجل', 'لأجل'], 'لسه': ['ما زال'], 'لسا': ['ما زال'], 'دغري': ['مباشرة'], 'بس': ['لكن', 'فقط']
  };
  const COMMON_NOTE = { 'شو': 1, 'ليش': 1, 'لشو': 1, 'ايش': 1, 'إيش': 1, 'هسا': 1, 'هسه': 1, 'هلق': 1, 'هلأ': 1, 'كمان': 1, 'هيك': 1, 'هيدا': 1, 'هاد': 1, 'هادا': 1, 'هاي': 1, 'هادي': 1, 'مش': 1, 'اللي': 1, 'عشان': 1, 'لسه': 1, 'لسا': 1, 'دغري': 1, 'بس': 1 };

  /* عبارات متعددة الكلمات: [نمط، بديل، رسالة] — حدود الكلمة عربية */
  const B = '(?<![\\u0621-\\u064A])', E = '(?![\\u0621-\\u064A])';
  const PHRASES = [
    [new RegExp(B + '(?:(?:ان|أن|إن)\\s+شاء|انشاء|إنشاء)\\s+الله' + E, 'g'), 'إن شاء الله', 'الصواب: «إن شاء الله» (ثلاث كلمات)'],
    [new RegExp(B + 'ماشاء\\s+الله' + E, 'g'), 'ما شاء الله', 'الصواب: «ما شاء الله»'],
    [new RegExp(B + 'حيث\\s+أن' + E, 'g'), 'حيث إنّ', 'الأفصح: «حيث إنّ» بكسر الهمزة'],
    [new RegExp(B + 'سوف\\s+لن' + E, 'g'), 'لن', 'لا يجتمع «سوف» مع «لن»'],
    [new RegExp(B + 'لا\\s?زال(?=ت|وا|ا|\\s)' , 'g'), 'ما زال', 'الأفصح في الإثبات: «ما زال»'],
    [new RegExp(B + 'بالرغم\\s+من\\s+أن' + E, 'g'), 'على الرغم من أنّ', 'الأفصح: «على الرغم من أنّ»'],
    [new RegExp(B + 'هذا\\s+بالإضافة\\s+إلى' + E, 'g'), 'بالإضافة إلى ذلك', 'صياغة أسلم: «بالإضافة إلى ذلك»'],
    [new RegExp(B + 'اولا' + E, 'g'), 'أولًا', 'الصواب: «أولًا» بهمزة قطع وتنوين']
  ];

  /* ---------- البحث عن اقتراحات (مسافة تحرير موزونة على DAWG) ---------- */
  function suggestFrom(dawg, word, max) {
    const w = Array.from(word), n = w.length; if (!n) return [];
    const maxC = n <= 2 ? 0.75 : n === 3 ? 1.05 : 1.55;
    const rows = []; for (let d = 0; d <= n + 3; d++) rows.push(new Float32Array(n + 1));
    const out = new Map(); const E = dawg.E, al = dawg.alpha; let budget = 400000;
    rows[0][0] = 0; for (let i = 1; i <= n; i++) rows[0][i] = rows[0][i - 1] + gapCost(w[i - 1], w[i - 2]);
    const pre = [];
    (function rec(p, d) {
      if (p === 0 || d > n + 2 || budget <= 0) return;
      const prev = rows[d], cur = rows[d + 1], prev2 = d > 0 ? rows[d - 1] : null, pc = d > 0 ? pre[d - 1] : '';
      for (let e = p; ; e++) {
        const v = E[e], ch = al[v >>> 26]; budget--;
        if (!isDia(ch)) {
          const ins = gapCost(ch, pc); cur[0] = prev[0] + ins; let mn = cur[0];
          for (let i = 1; i <= n; i++) {
            let c = prev[i - 1] + subCost(w[i - 1], ch);
            const a = prev[i] + ins; if (a < c) c = a;
            const b = cur[i - 1] + gapCost(w[i - 1], w[i - 2]); if (b < c) c = b;
            if (prev2 && i > 1 && w[i - 1] === pc && w[i - 2] === ch) { const t = prev2[i - 2] + 0.9; if (t < c) c = t; } // تبديل حرفين متجاورين
            cur[i] = c; if (c < mn) mn = c;
          }
          if (mn <= maxC) {
            pre[d] = ch;
            if (((v >>> 25) & 1) && cur[n] <= maxC) { const s = pre.slice(0, d + 1).join(''); const o = out.get(s); if (o === undefined || cur[n] < o) out.set(s, cur[n]); }
            const q = v & 0xFFFFFF; if (q) rec(q, d + 1);
          }
        }
        if ((v >>> 24) & 1) break;
      }
    })(dawg.root, 0);
    const defArt = w[0] === 'ا' && w[1] === 'ل';
    out.forEach((c, k) => { if (defArt && /^[أآإ]ل/.test(k)) out.set(k, c + 0.7); });
    const list = Array.from(out.entries()).sort((a, b) => a[1] - b[1] || Math.abs(a[0].length - n) - Math.abs(b[0].length - n) || a[0].localeCompare(b[0], 'ar'));
    return list.slice(0, max || 6).map(x => x[0]);
  }

  /* ---------- الحالة والتحميل ---------- */
  let dawg = null, loading = null, loadErr = null;
  const sessionIgnore = new Set();
  let userSet = new Set();
  const USER_KEY = 'tceSpellUser';
  const loadUser = () => { try { userSet = new Set((JSON.parse(localStorage.getItem(USER_KEY) || '[]') || []).map(strip)); } catch (e) { userSet = new Set(); } };
  const saveUser = () => { try { localStorage.setItem(USER_KEY, JSON.stringify(Array.from(userSet))); } catch (e) { /* لا شيء */ } };
  loadUser();

  function b64ToBytes(b64) { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  function getB64() {
    if (g.__AR_DICT_B64) return Promise.resolve(g.__AR_DICT_B64);
    const inl = typeof document !== 'undefined' && document.getElementById('ar-dict-data'); // النسخة المضمّنة في ملف واحد
    if (inl) return Promise.resolve(inl.textContent.trim());
    return new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = 'vendor/spell/ar-dict.js'; s.async = true;
      s.onload = () => g.__AR_DICT_B64 ? res(g.__AR_DICT_B64) : rej(new Error('ملف القاموس فارغ'));
      s.onerror = () => rej(new Error('تعذّر تحميل ملف القاموس')); document.head.appendChild(s);
    });
  }
  function load() {
    if (dawg) return Promise.resolve(true);
    if (loading) return loading;
    loading = getB64().then(b64 => g.JSZip.loadAsync(b64ToBytes(b64))).then(z => z.file('ar.dawg').async('arraybuffer')).then(buf => { dawg = new Dawg(buf); loadErr = null; return true; })
      .catch(e => { loadErr = e; loading = null; throw e; });
    return loading;
  }

  /* ---------- فحص كلمة ---------- */
  const PREF = ['و', 'ف', 'ب', 'ك', 'ل', 'س']; // «ال» وما يتصل بها يغطيها القاموس نفسه (وإدخالها هنا يمرّر «الموافقه»)
  function known(w, extra) {
    if (EXTRA.has(w) || userSet.has(w) || (extra && extra.has(w))) return true;
    if (dawg.has(w)) {
      // «الـ…ه» لا يقبل ضميرًا متصلًا: إن وُجدت الصيغتان «…ق» و«…قة» فالغالب أن المقصود التاء المربوطة (الموافقه → الموافقة)
      if (w.length > 5 && w.endsWith('ه') && /^[وفبكل]?(?:ال|لل)/.test(w) && dawg.has(w.slice(0, -1)) && dawg.has(w.slice(0, -1) + 'ة')) return false;
      return true;
    }
    // سابقة (و، ف، ب، ل، ك، ال…) + كلمة موجودة في القاموس: لتغطية تركيبات لم يولّدها القاموس
    for (const p of PREF) { if (w.startsWith(p) && w.length - p.length >= 3) { const t = w.slice(p.length); if (dawg.has(t) || EXTRA.has(t) || userSet.has(t) || (extra && extra.has(t))) return true; } }
    return false;
  }
  const sugCache = new Map();
  function suggest(word, max) {
    if (!dawg) return [];
    const w = strip(word), key = w + '|' + (max || 6); if (sugCache.has(key)) return sugCache.get(key);
    let r = COMMON[w] ? COMMON[w].slice() : [];
    suggestFrom(dawg, w, (max || 6) + 1).forEach(x => { if (x !== w && !r.includes(x)) r.push(x); });
    r = r.slice(0, max || 6); if (sugCache.size > 400) sugCache.clear(); sugCache.set(key, r); return r;
  }

  /* ---------- الفحص الكامل لنص ---------- */
  const DEF_OPT = { spelling: true, common: true, punct: true, repeat: true };
  function check(text, opt, extra) {
    const o = Object.assign({}, DEF_OPT, opt || {}); const issues = []; const covered = [];
    const add = (s, e, kind, msg, sugg, extraProps) => { const it = Object.assign({ s, e, kind, msg, sugg, w: text.slice(s, e), ign: '§' + text.slice(s, e) }, extraProps || {}); if (it.fix && sugg && sugg.length === 1) it.fixTo = sugg[0]; issues.push(it); };
    const overlap = (s, e) => covered.some(c => s < c[1] && e > c[0]);

    if (o.common) {
      PHRASES.forEach(([re, rep, msg]) => { re.lastIndex = 0; let m; while ((m = re.exec(text))) { if (m[0] === rep) continue; if (sessionIgnore.has('§' + m[0])) continue; add(m.index, m.index + m[0].length, 'rule', msg, [rep], { fix: true }); covered.push([m.index, m.index + m[0].length]); } });
    }
    let prevTok = null;
    TOKEN.lastIndex = 0; let m;
    while ((m = TOKEN.exec(text))) {
      const raw = m[0], s = m.index, e = s + raw.length;
      const before = text[s - 1] || '', after = text[e] || '';
      const pure = strip(raw);
      const adj = /[A-Za-z0-9\u0660-\u0669\u06F0-\u06F9@_\\/]/;
      const tokInfo = { s, e, key: pure };
      if (pure.length < 2 || adj.test(before) || adj.test(after) || FOREIGN_AR.test(raw) || overlap(s, e)) { prevTok = null; continue; }
      if (/[\u06A9\u06CC]/.test(raw) && o.common) { add(s, e, 'rule', 'حرف فارسي (ک/ی) بدل الحرف العربي (ك/ي)', [pure], { fix: true }); prevTok = null; continue; }
      // تكرار كلمة
      if (o.repeat && prevTok && prevTok.key === pure && /^[ \u00A0]+$/.test(text.slice(prevTok.e, s)) && pure.length >= 2 && !sessionIgnore.has('§' + raw)) {
        add(prevTok.e, e, 'repeat', 'كلمة مكرّرة: «' + raw + '»', [''], { fix: true, word: raw }); prevTok = tokInfo; continue;
      }
      prevTok = tokInfo;
      if (sessionIgnore.has(pure) || userSet.has(pure) || (extra && extra.has(pure))) continue;
      if (o.common && COMMON[pure]) {
        const colloquial = COMMON_NOTE[pure];
        add(s, e, colloquial ? 'rule' : 'spell', colloquial ? 'كلمة عامية — الفصيح في الكتب الرسمية:' : 'خطأ إملائي شائع', COMMON[pure].slice(), { fix: COMMON[pure].length === 1, ign: pure, spell: !colloquial });
        continue;
      }
      if (o.spelling && dawg && !known(pure, extra)) add(s, e, 'spell', 'خطأ إملائي محتمل', null, { spell: true, ign: pure });
    }

    if (o.punct) {
      const AR = '\\u0621-\\u064A\\u064B-\\u0652', rules = [
        [new RegExp('(?<=[' + AR + ')\\]»"”])[ \\u00A0]+(?=[،؛؟!,;?])', 'g'), '', 'مسافة زائدة قبل علامة الترقيم', false],
        [new RegExp('(?<=[' + AR + ')\\]»"”])[ \\u00A0]+(?=[.:](?:\\s|$))', 'g'), '', 'مسافة زائدة قبل علامة الترقيم', false],
        [new RegExp('(?<=[' + AR + '])[،؛؟!](?=[' + AR + '])', 'g'), null, 'ينقص فراغ بعد علامة الترقيم', true],
        [new RegExp('(?<=[' + AR + '])[.:](?=[' + AR + '])', 'g'), null, 'ينقص فراغ بعد علامة الترقيم', true],
        [new RegExp('(?<=[' + AR + '][ \\u00A0]?)[,;?](?=\\s|$|[' + AR + '])', 'g'), 'LAT', 'علامة لاتينية داخل نص عربي', false],
        [/(?<=\S)[ \u00A0]{2}(?![ \u00A0])(?=\S)/g, ' ', 'مسافتان متتاليتان — تكفي مسافة واحدة', false], // ثلاث مسافات فأكثر تُترك: هي فراغات متعمّدة للتعبئة أو المحاذاة
        [/(?<=[،؛]) ?[،؛]+/g, '', 'علامة ترقيم مكرّرة', false],
        [/(?<=[(«\[])[ \u00A0]{1,2}(?=[^ \u00A0)»\]])/g, '', 'مسافة بعد القوس الافتتاحي', false],
        [/(?<=[^ \u00A0(«\[])[ \u00A0]{1,2}(?=[)»\]])/g, '', 'مسافة قبل القوس الختامي', false]
      ];
      const LAT = { ',': '،', ';': '؛', '?': '؟' };
      rules.forEach(([re, rep, msg, needSpace]) => {
        re.lastIndex = 0; let mm;
        while ((mm = re.exec(text))) {
          if (mm[0].length === 0) { re.lastIndex++; continue; }
          const s = mm.index, e = s + mm[0].length; if (overlap(s, e)) continue;
          const ck = '§§' + text.slice(Math.max(0, s - 3), e + 3); if (sessionIgnore.has(ck)) continue;
          if (rep === 'LAT') { // لا نمسّ الأرقام/الروابط
            add(s, e, 'punct', msg, [LAT[mm[0]] + (new RegExp('[' + AR + ']').test(text[e] || '') ? ' ' : '')], { fix: true, ign: ck });
          } else if (needSpace) add(s, e, 'punct', msg, [mm[0] + ' '], { fix: true, ign: ck });
          else add(s, e, 'punct', msg, [rep], { fix: true, ign: ck });
          covered.push([s, e]);
        }
      });
    }

    issues.sort((a, b) => a.s - b.s || a.e - b.e);
    // إزالة التداخل (الأقدم يبقى)
    const res = []; let last = -1; issues.forEach(i => { if (i.s >= last) { res.push(i); last = i.e; } });
    res.forEach(i => { if (i.spell) Object.defineProperty(i, 'sugg', { get() { const v = suggest(i.w, 6); Object.defineProperty(i, 'sugg', { value: v, writable: true }); return v; }, configurable: true }); });
    return res;
  }

  /* ---------- واجهة عامة ---------- */
  App.spell = {
    load, check, suggest, strip,
    get ready() { return !!dawg; }, get error() { return loadErr; },
    userWords: () => Array.from(userSet).sort((a, b) => a.localeCompare(b, 'ar')),
    addWord(w) { const k = strip(String(w || '').trim()); if (!k || /\s/.test(k)) return false; userSet.add(k); saveUser(); return true; },
    removeWord(w) { userSet.delete(strip(w)); saveUser(); },
    ignoreKey(k) { sessionIgnore.add(k); sessionIgnore.add(strip(k)); },
    clearIgnored() { sessionIgnore.clear(); },
    reloadUser: loadUser,
    _Dawg: Dawg, _suggestFrom: suggestFrom, _setDawg(d) { dawg = d; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = App.spell;
})(typeof window !== 'undefined' ? window : globalThis);
