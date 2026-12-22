// أشكال المجسم. كل شكل = N صفيحة: مكان ودوران ومقاس ولون.
// الوحدة: الشكل كامل يدخل في كرة نصف قطرها ~٢٫٣ حول الصفر.
import { Quaternion, Euler, Vector3, Color } from "three";

export const N = 196;

const col = (h) => new Color(h);
export const GOLD = col("#C9A96E"), LIGHT = col("#E8D5AA"), DEEP = col("#A88A52"), PEARL = col("#FBF8F1");
const M = { metal: [1, 0.27, 0], satin: [1, 0.42, 0], matte: [0, 0.55, 0], gloss: [0.35, 0.16, 0], glow: [0, 0.6, 1.6] };

const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const quat = (x = 0, y = 0, z = 0, o = "XYZ") => new Quaternion().setFromEuler(new Euler(x, y, z, o));
const plate = (p, s, c = GOLD, look = M.metal, q = null, u = null) =>
  ({ p: new Vector3(...p), s: new Vector3(...s), c, look, q: q || new Quaternion(), u });

// يكمّل العدد إلى N بصفائح مطوية (مقاسها صفر) داخل الشكل، ويرتّب من اليمين لليسار حتى يكون الانتقال متماسكًا.
function seal(list, view) {
  if (list.length > N) throw new Error("صفائح أكثر من " + N + ": " + list.length);
  const real = list.length;
  for (let i = 0; list.length < N; i++) {
    const h = list[(i * 37) % real];
    list.push(plate(h.p.toArray(), [0, 0, 0], h.c, h.look, h.q.clone()));
  }
  list.sort((a, b) => a.p.x * 1.0 + a.p.y * 0.35 - (b.p.x * 1.0 + b.p.y * 0.35));
  return { plates: list, ...view };
}

/* ---------- النقطة ---------- */
function dot() {
  // حلقات معيّنة متداخلة ترتفع نحو المركز مثل ضربة القلم، وجه وظهر
  const rings = 12, w = 0.134, out = [], turn = quat(0, 0, Math.PI / 4), v = new Vector3();
  for (let k = 0; k < rings; k++) {
    const r = 0.1 + w * (k + 0.5), f = k / (rings - 1), h = 0.12 + 0.72 * Math.pow(1 - f, 0.75);
    for (let e = 0; e < 4; e++) for (const face of [1, -1]) for (const half of [-1, 1]) {
      const side = quat(0, 0, (e * Math.PI) / 2).premultiply(turn), len = half < 0 ? r + w / 2 : r - w / 2;
      // كل ضلع ينتهي عند بداية الذي يليه فتظهر الزاوية كطيّة، والنصفان يلتقيان على محور واحد
      v.set((half * len) / 2, r, face * h * 0.5).applyQuaternion(side);
      out.push(plate(v.toArray(), [len - 0.012, w - 0.012, h], [GOLD, GOLD, LIGHT, GOLD, DEEP][(k + (face < 0 ? 2 : 0)) % 5], M.metal, side, { k: f, face, x: v.x, y: v.y }));
    }
  }
  for (const face of [1, -1]) out.push(plate([0, 0, face * 0.44], [0.19, 0.19, 0.9], LIGHT, M.metal, turn.clone(), { k: 0, face, x: 0, y: 0 }));
  return seal(out, {
    rot: [0.14, -0.52, 0], scale: 1, floor: -2.75,
    tick(pl, o, t, ptr) { // الصفائح تحت المؤشر ترتفع، ونبضة هادئة تمر من المركز للأطراف
      const u = pl.u; if (!u) return;
      const d = Math.hypot(u.x - ptr.x * 2.3, u.y - ptr.y * 2.3);
      o.p.z += u.face * (Math.sin(t * 1.0 - u.k * 5.4) * 0.05 + ptr.on * 0.5 * Math.exp(-d * d * 1.5));
    },
  });
}

