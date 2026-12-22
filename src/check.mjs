// فحص الصفحة: npm run check  (يحتاج خادم المعاينة على 8765 ومتصفح كروم)
// لتشغيل جزء: node check.mjs sizes names
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
// كلمات قرر فارس عدم ذكرها: سطر لكل كلمة، في ملف خارج المستودع لأنه عام
const hidden = readFileSync(new URL("../../كودف-كلمات-لا-تنعرض.txt", import.meta.url), "utf8").split(/\r?\n/).filter(Boolean);
const base = process.env.BASE || "http://127.0.0.1:8765", bad = [];
const ok = (c, m) => { if (!c) { bad.push(m); console.log("✗", m); } };
const b = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });

const open = async (path, o) => {
  const c = await b.newContext({ viewport: { width: o.w || 1440, height: o.h || 900 }, isMobile: !!o.touch, hasTouch: !!o.touch, reducedMotion: o.reduce ? "reduce" : "no-preference", javaScriptEnabled: !o.nojs });
  await c.route(/googletagmanager|supabase/, (r) => r.abort());
  if (o.block) await c.route(o.block, (r) => r.abort());
  if (o.init) await c.addInitScript(o.init);
  const p = await c.newPage(); p.errs = [];
  p.on("pageerror", (e) => p.errs.push(e.message));
  p.on("console", (m) => m.type() === "error" && !/ERR_FAILED/.test(m.text()) && p.errs.push(m.text()));
  p.on("response", (r) => r.status() >= 400 && p.errs.push(r.status() + " " + r.url()));
  await p.goto(base + path, { waitUntil: "load" }); await p.waitForTimeout(o.wait ?? 700); return p;
};

// أربع صفحات بالكثير في وقت واحد، وكل صفحة تُغلق أول ما تخلص
let free = 4; const queue = [];
const page = async (path, o, fn) => {
  if (free) free--; else await new Promise((r) => queue.push(r));
  let p;
  try { p = await open(path, o); return await fn(p); }
  finally { if (p) await p.context().close(); if (queue.length) queue.shift()(); else free++; }
};
const cls = (p) => p.evaluate(() => document.documentElement.className);

