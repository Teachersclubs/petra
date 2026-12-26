/* ===== صندوق التحرير المتقدّم (على طراز Atlantis Word Processor): أدوات تنسيق كاملة بالعربية ===== */
/* يُركَّب على كل صندوق كتابة `.rte` بعد بناء شريطه الأساسي (انظر setupRte في app.js).
   كل التنسيقات تمرّ عبر App.sanitize فتظهر في المعاينة والطباعة وPDF وWord. */
(function (g) {
  'use strict';
  const App = g.App, doc = document;
  const $ = (s, r) => (r || doc).querySelector(s), $$ = (s, r) => Array.from((r || doc).querySelectorAll(s));
  const toast = m => { if (g.toast) g.toast(m); };
  /* قراءة أي لون CSS بواسطة canvas (يوحّد الصيغ: أسماء، hex، rgb) ثم حساب سطوعه */
  const cvx = (() => { try { return document.createElement('canvas').getContext('2d'); } catch (e) { return null; } })();
  const rgbOf = c => {
    if (!c || !cvx) return null;
    try {
      cvx.fillStyle = '#010203'; cvx.fillStyle = String(c); const v = cvx.fillStyle; if (v === '#010203' && !/^(#010203|rgb\(1,\s*2,\s*3\))$/i.test(String(c).trim())) return null;
      let m = /^#([0-9a-f]{6})$/i.exec(v); if (m) { const n = parseInt(m[1], 16); return { r: n >> 16, g: (n >> 8) & 255, b: n & 255, a: 1 }; }
      m = /^rgba?\(([^)]+)\)/.exec(v); if (m) { const q = m[1].split(',').map(parseFloat); return { r: q[0], g: q[1], b: q[2], a: q[3] == null ? 1 : q[3] }; }
    } catch (e) { /* لا شيء */ }
    return null;
  };
  const lumOf = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const S = () => App.getState();

  /* أيقونات Fluent System Icons (Microsoft، ترخيص MIT) بمقاس 20 — المسار الخام فقط، بتلوين currentColor */
  const FI = {
    undo: [null,["M5 2.5a.5.5 0 0 0-1 0v4.9c0 .33.27.6.6.6h4.9a.5.5 0 0 0 0-1H5.9l3.48-3.02a4 4 0 0 1 5.25 6.04l-8.17 7.1a.5.5 0 0 0 .65.76l8.17-7.1a5 5 0 0 0-6.56-7.55L5 6.46z"]],
    redo: [null,["M15 2.5a.5.5 0 0 1 1 0v4.9a.6.6 0 0 1-.6.6h-4.9a.5.5 0 0 1 0-1h3.6l-3.48-3.02a4 4 0 1 0-5.24 6.04l8.17 7.1a.5.5 0 1 1-.66.76l-8.17-7.1a5 5 0 1 1 6.56-7.55L15 6.46z"]],
    bold: [null,["M5.5 4.25C5.5 3.56 6.06 3 6.75 3h3.5a4 4 0 0 1 3.17 6.44c.9.7 1.58 1.8 1.58 3.31A4.23 4.23 0 0 1 10.75 17h-4c-.69 0-1.25-.56-1.25-1.25zM8 11v3.5h2.75c.81 0 1.75-.62 1.75-1.75S11.56 11 10.75 11zm0-2.5h2.25a1.5 1.5 0 1 0 0-3H8z"]],
    italic: [null,["M16 3a.5.5 0 0 1 0 1h-3.16L8.23 16h3.27a.5.5 0 0 1 0 1H4a.5.5 0 0 1 0-1h3.16l4.61-12H8.5a.5.5 0 0 1 0-1z"]],
    underline: [null,["M6 3.5a.5.5 0 0 0-1 0v6.45A5 5 0 0 0 10 15c2.77 0 5-2.26 5-5.05V3.5a.5.5 0 0 0-1 0v6.45C14 12.2 12.2 14 10 14s-4-1.8-4-4.05zm-1 13c0-.28.22-.5.5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5"]],
    strike: [null,["M6.53 4.03A6 6 0 0 1 10 3a6.2 6.2 0 0 1 4.9 2.2.5.5 0 0 1-.8.6A5.2 5.2 0 0 0 10 4c-1.15 0-2.18.35-2.9.85C6.36 5.35 6 5.98 6 6.5c0 .9.43 1.48 1.17 1.93q.54.32 1.25.57H6.23A3 3 0 0 1 5 6.5c0-.98.64-1.86 1.53-2.47M16.5 10a.5.5 0 0 1 0 1h-2.73A3 3 0 0 1 15 13.5c0 1.23-.72 2.12-1.68 2.68-.94.56-2.16.82-3.32.82a7 7 0 0 1-2.9-.48 4.6 4.6 0 0 1-2.02-1.74.5.5 0 0 1 .84-.56c.45.68.96 1.11 1.58 1.38.64.28 1.44.4 2.5.4 1.03 0 2.06-.24 2.82-.68.74-.44 1.18-1.05 1.18-1.82 0-.9-.43-1.48-1.17-1.93q-.54-.32-1.25-.57H3.5a.5.5 0 0 1 0-1z"]],
    sub: [null,["M13.54 4.12c.2.18.23.5.05.7L9.16 10l4.08 4.77q-.29.43-.42 1.04L8.5 10.77l-4.34 5.06a.5.5 0 1 1-.75-.66L7.84 10 3.41 4.83a.5.5 0 1 1 .75-.66L8.5 9.23l4.33-5.06a.5.5 0 0 1 .7-.05M15.58 12c-.46 0-.83.42-.83.86a.5.5 0 0 1-1 0 1.87 1.87 0 0 1 3.42-1.04c.36.55.37 1.27-.04 1.98q-.34.53-.79.86l-.42.3-.06.05-.34.24q-.49.34-.67.75h2.1a.5.5 0 1 1 0 1h-2.7a.5.5 0 0 1-.5-.5c0-1.04.6-1.62 1.17-2.05l.36-.26.06-.04.38-.28q.36-.27.55-.58c.25-.43.19-.73.07-.92a.9.9 0 0 0-.76-.37"]],
    sup: [null,["M15.58 3c-.46 0-.83.42-.83.86a.5.5 0 0 1-1 0 1.87 1.87 0 0 1 3.42-1.04c.36.55.37 1.27-.04 1.98q-.34.53-.79.86l-.42.3-.06.05-.34.24q-.49.34-.67.75h2.1a.5.5 0 1 1 0 1h-2.7a.5.5 0 0 1-.5-.5c0-1.04.6-1.62 1.17-2.05l.36-.26.06-.04.38-.28q.36-.28.55-.58c.25-.43.19-.73.07-.92a.9.9 0 0 0-.76-.37M12.8 4.22q.15.54.58.86L9.16 10l4.43 5.17a.5.5 0 1 1-.76.66L8.5 10.77l-4.34 5.06a.5.5 0 0 1-.75-.66L7.84 10 3.41 4.83a.5.5 0 1 1 .75-.66L8.5 9.23z"]],
    clearfmt: [null,["M6 2c.2 0 .4.13.47.32l3.5 8.95a.5.5 0 0 1-.94.37L8.01 9H4l-1.04 2.68a.5.5 0 1 1-.94-.36l3.5-9A.5.5 0 0 1 6 2m0 1.88L4.4 8H7.6zM11.5 2c.28 0 .5.22.5.5v3.52a2.5 2.5 0 0 1 2.26-1.3q1.33 0 2.15 1 .82.99.82 2.64l-.01.42-.05-.05a2.5 2.5 0 0 0-1.15-.65 3 3 0 0 0-.53-1.62q-.54-.7-1.48-.7-.9 0-1.47.72-.44.56-.54 1.37v1.03q.08.64.37 1.12L11 11.37V2.5c0-.28.22-.5.5-.5M9.44 16.47a1.5 1.5 0 0 1 0-2.13l4.9-4.9a1.5 1.5 0 0 1 2.13 0l2.1 2.1a1.5 1.5 0 0 1-.01 2.12L14.22 18h2.53a.5.5 0 1 1 0 1h-4.1a1.5 1.5 0 0 1-1.12-.44zm5.61-6.32-3.6 3.6 2.8 2.8 3.6-3.6a.5.5 0 0 0 0-.7l-2.1-2.1a.5.5 0 0 0-.7 0m-1.5 7.1-2.8-2.8-.6.6a.5.5 0 0 0 0 .7l2.1 2.1c.19.2.5.2.7 0z"]],
    fcolor: [null,["M10.46 2.31a.5.5 0 0 0-.92 0l-3 7.5a.5.5 0 1 0 .92.38L8.54 7.5h2.92l1.08 2.69a.5.5 0 1 0 .92-.38zM10 3.85l1.06 2.65H8.94zM4.5 12c-.83 0-1.5.67-1.5 1.5v3c0 .83.67 1.5 1.5 1.5h11c.83 0 1.5-.67 1.5-1.5v-3c0-.83-.67-1.5-1.5-1.5zM4 13.5c0-.28.22-.5.5-.5h11c.28 0 .5.22.5.5v3a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5z"]],
    hl: [null,["M3.5 2c.28 0 .5.22.5.5v4c0 .28.22.5.5.5h11a.5.5 0 0 0 .5-.5v-4a.5.5 0 0 1 1 0v4c0 .65-.42 1.2-1 1.41V9a2 2 0 0 1-2 2v2.07a2 2 0 0 1-1.1 1.8l-6.18 3.08A.5.5 0 0 1 6 17.5V11a2 2 0 0 1-2-2V7.91c-.58-.2-1-.76-1-1.41v-4c0-.28.22-.5.5-.5M5 8v1a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V8zm2 3v5.7l5.45-2.73a1 1 0 0 0 .55-.9V11z"]],
    painter: [null,["M5.5 2a.5.5 0 0 0-.5.5V11c0 1.1.9 2 2 2h1v3a2 2 0 1 0 4 0v-3h1a2 2 0 0 0 2-2V2.5a.5.5 0 0 0-.5-.5zm.5 8h8v1a1 1 0 0 1-1 1h-1.5a.5.5 0 0 0-.5.5V16a1 1 0 1 1-2 0v-3.5a.5.5 0 0 0-.5-.5H7a1 1 0 0 1-1-1zm8-1H6V3h4v1.5a.5.5 0 0 0 1 0V3h1v2.5a.5.5 0 0 0 1 0V3h1z"]],
    ul: [null,["M17 5.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2m-3-1a.5.5 0 0 0-.5-.5h-11a.5.5 0 0 0 0 1h11a.5.5 0 0 0 .5-.5m0 5a.5.5 0 0 0-.5-.5h-11a.5.5 0 0 0 0 1h11a.5.5 0 0 0 .5-.5m-.5 4.5a.5.5 0 0 1 0 1h-11a.5.5 0 0 1 0-1zm2.5.5a1 1 0 1 0 2 0 1 1 0 0 0-2 0m1-4a1 1 0 1 1 0-2 1 1 0 0 1 0 2"]],
    ol: [null,["M17 1.5a.5.5 0 0 0-.38-.49.5.5 0 0 0-.57.27l-.07.12-.25.35c-.22.28-.54.6-.95.8a.5.5 0 0 0 .44.9q.45-.23.78-.53V5.5a.5.5 0 1 0 1 0zm-2.35 6.15a.5.5 0 0 0 .7.7l.05-.04.2-.12c.17-.1.41-.19.71-.19q.35 0 .53.15.16.1.16.35a.5.5 0 0 1-.21.44q-.22.17-.62.35l-.14.08c-.32.15-.7.36-1 .7q-.51.51-.53 1.43c0 .28.22.5.5.5h2.5a.5.5 0 0 0 0-1h-1.91q.06-.16.17-.27a2.4 2.4 0 0 1 .83-.53c.27-.13.59-.29.84-.5.33-.27.57-.65.57-1.2 0-.5-.22-.9-.57-1.15a2 2 0 0 0-1.1-.35h-.01a2.5 2.5 0 0 0-1.66.63zm1.1 7.85c0-.28.22-.5.5-.5.34 0 .53-.1.63-.18q.14-.14.13-.3c-.01-.2-.19-.52-.76-.52-.41 0-.63.1-.72.17l-.1.07.02-.02v.01l-.01.01v.01a.5.5 0 0 1-.89-.47v-.01h.01v-.02l.11-.15q.1-.12.3-.27c.28-.18.7-.33 1.28-.33 1.03 0 1.73.67 1.76 1.48.01.37-.12.74-.4 1.02.28.28.41.65.4 1.02-.03.8-.73 1.48-1.76 1.48-.59 0-1-.15-1.28-.33a1.4 1.4 0 0 1-.4-.42l-.01-.01v-.01a.5.5 0 0 1 .88-.48q.02.03.09.08c.1.07.3.17.72.17.57 0 .75-.33.76-.52q0-.16-.13-.3c-.1-.08-.29-.18-.63-.18a.5.5 0 0 1-.5-.5M3.5 4a.5.5 0 0 0 0 1h8a.5.5 0 0 0 0-1zm0 5a.5.5 0 0 0 0 1h8a.5.5 0 0 0 0-1zm0 5a.5.5 0 1 0 0 1h8a.5.5 0 0 0 0-1z"]],
    outdent: [null,["M5.5 4a.5.5 0 0 0 0 1h8a.5.5 0 0 0 0-1zm-3 5a.5.5 0 0 0 0 1h11a.5.5 0 0 0 0-1zM7 14.5c0-.28.22-.5.5-.5h6a.5.5 0 0 1 0 1h-6a.5.5 0 0 1-.5-.5m9.45-6.76a.5.5 0 1 0-.7.7L16.8 9.5l-1.06 1.06a.5.5 0 1 0 .7.71l1.42-1.41a.5.5 0 0 0 0-.7z"]],
    indent: [null,["M5 4.5c0-.28.22-.5.5-.5h8a.5.5 0 0 1 0 1h-8a.5.5 0 0 1-.5-.5m-3 5c0-.28.22-.5.5-.5h11a.5.5 0 0 1 0 1h-11a.5.5 0 0 1-.5-.5M7.5 14a.5.5 0 0 0 0 1h6a.5.5 0 0 0 0-1zm10.37-6.26a.5.5 0 0 0-.71 0l-1.41 1.41a.5.5 0 0 0 0 .7l1.41 1.42a.5.5 0 1 0 .7-.7L16.82 9.5l1.06-1.06a.5.5 0 0 0 0-.7"]],
    alR: [null,["M6 4.5c0-.28.22-.5.5-.5h11a.5.5 0 0 1 0 1h-11a.5.5 0 0 1-.5-.5m-4 5c0-.28.22-.5.5-.5h15a.5.5 0 0 1 0 1h-15a.5.5 0 0 1-.5-.5M9.5 14a.5.5 0 0 0 0 1h8a.5.5 0 0 0 0-1z"]],
    alC: [null,["M4 4.5c0-.28.22-.5.5-.5h11a.5.5 0 0 1 0 1h-11a.5.5 0 0 1-.5-.5m-2 5c0-.28.22-.5.5-.5h15a.5.5 0 0 1 0 1h-15a.5.5 0 0 1-.5-.5M6.5 14a.5.5 0 0 0 0 1h7a.5.5 0 0 0 0-1z"]],
    alL: [null,["M2 4.5c0-.28.22-.5.5-.5h11a.5.5 0 0 1 0 1h-11a.5.5 0 0 1-.5-.5m0 5c0-.28.22-.5.5-.5h15a.5.5 0 0 1 0 1h-15a.5.5 0 0 1-.5-.5m.5 4.5a.5.5 0 0 0 0 1h9a.5.5 0 0 0 0-1z"]],
    alJ: [null,["M2 4.5c0-.28.22-.5.5-.5h15a.5.5 0 0 1 0 1h-15a.5.5 0 0 1-.5-.5m0 5c0-.28.22-.5.5-.5h15a.5.5 0 0 1 0 1h-15a.5.5 0 0 1-.5-.5m.5 4.5a.5.5 0 0 0 0 1h15a.5.5 0 0 0 0-1z"]],
    lh: [null,["M15 3.7v4.8a.5.5 0 0 0 1 0V3.7l1.15 1.15a.5.5 0 0 0 .7-.7l-2-2a.5.5 0 0 0-.7 0l-2 2a.5.5 0 0 0 .7.7zM2 4.5c0-.28.22-.5.5-.5h6a.5.5 0 0 1 0 1h-6a.5.5 0 0 1-.5-.5m0 5c0-.28.22-.5.5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5m.5 4.5a.5.5 0 0 0 0 1h6a.5.5 0 0 0 0-1zM15 16.3v-4.8a.5.5 0 0 1 1 0v4.8l1.15-1.15a.5.5 0 0 1 .7.7l-2 2a.5.5 0 0 1-.7 0l-2-2a.5.5 0 0 1 .7-.7z"]],
    first: [null,["M3.35 3.15a.5.5 0 1 0-.7.7L3.79 5 2.65 6.15a.5.5 0 1 0 .7.7l1.5-1.5a.5.5 0 0 0 0-.7zM7.5 4a.5.5 0 0 0 0 1h10a.5.5 0 0 0 0-1zm-5 10a.5.5 0 0 0 0 1h15a.5.5 0 0 0 0-1zM2 9.5c0-.28.22-.5.5-.5h15a.5.5 0 0 1 0 1h-15a.5.5 0 0 1-.5-.5"]],
    table: [null,["M17 5.5A2.5 2.5 0 0 0 14.5 3h-9A2.5 2.5 0 0 0 3 5.5v9A2.5 2.5 0 0 0 5.5 17h9a2.5 2.5 0 0 0 2.5-2.5zm-13 9V13h3v3H5.36A1.5 1.5 0 0 1 4 14.5m8-1.5v3H8v-3zm2.5 3H13v-3h3v1.64A1.5 1.5 0 0 1 14.5 16M12 8v4H8V8zm1 0h3v4h-3zm-1-4v3H8V4zm1 0h1.64A1.5 1.5 0 0 1 16 5.5V7h-3zM7 4v3H4V5.36A1.5 1.5 0 0 1 5.5 4zm0 4v4H4V8z"]],
    image: [null,["M14 7.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0m-1 0a.5.5 0 1 0-1 0 .5.5 0 0 0 1 0M3 6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zm3-2a2 2 0 0 0-2 2v8q0 .56.28 1.02l4.67-4.59a1.5 1.5 0 0 1 2.1 0l4.67 4.59Q16 14.56 16 14V6a2 2 0 0 0-2-2zm0 12h8a2 2 0 0 0 1.01-.27l-4.66-4.58a.5.5 0 0 0-.7 0l-4.66 4.58A2 2 0 0 0 6 16"]],
    sym: [null,["M14.14 7.97c.2.2.51.2.7 0l2.56-2.55a2 2 0 1 0-2.83-2.83l-.07.08-.08-.08a2 2 0 0 0-2.83 2.83zM12.3 4.71a1 1 0 1 1 1.42-1.41l.79.78.5-.5.28-.28a1 1 0 0 1 1.43 0 1 1 0 0 1 0 1.4L14.5 6.92zM2 5.51a3.5 3.5 0 1 1 7 0 3.5 3.5 0 0 1-7 0M5.5 3q-.76.01-1.38.4L7.6 6.89q.4-.6.41-1.38A2.5 2.5 0 0 0 5.5 3M3 5.5a2.5 2.5 0 0 0 3.88 2.08L3.4 4.12q-.4.6-.41 1.38m9.34 7.74A2.5 2.5 0 0 1 16.5 13h-1a.5.5 0 1 0 0 1h2a.5.5 0 0 0 .5-.5v-2a.5.5 0 0 0-1 0v.55a3.5 3.5 0 0 0-5.53.7.5.5 0 0 0 .87.5m-.34 3.7v.55a.5.5 0 0 1-1 0v-2c0-.28.22-.5.5-.5h2a.5.5 0 1 1 0 1h-1a2.5 2.5 0 0 0 4.17-.25.5.5 0 0 1 .86.5 3.5 3.5 0 0 1-5.53.7M5.5 11c.28 0 .5.23.5.5V14h2.5a.5.5 0 1 1 0 1H6v2.5a.5.5 0 0 1-1 0V15H2.5a.5.5 0 1 1 0-1H5v-2.5c0-.27.22-.5.5-.5"]],
    date: [null,["M7 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2m1 2a1 1 0 1 1-2 0 1 1 0 0 1 2 0m2-2a1 1 0 1 0 0-2 1 1 0 0 0 0 2m1 2a1 1 0 1 1-2 0 1 1 0 0 1 2 0m2-2a1 1 0 1 0 0-2 1 1 0 0 0 0 2m4-5.5A2.5 2.5 0 0 0 14.5 3h-9A2.5 2.5 0 0 0 3 5.5v9A2.5 2.5 0 0 0 5.5 17h9a2.5 2.5 0 0 0 2.5-2.5zM4 7h12v7.5c0 .83-.67 1.5-1.5 1.5h-9A1.5 1.5 0 0 1 4 14.5zm1.5-3h9c.83 0 1.5.67 1.5 1.5V6H4v-.5C4 4.67 4.67 4 5.5 4"]],
    find: [null,["M13.73 14.44a6.5 6.5 0 1 1 .7-.7l3.42 3.4a.5.5 0 0 1-.63.77l-.07-.06zm-.71-.71A5.5 5.5 0 0 0 15 9.5a5.5 5.5 0 1 0-1.98 4.23"]],
    settings: [null,["M1.91 7.38A8.5 8.5 0 0 1 3.7 4.3a.5.5 0 0 1 .54-.13l1.92.68a1 1 0 0 0 1.32-.76l.36-2a.5.5 0 0 1 .4-.4 9 9 0 0 1 3.55 0q.32.08.38.4l.37 2a1 1 0 0 0 1.32.76l1.92-.68a.5.5 0 0 1 .54.13 8.5 8.5 0 0 1 1.78 3.08q.08.31-.15.54l-1.56 1.32a1 1 0 0 0 0 1.52l1.56 1.32a.5.5 0 0 1 .15.54 8.5 8.5 0 0 1-1.78 3.08.5.5 0 0 1-.54.13l-1.92-.68a1 1 0 0 0-1.32.76l-.37 2a.5.5 0 0 1-.38.4 8.5 8.5 0 0 1-3.56 0 .5.5 0 0 1-.39-.4l-.36-2a1 1 0 0 0-1.32-.76l-1.92.68a.5.5 0 0 1-.54-.13 8.5 8.5 0 0 1-1.78-3.08.5.5 0 0 1 .15-.54l1.56-1.32a1 1 0 0 0 0-1.52L2.06 7.92a.5.5 0 0 1-.15-.54m1.06 0 1.3 1.1a2 2 0 0 1 0 3.04l-1.3 1.1q.45 1.19 1.25 2.16l1.6-.58a2 2 0 0 1 2.63 1.53l.3 1.67a8 8 0 0 0 2.5 0l.3-1.67a2 2 0 0 1 2.64-1.53l1.6.58a8 8 0 0 0 1.24-2.16l-1.3-1.1a2 2 0 0 1 0-3.04l1.3-1.1a8 8 0 0 0-1.25-2.16l-1.6.58a2 2 0 0 1-2.63-1.53l-.3-1.67a8 8 0 0 0-2.5 0l-.3 1.67A2 2 0 0 1 5.81 5.8l-1.6-.58a8 8 0 0 0-1.24 2.16M7.5 10a2.5 2.5 0 1 1 5 0 2.5 2.5 0 0 1-5 0m1 0a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0"]],
    spell: [null,["M4.94 3c.21 0 .4.14.47.33l1.77 5a.5.5 0 0 1-.94.34l-.26-.73V8H3.73l-.26.68a.5.5 0 1 1-.94-.36l1.94-5A.5.5 0 0 1 4.94 3m-.02 1.94L4.12 7h1.53zm12.49-.41c-.25-.69-.6-1.1-1.06-1.33-.4-.2-.83-.2-1.1-.2h-.03c-.55 0-1 .19-1.33.49-.32.29-.52.65-.64.99A4 4 0 0 0 13 5.77v.05c0 .39 0 1.09.25 1.73.13.33.33.67.66.93q.48.41 1.25.5c.42.05 1.67.02 2.23-1.24a.5.5 0 1 0-.9-.4c-.3.64-.94.68-1.22.65a1.3 1.3 0 0 1-.73-.28 1.3 1.3 0 0 1-.36-.52A4 4 0 0 1 14 5.8V5.8l.02-.28q.04-.31.16-.68.14-.37.38-.6a1 1 0 0 1 .66-.23c.3 0 .5 0 .7.1.15.08.36.25.55.77a.5.5 0 1 0 .94-.34m-5.94 1.3q.31-.4.32-1.07 0-.57-.22-.96a1.4 1.4 0 0 0-.56-.57c-.4-.23-.84-.23-1-.23H8.5a.5.5 0 0 0-.5.5v5c0 .28.22.5.5.5h1.75c.22 0 .66-.03 1.07-.27.45-.26.8-.74.8-1.49q0-.57-.25-.98a2 2 0 0 0-.4-.42m-.95-1.73q.1.06.18.18a1 1 0 0 1 .1.48c0 .4-.16.54-.28.62-.17.1-.38.12-.5.12H9V4h1q.26-.02.52.1M9.36 6.5h.83c.18 0 .43 0 .62.1q.14.07.2.18.1.12.1.46c0 .38-.14.54-.3.62-.18.11-.42.14-.56.14H9V6.5zm4.4 4.32a.5.5 0 1 0-.78-.64l-3.74 4.58-1.89-1.89a.5.5 0 0 0-.7.71l2.27 2.27a.5.5 0 0 0 .74-.03z"]],
    caret: ["0 0 12 12",["M2.15 4.65c.2-.2.5-.2.7 0L6 7.79l3.15-3.14a.5.5 0 1 1 .7.7l-3.5 3.5a.5.5 0 0 1-.7 0l-3.5-3.5a.5.5 0 0 1 0-.7"]],
    close: [null,["m4.09 4.22.06-.07a.5.5 0 0 1 .63-.06l.07.06L10 9.29l5.15-5.14a.5.5 0 0 1 .63-.06l.07.06c.18.17.2.44.06.63l-.06.07L10.71 10l5.14 5.15c.18.17.2.44.06.63l-.06.07a.5.5 0 0 1-.63.06l-.07-.06L10 10.71l-5.15 5.14a.5.5 0 0 1-.63.06l-.07-.06a.5.5 0 0 1-.06-.63l.06-.07L9.29 10 4.15 4.85a.5.5 0 0 1-.06-.63l.06-.07z"]],
    check: [null,["M3.37 10.17a.5.5 0 0 0-.74.66l4 4.5c.19.22.52.23.72.02l10.5-10.5a.5.5 0 0 0-.7-.7L7.02 14.27z"]],
    dict: [null,["M4 4v12c0 1.1.9 2 2 2h9.5a.5.5 0 0 0 0-1H6a1 1 0 0 1-1-1h10a1 1 0 0 0 1-1V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2m10-1a1 1 0 0 1 1 1v11H5V4a1 1 0 0 1 1-1zm-4 2c.2 0 .38.12.46.3l3 7a.5.5 0 0 1-.92.4l-.73-1.7H8.2l-.73 1.7a.5.5 0 0 1-.92-.4l3-7A.5.5 0 0 1 10 5m-1.38 5h2.76L10 6.77z"]]
  };
  const FLIP = { undo: 1, redo: 1, first: 1 }; // أيقونات تُعكس أفقيًا لتناسب الاتجاه العربي
  const ico = (n, sz) => { const o = FI[n], s = sz || 18; return '<svg class="rp-i' + (FLIP[n] ? ' rp-flip' : '') + '" viewBox="' + (o[0] || '0 0 20 20') + '" width="' + s + '" height="' + s + '" fill="currentColor" aria-hidden="true" focusable="false">' + o[1].map(d => '<path d="' + d + '"/>').join('') + '</svg>'; };

  const SIZES = [8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 26, 28, 32, 36, 40, 48];
  const STYLES = [
    ['normal', 'عادي'], ['title', 'عنوان رئيسي (٢٢ مركزي)'], ['h1', 'عنوان ١ (٢٠)'], ['h2', 'عنوان ٢ (١٦)'], ['h3', 'عنوان ٣ (١٤)'], ['small', 'نص صغير (١٠)']
  ];
  const STYLE_DEF = { title: { pt: 22, bold: true, al: 'center' }, h1: { pt: 20, bold: true }, h2: { pt: 16, bold: true }, h3: { pt: 14, bold: true }, small: { pt: 10 } };
  const LINES = [['', 'التباعد'], ['1', '١٫٠'], ['1.15', '١٫١٥'], ['1.5', '١٫٥'], ['2', '٢٫٠'], ['2.5', '٢٫٥'], ['3', '٣٫٠']];
  const PALETTE = [
    ['#000000', '#434343', '#666666', '#999999', '#b7b7b7', '#cccccc', '#d9d9d9', '#efefef', '#f3f3f3', '#ffffff'],
    ['#980000', '#ff0000', '#ff9900', '#ffff00', '#00ff00', '#00ffff', '#4a86e8', '#0000ff', '#9900ff', '#ff00ff'],
    ['#e6b8af', '#f4cccc', '#fce5cd', '#fff2cc', '#d9ead3', '#d0e0e3', '#c9daf8', '#cfe2f3', '#d9d2e9', '#ead1dc'],
    ['#dd7e6b', '#ea9999', '#f9cb9c', '#ffe599', '#b6d7a8', '#a2c4c9', '#a4c2f4', '#9fc5e8', '#b4a7d6', '#d5a6bd'],
    ['#cc4125', '#e06666', '#f6b26b', '#ffd966', '#93c47d', '#76a5af', '#6d9eeb', '#6fa8dc', '#8e7cc3', '#c27ba0'],
    ['#a61c00', '#cc0000', '#e69138', '#f1c232', '#6aa84f', '#45818e', '#3c78d8', '#3d85c6', '#674ea7', '#a64d79'],
    ['#5b0f00', '#660000', '#783f04', '#7f6000', '#274e13', '#0c343d', '#1c4587', '#073763', '#20124d', '#4c1130']
  ];
  const SYMBOLS = '﷽ ﷺ ﷻ ﴾ ﴿ ۞ ۩ ٭ ؟ ؛ ، « » ٪ ‰ ° ± × ÷ ≈ ≠ ≤ ≥ ∞ √ ∑ ½ ¼ ¾ ¹ ² ³ ← → ↑ ↓ ↔ ✓ ✗ ✔ ✘ ★ ☆ • ◦ ▪ ■ □ ▲ ▼ ◀ ▶ ● ○ — – … § ¶ © ® ™ € £ ¥ ₪ ¢ $ ٠ ١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩'.split(' ');

  const norm = f => String(f || '').split(',')[0].replace(/["']/g, '').trim().toLowerCase();
  const canonFont = name => { const n = norm(name); const f = (App.FONTS || []).find(x => x[0].toLowerCase() === n); return f ? f[0] : ''; };
  const shortLabel = f => String(f[1] || f[0]).replace(/\s*[(（].*$/, '').trim() || f[0];
  const fontCss = n => "'" + n + "',Tahoma,Arial,sans-serif";

  /* ---------- نافذة منبثقة مشتركة (ألوان/رموز/تاريخ) ---------- */
  const Pop = (() => {
    let el = null, anchor = null;
    const close = () => { if (el) { el.remove(); el = null; anchor = null; } };
    doc.addEventListener('pointerdown', e => { if (el && !el.contains(e.target) && !(anchor && anchor.contains(e.target))) close(); }, true);
    doc.addEventListener('keydown', e => { if (e.key === 'Escape' && el) { close(); } });
    g.addEventListener('resize', close);
    function open(a, content, cls) {
      const same = anchor === a; close(); if (same) return;
      el = doc.createElement('div'); el.className = 'rp-pop ' + (cls || ''); el.setAttribute('data-ui', ''); el.appendChild(content); doc.body.appendChild(el); anchor = a;
      const r = a.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
      let left = r.right - w; if (left < 6) left = Math.min(6, innerWidth - w - 6); if (left + w > innerWidth - 6) left = innerWidth - w - 6;
      let top = r.bottom + 4; if (top + h > innerHeight - 6) top = Math.max(6, r.top - h - 4);
      el.style.left = left + 'px'; el.style.top = top + 'px';
    }
    return { open, close };
  })();

  const mk = (tag, cls, html) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  function btn(inner, title, fn, cls) {
    const b = mk('button', 'rp-b' + (cls ? ' ' + cls : ''), inner); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title);
    b.addEventListener('mousedown', e => e.preventDefault());
    if (fn) b.addEventListener('click', fn);
    return b;
  }
  const group = (label, ...kids) => { const g1 = mk('span', 'rp-g'); g1.setAttribute('role', 'group'); g1.setAttribute('aria-label', label); kids.forEach(k => k && g1.appendChild(k)); return g1; };

  /* ---------- النسخ الحيّة ---------- */
  const instances = [];
  let ribbonCollapsed = false; try { ribbonCollapsed = localStorage.getItem('rteRibbon') === '1'; } catch (e) { /* لا شيء */ }
  let zoomPref = 100; try { zoomPref = Math.max(60, Math.min(200, +localStorage.getItem('rteZoom') || 100)); } catch (e) { /* لا شيء */ }

  function mount(ctx) {
    const { rte, bar, area, sync } = ctx;
    const path = area.dataset.docRte || '', docKey = path.split('.')[0];
    let saved = null, painter = null, curColor = '#c00000', curHl = '#ffff00';

    /* --- حفظ/استعادة التحديد (القوائم المنسدلة تسحب التركيز) --- */
    const keep = () => { const s = getSelection(); if (s.rangeCount && area.contains(s.anchorNode) && area.contains(s.focusNode)) saved = s.getRangeAt(0).cloneRange(); };
    const restore = () => {
      const s0 = getSelection(); // التركيز ما زال في الصندوق: التحديد الحيّ هو الأصح (selectionchange غير متزامن)
      if (doc.activeElement === area && s0.rangeCount && area.contains(s0.anchorNode) && area.contains(s0.focusNode)) { saved = s0.getRangeAt(0).cloneRange(); return; }
      area.focus({ preventScroll: true }); if (saved) { const s = getSelection(); s.removeAllRanges(); s.addRange(saved); }
    };
    const finish = () => { sync(); keep(); refresh(); };
    const cmd = (c, v, css) => { restore(); try { doc.execCommand('styleWithCSS', false, !!css); doc.execCommand(c, false, v == null ? null : v); } catch (e) { /* غير مدعوم */ } finish(); };

    /* --- معاملة قابلة للتراجع: تعديل DOM ثم إعادة إدراجه بأمر تحرير أصلي (فيعمل تراجع/إعادة) --- */
    const offsets = () => {
      const s = getSelection(); if (!s.rangeCount || !area.contains(s.anchorNode)) return null; const r = s.getRangeAt(0);
      const pos = (n, o) => { const rr = doc.createRange(); rr.selectNodeContents(area); rr.setEnd(n, o); return rr.toString().length; };
      return { a: pos(r.startContainer, r.startOffset), b: pos(r.endContainer, r.endOffset) };
    };
    const setOffsets = o => {
      const w = doc.createTreeWalker(area, NodeFilter.SHOW_TEXT); let acc = 0, n, sn = null, so = 0, en = null, eo = 0;
      while ((n = w.nextNode())) {
        const L = n.nodeValue.length;
        if (!sn && acc + L >= o.a) { sn = n; so = o.a - acc; }
        if (!en && acc + L >= o.b) { en = n; eo = o.b - acc; }
        acc += L; if (sn && en) break;
      }
      if (!sn) return; const r = doc.createRange(); r.setStart(sn, so); r.setEnd(en || sn, en ? eo : so);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    };
    function transact(fn) {
      restore();
      const before = area.innerHTML; fn();
      const after = area.innerHTML, o = offsets();
      if (after === before) return false;
      area.innerHTML = before;
      const s = getSelection(), rr = doc.createRange(); rr.selectNodeContents(area); s.removeAllRanges(); s.addRange(rr);
      let ok = false; try { ok = doc.execCommand('insertHTML', false, after); } catch (e) { ok = false; }
      if (!ok || !area.textContent.length && after.replace(/<[^>]*>/g, '').length) area.innerHTML = after;
      if (o) setOffsets(o);
      finish(); return true;
    }

    /* --- كتل (فقرات) التحديد --- */
    const isBlockLeaf = el => !el.querySelector('p,div,ul,ol,table,li');
    function blocks() {
      const s = getSelection(); if (!s.rangeCount) return []; const r = s.getRangeAt(0); if (!area.contains(r.commonAncestorContainer)) return [];
      const pick = () => $$('p,div,li,td,th', area).filter(el => {
        if (!isBlockLeaf(el) || !r.intersectsNode(el)) return false;
        if (r.collapsed) return true;
        const br = doc.createRange(); br.selectNodeContents(el);
        return !(r.compareBoundaryPoints(Range.START_TO_END, br) <= 0 || r.compareBoundaryPoints(Range.END_TO_START, br) >= 0);
      });
      let list = pick();
      if (!list.length) { // نص مباشر داخل الصندوق: لُفّه بفقرة
        const direct = Array.from(area.childNodes).filter(n => n.nodeType === 3 || /^(B|I|U|S|SPAN|FONT|SUB|SUP|BR|A)$/.test(n.tagName));
        if (direct.length) { const p = doc.createElement('p'); area.insertBefore(p, direct[0]); direct.forEach(n => p.appendChild(n)); list = [p]; }
      }
      return list.map(el => { // نص مباشر في خلية جدول: لُفّه بفقرة ليقبل تنسيق الفقرة
        if (/^(TD|TH)$/.test(el.tagName)) { const p = doc.createElement('p'); while (el.firstChild) p.appendChild(el.firstChild); el.appendChild(p); return p; }
        return el;
      });
    }
    const unwrap = e => { const p = e.parentNode; while (e.firstChild) p.insertBefore(e.firstChild, e); p.removeChild(e); };

    /* --- حجم الخط بالنقطة --- */
    function textParts(r) {
      const root = r.commonAncestorContainer.nodeType === 3 ? r.commonAncestorContainer.parentNode : r.commonAncestorContainer;
      const w = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT), out = [];
      for (let n = w.nextNode(); n; n = w.nextNode()) if (r.intersectsNode(n)) out.push(n);
      const sc = r.startContainer, so = r.startOffset, ec = r.endContainer, eo = r.endOffset, parts = [];
      out.forEach(n => {
        if (/^(TABLE|TBODY|THEAD|TR|UL|OL|COLGROUP)$/.test(n.parentNode.tagName)) return;
        let a = 0, b = n.nodeValue.length;
        if (n === sc) a = so; if (n === ec) b = eo;
        if (b <= a) return;
        let mid = n; if (b < n.nodeValue.length) n.splitText(b); if (a > 0) mid = n.splitText(a);
        parts.push(mid);
      });
      return parts;
    }
    function applySize(pt) {
      pt = Math.max(6, Math.min(60, pt));
      restore(); const s = getSelection(); if (!s.rangeCount || !area.contains(s.anchorNode)) { toast('اضغط داخل النص أو حدّد جزءًا منه أولًا'); return; }
      transact(() => {
        const r = s.getRangeAt(0);
        if (r.collapsed) { // يسري على ما يُكتب بعد المؤشر
          const sp = mk('span'); sp.style.fontSize = pt + 'pt'; sp.textContent = '\u200b'; r.insertNode(sp);
          const nr = doc.createRange(); nr.setStart(sp.firstChild, 1); nr.collapse(true); s.removeAllRanges(); s.addRange(nr); return;
        }
        const parts = textParts(r); if (!parts.length) return;
        parts.forEach(t => {
          const par = t.parentNode;
          if (par.tagName === 'SPAN' && par.childNodes.length === 1 && par !== area) par.style.fontSize = pt + 'pt';
          else { const sp = mk('span'); sp.style.fontSize = pt + 'pt'; par.insertBefore(sp, t); sp.appendChild(t); }
        });
        const f = parts[0].parentNode, l = parts[parts.length - 1].parentNode, nr = doc.createRange();
        nr.setStartBefore(f.tagName === 'SPAN' ? f : parts[0]); nr.setEndAfter(l.tagName === 'SPAN' ? l : parts[parts.length - 1]); s.removeAllRanges(); s.addRange(nr);
      });
    }
    const curSize = () => { const el = curEl(); if (!el) return 0; return Math.round(parseFloat(getComputedStyle(el).fontSize) * 0.75 * 2) / 2; };
    function stepSize(d) {
      const c = curSize() || 14; let i = SIZES.findIndex(x => x >= c - 0.01);
      if (d > 0) { i = SIZES[i] > c + 0.01 ? i : i + 1; i = Math.min(SIZES.length - 1, Math.max(0, i)); }
      else { i = i <= 0 ? 0 : i - 1; }
      applySize(SIZES[i]);
    }

    /* --- أنماط الفقرات --- */
    function applyParaStyle(key) {
      transact(() => blocks().forEach(b => {
        b.querySelectorAll('b,strong').forEach(unwrap);
        b.querySelectorAll('[style]').forEach(e => { e.style.removeProperty('font-size'); if (!e.getAttribute('style')) { e.removeAttribute('style'); if (e.tagName === 'SPAN') unwrap(e); } });
        if (key === 'normal') return;
        const d = STYLE_DEF[key]; if (!d) return;
        const sp = mk('span'); sp.style.fontSize = d.pt + 'pt'; while (b.firstChild) sp.appendChild(b.firstChild);
        if (d.bold) { const bb = mk('b'); bb.appendChild(sp); b.appendChild(bb); } else b.appendChild(sp);
        if (d.al) b.style.textAlign = d.al;
      }));
    }
    function paraEach(fn) { transact(() => blocks().forEach(fn)); }
    const setLine = v => paraEach(b => { if (v) b.style.lineHeight = v; else b.style.removeProperty('line-height'); if (!b.getAttribute('style')) b.removeAttribute('style'); });
    const indentBy = d => paraEach(b => {
      const n = Math.max(0, Math.min(8, (parseInt(b.getAttribute('data-in')) || 0) + d));
      if (n) { b.setAttribute('data-in', n); b.style.marginInlineStart = n * 10 + 'mm'; } else { b.removeAttribute('data-in'); b.style.removeProperty('margin-inline-start'); }
      if (!b.getAttribute('style')) b.removeAttribute('style');
    });
    function firstLine() {
      let all = true; blocks().forEach(b => { if (b.getAttribute('data-fi') !== '1') all = false; });
      paraEach(b => { if (all) { b.removeAttribute('data-fi'); b.style.removeProperty('text-indent'); } else { b.setAttribute('data-fi', '1'); b.style.textIndent = '10mm'; } if (!b.getAttribute('style')) b.removeAttribute('style'); });
    }

    /* --- مسح التنسيق + نسخ التنسيق --- */
    function clearFormat() {
      restore(); const s = getSelection(); if (!s.rangeCount || s.getRangeAt(0).collapsed) { toast('حدّد النص المراد مسح تنسيقه أولًا'); return; }
      try { doc.execCommand('styleWithCSS', false, false); doc.execCommand('removeFormat'); doc.execCommand('unlink'); } catch (e) { /* لا شيء */ }
      finish();
    }
    function readFmt() {
      const el = curEl(); if (!el) return null; const cs = getComputedStyle(el);
      return { font: canonFont(cs.fontFamily), size: curSize(), b: doc.queryCommandState('bold'), i: doc.queryCommandState('italic'), u: doc.queryCommandState('underline'), color: App.cssColor(cs.color) || '#000000' };
    }
    function paintFmt(f) {
      if (f.font) { restore(); doc.execCommand('styleWithCSS', false, true); doc.execCommand('fontName', false, f.font); }
      if (f.size) applySize(f.size);
      restore(); ['b:bold', 'i:italic', 'u:underline'].forEach(x => { const [k, c] = x.split(':'); if (!!f[k] !== doc.queryCommandState(c)) { doc.execCommand('styleWithCSS', false, false); doc.execCommand(c); } });
      doc.execCommand('styleWithCSS', false, true); doc.execCommand('foreColor', false, f.color);
      finish();
    }

    /* --- حالة المؤشر الحالي --- */
    function curEl() { const s = getSelection(); if (!s.rangeCount) return null; let n = s.anchorNode; if (n && n.nodeType === 3) n = n.parentElement; return n && area.contains(n) ? n : null; }

    /* ================= بناء الواجهة: شريط على طراز Office 365 (تبويبات + مجموعات بعناوينها) ================= */
    const wrap = mk('div', 'rp-wrap'); wrap.setAttribute('data-ui', '');
    const tabsEl = mk('div', 'rp-tabs'); tabsEl.setAttribute('role', 'tablist'); tabsEl.setAttribute('aria-label', 'تبويبات شريط التحرير');
    const panelsEl = mk('div', 'rp-panels');
    const tabs = {}; let activeTab = 'home';
    const stamp = 'rp' + instances.length;
    function addTab(key, label) {
      const t = mk('button', 'rp-tab', '<span>' + label + '</span>'); t.type = 'button'; t.setAttribute('role', 'tab'); t.dataset.tab = key; t.dataset.label = label; t.id = stamp + '-t-' + key;
      const p = mk('div', 'rp-panel'); p.setAttribute('role', 'tabpanel'); p.dataset.tab = key; p.setAttribute('aria-labelledby', t.id); p.hidden = true;
      p.addEventListener('scroll', () => scState(), { passive: true });
      p.addEventListener('wheel', e => { // عجلة الفأرة العمودية تحرّك الشريط أفقيًا كما في Office
        if (e.deltaX || p.scrollWidth <= p.clientWidth + 2) return; e.preventDefault(); p.scrollLeft -= e.deltaY;
      }, { passive: false });
      t.addEventListener('mousedown', e => e.preventDefault());
      t.addEventListener('click', () => { if (wrap.classList.contains('rp-collapsed')) setCollapsed(false); showTab(key); });
      t.addEventListener('dblclick', () => setCollapsed(!wrap.classList.contains('rp-collapsed')));
      t.addEventListener('keydown', e => { // الاتجاه عربي: السهم الأيسر = التبويب التالي
        const ks = Object.keys(tabs), i = ks.indexOf(key); let n = -1;
        if (e.key === 'ArrowLeft') n = (i + 1) % ks.length; else if (e.key === 'ArrowRight') n = (i - 1 + ks.length) % ks.length; else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = ks.length - 1;
        if (n >= 0) { e.preventDefault(); showTab(ks[n]); tabs[ks[n]].t.focus(); }
      });
      tabsEl.insertBefore(t, tabsEl.querySelector('.rp-collapse')); panelsEl.appendChild(p); tabs[key] = { t, p }; return p;
    }
    function showTab(key) {
      if (!tabs[key]) return; activeTab = key;
      Object.keys(tabs).forEach(k => { const on = k === key; tabs[k].t.setAttribute('aria-selected', on ? 'true' : 'false'); tabs[k].t.tabIndex = on ? 0 : -1; tabs[k].t.classList.toggle('on', on); tabs[k].p.hidden = !on; });
      scState();
    }
    const colBtn = btn(ico('caret', 12), 'إخفاء الشريط (انقر مرتين على أي تبويب للتبديل)', () => setCollapsed(!wrap.classList.contains('rp-collapsed')), 'rp-collapse');
    colBtn.setAttribute('aria-expanded', 'true'); tabsEl.appendChild(colBtn);
    /* الشريط صفّ أفقي واحد دائمًا (كما في Office 365)؛ إن ضاق العرض ظهر سهما تمرير على الطرفين وتعمل عجلة الفأرة واللمس */
    const scS = btn(ico('caret', 12), 'تمرير الشريط نحو البداية', () => nudge(1), 'rp-sc rp-sc-s'), scE = btn(ico('caret', 12), 'تمرير الشريط نحو النهاية', () => nudge(-1), 'rp-sc rp-sc-e');
    scS.hidden = scE.hidden = true; panelsEl.append(scS, scE);
    function nudge(d) { const q = tabs[activeTab] && tabs[activeTab].p; if (q) q.scrollBy({ left: d * Math.max(140, q.clientWidth * 0.6), behavior: 'smooth' }); }
    function scState() {
      const q = tabs[activeTab] && tabs[activeTab].p; if (!q) return;
      const max = q.scrollWidth - q.clientWidth, pos = Math.abs(q.scrollLeft);
      scS.hidden = !(max > 2 && pos > 2); scE.hidden = !(max > 2 && pos < max - 2);
    }
    if (g.ResizeObserver) new ResizeObserver(() => scState()).observe(panelsEl);
    function setCollapsed(v, fromAll) {
      wrap.classList.toggle('rp-collapsed', !!v); colBtn.setAttribute('aria-expanded', v ? 'false' : 'true');
      colBtn.title = v ? 'إظهار الشريط' : 'إخفاء الشريط (انقر مرتين على أي تبويب للتبديل)';
      if (!fromAll) { ribbonCollapsed = !!v; try { localStorage.setItem('rteRibbon', v ? '1' : '0'); } catch (e) { /* لا شيء */ } instances.forEach(i => { if (i.setCollapsed) i.setCollapsed(!!v, true); }); }
    }

    /* لبنات الواجهة: مجموعة بعنوان، صفّان متراكبان، زر كبير (أيقونة فوق نص)، زر صغير */
    const row = (...k) => { const r = mk('span', 'rp-r'); k.forEach(x => x && r.appendChild(x)); return r; };
    const stack = (...rows) => { const s = mk('span', 'rp-st'); rows.forEach(r => r && s.appendChild(r)); return s; };
    const grp = (label, ...kids) => { const g1 = mk('span', 'rp-g'), gb = mk('span', 'rp-gb'); g1.setAttribute('role', 'group'); g1.setAttribute('aria-label', label); kids.forEach(k => k && gb.appendChild(k)); g1.append(gb, mk('span', 'rp-gl', label)); return g1; };
    const lg = (icon, label, title, fn) => btn(ico(icon, 24) + '<span class="rp-ll">' + label + '</span>', title, fn, 'rp-lg');
    const sm = (icon, title, fn, text) => btn((icon ? ico(icon, 18) : '') + (text ? '<span>' + text + '</span>' : ''), title, fn, text ? 'rp-txt' : '');
    const split = (a, b) => { const s = mk('span', 'rp-split'); s.append(a, b); return s; };
    const selw = (sel, icon) => { const w = mk('span', 'rp-selw' + (icon ? ' rp-hasi' : '')); if (icon) w.innerHTML = ico(icon, 16); w.appendChild(sel); return w; };

    const selStyle = mk('select', 'rp-sel rp-style'); selStyle.title = 'نمط الفقرة'; selStyle.setAttribute('aria-label', 'نمط الفقرة');
    selStyle.innerHTML = '<option value="" hidden>النمط</option>' + STYLES.map(x => '<option value="' + x[0] + '">' + x[1] + '</option>').join('');
    selStyle.addEventListener('change', () => { const v = selStyle.value; selStyle.value = ''; if (v) applyParaStyle(v); });

    const selFont = mk('select', 'rp-sel rp-font'); selFont.title = 'نوع الخط'; selFont.setAttribute('aria-label', 'نوع الخط');
    selFont.innerHTML = '<option value="" hidden>نوع الخط</option>' + (App.FONTS || []).map(f => '<option value="' + f[0] + '" style="font-family:' + fontCss(f[0]).replace(/"/g, '') + '">' + shortLabel(f) + '</option>').join('');
    selFont.addEventListener('change', () => { if (selFont.value) { restore(); try { doc.execCommand('styleWithCSS', false, true); doc.execCommand('fontName', false, selFont.value); } catch (e) { /* لا شيء */ } finish(); } });

    const selSize = mk('select', 'rp-sel rp-size'); selSize.title = 'حجم الخط (نقطة)'; selSize.setAttribute('aria-label', 'حجم الخط');
    selSize.innerHTML = '<option value="" hidden>الحجم</option>' + SIZES.map(x => '<option value="' + x + '">' + x + '</option>').join('');
    selSize.addEventListener('change', () => { if (selSize.value) applySize(+selSize.value); });

    const T = (icon, title, c) => btn(ico(icon, 18), title, () => cmd(c));
    const bB = T('bold', 'عريض (Ctrl+B)', 'bold'), bI = T('italic', 'مائل (Ctrl+I)', 'italic'), bU = T('underline', 'تسطير (Ctrl+U)', 'underline');
    const bS = T('strike', 'يتوسطه خط', 'strikeThrough'), bSub = T('sub', 'نص سفلي', 'subscript'), bSup = T('sup', 'نص علوي', 'superscript');
    const aGlyph = up => '<span class="rp-ag"><b>A</b><svg viewBox="0 0 12 12" width="8" height="8" fill="currentColor" aria-hidden="true"' + (up ? ' style="transform:scaleY(-1)"' : '') + '><path d="' + FI.caret[1][0] + '"/></svg></span>';
    const bBig = btn(aGlyph(true), 'تكبير الخط', () => stepSize(1), 'rp-ga'), bSmall = btn(aGlyph(false), 'تصغير الخط', () => stepSize(-1), 'rp-ga rp-ga-s');

    function colorBtn(kind) {
      const isFore = kind === 'fore', label = isFore ? 'لون الخط' : 'لون التظليل';
      const main = btn(ico(isFore ? 'fcolor' : 'hl', 18) + '<i class="rp-cbar"></i>', label + ' — اضغط لتطبيق اللون الحالي', null, 'rp-col');
      const arrow = btn(ico('caret', 10), 'اختيار ' + label, null, 'rp-arrow');
      const setBar = () => main.style.setProperty('--c', isFore ? curColor : curHl);
      const applyC = c => { restore(); doc.execCommand('styleWithCSS', false, true); doc.execCommand(isFore ? 'foreColor' : 'hiliteColor', false, c); finish(); };
      /* «تلقائي»/«بدون تظليل»: نزيل اللون الصريح من التحديد ليتبع لون الصندوق (نهارًا أو ليلًا) بدل تثبيت الأسود/الأبيض داخل النص */
      const autoC = () => {
        restore();
        const s2 = getSelection(); if (!s2.rangeCount || s2.isCollapsed) { toast('حدّد النص أولًا ثم اختر «' + (isFore ? 'تلقائي' : 'بدون تظليل') + '»'); return; }
        doc.execCommand('styleWithCSS', false, true); doc.execCommand(isFore ? 'foreColor' : 'hiliteColor', false, '#010203');
        const MARK = /^rgb\(1,\s*2,\s*3\)$/;
        area.querySelectorAll('[style],font[color]').forEach(e => {
          if (isFore) { if (MARK.test(e.style.color)) e.style.removeProperty('color'); if (e.tagName === 'FONT' && /^#010203$/i.test(e.getAttribute('color') || '')) e.removeAttribute('color'); }
          else if (MARK.test(e.style.backgroundColor)) e.style.removeProperty('background-color');
          if (e.getAttribute('style') === '') e.removeAttribute('style');
          if ((e.tagName === 'SPAN' || e.tagName === 'FONT') && !e.attributes.length) { while (e.firstChild) e.parentNode.insertBefore(e.firstChild, e); e.remove(); }
        });
        finish();
      };
      main.addEventListener('click', () => applyC(isFore ? curColor : curHl));
      arrow.addEventListener('click', () => {
        const box = mk('div', 'rp-palbox');
        const auto = mk('button', 'rp-auto', isFore ? 'تلقائي (يتبع الصندوق)' : 'بدون تظليل'); auto.type = 'button';
        auto.addEventListener('mousedown', e => e.preventDefault()); auto.addEventListener('click', () => { Pop.close(); autoC(); });
        box.appendChild(auto);
        const grid = mk('div', 'rp-pal');
        PALETTE.forEach(rw => rw.forEach(c => { const sw = mk('button', 'rp-sw'); sw.type = 'button'; sw.style.background = c; sw.title = c; sw.setAttribute('aria-label', c); sw.addEventListener('mousedown', e => e.preventDefault()); sw.addEventListener('click', () => { if (isFore) curColor = c; else curHl = c; setBar(); Pop.close(); applyC(c); }); grid.appendChild(sw); }));
        box.appendChild(grid);
        const lab = mk('label', 'rp-custom', 'لون مخصّص…'); const inp = mk('input'); inp.type = 'color'; inp.value = isFore ? curColor : curHl;
        inp.addEventListener('input', () => { if (isFore) curColor = inp.value; else curHl = inp.value; setBar(); });
        inp.addEventListener('change', () => { Pop.close(); applyC(inp.value); });
        lab.appendChild(inp); box.appendChild(lab);
        Pop.open(arrow, box);
      });
      setBar(); return [main, arrow];
    }
    const [bCol, bColA] = colorBtn('fore'), [bHl, bHlA] = colorBtn('back');

    const bClear = sm('clearfmt', 'مسح التنسيق (يزيل الخط واللون والتظليل من التحديد)', clearFormat);
    const bPaint = lg('painter', 'نسخ<br>التنسيق', 'نسخ التنسيق: ضع المؤشر على نص منسَّق ثم اضغط هنا ثم حدّد النص المراد تنسيقه', () => {
      if (painter) { painter = null; bPaint.classList.remove('on'); return; }
      painter = readFmt(); if (!painter) { toast('ضع المؤشر داخل نص منسَّق أولًا'); return; }
      bPaint.classList.add('on'); toast('حدّد الآن النص الذي تريد تطبيق التنسيق عليه');
    });
    area.addEventListener('mouseup', () => {
      if (!painter) return; const s = getSelection(); if (!s.rangeCount || s.isCollapsed || !area.contains(s.anchorNode)) return;
      const f = painter; painter = null; bPaint.classList.remove('on'); keep(); paintFmt(f);
    });

    const bAl = [['alR', 'محاذاة لليمين', 'justifyRight'], ['alC', 'توسيط', 'justifyCenter'], ['alL', 'محاذاة لليسار', 'justifyLeft'], ['alJ', 'ضبط (توزيع)', 'justifyFull']].map(x => sm(x[0], x[1], () => cmd(x[2])));
    const bUl = sm('ul', 'قائمة نقطية', () => cmd('insertUnorderedList')), bOl = sm('ol', 'قائمة رقمية', () => cmd('insertOrderedList'));
    const bOut = sm('outdent', 'تقليل المسافة البادئة', () => indentBy(-1)), bIn = sm('indent', 'زيادة المسافة البادئة', () => indentBy(1)), bFirst = sm('first', 'مسافة أول السطر (تبديل)', firstLine);
    const selLh = mk('select', 'rp-sel rp-lh'); selLh.title = 'تباعد الأسطر'; selLh.setAttribute('aria-label', 'تباعد الأسطر');
    selLh.innerHTML = LINES.map(x => '<option value="' + x[0] + '"' + (x[0] === '' ? ' hidden' : '') + '>' + x[1] + '</option>').join('') + '<option value="reset">افتراضي</option>';
    selLh.addEventListener('change', () => { const v = selLh.value; if (v === '') return; setLine(v === 'reset' ? '' : v); });
    const bUndo = sm('undo', 'تراجع (Ctrl+Z)', () => cmd('undo')), bRedo = sm('redo', 'إعادة (Ctrl+Y)', () => cmd('redo'));
    const bFind = sm('find', 'بحث واستبدال (Ctrl+F)', () => toggleFind(), 'بحث');
    const bSym = lg('sym', 'رمز', 'إدراج رمز', () => {
      const grid = mk('div', 'rp-sym'); SYMBOLS.forEach(ch => { const b = mk('button', 'rp-symb', ch); b.type = 'button'; b.addEventListener('mousedown', e => e.preventDefault()); b.addEventListener('click', () => { restore(); doc.execCommand('insertText', false, ch); finish(); }); grid.appendChild(b); });
      Pop.open(bSym, grid);
    });
    const bDate = lg('date', 'التاريخ', 'إدراج تاريخ اليوم', () => {
      const box = mk('div', 'rp-menu'), now = new Date();
      const fmt = cal => { try { return new Intl.DateTimeFormat('ar-JO-u-nu-latn' + (cal ? '-ca-' + cal : ''), { day: 'numeric', month: 'long', year: 'numeric' }).format(now); } catch (e) { return ''; } };
      [['التاريخ الميلادي', fmt('gregory')], ['التاريخ الهجري', fmt('islamic-umalqura') + ' هـ'], ['اليوم والتاريخ', (() => { try { return new Intl.DateTimeFormat('ar-JO-u-nu-latn', { weekday: 'long' }).format(now) + '، ' + fmt('gregory'); } catch (e) { return ''; } })()]].forEach(([t, v]) => {
        if (!v) return; const b = mk('button', 'rp-mi', '<b>' + t + '</b><small>' + v + '</small>'); b.type = 'button'; b.addEventListener('mousedown', e => e.preventDefault());
        b.addEventListener('click', () => { Pop.close(); restore(); doc.execCommand('insertText', false, v); finish(); }); box.appendChild(b);
      });
      Pop.open(bDate, box);
    });

    /* --- تبويب «الرئيسية» --- */
    const pHome = addTab('home', 'الرئيسية'), pIns = addTab('insert', 'إدراج');
    pHome.append(
      grp('التحرير', stack(row(bUndo, bRedo), row(bFind))),
      grp('الحافظة', bPaint),
      grp('الخط', stack(row(selw(selFont), selw(selSize), bBig, bSmall, bClear), row(bB, bI, bU, bS, bSub, bSup, split(bCol, bColA), split(bHl, bHlA)))),
      grp('الفقرة', stack(row(bUl, bOl, bOut, bIn, bFirst), row(...bAl))),
      grp('الأنماط', stack(row(selw(selStyle)), row(selw(selLh, 'lh'))))
    );

    /* --- تبويب «إدراج»: أزرار الجدول والصورة والكشيدة تأتي من الشريط الأساسي فتُعاد صياغتها هنا --- */
    const tb = $('[data-act="table"]', bar), ib = $('[data-act="image"]', bar), kb = $('[data-act="kashida"]', bar), ukb = $('[data-act="unkashida"]', bar), kl = $('.k-level', bar);
    const reskin = (b, cls, html) => { if (!b) return null; b.style.padding = ''; b.className = 'rp-b ' + cls; b.innerHTML = html; return b; };
    reskin(tb, 'rp-lg', ico('table', 24) + '<span class="rp-ll">جدول</span>'); reskin(ib, 'rp-lg', ico('image', 24) + '<span class="rp-ll">صورة</span>');
    reskin(kb, 'rp-txt', '<span class="rp-kg">ـــ</span><span>كشيدة</span>'); reskin(ukb, 'rp-txt', '<span class="rp-kg">ـ</span><span>إزالة الكشيدة</span>');
    if (kl) { kl.classList.add('rp-sel'); kl.setAttribute('aria-label', 'طول الكشيدة'); }
    pIns.append(grp('جداول', tb), grp('رسوم توضيحية', ib), grp('رموز وتاريخ', bSym, bDate), grp('الكشيدة', stack(row(kb, kl && selw(kl)), row(ukb))));
    bar.insertBefore(wrap, bar.firstChild); wrap.append(tabsEl, panelsEl);
    showTab('home'); if (ribbonCollapsed) setCollapsed(true, true);

    /* ================= بحث واستبدال ================= */
    const fp = mk('div', 'rp-find'); fp.hidden = true; fp.setAttribute('data-ui', '');
    fp.innerHTML = '<div class="rp-frow"><input type="search" class="rp-fi" placeholder="ابحث عن…" aria-label="نص البحث"><input type="text" class="rp-ri" placeholder="استبدل بـ…" aria-label="نص الاستبدال"></div>' +
      '<div class="rp-frow"><button type="button" class="rp-fb" data-f="prev">السابق</button><button type="button" class="rp-fb" data-f="next">التالي</button><button type="button" class="rp-fb" data-f="rep">استبدال</button><button type="button" class="rp-fb" data-f="all">استبدال الكل</button>' +
      '<label class="rp-fc"><input type="checkbox" class="rp-fl" checked> تجاهل التشكيل والهمزات</label><span class="rp-fn" aria-live="polite"></span><button type="button" class="rp-fb rp-fx" data-f="x" title="إغلاق (Esc)">إغلاق</button></div>';
    rte.insertBefore(fp, area);
    const fi = $('.rp-fi', fp), ri = $('.rp-ri', fp), fl = $('.rp-fl', fp), fn = $('.rp-fn', fp);
    const DIA = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/;
    const nch = (c, loose) => { if (!loose) return c.toLowerCase(); if (DIA.test(c)) return ''; c = c.toLowerCase(); return /[أإآٱ]/.test(c) ? 'ا' : c === 'ى' ? 'ي' : c; };
    let matches = [], cur = -1;
    const hasHL = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight !== 'undefined', HK = 'rp-f-' + instances.length, HC = 'rp-c-' + instances.length;
    function collect() {
      const q = fi.value, loose = fl.checked, out = []; if (!q) return out;
      const nq = Array.from(q).map(c => nch(c, loose)).join(''); if (!nq) return out;
      const w = doc.createTreeWalker(area, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        let s = '', map = []; const v = n.nodeValue;
        for (let i = 0; i < v.length; i++) { const c = nch(v[i], loose); if (c) { s += c; map.push(i); } }
        let from = 0, k;
        while ((k = s.indexOf(nq, from)) >= 0) { const r = doc.createRange(); r.setStart(n, map[k]); r.setEnd(n, map[k + nq.length - 1] + 1); out.push(r); from = k + Math.max(1, nq.length); }
      }
      return out;
    }
    function paintHL() {
      if (hasHL) {
        if (matches.length) { CSS.highlights.set(HK, new Highlight(...matches)); } else CSS.highlights.delete(HK);
        if (matches[cur]) CSS.highlights.set(HC, new Highlight(matches[cur])); else CSS.highlights.delete(HC);
      }
      fn.textContent = !fi.value ? '' : matches.length ? 'النتيجة ' + (cur + 1) + ' من ' + matches.length : 'لا توجد نتائج';
      if (matches[cur]) { const el = matches[cur].startContainer.parentElement; if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); }
    }
    function search(dir, keepIdx) {
      matches = collect();
      if (!matches.length) { cur = -1; paintHL(); return; }
      if (!keepIdx) cur = dir < 0 ? (cur <= 0 ? matches.length - 1 : cur - 1) : (cur + 1 >= matches.length ? 0 : cur + 1);
      else cur = Math.min(Math.max(cur, 0), matches.length - 1);
      paintHL();
    }
    function selectMatch(r) { area.focus({ preventScroll: true }); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    function replaceOne() {
      if (!matches[cur]) { search(1); return; }
      const idx = cur; selectMatch(matches[cur]); doc.execCommand('insertText', false, ri.value); finish();
      cur = idx - 1; search(1);
    }
    function replaceAll() {
      const ms = collect(); if (!ms.length) { toast('لا توجد نتائج للاستبدال'); return; }
      for (let i = ms.length - 1; i >= 0; i--) { selectMatch(ms[i]); doc.execCommand('insertText', false, ri.value); }
      finish(); cur = -1; matches = []; paintHL(); toast('تم استبدال ' + ms.length + ' موضع');
    }
    function toggleFind(force) {
      const open = force == null ? fp.hidden : force; fp.hidden = !open; bFind.classList.toggle('on', open);
      if (open) { const s = getSelection(); if (s.rangeCount && !s.isCollapsed && area.contains(s.anchorNode) && s.toString().length < 60) fi.value = s.toString(); fi.focus(); fi.select(); cur = -1; if (fi.value) search(1); }
      else { matches = []; cur = -1; if (hasHL) { CSS.highlights.delete(HK); CSS.highlights.delete(HC); } fn.textContent = ''; area.focus(); }
    }
    fi.addEventListener('input', () => { cur = -1; search(1); });
    fl.addEventListener('change', () => { cur = -1; search(1); });
    fp.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; const f = b.dataset.f; if (f === 'prev') search(-1); else if (f === 'next') search(1); else if (f === 'rep') replaceOne(); else if (f === 'all') replaceAll(); else toggleFind(false); });
    fp.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); toggleFind(false); } else if (e.key === 'Enter') { e.preventDefault(); if (e.target === ri) replaceOne(); else search(e.shiftKey ? -1 : 1); } });
    area.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && /^[fh]$/i.test(e.key)) { e.preventDefault(); toggleFind(true); } });

    /* ================= شريط الحالة: عدّاد + تكبير ================= */
    const st = mk('div', 'rp-status'); st.setAttribute('data-ui', '');
    st.innerHTML = '<span class="rp-cnt" aria-live="off"></span><span class="rp-zoom"><label>التكبير <input type="range" min="60" max="200" step="10" value="' + zoomPref + '" aria-label="تكبير صندوق الكتابة"></label><output>' + zoomPref + '٪</output></span>';
    rte.appendChild(st);
    const cnt = $('.rp-cnt', st), zr = $('input[type=range]', st), zo = $('output', st);
    const setZoom = z => { zoomPref = z; area.style.zoom = z / 100; zo.textContent = z + '٪'; zr.value = z; try { localStorage.setItem('rteZoom', String(z)); } catch (e) { /* لا شيء */ } };
    zr.addEventListener('input', () => { instances.forEach(i => i.setZoom(+zr.value)); });
    setZoom(zoomPref);
    function count() {
      const t = (area.innerText || '').replace(/\u200b/g, ''), words = (t.match(/\S+/g) || []).length, chars = t.replace(/\s/g, '').length;
      const s = getSelection(); let sel = '';
      if (s.rangeCount && !s.isCollapsed && area.contains(s.anchorNode)) { const w2 = (s.toString().match(/\S+/g) || []).length; sel = ' · المحدّد: ' + w2 + ' كلمة'; }
      cnt.textContent = 'الكلمات: ' + words + ' · الأحرف: ' + chars + sel;
    }

    /* ================= مزامنة حالة الأزرار مع المؤشر ================= */
    const tog = [[bB, 'bold'], [bI, 'italic'], [bU, 'underline'], [bS, 'strikeThrough'], [bSub, 'subscript'], [bSup, 'superscript'], [bUl, 'insertUnorderedList'], [bOl, 'insertOrderedList'], [bAl[0], 'justifyRight'], [bAl[1], 'justifyCenter'], [bAl[2], 'justifyLeft'], [bAl[3], 'justifyFull']];
    function refresh() {
      count();
      const el = curEl(); if (!el) return;
      tog.forEach(([b, c]) => { let on = false; try { on = doc.queryCommandState(c); } catch (e) { /* لا شيء */ } b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      const cs = getComputedStyle(el), f = canonFont(cs.fontFamily); selFont.value = f && selFont.querySelector('option[value="' + f.replace(/"/g, '') + '"]') ? f : '';
      const sz = curSize(); let o = selSize.querySelector('option[data-t]'); if (o) o.remove();
      if (sz) { if (!SIZES.includes(sz)) { o = mk('option', null, String(sz)); o.value = String(sz); o.dataset.t = '1'; selSize.appendChild(o); } selSize.value = String(sz); } else selSize.value = '';
      const blk = el.closest('p,div,li,td,th'); const lh = blk && blk !== area ? blk.style.lineHeight : ''; selLh.value = lh && /^\d*\.?\d+$/.test(lh) && LINES.some(x => x[0] === String(parseFloat(lh))) ? String(parseFloat(lh)) : '';
      bIn.classList.toggle('on', !!(blk && blk.getAttribute('data-in'))); bFirst.classList.toggle('on', !!(blk && blk.getAttribute('data-fi') === '1'));
    }
    doc.addEventListener('selectionchange', () => { keep(); const s = getSelection(); if (s.rangeCount && area.contains(s.anchorNode)) refresh(); });
    area.addEventListener('input', () => { count(); });
    area.addEventListener('keyup', refresh); area.addEventListener('mouseup', refresh);

    /* ================= خط ومقاس المستند الفعليان داخل الصندوق (WYSIWYG) ================= */
    function refreshBase() {
      const s = S(); if (!s) return; const d = s[docKey] || {};
      const font = (docKey === 'circular' && d.bodyFont) ? d.bodyFont : s.font;
      const size = (docKey === 'circular' && d.bodySize > 0) ? d.bodySize : s.bodySize;
      if (font) area.style.fontFamily = fontCss(font); if (size) area.style.fontSize = size + 'pt';
    }
    refreshBase(); count();
    /* الوضع الليلي: النص الأسود الصريح (من «تلقائي» القديمة أو اللصق) أو الخلفية البيضاء الملصوقة تُعدَّل في العرض فقط (data-dk) كي لا يتطابق النص مع الخلفية.
       المحتوى المحفوظ والمعاينة والطباعة وPDF/Word لا تتغيّر، والوسم يُحذف عند التنقية. */
    const fixDark = () => {
      const dark = document.documentElement.getAttribute('data-theme') === 'dark';
      area.querySelectorAll('[data-dk]').forEach(e => { if (!dark) e.removeAttribute('data-dk'); });
      if (!dark) return;
      area.querySelectorAll('[style],font[color]').forEach(e => {
        const st = e.style, c = rgbOf(st.color || e.getAttribute('color')), bg = rgbOf(st.backgroundColor); let v = '';
        if (bg && bg.a > 0.3 && lumOf(bg) > 0.5) v = (c && lumOf(c) < 0.3) ? '' : 'd';   // خلفية فاتحة ← نص داكن
        else if (c && lumOf(c) < 0.06) v = 'l';                                            // نص داكن جدًا على الصندوق الليلي ← نص فاتح
        if (v) { if (e.getAttribute('data-dk') !== v) e.setAttribute('data-dk', v); } else if (e.hasAttribute('data-dk')) e.removeAttribute('data-dk');
      });
    };
    let dkRaf = 0; const dkSoon = () => { if (!dkRaf) dkRaf = requestAnimationFrame(() => { dkRaf = 0; fixDark(); }); };
    new MutationObserver(dkSoon).observe(area, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'color'] });
    fixDark();
    if (App.rteSpell) { const pRev = addTab('review', 'مراجعة'); App.rteSpell.mount({ area, rte, panel: pRev, grp, stack, row, lg, sm, ico, Pop, finish, toast }); } // تبويب المراجعة: المدقق الإملائي واللغوي
    instances.push({ area, refreshBase, setZoom, refresh, setCollapsed, showTab, fixDark });
  }

  function refreshAll() { instances.forEach(i => { try { i.refreshBase(); } catch (e) { /* لا شيء */ } }); }
  /* تبديل السمة (نهاري/ليلي) يعيد ضبط ألوان كل الصناديق */
  new MutationObserver(() => instances.forEach(i => i.fixDark && i.fixDark())).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  g.App.rtePro = { mount, refreshAll };
})(window);