/* ---------- حيّاك: سيارة وكوب ---------- */
function car() {
  const out = [], tone = col("#1E7A66"), glass = col("#0B2F2A");
  const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const wheels = [-1.12, 1.16], wy = 0.36, wr = 0.37;
  const belt = (x) => 0.86 - 0.16 * smooth(0.6, 1.95, x) - 0.05 * smooth(-1.3, -1.95, x);
  const roof = (x) => 0.86 + 0.56 * smooth(-1.62, -0.85, x) * (1 - smooth(-0.05, 0.98, x));
  const n = 40, dx = 3.9 / n;
  for (let i = 0; i < n; i++) {
    const x = -1.95 + dx * (i + 0.5);
    let bottom = 0.24;
    for (const w of wheels) { const d = Math.abs(x - w); if (d < wr + 0.09) bottom = Math.max(bottom, wy + Math.sqrt((wr + 0.09) ** 2 - d * d)); }
    const end = Math.max(smooth(1.55, 1.98, x), smooth(-1.6, -1.98, x));
    const top = belt(x) - end * 0.07;
    out.push(plate([x, (top + bottom) / 2, 0], [dx - 0.016, top - bottom, 1.62 - end * 0.3], GOLD, M.metal));
    const r = roof(x);
    if (r - 0.86 > 0.06) {
      out.push(plate([x, (r + 0.84) / 2, 0], [dx - 0.02, r - 0.84, 1.3 - (r - 0.86) * 0.34], glass, M.gloss));
      if (r > 1.33) out.push(plate([x, r + 0.02, 0], [dx - 0.014, 0.055, 1.16], LIGHT, M.metal));
    }
  }
  for (const w of wheels) for (const side of [-1, 1]) {
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      out.push(plate([0, 0, 0], [0.235, 0.09, 0.24], col("#0A1512"), [0.2, 0.5, 0], null, { wheel: [w, wy, side * 0.72], a, r: wr - 0.045 }));
    }
    for (const o of [0, Math.PI / 4]) out.push(plate([0, 0, 0], [0.33, 0.33, 0.25], LIGHT, M.metal, null, { wheel: [w, wy, side * 0.725], a: o, r: 0 }));
  }
  for (const s of [-1, 1]) {
    out.push(plate([1.94, 0.6, s * 0.48], [0.06, 0.1, 0.3], col("#FFE9B8"), M.glow));
    out.push(plate([-1.95, 0.66, s * 0.5], [0.05, 0.09, 0.28], col("#D8482F"), [0, 0.5, 1.1]));
  }
  // الكوب: أضلاع مائلة، وغلاف أخضر، وغطاء
  const cx = 1.62, cz = 1.62, ch = 1.12;
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = quat(-0.12, 0, 0).premultiply(quat(0, a, 0));
    q.copy(quat(0, a, 0)).multiply(quat(0.11, 0, 0));
    out.push(plate([cx + s * 0.36, 0.1 + ch / 2, cz + c * 0.36], [0.155, ch, 0.05], PEARL, M.matte, q));
    out.push(plate([cx + s * 0.392, 0.1 + ch * 0.52, cz + c * 0.392], [0.158, ch * 0.42, 0.05], tone, [0.1, 0.45, 0], q.clone()));
  }
  for (let k = 0; k < 4; k++) out.push(plate([cx, 0.1 + ch + 0.05, cz], [0.94, 0.09, 0.36], GOLD, M.metal, quat(0, (k / 4) * Math.PI, 0)));
  out.push(plate([cx + 0.02, 0.1 + ch + 0.14, cz], [0.6, 0.09, 0.44], LIGHT, M.metal, quat(0, 0.4, 0)));
  out.forEach((p) => { p.p.y -= 0.72; if (p.u) p.u.wheel[1] -= 0.0; });
  return seal(out, {
    rot: [0.24, -0.62, 0], scale: 1.2, floor: -0.72,
    tick(pl, o, t) {
      if (!pl.u) return;
      const { wheel, a, r } = pl.u, b = a - t * 1.6;
      o.p.set(wheel[0] + Math.sin(b) * r, wheel[1] - 0.72 + Math.cos(b) * r, wheel[2]);
      o.q.setFromAxisAngle(Z, -b);
    },
  });
}

