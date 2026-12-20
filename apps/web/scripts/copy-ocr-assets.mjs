// Copies the in-browser OCR runtime (Tesseract.js worker, WASM core, eng+vie language data)
// into public/ocr so OCR runs fully offline: images never leave the browser.
// Runs automatically before `build`, `build:demo` and `dev`.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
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
// Language data is stored base64-encoded in .txt files so any static host (including ones that refuse .gz) serves it;
// the worker wrapper below maps Tesseract's "<lang>.traineddata.gz" requests onto these files.
for (const lang of ["eng", "vie"]) {
  const gz = readFileSync(join(pkgDir(`@tesseract.js-data/${lang}`), "4.0.0_best_int", `${lang}.traineddata.gz`));
  writeFileSync(join(out, "lang", `${lang}.traineddata.gz.b64.txt`), gz.toString("base64"));
}

// Worker wrapper:
// 1. serves "<lang>.traineddata.gz" from the base64 .txt copy (decoded in the worker, same origin only);
// 2. filters the harmless "Parameter not found" warnings that the LSTM-only core prints for legacy settings.
writeFileSync(
  join(out, "worker.js"),
  `const nativeFetch = self.fetch.bind(self);
self.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input.url;
  if (/\\.traineddata\\.gz$/.test(url)) {
    const res = await nativeFetch(url + ".b64.txt", init);
    if (!res.ok) return res;
    const bin = atob((await res.text()).trim());
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Response(bytes);
  }
  return nativeFetch(input, init);
};
const quiet = (fn) => (...a) => { if (typeof a[0] === "string" && a[0].startsWith("Warning: Parameter not found")) return; fn(...a); };
console.warn = quiet(console.warn.bind(console));
console.error = quiet(console.error.bind(console));
console.log = quiet(console.log.bind(console));
importScripts("worker.min.js");
`,
);
console.log("OCR assets copied to public/ocr");
