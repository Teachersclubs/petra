/* ===== واجهة المدقق الإملائي واللغوي داخل صندوق الكتابة (تبويب «مراجعة») =====
   - تسطير موجي أحمر للإملاء وأزرق للغة والترقيم عبر CSS Custom Highlight API (لا يغيّر محتوى النص ولا يظهر في المعاينة/الطباعة).
   - قائمة سياق (كليك يمين / ضغطة مطوّلة) فيها الاقتراحات، ولوحة «مراجعة الأخطاء» خطأ بخطأ، وقاموس شخصي، وخيارات.
   - المحرّك في spell-ar.js؛ الواجهة تُركَّب من rte-pro.js عبر App.rteSpell.mount(ctx). */
(function (g) {
  'use strict';
  const App = g.App, doc = document;
  const mk = (tag, cls, html) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const KIND = { spell: 'إملاء', rule: 'لغة', punct: 'ترقيم', repeat: 'تكرار' };
  const ON_KEY = 'tceSpell', OPT_KEY = 'tceSpellOpt';
  const hasHL = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight !== 'undefined';
  const inst = [];
  let enabled = true, opts = { spelling: true, common: true, punct: true, repeat: true }, dictState = 'idle', warned = false;
  try { enabled = localStorage.getItem(ON_KEY) !== '0'; } catch (e) { /* لا شيء */ }
  try { Object.assign(opts, JSON.parse(localStorage.getItem(OPT_KEY) || '{}')); } catch (e) { /* لا شيء */ }
  const saveOpts = () => { try { localStorage.setItem(OPT_KEY, JSON.stringify(opts)); localStorage.setItem(ON_KEY, enabled ? '1' : '0'); } catch (e) { /* لا شيء */ } };
  const AR_TOK = /[\u0621-\u064A\u0671\u06A9\u06CC]+/g;

  /* كلمات المستند نفسه (أسماء الأشخاص والجهات المدخلة في الحقول الأخرى) تُعدّ صحيحة؛ حقول النص الحر (body/extra) مستثناة */
  function docWords() {
    const set = new Set(); let st = null; try { st = App.getState && App.getState(); } catch (e) { /* لا شيء */ }
    if (!st) return set;
    (function walk(v, key, d) {
      if (v == null || d > 8) return;
      if (typeof v === 'string') {
        if (v.length > 3000 || v.charAt(0) === 'd' && /^data:/.test(v) || v.indexOf('<') >= 0 || /(^|\.)(body|extra|html|text)$/.test(key)) return;
        const m = v.match(AR_TOK); if (m) m.forEach(t => { if (t.length > 2) set.add(App.spell.strip(t)); });
        return;
      }
      if (Array.isArray(v)) { v.forEach(x => walk(x, key, d + 1)); return; }
      if (typeof v === 'object') Object.keys(v).forEach(k => walk(v[k], key + '.' + k, d + 1));
    })(st, '', 0);
    return set;
  }

  function paintAll() {
    if (!hasHL) return;
    const bucket = { err: [], rule: [], punct: [] };
    inst.forEach(i => { if (!enabled) return; i.issues.forEach(x => { if (x.range) bucket[x.kind === 'spell' ? 'err' : x.kind === 'punct' ? 'punct' : 'rule'].push(x.range); }); });
    Object.keys(bucket).forEach(k => { const name = 'sp-' + k; if (bucket[k].length) CSS.highlights.set(name, new Highlight(...bucket[k])); else CSS.highlights.delete(name); });
  }
  function ensureLoaded() {
    if (App.spell.ready) { dictState = 'ready'; return Promise.resolve(true); }
    dictState = 'loading';
    return App.spell.load().then(() => { dictState = 'ready'; return true; }).catch(() => { dictState = 'error'; return false; });
  }

  function mount(ctx) {
    const { area, rte, panel, grp, stack, row, lg, sm, ico, Pop, finish, toast } = ctx;
    let timer = 0, cur = 0, skipped = false, panelOpen = false;
    const me = { issues: [], schedule, refreshUI: () => ui(), area };

    /* ---------- أزرار تبويب «مراجعة» ---------- */
    const bToggle = lg('spell', 'التدقيق<br>اللغوي', 'تشغيل أو إيقاف التدقيق الإملائي واللغوي (تسطير الأخطاء أثناء الكتابة)', () => toggle());
    const bPanel = lg('check', 'مراجعة<br>الأخطاء', 'فتح لوحة مراجعة الأخطاء ومعالجتها خطأ بخطأ', () => togglePanel());
    const badge = mk('i', 'rp-badge'); bPanel.appendChild(badge);
    const bFix = sm(null, 'تصحيح كل الأخطاء الواضحة تلقائيًا (علامات الترقيم، المسافات، التكرار، والأخطاء الشائعة ذات الصواب الواحد)', () => fixAll(), 'تصحيح الواضح');
    const bNext = sm(null, 'الانتقال إلى الخطأ التالي في النص', () => { if (!panelOpen) togglePanel(true); go(1); }, 'الخطأ التالي');
    const bDict = lg('dict', 'قاموسي', 'القاموس الشخصي: كلمات أضفتها فتُعدّ صحيحة', () => openDict(bDict));
    const bOpt = lg('settings', 'الخيارات', 'خيارات التدقيق وأنواع الأخطاء المراد إظهارها', () => openOpts(bOpt));
    panel.append(grp('التدقيق', bToggle, bPanel), grp('التصحيح', stack(row(bFix), row(bNext))), grp('القاموس', bDict, bOpt));

    /* ---------- لوحة مراجعة الأخطاء ---------- */
    const pn = mk('div', 'rp-spell'); pn.hidden = true; pn.setAttribute('data-ui', '');
    pn.innerHTML = '<div class="rp-sphead"><b>مراجعة الأخطاء</b><span class="rp-spcnt" aria-live="polite"></span><button type="button" class="rp-fb" data-a="x" title="إغلاق (Esc)">إغلاق</button></div>' +
      '<div class="rp-spcur"></div><div class="rp-splist" role="list"></div>';
    rte.insertBefore(pn, area);
    const elCnt = pn.querySelector('.rp-spcnt'), elCur = pn.querySelector('.rp-spcur'), elList = pn.querySelector('.rp-splist');
    const stBtn = mk('button', 'rp-sp-st'); stBtn.type = 'button'; stBtn.title = 'حالة التدقيق — اضغط لفتح لوحة المراجعة';
    const status = rte.querySelector('.rp-status'); if (status) status.insertBefore(stBtn, status.firstChild);
    stBtn.addEventListener('click', () => { if (!enabled) toggle(true); togglePanel(); });

    /* ---------- بناء النص وخريطة المواضع ---------- */
    function collect() {
      let text = '', last = null; const segs = [];
      const w = doc.createTreeWalker(area, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (n.nodeType === 1) { if (n.tagName === 'BR') text += '\n'; continue; }
        const p = n.parentElement; if (!p || p.closest('[data-ui],script,style')) continue;
        const blk = p.closest('p,div,li,td,th,h1,h2,h3,h4,blockquote,pre,tr') || area;
        if (last && blk !== last) text += '\n';
        last = blk; segs.push({ n, o: text.length }); text += n.nodeValue.replace(/[\u200b-\u200d\u2060\ufeff]/g, '\u0640'); // الصفر العرضي يُعامل كتطويل فلا يقطّع الكلمة
      }
      return { text, segs };
    }
    function locate(segs, pos, end) {
      let lo = 0, hi = segs.length - 1, k = -1;
      while (lo <= hi) { const mid = (lo + hi) >> 1; if (segs[mid].o <= pos) { k = mid; lo = mid + 1; } else hi = mid - 1; }
      if (k < 0) return null;
      let sg = segs[k], off = pos - sg.o, len = sg.n.nodeValue.length;
      if (off > len || (!end && off === len && segs[k + 1])) { if (!end && segs[k + 1]) { sg = segs[k + 1]; off = 0; } else off = Math.min(off, len); }
      return { n: sg.n, o: Math.min(off, sg.n.nodeValue.length) };
    }
    function caretPos(segs) {
      const s = getSelection(); if (!s.rangeCount || !s.isCollapsed || doc.activeElement !== area || !area.contains(s.anchorNode)) return -1;
      const sg = segs.find(x => x.n === s.anchorNode); return sg ? sg.o + s.anchorOffset : -1;
    }

    /* ---------- الفحص ---------- */
    async function run() {
      timer = 0;
      if (!enabled) { me.issues = []; paintAll(); ui(); return; }
      if (!App.spell.ready && dictState !== 'error') { ui(); await ensureLoaded(); if (!enabled) return; }
      if (dictState === 'error' && !warned) { warned = true; toast('تعذّر تحميل القاموس الإملائي — يعمل تدقيق الترقيم والأخطاء الشائعة فقط'); }
      const { text, segs } = collect();
      let list = App.spell.check(text, opts, docWords());
      const cp = caretPos(segs); skipped = false;
      if (cp >= 0) list = list.filter(i => { if (i.kind === 'spell' && cp >= i.s && cp <= i.e && /[\u0621-\u064A]/.test(text[cp - 1] || '')) { skipped = true; return false; } return true; });
      me.issues = list.map(i => { const a = locate(segs, i.s, false), b = locate(segs, i.e, true); if (!a || !b) return null; const r = doc.createRange(); try { r.setStart(a.n, a.o); r.setEnd(b.n, b.o); } catch (e) { return null; } i.range = r; return i; }).filter(Boolean);
      if (cur >= me.issues.length) cur = Math.max(0, me.issues.length - 1);
      paintAll(); ui();
    }
    function schedule(ms) { clearTimeout(timer); timer = setTimeout(run, ms == null ? 600 : ms); }

    /* ---------- التطبيق ---------- */
    function select(i, scroll) {
      area.focus({ preventScroll: true }); const s = getSelection(); s.removeAllRanges(); s.addRange(i.range);
      if (scroll !== false) { const el = i.range.startContainer.parentElement; if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); }
    }
    function apply(i, text) {
      if (!i || !i.range) return;
      select(i, false);
      try { if (text === '') doc.execCommand('delete'); else doc.execCommand('insertText', false, text); } catch (e) { /* لا شيء */ }
      finish(); schedule(60);
    }
    function ignore(i) { App.spell.ignoreKey(i.ign); inst.forEach(x => x.schedule(0)); }
    function addWord(i) { if (App.spell.addWord(i.w)) { toast('أُضيفت «' + i.w + '» إلى قاموسك'); inst.forEach(x => x.schedule(0)); } }
    function fixAll() {
      const fixes = me.issues.filter(i => i.fixTo !== undefined);
      if (!fixes.length) { toast(me.issues.length ? 'لا توجد أخطاء ذات صواب واحد واضح — راجعها من لوحة المراجعة' : 'لا توجد أخطاء لتصحيحها'); return; }
      for (let k = fixes.length - 1; k >= 0; k--) { const i = fixes[k]; select(i, false); try { if (i.fixTo === '') doc.execCommand('delete'); else doc.execCommand('insertText', false, i.fixTo); } catch (e) { /* لا شيء */ } }
      finish(); schedule(60); toast('تم تصحيح ' + fixes.length + ' موضع — يمكنك التراجع بـ Ctrl+Z');
    }

    /* ---------- لوحة المراجعة ---------- */
    const label = i => (i.kind === 'punct' || i.kind === 'repeat') && !i.w.trim() ? 'مسافة' : (i.kind === 'repeat' ? i.word : i.w.trim() || '␣');
    function go(d) {
      if (!me.issues.length) { toast('لا توجد أخطاء'); return; }
      cur = (cur + d + me.issues.length) % me.issues.length; ui(); select(me.issues[cur]);
    }
    function ui() {
      const n = me.issues.length;
      badge.textContent = enabled && n ? (n > 99 ? '99+' : String(n)) : ''; badge.hidden = !(enabled && n);
      bToggle.classList.toggle('on', enabled); bToggle.setAttribute('aria-pressed', enabled ? 'true' : 'false');
      const loading = enabled && dictState === 'loading';
      stBtn.className = 'rp-sp-st ' + (!enabled ? 'off' : loading ? 'load' : n ? 'bad' : 'ok');
      stBtn.textContent = !enabled ? 'التدقيق متوقف' : loading ? 'جارٍ تحميل القاموس…' : n ? (n === 1 ? 'خطأ واحد' : n === 2 ? 'خطآن' : n + (n > 10 ? ' خطأ' : ' أخطاء')) + '' : '✓ لا أخطاء';
      elCnt.textContent = !enabled ? 'التدقيق متوقف' : n ? n + ' ملاحظة' : '';
      if (!panelOpen) return;
      elCur.innerHTML = ''; elList.innerHTML = '';
      if (!enabled) { elCur.innerHTML = '<div class="rp-spok">التدقيق متوقف. <button type="button" class="rp-fb" data-a="on">تشغيل</button></div>'; return; }
      if (!n) { elCur.innerHTML = '<div class="rp-spok">✓ لم يُعثر على أخطاء إملائية أو لغوية في هذا الصندوق.</div>'; return; }
      const i = me.issues[cur], box = mk('div', 'rp-spc k-' + i.kind);
      box.innerHTML = '<div class="rp-sph"><span class="rp-sik k-' + i.kind + '">' + KIND[i.kind] + '</span><b class="rp-siw"></b><span class="rp-sim"></span></div><div class="rp-sis"></div><div class="rp-sia"></div>';
      box.querySelector('.rp-siw').textContent = label(i); box.querySelector('.rp-sim').textContent = i.msg;
      const sg = box.querySelector('.rp-sis'); let list = []; try { list = i.sugg || []; } catch (e) { list = []; }
      if (list.length) list.forEach(t => { const b = mk('button', 'rp-chip', ''); b.type = 'button'; b.textContent = t === '' ? 'حذف' : t; b.addEventListener('click', () => apply(i, t)); sg.appendChild(b); });
      else sg.appendChild(mk('span', 'rp-sim', 'لا توجد اقتراحات — صحّح الكلمة يدويًا أو أضفها إلى القاموس إن كانت صحيحة.'));
      const ac = box.querySelector('.rp-sia');
      const mkb = (t, fn) => { const b = mk('button', 'rp-fb', t); b.type = 'button'; b.addEventListener('click', fn); ac.appendChild(b); };
      mkb('السابق', () => go(-1)); mkb('التالي', () => go(1)); mkb('تجاهل', () => ignore(i));
      if (i.kind === 'spell') mkb('إضافة إلى القاموس', () => addWord(i));
      elCur.appendChild(box);
      const max = 60; me.issues.slice(0, max).forEach((x, k) => {
        const b = mk('button', 'rp-sli k-' + x.kind + (k === cur ? ' on' : ''), ''); b.type = 'button'; b.setAttribute('role', 'listitem');
        b.innerHTML = '<span class="rp-dot"></span><span class="rp-slw"></span>'; b.querySelector('.rp-slw').textContent = label(x);
        b.addEventListener('click', () => { cur = k; ui(); select(x); }); elList.appendChild(b);
      });
      if (n > max) elList.appendChild(mk('span', 'rp-sim', '… و' + (n - max) + ' أخرى'));
    }
    function togglePanel(force) {
      panelOpen = force == null ? !panelOpen : !!force; pn.hidden = !panelOpen; bPanel.classList.toggle('on', panelOpen);
      if (panelOpen) { if (!enabled) toggle(true); ui(); if (me.issues.length) select(me.issues[Math.min(cur, me.issues.length - 1)], true); }
    }
    pn.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'x') togglePanel(false); else if (b.dataset.a === 'on') toggle(true); });
    pn.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); togglePanel(false); area.focus(); } });

    /* ---------- قائمة السياق على الكلمة الخاطئة ---------- */
    const caretAt = (x, y) => {
      if (doc.caretPositionFromPoint) { const p = doc.caretPositionFromPoint(x, y); return p ? { n: p.offsetNode, o: p.offset } : null; }
      if (doc.caretRangeFromPoint) { const r = doc.caretRangeFromPoint(x, y); return r ? { n: r.startContainer, o: r.startOffset } : null; }
      return null;
    };
    area.addEventListener('contextmenu', e => {
      if (!enabled || !me.issues.length) return;
      const p = caretAt(e.clientX, e.clientY); if (!p) return;
      const i = me.issues.find(x => { try { return x.range.comparePoint(p.n, p.o) === 0; } catch (er) { return false; } });
      if (!i) return;
      e.preventDefault(); cur = me.issues.indexOf(i);
      const box = mk('div', 'rp-menu'); let list = []; try { list = i.sugg || []; } catch (er) { list = []; }
      const item = (t, fn, cls) => { const b = mk('button', 'rp-mi' + (cls ? ' ' + cls : ''), ''); b.type = 'button'; b.textContent = t; b.addEventListener('mousedown', ev => ev.preventDefault()); b.addEventListener('click', () => { Pop.close(); fn(); }); box.appendChild(b); };
      const head = mk('small', 'rp-mhead', ''); head.textContent = i.msg; box.appendChild(head);
      list.slice(0, 6).forEach(t => item(t === '' ? 'حذف' : t, () => apply(i, t), 'rp-msug'));
      if (!list.length) box.appendChild(mk('small', 'rp-mhead', 'لا توجد اقتراحات'));
      item('تجاهل', () => ignore(i));
      if (i.kind === 'spell') item('إضافة إلى القاموس', () => addWord(i));
      item('فتح لوحة المراجعة', () => { togglePanel(true); });
      const fake = { getBoundingClientRect: () => ({ left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY, width: 0, height: 0 }), contains: () => false };
      Pop.open(fake, box);
    });

    /* ---------- قاموسي + الخيارات ---------- */
    function openDict(anchor) {
      const box = mk('div', 'rp-dictbox'); const add = mk('div', 'rp-dadd', '<input type="text" class="rp-dinp" placeholder="أضف كلمة…" aria-label="كلمة جديدة"><button type="button" class="rp-fb">إضافة</button>');
      const list = mk('div', 'rp-dlist'); box.append(mk('b', null, 'قاموسك الشخصي'), add, list, mk('small', 'rp-mhead', 'الكلمات هنا تُعدّ صحيحة ولا تُسطَّر. تُحفظ في هذا المتصفح.'));
      const fill = () => {
        list.innerHTML = ''; const w = App.spell.userWords();
        if (!w.length) list.appendChild(mk('small', 'rp-mhead', 'لا توجد كلمات بعد. أضف أسماء أو مصطلحات خاصة بنادي.'));
        w.forEach(x => { const r = mk('div', 'rp-drow'); const s = mk('span', null, ''); s.textContent = x; const b = mk('button', 'rp-fb', '×'); b.type = 'button'; b.title = 'حذف «' + x + '» من القاموس'; b.addEventListener('click', () => { App.spell.removeWord(x); inst.forEach(i => i.schedule(0)); fill(); }); r.append(s, b); list.appendChild(r); });
      };
      const inp = add.querySelector('input'), doAdd = () => { const v = inp.value.trim(); if (!v) return; if (!App.spell.addWord(v)) { toast('أدخل كلمة واحدة فقط'); return; } inp.value = ''; inst.forEach(i => i.schedule(0)); fill(); };
      add.querySelector('button').addEventListener('click', doAdd); inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doAdd(); } });
      fill(); Pop.open(anchor, box, 'rp-dictpop'); setTimeout(() => inp.focus(), 30);
    }
    function openOpts(anchor) {
      const box = mk('div', 'rp-optbox'); box.appendChild(mk('b', null, 'خيارات التدقيق'));
      [['spelling', 'الأخطاء الإملائية (القاموس)'], ['common', 'الأخطاء الشائعة والكلمات العامية والعبارات'], ['punct', 'علامات الترقيم والمسافات'], ['repeat', 'الكلمات المكرّرة']].forEach(([k, t]) => {
        const l = mk('label', 'rp-opt', ''); const c = mk('input'); c.type = 'checkbox'; c.checked = !!opts[k]; l.append(c, doc.createTextNode(' ' + t));
        c.addEventListener('change', () => { opts[k] = c.checked; saveOpts(); inst.forEach(i => i.schedule(0)); }); box.appendChild(l);
      });
      const rs = mk('button', 'rp-fb', 'إظهار الأخطاء التي تجاهلتها'); rs.type = 'button'; rs.addEventListener('click', () => { App.spell.clearIgnored(); inst.forEach(i => i.schedule(0)); toast('أُعيد إظهار الأخطاء المتجاهَلة'); }); box.appendChild(rs);
      box.appendChild(mk('small', 'rp-mhead', 'القاموس: Ayaspell (ترخيص GPL/LGPL/MPL). التدقيق إملائي وقواعد أخطاء شائعة وليس إعرابًا نحويًا كاملًا.'));
      Pop.open(anchor, box, 'rp-dictpop');
    }

    /* ---------- التشغيل والإيقاف ---------- */
    function toggle(force) {
      enabled = force == null ? !enabled : !!force; saveOpts();
      inst.forEach(i => { i.area.spellcheck = !enabled; i.schedule(0); });
      if (enabled) toast('تم تشغيل التدقيق الإملائي واللغوي'); else { toast('أُوقف التدقيق'); paintAll(); }
    }
    area.spellcheck = !enabled; // لا نزدوج مع تدقيق المتصفح
    new MutationObserver(() => schedule(650)).observe(area, { childList: true, subtree: true, characterData: true });
    area.addEventListener('blur', () => schedule(80));
    doc.addEventListener('selectionchange', () => { if (skipped) { const s = getSelection(); if (!s.rangeCount || !area.contains(s.anchorNode)) schedule(150); else schedule(500); } });
    inst.push(me);
    ui();
    if (enabled && inst.length === 1) (g.requestIdleCallback || (f => setTimeout(f, 900)))(() => ensureLoaded().then(() => inst.forEach(i => i.schedule(0))), { timeout: 3000 });
    else if (enabled) schedule(1200);
    Object.assign(me, { togglePanel, toggle });
    return me;
  }

  App.rteSpell = { mount, instances: inst, docWords };
})(window);