/* ---------- سلس: تقويم الحجوزات ---------- */
function calendar() {
  const out = [], navy = col("#16305E"), sky = col("#5FB4CB"), step = 0.5;
  const booked = new Set([3, 8, 9, 13, 17, 18, 19, 24, 27, 30]);
  out.push(plate([0, -0.1, -0.16], [3.86, 3.42, 0.12], navy, [0.5, 0.35, 0]));
  for (let k = 1; k < 5; k++) out.push(plate([0.02 * k, -0.1 - 0.035 * k, -0.16 - 0.1 * k], [3.8, 3.36, 0.05], k % 2 ? PEARL : GOLD, k % 2 ? M.matte : M.metal));
  out.push(plate([0, 1.36, -0.02], [3.62, 0.36, 0.14], GOLD, M.metal));
  for (let c = 0; c < 7; c++) {
    out.push(plate([(3 - c) * step, 1.02, -0.05], [0.3, 0.05, 0.05], LIGHT, M.metal));
    for (let r = 0; r < 5; r++) {
      const i = r * 7 + c, x = (3 - c) * step, y = 0.66 - r * 0.5, b = booked.has(i);
      if (i > 32) continue;
      const u = { x, y, i, b };
      out.push(plate([x, y, 0], [0.44, 0.44, b ? 0.13 : 0.06], b ? GOLD : PEARL, b ? M.metal : M.matte, null, u));
      out.push(plate([x + 0.1, y + 0.11, b ? 0.085 : 0.045], [0.12, 0.05, 0.025], b ? navy : col("#8A93A6"), M.matte, null, { ...u, dx: 0.1, dy: 0.11, dz: b ? 0.085 : 0.045 }));
      if (b) out.push(plate([x, y - 0.12, 0.085], [0.28, 0.06, 0.03], i % 2 ? sky : PEARL, [0, 0.5, 0.25], null, { ...u, dx: 0, dy: -0.12, dz: 0.085 }));
    }
  }
  for (let k = 0; k < 8; k++) {
    const x = (k - 3.5) * 0.45;
    out.push(plate([x, 1.72, 0.05], [0.07, 0.36, 0.06], LIGHT, M.metal, quat(0.25, 0, 0)));
    out.push(plate([x, 1.72, -0.24], [0.07, 0.36, 0.06], LIGHT, M.metal, quat(-0.25, 0, 0)));
  }
  const q = new Quaternion(), v = new Vector3();
  return seal(out, {
    rot: [0.1, 0.52, 0], scale: 0.98, floor: -2.1,
    tick(pl, o, t) { // موجة: كل يوم ينقلب في دوره
      const u = pl.u; if (!u) return;
      const w = ((t * 0.55 - (6 - (u.i % 7)) * 0.13 - Math.floor(u.i / 7) * 0.08) % 2.8 + 2.8) % 2.8;
      const a = w < 0.4 ? w / 0.4 : 0, e = a * a * (3 - 2 * a);
      q.setFromAxisAngle(X, e * Math.PI * 2);
      v.set(u.dx || 0, u.dy || 0, u.dz || 0).applyQuaternion(q);
      o.p.set(u.x + v.x, u.y + v.y, v.z + Math.sin(a * Math.PI) * 0.34);
      o.q.copy(q);
    },
  });
}

