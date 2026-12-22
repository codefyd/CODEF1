// يقرأ التمرير ويحرّك المجسم بين المحطات.
import { Color } from "three";
import { createScene } from "./scene.js";

const clamp = (x) => Math.min(1, Math.max(0, x)), mix = (a, b, t) => a + (b - a) * t;
const ease = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

export function start() {
  const doc = document.documentElement, journey = document.getElementById("journey"), stage = document.getElementById("stage");
  const canvas = document.getElementById("scene"), finale = document.getElementById("finaleStage");
  const stacked = matchMedia("(max-width: 640px), (max-aspect-ratio: 1/1)");
  const scene = createScene(canvas, { dpr: stacked.matches ? 1.75 : 2, shadows: true }), st = scene.state;

  const legs = [...journey.querySelectorAll(".leg")].map((el) => ({ el, obj: el.querySelector(".leg-object"), form: el.dataset.form, sky: new Color(el.dataset.sky), halo: new Color(el.dataset.halo) }));
  const night = legs[0].sky, c = new Color();
  let host = stage, W = 0, H = 0, cur = 0, intro = 0, last = 0, raf = 0, alive = true, skyHex = "", slow = [], strikes = 0;
  const ptr = { x: 0, y: 0, on: 0, tx: 0, ty: 0, ton: 0 }; let center = { x: 0, y: 0, r: 1 };

  function measure() {
    const vh = innerHeight, y0 = scrollY, small = stacked.matches, sh = small ? stage.offsetHeight : 0;
    const base = journey.getBoundingClientRect().top + y0;
    legs.forEach((l, i) => {
      const r = l.el.getBoundingClientRect(); l.top = r.top + y0; l.bottom = r.bottom + y0;
      // يبدأ الانتقال لما يقارب نص المحطة على الخروج، وينتهي قبل ما يوصل نص التالية
      l.leave = l.bottom - (small ? sh + vh * 0.16 : vh * 0.42);
      l.arrive = l.top - (small ? sh + vh * 0.2 : vh * 0.5);
      const o = l.obj.getBoundingClientRect(); l.x = small || !o.width ? null : o.left + o.width / 2; l.w = o.width;
    });
    legs.end = base + journey.offsetHeight;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w && h && (w !== W || h !== H)) { W = w; H = h; scene.resize(w, h); }
  }

  function target() {
    const y = scrollY; let p = 0;
    for (let i = 0; i < legs.length - 1; i++) {
      const a = legs[i].leave, b = Math.max(legs[i + 1].arrive, a + 80);
      p = i + clamp((y - a) / (b - a)); if (y < b) break;
    }
    return p;
  }

  function onScreen() {
    const r = journey.getBoundingClientRect(); if (r.bottom > 0) return stage;
    const f = finale.getBoundingClientRect(); return f.top < innerHeight && f.bottom > 0 ? finale : null;
  }

  function frame(ms) {
    raf = 0; if (!alive) return;
    const now = ms / 1000, dt = Math.min(0.1, last ? now - last : 0.016), want = onScreen(); last = now;
    if (!want || document.hidden) { last = 0; return; }
    if (want !== host) { host = want; host.appendChild(canvas); intro = 0; W = H = 0; measure(); finale.classList.toggle("on", host === finale); }

    const k = 1 - Math.exp(-dt * 6);
    ptr.x += (ptr.tx - ptr.x) * k; ptr.y += (ptr.ty - ptr.y) * k; ptr.on += (ptr.ton - ptr.on) * k;
    Object.assign(st.ptr, { x: ptr.x, y: ptr.y, on: ptr.on });

    if (host === finale) {
      intro = Math.min(1, intro + dt / 2.4); st.a = "scatter"; st.b = "dot"; st.t = intro;
      center = { x: W / 2, y: H / 2, r: Math.min(W * 0.4, host.clientHeight * 0.46) }; scene.tone(legs[0].halo);
    } else {
      const goal = target(); cur += (goal - cur) * (1 - Math.exp(-dt * 5.5)); if (Math.abs(goal - cur) < 0.0004) cur = goal;
      if (intro < 1) intro = goal > 0.25 ? 1 : Math.min(1, intro + dt / 2.4);
      const i = Math.min(legs.length - 2, Math.floor(cur)), t = cur - i, e = ease(t), A = legs[i], B = legs[i + 1];
      if (intro < 1) { st.a = "scatter"; st.b = "dot"; st.t = intro; } else { st.a = A.form; st.b = B.form; st.t = t; }
      const small = stacked.matches, sh = small ? H - innerHeight * 0.05 : H, ax = small ? W / 2 : A.x, bx = small ? W / 2 : B.x;
      const r = small ? Math.min(W * 0.43, (sh - 60) * 0.47) : Math.min(A.w * 0.49, H * 0.42);
      center = { x: mix(ax, bx, e), y: small ? 60 + (sh - 60) / 2 : H * 0.51, r }; 
      const out = clamp((scrollY - legs[legs.length - 1].bottom + innerHeight * 0.75) / (innerHeight * 0.6));
      c.copy(A.sky).lerp(B.sky, e).lerp(night, out); const hex = "#" + c.getHexString(); if (hex !== skyHex) journey.style.setProperty("--sky", (skyHex = hex));
      scene.tone(c.copy(A.halo).lerp(B.halo, e));
    }
    scene.place(center.x, center.y, center.r);
    scene.render(now);
    if (!doc.classList.contains("live")) doc.classList.add("live");
    watch(dt); tick();
  }
  const tick = () => { if (!raf && alive) raf = requestAnimationFrame(frame); };

  // جهاز بطيء: ننزل الدقة، ثم الظلال، ثم نرجع للصور الثابتة
  function watch(dt) {
    slow.push(dt); if (slow.length < 50) return;
    const s = slow.sort((a, b) => a - b)[25]; slow = [];
    if (s > 0.03 && ++strikes > 1) { strikes = 0; if (!scene.degrade() && s > 0.055) stop(); } else if (s <= 0.03) strikes = 0;
  }
  function stop() { alive = false; cancelAnimationFrame(raf); finale.classList.remove("on"); doc.classList.remove("live", "will-live"); canvas.remove(); }

  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); stop(); });
  addEventListener("scroll", tick, { passive: true });
  addEventListener("resize", () => { measure(); tick(); });
  addEventListener("load", measure); document.fonts && document.fonts.ready.then(measure);
  new ResizeObserver(() => { measure(); tick(); }).observe(document.body);
  document.addEventListener("visibilitychange", tick);
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const b = canvas.getBoundingClientRect(); ptr.tx = Math.max(-1.6, Math.min(1.6, (e.clientX - b.left - center.x) / center.r)); ptr.ty = Math.max(-1.6, Math.min(1.6, -(e.clientY - b.top - center.y) / center.r));
    ptr.ton = Math.hypot(ptr.tx, ptr.ty) < 1.2 ? 1 : 0;
  }, { passive: true });

  measure(); cur = target(); tick();
  window.__codef = { stop, state: st };
}
