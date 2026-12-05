// Drives text-browser.mjs one step at a time. Each command prints the screen as text,
// with numbered controls like [7: Services].
//   node buyer-sims/browse.mjs <session> login company | login pe     the two in-app demos
//   node buyer-sims/browse.mjs <session> fund [route]                 Lewis's fund view (route: breach, deadlines, plan, ic)
//   node buyer-sims/browse.mjs <session> open <url>                   any local page
//   node buyer-sims/browse.mjs <session> click <n> | type <n> <text> | select <n> <label>
//   node buyer-sims/browse.mjs <session> look | more <offset> | find <text> | back
const [session, cmd, ...args] = process.argv.slice(2);
if (!session || !cmd) {
  console.error("usage: browse.mjs <session> <command> [args]");
  process.exit(2);
}
const port = process.env.SIM_BROWSER_PORT || 9333;
const res = await fetch(`http://127.0.0.1:${port}/`, {
  method: "POST",
  body: JSON.stringify({ session, cmd, args }),
});
const text = await res.text();
console.log(text);
if (!res.ok) process.exit(1);