/* ---------- سماراتس: شاشة تضيء ---------- */
function screen() {
  const out = [], w = 15, h = 9, s = 0.262, bez = col("#2A2140");
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
    const x = (i - (w - 1) / 2) * s, y = (j - (h - 1) / 2) * s + 0.42;
    out.push(plate([x, y, 0], [s - 0.016, s - 0.016, 0.09], col("#6D5BFF"), [0, 0.5, 1], null, { i: i / (w - 1), j: j / (h - 1) }));
  }
  const W = w * s, H = h * s;
  for (const k of [0, 1]) {
    const g = 0.07 + k * 0.1, z = -0.02 - k * 0.09, c = k ? DEEP : GOLD, d = 0.24 - k * 0.04;
    for (const y of [-1, 1]) out.push(plate([0, 0.42 + y * (H / 2 + g), z], [W + g * 2 + 0.1, 0.09, d], c));
    for (const x of [-1, 1]) out.push(plate([x * (W / 2 + g), 0.42, z], [0.09, H + g * 2 - 0.08, d], c));
  }
  out.push(plate([0, 0.42, -0.2], [W + 0.1, H + 0.1, 0.1], bez, M.gloss));
  for (let k = 0; k < 5; k++) out.push(plate([(k - 2) * 0.13, -1.22, -0.2], [0.1, 0.72, 0.1], k % 2 ? GOLD : LIGHT));
  for (let k = 0; k < 7; k++) out.push(plate([0, -1.6, -0.2 + (k - 3) * 0.17], [1.9 - Math.abs(k - 3) * 0.2, 0.08, 0.15], GOLD));
  const A = col("#160B4A"), B = col("#5A35D6"), C = col("#FFB545"), D = col("#0E7FC2");
  return seal(out, {
    rot: [0.06, -0.46, 0], scale: 0.98, floor: -1.64,
    tick(pl, o, t) { // محتوى تجريدي يمشي على الشاشة: شريط ضوء، ثم موجات
      const u = pl.u; if (!u) return;
      const v = 0.5 + 0.5 * Math.sin(u.i * 5 - t * 1.1 + Math.sin(u.j * 3 + t * 0.7) * 1.4);
      const sun = Math.exp(-((u.i - 0.5 - 0.28 * Math.sin(t * 0.4)) ** 2 * 26 + (u.j - 0.52 - 0.14 * Math.cos(t * 0.5)) ** 2 * 14));
      const sea = u.j < 0.34 + 0.1 * Math.sin(u.i * 6 + t * 1.3) ? 1 : 0;
      o.c.copy(A).lerp(B, v * 0.75).lerp(D, sea * 0.62).lerp(C, sun);
      o.look[2] = 0.35 + v * 0.3 + sun * 0.9;
      o.p.z += 0.05 * v + 0.12 * sun;
    },
  });
}

/* ---------- برنامج السرد: مصحف مفتوح على حامل. الصفحات بلا أي نص. ---------- */
function book() {
  const out = [], petrol = col("#0E4A63"), open = 0.62, cy = -0.55;
  for (const side of [-1, 1]) {
    const ang = side * (Math.PI / 2 - open), q = quat(0, 0, ang - side * Math.PI / 2 + Math.PI / 2 * side);
    // لوحا الحامل متداخلان: كل لوح شرائح في خانات متبادلة
    const dir = new Vector3(side * Math.cos(open), Math.sin(open), 0);
    q.setFromAxisAngle(Z, side > 0 ? open : Math.PI - open);
    for (let k = 0; k < 9; k++) {
      const z = (k - 4) * 0.27 + (side > 0 ? 0.0675 : -0.0675), edge = k === 0 || k === 8;
      out.push(plate([dir.x * -0.02, cy + dir.y * -0.02, z], [3.7, 0.11, 0.125], edge ? LIGHT : GOLD, M.metal, q.clone()));
    }
    const nrm = new Vector3(-dir.y * side, dir.x * side, 0);
    const at = (u, lift, z = 0) => [dir.x * u + nrm.x * lift, cy + 0.05 + dir.y * u + nrm.y * lift, z];
    out.push(plate(at(0.98, 0.13), [1.86, 0.07, 2.46], petrol, M.gloss, q.clone()));
    for (let k = 0; k < 6; k++) out.push(plate(at(0.94 - k * 0.012, 0.19 + k * 0.045), [1.7 - k * 0.03, 0.036, 2.3 - k * 0.012], k % 2 ? LIGHT : PEARL, k % 2 ? M.satin : M.matte, q.clone()));
    // الصفحة العليا: شرائح تتبع انحناء الورق
    const m = 18, L = 1.66, f = (u) => 0.46 + 0.3 * Math.sin(Math.min(1, u / L) * Math.PI * 0.82 + 0.28) * Math.exp(-u * 0.35);
    for (let k = 0; k < m; k++) {
      const u = 0.04 + (L / m) * (k + 0.5), slope = Math.atan((f(u + 0.02) - f(u - 0.02)) / 0.04) * side;
      const frame = k === 2 || k === m - 2;
      out.push(plate(at(u, f(u)), [L / m + 0.008, 0.03, 2.3], frame ? GOLD : PEARL, frame ? M.satin : M.matte, q.clone().multiply(quat(0, 0, side > 0 ? slope : slope)), { side, k }));
    }
  }
  out.push(plate([0, cy + 0.34, 0], [0.12, 0.1, 2.42], GOLD));
  out.push(plate([0.03, cy + 0.36, 1.42], [0.09, 0.02, 0.62], GOLD, M.satin, quat(0.5, 0, 0)));
  return seal(out, {
    rot: [0.66, 0.42, 0], scale: 1.02, floor: -1.72,
    tick(pl, o, t) { if (pl.u) o.p.y += Math.sin(t * 0.9 + pl.u.k * 0.22) * 0.008; },
  });
}

