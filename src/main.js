// يربط الصفحة: الأسماء، ثم المجسم الحي إن كان الجهاز يقدر عليه.
const doc = document.documentElement, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* باقي الأعمال: على الكمبيوتر المرور يبدّل الصورة، وعلى الجوال الضغط يفتح ويقفل */
const names = $$("#names button"), wide = matchMedia("(min-width: 900px)");
const show = (b, on = true) => names.forEach((n) => {
  const v = n === b && on; n.setAttribute("aria-expanded", v); document.getElementById(n.getAttribute("aria-controls")).classList.toggle("on", v);
});
names.forEach((b) => {
  b.addEventListener("click", () => show(b, wide.matches || b.getAttribute("aria-expanded") !== "true"));
  b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse" && wide.matches) show(b); });
  b.addEventListener("focus", () => { if (wide.matches) show(b); });
});
const sync = () => { if (names[0] && !names.some((n) => n.getAttribute("aria-expanded") === "true")) show(names[0]); };
sync(); wide.addEventListener("change", sync);

// تمرير ناعم عند الضغط فقط؛ الدخول المباشر على رابط داخلي يوصل فورًا
$$('a[href="#projects"]:not(.skip)').forEach((a) => a.addEventListener("click", (e) => {
  e.preventDefault(); history.pushState(null, "", "#projects");
  $("#projects").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}));

$("#year").textContent = String(new Date().getFullYear()).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
$$("[data-wa]").forEach((a) => a.addEventListener("click", () => window.gtag && gtag("event", "generate_lead", { method: "whatsapp", place: a.dataset.wa })));

if (doc.classList.contains("will-live")) import("./journey.js").then((m) => m.start()).catch((e) => { console.warn("المجسم ما اشتغل، نكمل بالصور:", e); doc.classList.remove("will-live", "live"); });