const tests = {
  async sizes() {
    const list = [["كمبيوتر", 1440, 900], ["جوال", 390, 844, 1], ["جوال صغير", 320, 568, 1], ["جوال بالعرض", 844, 390, 1], ["تابلت", 820, 1180, 1], ["عريض", 2200, 1100]];
    await Promise.all(list.map(([n, w, h, t]) => page("/", { w, h, touch: !!t }, async (p) => {
      const x = await p.evaluate(() => { scrollTo(-9999, 0); return [document.scrollingElement.scrollWidth, innerWidth, scrollX]; });
      ok(x[0] <= x[1] && x[2] === 0, `${n}: تمرير أفقي ${x}`);
      ok((await cls(p)).includes(" live"), `${n}: المجسم ما اشتغل`);
      ok(!p.errs.length, `${n}: ${p.errs}`);
    })));
    await Promise.all(["/services/", "/blog/", "/blog/website-cost/"].map((u) => page(u, { w: 360, h: 740, touch: 1, wait: 100 }, async (p) => {
      ok(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth), u + ": تمرير أفقي"); ok(!p.errs.length, `${u}: ${p.errs}`);
    })));
  },
  async fallbacks() {
    const chk = async (n, p) => {
      ok(!(await cls(p)).includes("live"), `${n}: لازم صور ثابتة`);
      ok(await p.evaluate(() => { const i = document.querySelector(".scene .still"); return getComputedStyle(i).visibility === "visible" && i.getBoundingClientRect().height > 100; }), `${n}: الصور الثابتة مخفية`);
      ok(!p.errs.length, `${n}: ${p.errs}`);
    };
    await Promise.all([
      page("/", { reduce: 1 }, (p) => chk("تقليل الحركة", p)),
      page("/", { init: "delete window.WebGL2RenderingContext" }, (p) => chk("بدون ثلاثي الأبعاد", p)),
      page("/", { init: "HTMLCanvasElement.prototype.getContext = () => null" }, (p) => { p.errs = p.errs.filter((e) => !/WebGL/.test(e)); return chk("تعذّر إنشاء السياق", p); }),
      page("/", { block: /journey/ }, (p) => chk("فشل تحميل المجسم", p)),
      page("/", { wait: 1500 }, async (p) => {
        await p.evaluate(() => document.getElementById("scene").getContext("webgl2").getExtension("WEBGL_lose_context").loseContext());
        await p.waitForTimeout(400); p.errs = p.errs.filter((e) => !/Context Lost/i.test(e)); await chk("فقدان السياق", p);
      }),
      page("/", { nojs: 1 }, async (p) => {
        const t = await p.locator("main").innerText();
        for (const w of ["حيّاك", "وكالة لاين", "صندوق وارد موحّد", "كيف نعمل"]) ok(t.includes(w), "بدون جافاسكربت ناقص: " + w);
      }),
    ]);
  },
  async anchors() {
    await Promise.all(["projects", "contact", "gift", "about"].map((h) => page("/#" + h, { wait: 1800 }, async (p) => {
      const y = await p.evaluate((h) => document.getElementById(h).getBoundingClientRect().top, h);
      ok(Math.abs(y) < 320, `#${h}: بعيد عن مكانه ${y | 0}`);
      if (h === "projects") ok(await p.evaluate(() => { const s = window.__codef.state; return s.a === "car" || s.b === "car"; }), "#projects: الشكل غلط");
      if (h === "contact") ok(await p.evaluate(() => document.getElementById("finaleStage").contains(document.getElementById("scene"))), "#contact: المجسم ما انتقل للختام");
    })));
    await page("/", {}, async (p) => {
      await p.setViewportSize({ width: 500, height: 900 }); await p.waitForTimeout(900);
      const r = await p.evaluate(() => { const c = document.getElementById("scene"); return [c.width / c.height, c.clientWidth / c.clientHeight]; });
      ok(Math.abs(r[0] - r[1]) < 0.02, "تغيير المقاس يمط المجسم " + r);
    });
  },
  async names() {
    await Promise.all([
      page("/", {}, async (p) => {
        await p.locator("#names button").nth(3).hover(); await p.waitForTimeout(1000);
        ok(await p.locator("#w-alnsar img").isVisible(), "المرور ما كشف الصورة");
        ok(!(await p.locator("#w-watso img").isVisible()), "الصورة السابقة باقية");
      }),
      page("/", { w: 390, h: 844, touch: 1 }, async (p) => {
        const q = p.locator("#names button").nth(4), a = p.locator("#w-sdn a");
        await q.scrollIntoViewIfNeeded(); await q.tap(); await p.waitForTimeout(800); ok(await a.isVisible(), "الجوال: ما انفتح");
        await q.tap(); await p.waitForTimeout(800); ok(!(await a.isVisible()), "الجوال: ما انقفل");
      }),
      page("/", {}, async (p) => {
        const seen = [];
        for (let i = 0; i < 30; i++) {
          await p.keyboard.press("Tab"); await p.waitForTimeout(60);
          seen.push(await p.evaluate(() => { const a = document.activeElement, r = a.getBoundingClientRect(); return (a.textContent.trim().slice(0, 14) || a.getAttribute("aria-label") || a.tagName) + (r.width && r.bottom > 0 && r.top < innerHeight ? "" : " <خارج الشاشة>"); }));
        }
        ok(!seen.some((s) => /خارج/.test(s)), "تركيز خارج الشاشة: " + seen); ok(seen.some((s) => s.startsWith("لايف")), "لوحة المفاتيح ما وصلت الأسماء");
      }),
    ]);
  },
  async words() {
    await Promise.all(["/", "/services/", "/blog/"].map((path) => page(path, { nojs: 1, wait: 0 }, async (p) => {
      const h = await p.content();
      for (const w of [...hidden, "أعمالي", "من أنا", "أبني ", "معي ", "ibb.co", "top4top"]) ok(!h.includes(w), `${path}: فيها «${w}»`);
      ok(!/\p{Extended_Pictographic}/u.test((await p.locator("body").innerText()).replace(/[©®™]/g, "")), path + ": إيموجي");
      const links = await p.evaluate(() => [...document.querySelectorAll("a[href],img[src],link[href],script[src]")].map((e) => e.href || e.src).filter((u) => u.startsWith(location.origin)));
      for (const u of new Set(links)) {
        const r = await p.request.get(u.split("#")[0]), id = u.split("#")[1]; ok(r.ok(), `${path}: ${r.status()} ${u}`);
        if (id) ok((await r.text()).includes(`id="${id}"`), "رابط بلا هدف " + u);
      }
      ok(await p.evaluate(() => [...document.images].every((i) => i.hasAttribute("alt"))), path + ": صورة بلا alt");
      ok((await p.locator("h1").count()) === 1, path + ": عنوان h1");
    })));
    for (const u of ["/p/adkar/", "/stats/", "/contracts/", "/blog/website-cost/", "/CNAME", "/analytics.js"]) ok(await fetch(base + u).then(async (r) => (await r.arrayBuffer(), r.ok)), "رابط قديم مكسور " + u);
  },
};

const only = process.argv.slice(2), run = only.length ? only : Object.keys(tests);
await Promise.all(run.map((n) => tests[n]().then(() => console.log("انتهى:", n), (e) => ok(false, n + ": " + e.message.slice(0, 300)))));
await b.close(); console.log(bad.length ? `فشل ${bad.length}` : "كل الفحوص سليمة"); process.exit(bad.length ? 1 : 0);
