// يحزم السكربت إلى assets/app: ملف main.js الصغير، وملف journey.js للمجسم (يتحمّل بعد ظهور النص)
import { build } from "esbuild"; import { fileURLToPath } from "node:url";
const at = (p) => fileURLToPath(new URL(p, import.meta.url));
await build({ entryPoints: [at("main.js")], bundle: true, splitting: true, format: "esm", minify: true, target: "es2021", outdir: at("../assets/app/"), chunkNames: "[name]", legalComments: "eof", logLevel: "info" });
