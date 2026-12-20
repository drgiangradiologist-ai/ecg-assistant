// Copies the in-browser OCR runtime (Tesseract.js worker, WASM core, eng+vie language data)
// into public/ocr so OCR runs fully offline: images never leave the browser.
// Runs automatically before `build`, `build:demo` and `dev`.
import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "public", "ocr");
const pkgDir = (name) => dirname(require.resolve(`${name}/package.json`));

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "core"), { recursive: true });
mkdirSync(join(out, "lang"), { recursive: true });

cpSync(join(pkgDir("tesseract.js"), "dist", "worker.min.js"), join(out, "worker.min.js"));
const core = pkgDir("tesseract.js-core");
for (const f of readdirSync(core).filter((f) => /lstm\.wasm\.js$/.test(f))) cpSync(join(core, f), join(out, "core", f));
for (const lang of ["eng", "vie"]) {
  cpSync(join(pkgDir(`@tesseract.js-data/${lang}`), "4.0.0_best_int", `${lang}.traineddata.gz`), join(out, "lang", `${lang}.traineddata.gz`));
}
// Thin wrapper: Tesseract's LSTM-only core prints harmless "Parameter not found" warnings for legacy-engine
// settings stored in the language files. Filter just those so the console stays clean, then load the real worker.
writeFileSync(
  join(out, "worker.js"),
  `const quiet = (fn) => (...a) => { if (typeof a[0] === "string" && a[0].startsWith("Warning: Parameter not found")) return; fn(...a); };
console.warn = quiet(console.warn.bind(console));
console.error = quiet(console.error.bind(console));
console.log = quiet(console.log.bind(console));
importScripts("worker.min.js");
`,
);
console.log("OCR assets copied to public/ocr");
