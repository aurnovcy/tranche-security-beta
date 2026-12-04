// Builds Lewis's fund dashboard (pe-dashboard/) as one classic script, so the text browser can run it,
// and serves it on 127.0.0.1:5174. Reads pe-dashboard; changes nothing in it.
//   cd pe-dashboard && npm install   (once)
//   node buyer-sims/serve-fund.mjs
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PE = path.join(ROOT, "pe-dashboard");
const OUT = path.join(ROOT, "buyer-sims", ".fund-build");
const PORT = Number(process.env.FUND_PORT || 5174);

const nm = (p) => pathToFileURL(path.join(PE, "node_modules", p)).href;
const { build } = await import(nm("vite/dist/node/index.js"));
const { default: react } = await import(nm("@vitejs/plugin-react/dist/index.mjs"));

await build({
  root: PE,
  logLevel: "warn",
  plugins: [react()],
  build: { outDir: OUT, emptyOutDir: true, modulePreload: false, rollupOptions: { output: { format: "iife", inlineDynamicImports: true } } },
});
const indexFile = path.join(OUT, "index.html");
fs.writeFileSync(indexFile, fs.readFileSync(indexFile, "utf8").replace(/type="module" crossorigin/g, "defer"));

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json" };
http
  .createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    let file = path.join(OUT, p === "/" ? "index.html" : p);
    if (!file.startsWith(OUT) || !fs.existsSync(file)) file = indexFile;
    res.setHeader("content-type", TYPES[path.extname(file)] || "application/octet-stream");
    fs.createReadStream(file).pipe(res);
  })
  .listen(PORT, "127.0.0.1", () => console.log(`fund dashboard on http://127.0.0.1:${PORT}`));
