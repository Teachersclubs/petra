/* ===== الحالة العامة، الحفظ المحلي، أدوات التاريخ ===== */
(function (g) {
  'use strict';
  const KEY = 'teachers-clubs-editor:v2';

  const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  function todayISO() {
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function parseISO(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3], 12);
  }

  /** مثال: الاثنين، 09 نوفمبر 2026 */
  function formatGregorian(iso) {
    const d = parseISO(iso);
    if (!d) return '';
    return DAYS[d.getDay()] + '، ' + String(d.getDate()).padStart(2, '0') + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }

  /** التاريخ الهجري (أم القرى) مثال: 30 جمادى الأولى 1448 */
  /** سطر التاريخ على الشهادة: «التاريخ: 23 نوفمبر 2026م الموافق 12 جمادى الآخرة 1448هـ» */
  function certDateText(d) {
    const g = parseISO(d.date); if (!g) return '';
    const h = (d.hijri || '').trim() || formatHijri(d.date);
    return 'التاريخ: ' + g.getDate() + ' ' + MONTHS[g.getMonth()] + ' ' + g.getFullYear() + 'م' + (h ? ' الموافق ' + h + 'هـ' : '');
  }
  function formatHijri(iso) {
    const d = parseISO(iso);
    if (!d) return '';
    try {
      const parts = new Intl.DateTimeFormat('ar-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }).formatToParts(d);
      const get = t => (parts.find(p => p.type === t) || {}).value || '';
      return get('day') + ' ' + get('month') + ' ' + get('year');
    } catch (e) { return ''; }
  }

  const FONTS = [
    ['Simplified Arabic', 'Simplified Arabic (عربي مبسّط)'],
    ['Traditional Arabic', 'Traditional Arabic (عربي تقليدي)'],
    ['Sakkal Majalla', 'Sakkal Majalla (سكّال مجلّة)'],
    ['Arabic Typesetting', 'Arabic Typesetting (ويندوز)'],
    ['Andalus', 'Andalus (أندلس — ويندوز)'],
    ['Segoe UI', 'Segoe UI'],
    ['Tahoma', 'Tahoma'],
    ['Arial', 'Arial'],
    ['Times New Roman', 'Times New Roman'],
    ['Calibri', 'Calibri'],
    ['Al-Mohanad', 'المهند — Al-Mohanad (يظهر إن كان مثبّتًا على جهازك)'],
    ['Al-Mohanad Bold', 'المهند عريض — Al-Mohanad Bold (جهازك)'],
    ['Al-Mohanad Heavy', 'المهند ثقيل — Al-Mohanad Heavy (جهازك)'],
    ['Afeesh', 'أفيش — Afeesh (قالب الشهادة)'],
    ['29LT Azer Bold', '29LT أزر — Azer Bold (قالب الشهادة)'],
    ['FS Albert Arabic', 'FS ألبرت — FS Albert Arabic (قالب الشهادة)'],
    ['FS Albert Arabic Bold', 'FS ألبرت عريض — FS Albert Arabic Bold'],
    ['MediaPro Medium', 'ميديا برو — MediaPro Medium (قالب الشهادة)'],
    ['Thmanyah Sans', 'ثمانية سانس — Thmanyah Sans (من الإنترنت)'],
    ['Thmanyah Serif Text', 'ثمانية سيريف نص — Thmanyah Serif Text (من الإنترنت)'],
    ['Thmanyah Serif Display', 'ثمانية سيريف عناوين — Thmanyah Serif Display (من الإنترنت)'],
    ['Al Jazeera', 'الجزيرة — Al Jazeera (من الإنترنت)'],
    ['Cairo', 'Cairo (القاهرة — مضمَّن)'],
    ['Tajawal', 'Tajawal (تجوّل — مضمَّن)'],
    ['Almarai', 'Almarai (المراعي — مضمَّن)'],
    ['IBM Plex Sans Arabic', 'IBM Plex Sans Arabic (مضمَّن)'],
    ['Amiri', 'Amiri (أميري — نسخ تقليدي، مضمَّن)'],
    ['Noto Naskh Arabic', 'Noto Naskh Arabic (نسخ — مضمَّن)'],
    ['Reem Kufi', 'ريم كوفي — Reem Kufi (كوفي عصري)'] ,
    ['Aref Ruqaa', 'عارف رقعة — Aref Ruqaa (خط رقعة)'] ,
    ['El Messiri', 'المسيري — El Messiri (فاخر)'] ,
    ['Lalezar', 'لالزار — Lalezar (عناوين عريضة)'] ,
    ['Markazi Text', 'مركزي — Markazi Text (نسخ كتابي)'] ,
    ['Scheherazade New', 'شهرزاد — Scheherazade New (نسخ تقليدي)'] ,
    ['Katibeh', 'كاتبة — Katibeh (ثلث تزييني)'] ,
    ['Harmattan', 'هرمتان — Harmattan (نسخ أنيق)'] ,
    ['Mada', 'مدى — Mada (واضح حديث)'] ,
    ['Changa', 'تشانجا — Changa (عصري)'] ,
    ['Noto Kufi Arabic', 'نوتو كوفي — Noto Kufi Arabic'] ,
    ['Vazirmatn', 'وزير — Vazirmatn (حديث نظيف)'] ,
    ['Rakkas', 'رقّاص — Rakkas (عناوين زخرفية)'] ,
    ['Lemonada', 'ليمونادة — Lemonada (ودّي)'] ,
    ['Readex Pro', 'ريدكس — Readex Pro (حديث)'] ,
    ['Alyamama', 'اليمامة — Alyamama (نسخ إعلاني، مضمَّن)'],
    ['Alyamama Light', 'اليمامة خفيف — Alyamama Light'],
    ['Alyamama SemiBold', 'اليمامة شبه عريض — Alyamama SemiBold'],
    ['Alyamama ExtraBold', 'اليمامة عريض جدًا — Alyamama ExtraBold'],
    ['Alyamama Black', 'اليمامة أسود — Alyamama Black'],
    ['Zain', 'زين — Zain (حديث، مضمَّن)'],
    ['Zain ExtraLight', 'زين خفيف جدًا — Zain ExtraLight'],
    ['Zain Light', 'زين خفيف — Zain Light'],
    ['Zain ExtraBold', 'زين عريض جدًا — Zain ExtraBold'],
    ['Zain Black', 'زين أسود — Zain Black'],
    ['Amiri Quran', 'أميري قرآن — Amiri Quran (خط المصحف، مضمَّن)'],
    ['AlMohanad', 'المهند (أربيس) — AlMohanad (مضمَّن)'],
    ['FreeSerif', 'فري سيريف — FreeSerif (عربي + لاتيني، مضمَّن)'],
    ['FreeSans', 'فري سانس — FreeSans (لاتيني فقط)'],
    ['FreeMono', 'فري مونو — FreeMono (لاتيني، أحادي المسافة)']
  ];

  function person() {
    return {
      name: '', signImg: '', stampImg: '', showSign: true, showStamp: true, signAR: 0, stampAR: 0,
      pos: { sign: { x: 0, y: 0 }, stamp: { x: 0, y: 0 }, name: { x: 0, y: 0 } }
    };
  }

  const ASSIGN_TOKEN = '[تاريخ التكليف]';
  const ASSIGN_BODY = '<p>قررت تكليفك بالقيام بأعمال ................ في نادي ................ وذلك اعتبارًا من تاريخ ' + ASSIGN_TOKEN + ' ولمدة (   ) يومًا، وبأجرة يومية مقدارها (   ) دنانير فقط لا غير.</p>';
  const CLAIM_BODY = '<p>يطلب لي من النادي مبلغ وقدره (   ) دينار، وذلك لقاء عملي بأعمال ................ في نادي ................ خلال الفترة من    /   /       لغاية    /   /       بواقع (   ) يومًا.</p>';

  /** خط مستقل لكل نص في «كتاب للوزارة» و«الكتاب الداخلي» (فارغ = الخط الافتراضي للمستند) */
  const LETTER_FONT_KEYS = ['fontHead', 'fontNum', 'fontTo', 'fontSub', 'fontSalam', 'fontBody', 'fontClose', 'fontSign'];
  const letterFontDefaults = () => LETTER_FONT_KEYS.reduce((o, k) => { o[k] = ''; return o; }, {});
  function letterDefaults(internal) {
    return {
      subX: 0, subY: 0, subAlign: 'right', subPos: 'beside', subLine: 'word', subLineStyle: 'solid', salam: true, salamAlign: 'right', salamX: 0, salamY: 0,
      number: '', date: todayISO(), dateManual: false, showHijri: true, hijri: '', hijriManual: false,
      to0: !internal, to1: !internal, to3: !internal, to2: !internal,
      toDir: !!internal, dirName: '', toCustom: '',
      subject: '', body: '', showHead: false, showManager: true
    };
  }

  /** مستند صرف: كتاب إلى أمين الصندوق بقرار الهيئة الإدارية + قائمة أعضاء (صفة واسم لكل عضو) */
  const DSB_MEMBERS = [['رئيس الهيئة الإدارية', 1], ['عضو', 0], ['عضو', 0], ['نائب الرئيس', 1], ['أمين السر', 0], ['عضو', 0]];
  function dsbMember(title, bold) { return { title: title || '', name: '', bold: !!bold }; }
  function disburseDefaults() {
    return Object.assign({
      subX: 0, subY: 0, subAlign: 'right', subPos: 'beside', subLine: 'word', subLineStyle: 'solid', salam: true, salamAlign: 'right', salamX: 0, salamY: 0,
      number: '', date: todayISO(), dateManual: false, showHijri: true, hijri: '', hijriManual: false,
      to: 'السيد أمين الصندوق المحترم', subject: 'قرار صرف',
      decisionNo: '', meetingNo: '', meetingDate: '', meetingDateText: '',
      showArt7: true, amount: '', reason: '',
      showClosing: true, closing: 'واقبلوا فائق الاحترام',
      cols: 3, signGap: 9, boldVals: true, blankW: 38, extra: '',
      members: DSB_MEMBERS.map(m => dsbMember(m[0], m[1]))
    }, letterFontDefaults());
  }

  /** الوفد المشارك: كشف أسماء الوفد (مرافقون إداريون + لاعبون) */
  const DG_ROLES = ['لاعب', 'لاعبة', 'مشارك', 'مشاركة', 'مدرب', 'عضو هيئة إدارية', 'مدير نادي', 'إداري', 'أمين صندوق', 'سائق', 'معالج'];
  const DG_STD = {
    admins: ['no', 'name', 'ministryNo', 'nationalNo', 'role'],
    players: ['no', 'name', 'ministryNo', 'memberNo', 'nationalNo', 'joinDate', 'duration', 'role']
  };
  function dgAdmin(role) { return { name: '', ministryNo: '', nationalNo: '', role: role || '', game: '', x: {} }; }
  function dgPlayer(role) { return { name: '', ministryNo: '', memberNo: '', nationalNo: '', joinDate: '', role: role || '', game: '', x: {} }; }
  function leaveDefaults() {
    return {
      name: '', job: '', admin: 'إدارة شؤون المعلمين والطلبة', dept: 'مديرية النشاطات المدرسية', section: 'أندية المعلمين والعاملين', club: '',
      place: 'in', address: '', phone: '',
      start: '', end: '', startTime: '00:00', endTime: '23:59', days: '', daysManual: false,
      date: todayISO(), dateManual: false
    };
  }
  function delegationDefaults() {
    return {
      subX: 0, subY: 0, subAlign: 'right', subPos: 'beside', subLine: 'word', subLineStyle: 'solid', salam: true, salamAlign: 'right', salamX: 0, salamY: 0, number: '', date: todayISO(), dateManual: false, showHijri: true, hijri: '', hijriManual: false,
      to0: false, to1: false, to3: false, to2: false, toCustom: '',
      subject: '',
      kind: 'qualifiers', kindName: 'المربع الذهبي لبطولة كرة القدم', eventName: 'دورة ميلاد القائد الثالثة والعشرين', venue: 'مدينة العقبة',
      showIntro: true, introText: '', body: '',
      showAdmins: true, titleAdmin: 'المرافقين الاداريين',
      showPlayers: true, titlePlayers: 'أسماء اللاعبين المشاركين',
      showDays: true, fitOne: true,
      colsAdmins: DG_STD.admins.slice(), colsPlayers: DG_STD.players.slice(), customAdmins: [], customPlayers: [],
      admins: Array.from({ length: 5 }, () => dgAdmin()),
      players: Array.from({ length: 8 }, () => dgPlayer()),
      showClosing: false, showHead: false, showManager: true
    };
  }

  const CERT_TEXT_OLD = 'نتقدم لكم بخالص الشكر والتقدير على جهودكم المتميزة وعطائكم المستمر، متمنين لكم دوام التوفيق والنجاح.';

  /* ---- قالب الشهادة الذهبي (من ملف PowerPoint): عناصره بالمليمتر على ورقة 297×210 ---- */
  const T2_TXT_DEF = {
    body: 'يتقدم نادي معلمي البترا إليكم بخالص الشكر وعظيم التقدير، تثميناً لجهودكم المخلصة ومبادرتكم المتميزة في إعداد وتنفيذ هذه المبادرة، وما بذلتموه من وقت وجهد واهتمام في سبيل إنجاحها وتحقيق أهدافها.\nوإننا إذ نقدر لكم هذا العطاء، فإننا نعتز بمثل هذه المبادرات التي تجسد روح المسؤولية والانتماء، وتعكس حرصكم على خدمة الأسرة التربوية وتعزيز أواصر التعاون والتواصل بين أعضائها.',
  };
  const T2_SPEC = [
    { id: 'logo', k: 'img', label: 'شعار النادي', cx: 79.4, y: 19.7, w: 34.3, ar: 1, wmin: 10, wmax: 90 },
    { id: 'emblem', k: 'img', label: 'شعار الوزارة', cx: 240.4, y: 19.7, w: 34.9, ar: 0.987, wmin: 10, wmax: 90 },
    { id: 'title', k: 'txt', label: 'عنوان الشهادة', cx: 159.6, y: 23.8, w: 107.6, s: 48.25, f: 'Afeesh', c: '#3a3a3a', b: false, t: 'شهادة شكر وتقدير' },
    { id: 'lead', k: 'txt', label: 'الجملة التمهيدية', cx: 148.5, y: 60.3, w: 270, s: 26.7, f: 'Afeesh', c: '#3a3a3a', b: false, t: '' },
    { id: 'name', k: 'txt', label: 'اسم المكرَّم', cx: 141.7, y: 85.2, w: 287, s: 29.2, f: 'MediaPro Medium', c: '#b7963b', b: true, t: '' },
    { id: 'divider', k: 'img', label: 'الفاصل الزخرفي', cx: 148.5, y: 100.2, w: 138.3, ar: 0.0218, wmin: 20, wmax: 260 },
    { id: 'body', k: 'txt', label: 'نص الشهادة', cx: 143.1, y: 106.3, w: 237.8, s: 15.5, f: '29LT Azer Bold', c: '#3a3a3a', b: true, t: T2_TXT_DEF.body },
    { id: 'thanks', k: 'txt', label: 'عبارة الختام', cx: 149.6, y: 145.2, w: 171.6, s: 20.8, f: '29LT Azer Bold', c: '#3a3a3a', b: true, t: 'مع خالص الشكر والامتنان' },
    { id: 'seal', k: 'img', label: 'الميدالية الذهبية', cx: 153.0, y: 160.2, w: 22.7, ar: 1, wmin: 8, wmax: 60 },
    { id: 'date', k: 'txt', label: 'التاريخ (ميلادي وهجري)', cx: 73.5, y: 187, w: 100, s: 11, f: 'FS Albert Arabic', c: '#3a3a3a', b: false, t: '' },
    { id: 'sign', k: 'sign', label: 'التوقيعات (رئيس الهيئة والمدير)', cx: 148.5, y: 158, w: 213 }
  ];
  function t2Defaults() {
    const o = { q_honor: 'السيدة', q_suffix: true };
    T2_SPEC.forEach(e => {
      o['q_' + e.id + '_on'] = true; o['q_' + e.id + '_x'] = 0; o['q_' + e.id + '_y'] = 0; o['q_' + e.id + '_w'] = e.w;
      if (e.k === 'txt') { o['q_' + e.id + '_s'] = e.s; o['q_' + e.id + '_f'] = e.f; o['q_' + e.id + '_c'] = e.c; o['q_' + e.id + '_b'] = e.b; o['q_' + e.id + '_t'] = e.t; }
      if (e.k === 'line') o['q_' + e.id + '_c'] = e.c;
    });
    o.q_ver = 2;
    return o;
  }
  function certDefaults() {
    return Object.assign(t2Defaults(), {
      tpl: 'classic', kind: 'thanks', customTitle: '', clubText: '', name: '',
      leadOn: true, leadText: '', honorific: 'المعلم', gender: 'auto', honorSep: '', honorOv: '{}', textAuto: true, bodyAuto: true, activity: '', genV: false,
      text: 'تقديراً للجهود المبذولة والعطاء المتميز، متمنين دوام التوفيق والنجاح.',
      copiesOn: false, copiesText: '',
      logoShow: true, logoSize: 38, logoX: 0, logoY: 0,
      clubX: 0, clubY: 0, clubSize: 26, clubFont: '', clubColor: '#1f2233',
      titleX: 0, titleY: 0, titleSize: 46, titleFont: '', titleColor: '#9a7425',
      textX: 0, textY: 0, textSize: 18, textFont: '', textColor: '#1f2233', textBold: false, textAlign: 'center',
      nameX: 0, nameY: 0, nameSize: 20, nameFont: '', nameColor: '#1f2233', nameBold: true,
      mainX: 0, mainY: 0, mainSize: 18, mainFont: '', mainColor: '#1f2233', mainBold: false,
      stampOver: false, stampOverX: 0, stampOverY: 0, dpi: 300,
      showHead: false, showManager: true,
      dateOn: true, date: todayISO(), dateManual: false, hijri: '', hijriManual: false,
      dateX: -76, dateY: 0, dateSize: 11, dateFont: '', dateColor: '#3a3a3a', dateBold: false
    });
  }
  function membersDefaults() {
    return {
      subX: 0, subY: 0, subAlign: 'right', subPos: 'beside', subLine: 'word', subLineStyle: 'solid', salam: true, salamAlign: 'right', salamX: 0, salamY: 0,
      number: '', date: todayISO(), dateManual: false, showHijri: true, hijri: '', hijriManual: false,
      to0: false, to1: false, to3: false, to2: false, toCustom: '',
      subject: 'الانتساب الجديد/الاقتطاع الشهري', amount: 'دينار واحد',
      showIntro: true, introText: '', body: '', tableTitle: '', fitOne: false,
      rows: Array.from({ length: 5 }, () => mbRow()),
      showClosing: false, showHead: false, showManager: true
    };
  }
  function mbRow() { return { name: '', ministryNo: '', nationalNo: '' }; }
  const AR_DIG = { '٠': 0, '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٧': 7, '٨': 8, '٩': 9, '۰': 0, '۱': 1, '۲': 2, '۳': 3, '۴': 4, '۵': 5, '۶': 6, '۷': 7, '۸': 8, '۹': 9 };
  /** يحوّل النص المنسوخ إلى صفوف: الرقم الوطني = 10 أرقام، الرقم الوزاري = رقم آخر، والباقي الاسم */
  function parseMembers(text) {
    const out = [];
    String(text || '').replace(/[٠-٩۰-۹]/g, c => AR_DIG[c]).split(/\r?\n/).forEach(raw => {
      let line = raw.replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '').trim();
      if (!line) return;
      let nat = '', min = '';
      // رقم تسلسلي في بداية السطر (1- أو 1. أو 1) أو 1 ثم اسم)
      line = line.replace(/^\d{1,3}\s*[-.)\u060C:،]\s*(?=\S)/, '').replace(/^\d{1,3}\s+(?=[^\d\s])/, '');
      line = line.replace(/\d[\d ]*\d|\d/g, m => {
        const t = m.replace(/ /g, '');
        if (!nat && t.length === 10) { nat = t; return ' '; }
        const parts = m.split(/ +/);
        parts.forEach(x => { if (!nat && x.length === 10) nat = x; else if (!min && x.length >= 3) min = x; });
        return ' ';
      });
      const name = line.replace(/[\t,;|\u060C\u061B:/\\\-–—_.()\[\]]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (name || nat || min) out.push({ name, ministryNo: min, nationalNo: nat });
    });
    return out;
  }

  function defaults() {
    return {
      v: 2,
      activeDoc: 'letter',
      clubName: '',
      font: 'Tajawal', fontV3: 1,
      bodySize: 14,
      lineHeight: 1.5,
      logoSize: 24,
      headerScale: 100,
      wmShow: true, wmOpacity: 1.5, wmSize: 60,
      onePage: false,
      logoSeeded: false,
      logoV2: false,
      wmOpV3: false, wmOpV4: false, headOptV1: false,
      ministrySeeded: false,
      logos: {
        ministry: { show: true, data: '' },
        club: { show: true, data: '' }
      },
      footer: {
        show: true, line: true, lineWidth: 1,
        name: '', nameSize: 12, nameAlign: 'center', nameBold: true,
        phone: '', whatsapp: '', email: '', facebook: '', website: '', address: '', fax: '', social: '', extra: '',
        font: 'Tajawal', size: 10, align: 'center', color: '#222222', bold: false,
        icons: { phone: true, whatsapp: true, email: true, facebook: true, location: true, web: true },
        iconSize: 10, iconPos: 'before', gap: 5
      },
      people: {
        head: person(), manager: person(),
        signSize: 16, stampSize: 22, stampPos: 'right', removeBg: true, bgLevel: 'auto',
        mode: 'below', modeV2: 1, gapName: 2, gapImg: 2, protect: true
      },
      send: { email: '', whatsapp: '', format: 'pdf', subject: '', message: '', mailApp: 'gmail', useShare: false },
      theme: '',
      letter: Object.assign(letterDefaults(false), letterFontDefaults()),
      internal: Object.assign(letterDefaults(true), letterFontDefaults()),
      thanks: Object.assign(letterDefaults(false), { toText: '', copiesOn: false, copiesText: '', toX: 0, toY: 0 }),
      assign: Object.assign(letterDefaults(true), {
        who: 'السيدة', assignee: '', assignDate: todayISO(), assignDateText: '', body: ASSIGN_BODY,
        showClosing: false, showFinance: true, financeText: ''
      }),
      claim: {
        number: '', date: todayISO(), dateManual: false, showHijri: false, hijri: '', hijriManual: false, showDateRow: false,
        title: 'مطالبة مالية', subject: '', body: CLAIM_BODY, showClosing: true, closing: 'وتفضلوا بقبول فائق الاحترام',
        owner: '', lblOwner: 'صاحب الاستحقاق:', lblSign: 'التوقيع:', lblDate: 'التاريخ:',
        showClaimDate: true, claimDate: '', claimDateText: '', showHead: false, showManager: false
      },
      leave: leaveDefaults(),
      disburse: disburseDefaults(),
      delegation: delegationDefaults(),
      members: membersDefaults(),
      cert: certDefaults(),
      circular: {
        subX: 0, subY: 0, subAlign: 'right', subPos: 'beside', subLine: 'word', subLineStyle: 'solid', salam: true, salamAlign: 'right', salamX: 0, salamY: 0,
        number: '', subject: '', body: '',
        date: todayISO(), dateManual: false, showDate: true, showHijri: true, hijri: '', hijriManual: false,
        showNumUnder: false, showTitleNum: true,
        lineShow: true, lineWidth: 1.5, lineStyle: 'solid', lineColor: '#000000', lineBefore: 3, lineAfter: 3, linePct: 100,
        titleSize: 17, titleAlign: 'center', titleCustom: '',
        bodyFont: '', bodySize: 0, bodyAlign: 'justify',
        showHead: false, showManager: true
      }
    };
  }

  function merge(base, over) {
    if (over === null || typeof over !== 'object' || Array.isArray(over)) return base;
    Object.keys(base).forEach(k => {
      if (!(k in over)) return;
      if (base[k] !== null && typeof base[k] === 'object' && !Array.isArray(base[k])) base[k] = merge(base[k], over[k]);
      else if (typeof over[k] === typeof base[k]) base[k] = over[k];
    });
    return base;
  }

  /** ترحيل بيانات النسخة الأولى (v1) إلى البنية الجديدة */
  function migrate(raw) {
    if (!raw || typeof raw !== 'object') return {};
    if (raw.v >= 2) {
      const r = JSON.parse(JSON.stringify(raw));
      if (!r.fontV3) { r.font = 'Tajawal'; if (r.footer) r.footer.font = 'Tajawal'; r.fontV3 = 1; }
      if (r.people && !r.people.modeV2) { r.people.mode = 'below'; r.people.modeV2 = 1; }
      ['letter', 'internal', 'thanks', 'circular', 'assign', 'claim', 'delegation', 'members', 'cert'].forEach(k => {
        const d = r[k]; if (!d || d.showHead !== undefined) return;
        const who = d.signer || d.signWho || 'manager';
        d.showHead = who === 'head' || who === 'both'; d.showManager = who === 'manager' || who === 'both';
      });
      ['letter', 'internal', 'delegation', 'members'].forEach(k => { const d = r[k]; if (d && !('to3' in d) && 'to1' in d) d.to3 = d.to1; });
      return r;
    }
    const o = JSON.parse(JSON.stringify(raw));
    o.people = o.people || { head: {}, manager: {} };
    o.font = 'Tajawal'; if (o.footer) o.footer.font = 'Tajawal'; o.fontV3 = 1;
    if (!o.people.modeV2) { o.people.mode = 'below'; o.people.modeV2 = 1; }
    const L = o.letter || {}, C = o.circular || {};
    const key = L.signTitle === 'رئيس الهيئة الإدارية' ? 'head' : 'manager';
    if (L.signName) o.people[key].name = L.signName;
    if (L.signImg) { o.people[key].signImg = L.signImg; o.people[key].showSign = L.signShow !== false; }
    if (C.headName && !o.people.head.name) o.people.head.name = C.headName;
    if (C.managerName && !o.people.manager.name) o.people.manager.name = C.managerName;
    if (o.letter) { o.letter.showHead = key === 'head'; o.letter.showManager = key !== 'head'; }
    if (o.circular && o.circular.number != null) o.circular.date = App_todayISO();
    if (o.font === 'Tahoma') o.font = 'Simplified Arabic';
    if (o.footer && o.footer.font === 'Tahoma') o.footer.font = 'Simplified Arabic';
    if (o.bodySize === 13) o.bodySize = 14;
    if (o.footer && o.footer.size === 9) o.footer.size = 10;
    o.v = 2;
    return o;
  }
  function App_todayISO() { return todayISO(); }

  function build(raw) {
    const d = defaults();
    merge(d, migrate(raw));
    // شعار الأندية الافتراضي: يُضاف مرة واحدة فقط، فإن أزاله المستخدم لا يعود
    if (!d.logoSeeded) {
      if (!d.logos.club.data && g.DEFAULT_CLUB_LOGO) { d.logos.club.data = g.DEFAULT_CLUB_LOGO; d.logos.club.show = true; }
      d.logoSeeded = true;
    }
    // استبدال شعار الأندية بالشعار الجديد (مرة واحدة فقط؛ بعدها يبقى ما يختاره المستخدم)
    if (!d.logoV2) {
      if (g.DEFAULT_CLUB_LOGO) { d.logos.club.data = g.DEFAULT_CLUB_LOGO; d.logos.club.show = true; }
      d.logoV2 = true;
    }
    // شفافية العلامة المائية الافتراضية الجديدة = 3 (تُطبَّق مرة واحدة، وبعدها يبقى ما يختاره المستخدم)
    if (!d.wmOpV3) { d.wmOpacity = 3; d.wmOpV3 = true; }
    // تخفيف ظهور العلامة المائية أكثر: الافتراضي الجديد 1.5٪ (مرة واحدة؛ وبعدها يبقى ما يختاره المستخدم، وأدنى قيمة 0.5٪)
    if (!d.wmOpV4) { d.wmOpacity = 1.5; d.wmOpV4 = true; }
    // «إظهار رئيس الهيئة الإدارية» لم يعد محدّدًا افتراضيًا: يُلغى التحديد القديم مرة واحدة فقط، وبعدها يبقى ما يختاره المستخدم
    if (!d.headOptV1) {
      ['letter', 'internal', 'thanks', 'circular', 'assign', 'claim', 'delegation', 'members', 'cert'].forEach(k => { if (d[k]) d[k].showHead = false; });
      d.headOptV1 = true;
    }
    // شعار الوزارة الافتراضي (مرة واحدة فقط)
    if (!d.ministrySeeded) {
      if (!d.logos.ministry.data && g.DEFAULT_MINISTRY_LOGO) { d.logos.ministry.data = g.DEFAULT_MINISTRY_LOGO; d.logos.ministry.show = true; }
      d.ministrySeeded = true;
    }
    // الشعاران ثابتان: لا يُستبدلان ولا يُزالان ولا يُخفيان؛ يتحكم المستخدم بحجمهما فقط
    if (g.DEFAULT_CLUB_LOGO) { d.logos.club.data = g.DEFAULT_CLUB_LOGO; }
    if (g.DEFAULT_MINISTRY_LOGO) { d.logos.ministry.data = g.DEFAULT_MINISTRY_LOGO; }
    d.logos.club.show = true; d.logos.ministry.show = true;
    const known = f => FONTS.some(x => x[0] === f);
    if (!known(d.font)) d.font = 'Tajawal';
    if (!known(d.footer.font)) d.footer.font = 'Tajawal';
    if (d.circular.bodyFont && !known(d.circular.bodyFont)) d.circular.bodyFont = '';
    ['letter', 'internal', 'disburse'].forEach(t => LETTER_FONT_KEYS.forEach(k => { if (d[t][k] && !known(d[t][k])) d[t][k] = ''; }));
    if (!d.letter.hijri && !d.letter.hijriManual) d.letter.hijri = formatHijri(d.letter.date);
    if (!d.internal.hijri && !d.internal.hijriManual) d.internal.hijri = formatHijri(d.internal.date);
    if (!d.thanks.hijri && !d.thanks.hijriManual) d.thanks.hijri = formatHijri(d.thanks.date);
    if (!d.assign.hijri && !d.assign.hijriManual) d.assign.hijri = formatHijri(d.assign.date);
    if (!d.claim.hijri && !d.claim.hijriManual) d.claim.hijri = formatHijri(d.claim.date);
    if (!d.disburse.hijri && !d.disburse.hijriManual) d.disburse.hijri = formatHijri(d.disburse.date);
    { const ds = d.disburse, rm = raw && raw.disburse && raw.disburse.members;
      ds.members = Array.isArray(rm) ? rm.filter(r => r && typeof r === 'object').map(r => ({ title: typeof r.title === 'string' ? r.title : '', name: typeof r.name === 'string' ? r.name : '', bold: !!r.bold })) : ds.members;
      ds.cols = [2, 3, 4].includes(+ds.cols) ? +ds.cols : 3;
      ds.signGap = Math.max(0, Math.min(40, +ds.signGap || 0));
      ds.blankW = Math.max(15, Math.min(100, +ds.blankW || 38)); }
    ['admins', 'players'].forEach(k => {
      const mk = k === 'admins' ? dgAdmin : dgPlayer, a = d.delegation[k];
      d.delegation[k] = (Array.isArray(a) ? a : []).filter(r => r && typeof r === 'object').map(r => { const o = mk(); Object.keys(o).forEach(f => { if (f !== 'x' && typeof r[f] === 'string') o[f] = r[f]; }); if (r.x && typeof r.x === 'object') Object.keys(r.x).forEach(c => { if (typeof r.x[c] === 'string') o.x[c] = r.x[c]; }); return o; });
      const ck = k === 'admins' ? 'colsAdmins' : 'colsPlayers', uk = k === 'admins' ? 'customAdmins' : 'customPlayers', dl = d.delegation;
      dl[uk] = (Array.isArray(dl[uk]) ? dl[uk] : []).filter(c => c && typeof c.id === 'string' && typeof c.label === 'string');
      const ok = new Set(DG_STD[k].concat(dl[uk].map(c => c.id)));
      let ids = Array.isArray(dl[ck]) ? dl[ck].filter(id => ok.has(id)) : DG_STD[k].slice();
      dl[ck] = ids.length ? ids : DG_STD[k].slice();
    });
    d.members.rows = (Array.isArray(d.members.rows) ? d.members.rows : []).filter(r => r && typeof r === 'object').map(r => { const o = mbRow(); Object.keys(o).forEach(f => { if (typeof r[f] === 'string') o[f] = r[f]; }); return o; });
    // القالب الذهبي: التوقيعات من إعدادات الموقع بدل أسماء الملف، والختم الافتراضي محذوف (مرة واحدة)
    if (!(raw && raw.cert && raw.cert.q_ver)) { d.cert.q_ver = 2; }
    { const rc = (raw && raw.cert) || {}, c = d.cert;
      if (rc.nameSize == null) { c.nameSize = Math.round((+rc.textSize || 18) * 1.12); c.nameColor = rc.textColor || c.nameColor; c.nameFont = rc.textFont || ''; }
      if (rc.mainSize == null) { c.mainSize = +rc.textSize || 18; c.mainColor = rc.textColor || c.mainColor; c.mainFont = rc.textFont || ''; c.mainBold = !!rc.textBold; } }
    if (d.cert.text === CERT_TEXT_OLD) d.cert.text = certDefaults().text;
    // المخاطبة التلقائية: من لم يعدّل النص الافتراضي يحصل على النص التلقائي، ومن عدّله يبقى نصه كما كتب (مرة واحدة)
    if (!d.cert.genV) { const c = d.cert; c.genV = true; c.textAuto = !String(c.text || '').trim() || c.text === certDefaults().text; c.bodyAuto = !c.q_body_t || c.q_body_t === T2_TXT_DEF.body; }
    ['clubFont', 'titleFont', 'textFont', 'nameFont', 'mainFont'].forEach(k => { if (d.cert[k] && !known(d.cert[k])) d.cert[k] = ''; });
    if (d.members.amount === 'دينارا واحدا') d.members.amount = 'دينار واحد';
    if (d.delegation.kindName === 'كرة القدم للمربع الذهبي لدورة ميلاد القائد 23') d.delegation.kindName = 'المربع الذهبي لبطولة كرة القدم';
    if (!d.cert.hijri && !d.cert.hijriManual) d.cert.hijri = formatHijri(d.cert.date);
    if (!d.members.hijri && !d.members.hijriManual) d.members.hijri = formatHijri(d.members.date);
    if (d.leave && d.leave.section === 'قسم أندية المعلمين والعاملين') d.leave.section = 'أندية المعلمين والعاملين';
    if (!d.delegation.hijri && !d.delegation.hijriManual) d.delegation.hijri = formatHijri(d.delegation.date);
    if (!d.circular.hijri && !d.circular.hijriManual) d.circular.hijri = formatHijri(d.circular.date);
    return d;
  }

  /* ---------- التخزين الدائم: IndexedDB مع احتياط localStorage ---------- */
  const DB = 'teachers-clubs-editor', STORE = 'kv';
  function openDb() {
    return new Promise((res, rej) => {
      if (!g.indexedDB) return rej(new Error('no idb'));
      const rq = indexedDB.open(DB, 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore(STORE);
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => rej(rq.error);
    });
  }
  function idbGet(db, k) { return new Promise((res, rej) => { const r = db.transaction(STORE).objectStore(STORE).get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
  function idbSet(db, k, v) { return new Promise((res, rej) => { const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); }

  let db = null;
  async function loadAsync() {
    let raw = null, att = null;
    try { db = await openDb(); raw = await idbGet(db, 'state'); att = await idbGet(db, 'attachments'); } catch (e) { db = null; }
    if (!raw) {
      try { const s = localStorage.getItem(KEY) || localStorage.getItem('teachers-clubs-editor:v1'); if (s) raw = JSON.parse(s); } catch (e) { /* تجاهل */ }
    }
    try { if (navigator.storage && navigator.storage.persist) App_persisted = await navigator.storage.persist(); } catch (e) { /* تجاهل */ }
    return { state: build(raw), attachments: att };
  }
  let App_persisted = false;

  let saveTimer = null, saveFailed = false;
  function save(state) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => flush(state), 250);
  }
  async function flush(state) {
    const att = g.App.attach && g.App.attach.store ? g.App.attach.store : null;
    try {
      if (db) {
        await idbSet(db, 'state', JSON.parse(JSON.stringify(state)));
        if (att) await idbSet(db, 'attachments', JSON.parse(JSON.stringify(att)));
      } else {
        localStorage.setItem(KEY, JSON.stringify(state));
      }
      saveFailed = false; g.App.lastSaved = Date.now();
    } catch (e) {
      if (!saveFailed && g.toast) g.toast('تعذّر الحفظ التلقائي (التخزين ممتلئ أو معطّل في المتصفح)');
      saveFailed = true;
    }
  }
  async function wipe() {
    try { localStorage.removeItem(KEY); localStorage.removeItem('teachers-clubs-editor:v1'); } catch (e) { /* تجاهل */ }
    if (db) { db.close(); await new Promise(r => { const q = indexedDB.deleteDatabase(DB); q.onsuccess = q.onerror = q.onblocked = () => r(); }); }
  }

  function getPath(obj, path) { return path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj); }
  function setPath(obj, path, val) {
    const ks = path.split('.'); const last = ks.pop();
    const t = ks.reduce((o, k) => o[k], obj); t[last] = val;
  }

  g.App = Object.assign(g.App || {}, {
    leaveDefaults, disburseDefaults, dsbMember, LETTER_FONT_KEYS, KEY, FONTS, T2_SPEC, T2_TXT_DEF, defaults, build, loadAsync, save, flush, wipe, getPath, setPath, migrate,
    isPersisted: () => App_persisted,
    todayISO, certDateText, formatGregorian, formatHijri, DG_ROLES, DG_STD, dgAdmin, dgPlayer, mbRow, parseMembers, ASSIGN_TOKEN, ASSIGN_BODY, CLAIM_BODY
  });
})(window);