/* ---------- وكالة لاين: إطار وعدسة ---------- */
function lens() {
  const out = [], sage = col("#9CAF88"), ink = col("#14241F");
  for (let k = 0; k < 4; k++) {
    const w = 4.0 - k * 0.26, h = 3.1 - k * 0.26, z = -0.55 + k * 0.1, c = [DEEP, GOLD, LIGHT, sage][k], b = 0.12;
    for (const s of [-1, 1]) {
      out.push(plate([0, s * (h / 2), z], [w + b, b, 0.2], c, k === 3 ? M.satin : M.metal));
      out.push(plate([s * (w / 2), 0, z], [b, h - b, 0.2], c, k === 3 ? M.satin : M.metal));
    }
  }
  const ring = (n, r, z, len, thick, c, look, tag, twist = 0) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, wd = 2 * r * Math.tan(Math.PI / n) - 0.012;
      out.push(plate([Math.sin(a) * r, Math.cos(a) * r, z], [wd, thick, len], c, look, quat(0, 0, -a + twist), tag ? { [tag]: 1, a, r, z } : null));
    }
  };
  ring(30, 1.14, -0.12, 0.62, 0.1, ink, M.gloss);
  ring(30, 1.2, 0.02, 0.2, 0.1, sage, M.satin, "knurl");
  ring(26, 0.98, 0.42, 0.62, 0.1, GOLD, M.metal);
  ring(24, 0.84, 0.66, 0.34, 0.09, LIGHT, M.metal);
  ring(22, 0.7, 0.44, 0.5, 0.06, ink, M.gloss);
  for (let i = 0; i < 9; i++) out.push(plate([0, 0, 0.24], [0.86, 0.5, 0.03], i % 2 ? GOLD : DEEP, M.satin, null, { iris: 1, a: (i / 9) * Math.PI * 2, i }));
  out.push(plate([0, 0, 0.08], [0.95, 0.95, 0.03], col("#9FE3D2"), [0, 0.4, 0.55], quat(0, 0, Math.PI / 4)));
  const q = new Quaternion();
  return seal(out, {
    rot: [0.08, 0.56, 0], scale: 0.95, floor: -1.75,
    tick(pl, o, t) { // فتحة العدسة تتنفس، وحلقة التركيز تدور
      const u = pl.u; if (!u) return;
      const s = 0.5 + 0.5 * Math.sin(t * 0.8);
      if (u.iris) {
        const r = 0.36 + 0.2 * s, a = u.a + s * 0.35;
        o.p.set(Math.sin(a) * r, Math.cos(a) * r, 0.2 + u.i * 0.012);
        o.q.setFromAxisAngle(Z, -a + 0.42);
      } else {
        const a = u.a + (s - 0.5) * 0.9;
        o.p.set(Math.sin(a) * u.r, Math.cos(a) * u.r, u.z);
        o.q.setFromAxisAngle(Z, -a);
      }
    },
  });
}

/* ---------- مبعثرة: قبل ما تتجمع النقطة ---------- */
function scatter() {
  const out = [];
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < N; i++) {
    const a = rnd() * Math.PI * 2, r = 2.6 + rnd() * 3.4, z = (rnd() - 0.5) * 5;
    out.push(plate([Math.cos(a) * r * 1.25, Math.sin(a) * r, z], [0.2, 0.2, 0.05], rnd() > 0.7 ? LIGHT : GOLD, M.metal, quat(rnd() * 6, rnd() * 6, rnd() * 6)));
  }
  return seal(out, { rot: [0.3, 0.6, 0], scale: 1, floor: -3 });
}

export const buildForms = () => ({ scatter: scatter(), dot: dot(), car: car(), calendar: calendar(), screen: screen(), book: book(), lens: lens() });
