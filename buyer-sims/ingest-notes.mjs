// Adds a call note to the intake: node buyer-sims/ingest-notes.mjs <file.md> --persona <id> [--real]
// Notes are SIMULATED unless --real is passed. This is the one place an API (for example a
// meeting-notes tool) would plug in later; nothing is connected today.
import fs from "node:fs";
import path from "node:path";
const argv = process.argv.slice(2);
const file = argv[0];
const persona = argv.includes("--persona") ? argv[argv.indexOf("--persona") + 1] : "other";
if (!file || !fs.existsSync(file)) { console.error("usage: ingest-notes.mjs <file.md> --persona <id> [--real]"); process.exit(2); }
const header = `source: ${argv.includes("--real") ? "real" : "simulated"}\npersona: ${persona}\ndate: ${new Date().toISOString().slice(0, 10)}\n\n`;
const dest = path.join(path.dirname(new URL(import.meta.url).pathname), "call-notes", path.basename(file));
fs.writeFileSync(dest, header + fs.readFileSync(file, "utf8"));
console.log(`added ${dest}`);
