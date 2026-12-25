/* ===== إزالة خلفية الأختام والتواقيع بجودة احترافية =====
   الفكرة: بدل «قصّ البياض»، نُقدّر خلفية الورقة محليًا (تتغيّر من زاوية لأخرى بسبب الظلال والإضاءة)،
   ثم نحسب لكل بكسل نسبة تغطية الحبر (ألفا) ونفكّ مزج لون الحبر عن لون الورقة، فتبقى حواف ناعمة بلا هالة بيضاء.
   بعدها نحذف الغبار والنقاط الصغيرة، ونقصّ الهوامش الفارغة، ونصغّر الصورة لحجم مناسب للحفظ والطباعة.
   لا يعتمد على أي مكتبة. الواجهة: App.imgClean.fromCanvas(canvas, {level}) → canvas بخلفية شفافة (أو null إن لم يجد حبرًا). */
(function (g) {
  'use strict';
  const App = g.App = g.App || {};

  const LEVELS = { soft: { noise: -0.035, k1: 0.9 }, auto: { noise: 0, k1: 1 }, strong: { noise: 0.06, k1: 1.12 } };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

  /* نسبة المئين من مدرّج تكراري (256 خانة) على قيمة 0..1 */
  function pct(hist, total, p) { let acc = 0; const target = total * p; for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= target) return i / 255; } return 1; }

  /* تقدير لون الخلفية المحلي: شبكة خلايا، لون كل خلية = متوسط ألمع 25٪ من بكسلاتها، ثم تمدّد وتنعيم، ثم استيفاء ثنائي */
  function estimateBackground(px, w, h) {
    const cell = Math.max(12, Math.ceil(Math.max(w, h) / 30));
    const gw = Math.ceil(w / cell), gh = Math.ceil(h / cell);
    const R = new Float32Array(gw * gh), G = new Float32Array(gw * gh), B = new Float32Array(gw * gh), Yc = new Float32Array(gw * gh);
    const bins = new Uint16Array(256);
    for (let cy = 0; cy < gh; cy++) {
      for (let cx = 0; cx < gw; cx++) {
        const x0 = cx * cell, y0 = cy * cell, x1 = Math.min(w, x0 + cell), y1 = Math.min(h, y0 + cell);
        bins.fill(0); let n = 0;
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * w + x) * 4; const yy = (px[i] * 77 + px[i + 1] * 150 + px[i + 2] * 29) >> 8; bins[yy]++; n++; }
        let acc = 0, thr = 255; const want = n * 0.75; for (let v = 0; v < 256; v++) { acc += bins[v]; if (acc >= want) { thr = v; break; } }
        let sr = 0, sg = 0, sb = 0, c = 0;
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * w + x) * 4; const yy = (px[i] * 77 + px[i + 1] * 150 + px[i + 2] * 29) >> 8; if (yy >= thr) { sr += px[i]; sg += px[i + 1]; sb += px[i + 2]; c++; } }
        const k = cy * gw + cx; R[k] = sr / (c || 1); G[k] = sg / (c || 1); B[k] = sb / (c || 1); Yc[k] = (R[k] * 0.299 + G[k] * 0.587 + B[k] * 0.114);
      }
    }
    /* تمدّد: خلية مغطّاة بالحبر بالكامل تأخذ لون أسطع جيرانها (3×3) */
    const R2 = new Float32Array(gw * gh), G2 = new Float32Array(gw * gh), B2 = new Float32Array(gw * gh);
    for (let cy = 0; cy < gh; cy++) for (let cx = 0; cx < gw; cx++) {
      let best = -1, bk = cy * gw + cx;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= gw || y >= gh) continue; const k = y * gw + x; if (Yc[k] > best) { best = Yc[k]; bk = k; } }
      const k0 = cy * gw + cx;
      /* لا نستبدل إن كانت الخلية قريبة من ألمع جيرانها (فرق الإضاءة الحقيقي يبقى) */
      if (Yc[k0] >= best - 14) { R2[k0] = R[k0]; G2[k0] = G[k0]; B2[k0] = B[k0]; } else { R2[k0] = R[bk]; G2[k0] = G[bk]; B2[k0] = B[bk]; }
    }
    /* تنعيم 3×3 */
    const R3 = new Float32Array(gw * gh), G3 = new Float32Array(gw * gh), B3 = new Float32Array(gw * gh);
    for (let cy = 0; cy < gh; cy++) for (let cx = 0; cx < gw; cx++) {
      let r = 0, gg = 0, b = 0, c = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= gw || y >= gh) continue; const k = y * gw + x; r += R2[k]; gg += G2[k]; b += B2[k]; c++; }
      const k0 = cy * gw + cx; R3[k0] = r / c; G3[k0] = gg / c; B3[k0] = b / c;
    }
    return { cell, gw, gh, R: R3, G: G3, B: B3 };
  }

  function bgAt(bg, x, y, out) {
    const fx = clamp((x + 0.5) / bg.cell - 0.5, 0, bg.gw - 1), fy = clamp((y + 0.5) / bg.cell - 0.5, 0, bg.gh - 1);
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(bg.gw - 1, x0 + 1), y1 = Math.min(bg.gh - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
    const k00 = y0 * bg.gw + x0, k10 = y0 * bg.gw + x1, k01 = y1 * bg.gw + x0, k11 = y1 * bg.gw + x1;
    const w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;
    out[0] = bg.R[k00] * w00 + bg.R[k10] * w10 + bg.R[k01] * w01 + bg.R[k11] * w11;
    out[1] = bg.G[k00] * w00 + bg.G[k10] * w10 + bg.G[k01] * w01 + bg.G[k11] * w11;
    out[2] = bg.B[k00] * w00 + bg.B[k10] * w10 + bg.B[k01] * w01 + bg.B[k11] * w11;
  }

  /* حذف المكوّنات المنعزلة: الغبار الصغير، وكذلك البقع الباهتة جدًا (حواف الورق وظلال الإضاءة) التي لا تبلغ كثافة الحبر — اتصال 8 جهات */
  function despeckle(alpha, w, h, minArea) {
    const seen = new Uint8Array(w * h), q = new Int32Array(w * h), LOW = 24;
    for (let s = 0; s < w * h; s++) {
      if (seen[s] || alpha[s] < LOW) continue;
      let head = 0, tail = 0, solid = 0, maxA = 0; q[tail++] = s; seen[s] = 1;
      while (head < tail) {
        const p = q[head++], x = p % w, y = (p - x) / w, a = alpha[p]; if (a >= 90) solid++; if (a > maxA) maxA = a;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy; if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const r = ny * w + nx; if (!seen[r] && alpha[r] >= LOW) { seen[r] = 1; q[tail++] = r; }
        }
      }
      if (solid < minArea || maxA < 140) for (let i = 0; i < tail; i++) alpha[q[i]] = 0;
    }
  }

  function fromCanvas(src, opt) {
    opt = opt || {};
    const lv = LEVELS[opt.level] || LEVELS.auto;
    const maxWork = opt.maxWork || 1200, maxOut = opt.maxOut || 760;
    /* حجم العمل */
    let w0 = src.width, h0 = src.height; const k0 = Math.min(1, maxWork / Math.max(w0, h0));
    const w = Math.max(1, Math.round(w0 * k0)), h = Math.max(1, Math.round(h0 * k0));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(src, 0, 0, w, h);
    const id = cx.getImageData(0, 0, w, h), px = id.data, N = w * h;

    /* صورة فيها شفافية حقيقية: لا نفكّ مزج، نقصّ فقط */
    let semi = 0; for (let i = 3; i < px.length; i += 4) if (px[i] < 250) semi++;
    const hasAlpha = semi > N * 0.02;

    const alpha8 = new Uint8ClampedArray(N);
    if (hasAlpha) {
      for (let p = 0; p < N; p++) alpha8[p] = px[p * 4 + 3];
    } else {
      const bg = estimateBackground(px, w, h);
      /* خلفية داكنة؟ (حبر فاتح على ورقة سوداء): نعكس منطق الفرق */
      let by = 0, bn = 0; for (let k = 0; k < bg.R.length; k++) { by += bg.R[k] * 0.299 + bg.G[k] * 0.587 + bg.B[k] * 0.114; bn++; }
      const dark = by / bn < 105;
      const raw = new Float32Array(N), tmp = [0, 0, 0], hist = new Uint32Array(256);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const p = y * w + x, i = p * 4; bgAt(bg, x, y, tmp);
        let a;
        if (!dark) {
          const dr = (tmp[0] - px[i]) / Math.max(tmp[0], 24), dg = (tmp[1] - px[i + 1]) / Math.max(tmp[1], 24), db = (tmp[2] - px[i + 2]) / Math.max(tmp[2], 24);
          a = Math.max(dr, dg, db, 0);
        } else {
          const dr = Math.abs(px[i] - tmp[0]), dg = Math.abs(px[i + 1] - tmp[1]), db = Math.abs(px[i + 2] - tmp[2]);
          a = Math.min(1, Math.max(dr, dg, db) / 120);
        }
        if (a > 1) a = 1; raw[p] = a; hist[Math.min(255, Math.round(a * 255))]++;
      }
      /* عتبات تكيّفية: ضجيج الورقة، وكثافة الحبر المعتادة */
      const noise = pct(hist, N, 0.6);
      const t0 = clamp(noise * 2 + 0.06 + lv.noise, 0.05, 0.3);
      const hist2 = new Uint32Array(256); let n2 = 0;
      for (let p = 0; p < N; p++) if (raw[p] > t0) { hist2[Math.min(255, Math.round(raw[p] * 255))]++; n2++; }
      if (n2 < 6) return null; /* لا حبر */
      const t1 = clamp(pct(hist2, n2, 0.96) * lv.k1, t0 + 0.18, 0.85);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const p = y * w + x, i = p * 4, a = raw[p];
        const A = smooth((a - t0) / (t1 - t0));
        alpha8[p] = Math.round(A * 255);
        if (A <= 0) { px[i + 3] = 0; continue; }
        if (!dark) {
          /* فكّ مزج الحبر عن الورقة: لون الحبر الكامل = B − (B−P)/a ثم نعود تدريجيًا للون الأصلي في المناطق الكثيفة (يحفظ درجة اللون) */
          bgAt(bg, x, y, tmp);
          const am = Math.max(a, 0.02), keep = smooth((a - 0.45) / 0.4);
          for (let c = 0; c < 3; c++) {
            const un = clamp(tmp[c] - (tmp[c] - px[i + c]) / am, 0, 255);
            px[i + c] = Math.round(un + (px[i + c] - un) * keep);
          }
        }
      }
      /* لون الحبر: يبقى كما هو للخلفيات الداكنة */
    }
    despeckle(alpha8, w, h, Math.max(6, Math.round(N * 0.00003)));

    /* صندوق المحتوى */
    let minX = w, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (alpha8[y * w + x] > 38) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    if (maxX < 0) return null;
    for (let p = 0; p < N; p++) px[p * 4 + 3] = alpha8[p];
    cx.putImageData(id, 0, 0);
    const bw = maxX - minX + 1, bh = maxY - minY + 1, pad = Math.max(3, Math.round(Math.max(bw, bh) * 0.025));
    const sx = Math.max(0, minX - pad), sy = Math.max(0, minY - pad), ex = Math.min(w, maxX + 1 + pad), ey = Math.min(h, maxY + 1 + pad);
    const cw = ex - sx, ch = ey - sy, ko = Math.min(1, maxOut / Math.max(cw, ch));
    const out = document.createElement('canvas'); out.width = Math.max(1, Math.round(cw * ko)); out.height = Math.max(1, Math.round(ch * ko));
    const ox = out.getContext('2d'); ox.imageSmoothingEnabled = true; ox.imageSmoothingQuality = 'high';
    ox.drawImage(cv, sx, sy, cw, ch, 0, 0, out.width, out.height);
    return out;
  }

  App.imgClean = { fromCanvas, LEVELS: Object.keys(LEVELS) };
})(window);
