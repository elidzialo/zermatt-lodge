// Catches names used but never defined or imported in the edge functions (TypeScript "Cannot find name", code 2304).
// Added 11 Dec 2026 after the worker called gscRefresh() that did not exist (every seo-work run failed for 6 hours).
// Run: node scripts/check_edge_names.mjs   (needs the global `typescript` package; exits 1 on any unknown name)
import { createRequire } from "module";
import { execSync } from "child_process";
import { readdirSync, existsSync } from "fs";
import path from "path";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
let ts;
try { ts = createRequire(import.meta.url)("typescript"); }
catch { ts = createRequire(execSync("npm root -g").toString().trim() + "/")("typescript"); }
const dir = path.join(root, "supabase/functions");
const files = readdirSync(dir).map((d) => path.join(dir, d, "index.ts")).filter(existsSync);
for (const d of readdirSync(path.join(dir, "_shared"))) if (d.endsWith(".ts")) files.push(path.join(dir, "_shared", d));
const ALLOWED = new Set(["Deno", "EdgeRuntime"]); // provided by the Supabase runtime
const p = ts.createProgram(files, { noEmit: true, target: 99, module: 99, moduleResolution: 100, allowImportingTsExtensions: true,
  skipLibCheck: true, lib: ["lib.esnext.d.ts", "lib.dom.d.ts"], types: [] });
let bad = 0;
for (const f of files) {
  for (const d of p.getSemanticDiagnostics(p.getSourceFile(f))) {
    if (d.code !== 2304) continue;
    const msg = ts.flattenDiagnosticMessageText(d.messageText, " ");
    const name = (msg.match(/'([^']+)'/) || [])[1];
    if (ALLOWED.has(name)) continue;
    const pos = d.file.getLineAndCharacterOfPosition(d.start);
    console.log(path.relative(root, f) + ":" + (pos.line + 1), msg); bad++;
  }
}
console.log(bad ? `FAIL ${bad} unknown name(s) in ${files.length} files` : `ok: no unknown names in ${files.length} files`);
process.exit(bad ? 1 : 0);
