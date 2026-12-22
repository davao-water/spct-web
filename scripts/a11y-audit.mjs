// Accessibility audit (Acceptance.md E.1) against a running local rehearsal:
//   npm run dev  (or: SPCT_PGLITE_DIR=.tmp/pglite-audit npx vite --port 5195)
//   node scripts/a11y-audit.mjs http://localhost:5195 [--only=admin|public] [--widths=320,390,820,1366]
// Drives a headless Chromium-family browser over the DevTools protocol (Edge by default; set
// SPCT_BROWSER to another Chrome/Edge binary). For every staff page and every public page at each width:
// axe-core's WCAG 2.0/2.1/2.2 A and AA rules, sideways scrolling, pointer targets under 24 px, and a
// keyboard pass (Tab through the page; every focused element must show a visible focus indicator).
// Then samples with reduced motion (running animations), forced colours and stronger contrast.
// Writes .tmp/a11y/report.json and report.md, and screenshots into .tmp/a11y/shots. What it can't
// judge (reading order with a screen reader, sense of announcements) still needs a person.
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const base = (process.argv[2] ?? "http://localhost:5195").replace(/\/$/, "");
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
const widths = (arg("widths") ?? "320,390,820,1366").split(",").map(Number);
const only = arg("only");
const app = "/spct/alumni";
const out = join(process.cwd(), ".tmp", "a11y");
mkdirSync(join(out, "shots"), { recursive: true });
const axeSource = readFileSync(join(process.cwd(), "node_modules", "axe-core", "axe.min.js"), "utf8");

const ADMIN = [
  "dashboard", "registrations/all", "registrations/duplicates", "batches", "check-in/station", "check-in/arrivals",
  "merchandise/orders", "merchandise/products", "merchandise/inventory", "merchandise/collections", "merchandise/releasing",
  "raffle/draw", "raffle/prizes", "raffle/winners", "raffle/history", "raffle/eligibility", "monitor",
  "event-day/overview", "event-day/readiness", "event-day/incidents", "event-day/handover", "content",
  "communications/compose", "communications/messages", "communications/deliveries", "communications/templates",
  "reports", "activity", "users/team", "users/roles", "users/sessions", "users/security", "profile",
  "settings/control", "settings/general", "settings/registration", "settings/merchandise", "settings/raffle",
].map((p) => `/admin/${p}`);
const PUBLIC = ["", "/homecoming", "/program", "/batches", "/announcements", "/sponsors", "/faqs", "/merchandise", "/contact", "/register/details", "/my-registration"];

const browserPath = process.env.SPCT_BROWSER ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const port = 9400 + Math.floor(Math.random() * 400);
const profile = join(tmpdir(), `spct-a11y-${port}`);
const browser = spawn(browserPath, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 80 && !target; i++) {
  try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"); } catch { /* starting */ }
  if (!target) await sleep(250);
}
if (!target) throw new Error(`No browser on port ${port}. Set SPCT_BROWSER to a Chrome or Edge binary.`);
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let seq = 0;
const pending = new Map();
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
});
const send = (method, params = {}) => new Promise((r) => { const i = ++seq; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? "evaluation failed");
  return r.result?.result?.value;
};
await send("Page.enable");
await send("Runtime.enable");

const viewport = (width) => send("Emulation.setDeviceMetricsOverride", { width, height: width < 600 ? 844 : 900, deviceScaleFactor: 1, mobile: width < 600 });
const media = (features) => send("Emulation.setEmulatedMedia", { features });
async function open(path) {
  await send("Page.navigate", { url: `${base}${app}${path}` });
  // The SPA settles: the splash goes, data arrives.
  for (let i = 0; i < 40; i++) {
    await sleep(250);
    const ready = await js(`document.readyState === "complete" && !document.querySelector('[class*="splash" i], .ant-spin-spinning, .ant-skeleton-active')`).catch(() => false);
    if (ready && i > 4) break;
  }
  await sleep(600);
}
async function shot(name) {
  const s = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(out, "shots", `${name}.png`), Buffer.from(s.result.data, "base64"));
}

/** axe, sideways scroll, small targets. Runs in the page. */
const PAGE_CHECKS = `(async () => {
  if (!window.axe) { ${axeSource}\n }
  const r = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }, resultTypes: ["violations"] });
  // Ant's Select copies Form.Item's aria-required onto its wrapper div as well as its combobox input.
  // The combobox carries it correctly and assistive technology ignores the copy: report it apart.
  const known = [];
  for (const v of r.violations) {
    if (v.id !== "aria-allowed-attr") continue;
    v.nodes = v.nodes.filter((n) => {
      const el = document.querySelector(n.target.join(" "));
      const dup = el?.classList.contains("ant-select") && el.querySelector("input[role=combobox][aria-required]");
      if (dup) known.push(n.target.join(" "));
      return !dup;
    });
  }
  const violations = r.violations.filter((v) => v.nodes.length).map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, sample: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) }));
  // Only the page's own scrollers: a table or tab strip that scrolls inside itself is intended.
  const scrollers = [document.scrollingElement, ...document.querySelectorAll("#public-scroller, main")].filter(Boolean);
  const overflow = scrollers.some((el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== "hidden");
  const wide = [...document.querySelectorAll("body *")].filter((el) => {
    const b = el.getBoundingClientRect();
    return b.width > 0 && b.right > innerWidth + 1 && getComputedStyle(el).position !== "fixed" && !el.closest("[class*=table], .ant-table, [role=tablist], .ant-tabs-nav, [data-scroll-x]");
  }).slice(0, 5).map((el) => el.tagName.toLowerCase() + (el.className && typeof el.className === "string" ? "." + el.className.split(" ")[0] : ""));
  const small = [...document.querySelectorAll("a[href], button, [role=button], input, select, textarea, [tabindex]:not([tabindex='-1'])")].filter((el) => {
    const b = el.getBoundingClientRect();
    if (!b.width || !b.height || getComputedStyle(el).visibility === "hidden") return false;
    if (el.closest("p, li, td") && el.tagName === "A") return false; // inline links in text are exempt
    if (el.type === "checkbox" || el.type === "radio") return false; // their label is the target
    return b.width < 24 || b.height < 24;
  }).slice(0, 8).map((el) => (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 40));
  return { violations, known, overflow: overflow ? wide : [], small };
})()`;

/** Tab through up to 40 stops: each must move focus somewhere visible with an indicator. */
async function keyboard() {
  await js(`document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0)`);
  const missing = [];
  let stops = 0;
  for (let i = 0; i < 40; i++) {
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
    await sleep(40);
    const f = await js(`(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const s = getComputedStyle(el);
      const ring = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== "none");
      // AntD often draws the ring on a wrapper (switch, select, checkbox): accept a focused-within wrapper with a ring.
      let wrap = el.parentElement, wrapRing = false;
      for (let k = 0; k < 3 && wrap; k++, wrap = wrap.parentElement) {
        const w = getComputedStyle(wrap);
        if ((w.outlineStyle !== "none" && parseFloat(w.outlineWidth) > 0) || (w.boxShadow && w.boxShadow !== "none")) { wrapRing = true; break; }
      }
      return { name: (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 40), ring: ring || wrapRing };
    })()`);
    if (!f) continue;
    stops++;
    if (!f.ring) missing.push(f.name);
  }
  return { stops, missing: [...new Set(missing)].slice(0, 8) };
}

const results = [];
async function audit(kind, path, width) {
  await open(path);
  const checks = await js(PAGE_CHECKS);
  const keys = width === 1366 || width === 390 ? await keyboard() : undefined;
  const name = `${kind}${path.replace(/\//g, "_") || "_home"}@${width}`;
  if (checks.violations.length || checks.overflow.length) await shot(name);
  results.push({ kind, path, width, ...checks, keyboard: keys });
  const flags = [checks.violations.length && `${checks.violations.length} axe`, checks.overflow.length && "overflow", checks.small.length && `${checks.small.length} small`, keys?.missing.length && `${keys.missing.length} no-ring`].filter(Boolean);
  console.log(`${width}px ${kind} ${path || "/"} ${flags.length ? flags.join(", ") : "ok"}`);
}

// Sign in through the rehearsal (local only), then the staff app.
if (only !== "public") {
  await viewport(1366);
  await open("/auth");
  await js(`(async () => {
    for (let i = 0; i < 40; i++) {
      const b = [...document.querySelectorAll("button")].find((x) => x.textContent.includes("Sign in as rehearsal administrator"));
      if (b) { b.click(); return true; }
      await new Promise((r) => setTimeout(r, 250));
    }
    return false;
  })()`);
  await sleep(4000);
  for (const width of widths) {
    await viewport(width);
    for (const p of ADMIN) await audit("admin", p, width);
  }
}
if (only !== "admin") {
  for (const width of widths) {
    await viewport(width);
    for (const p of PUBLIC) await audit("public", p, width);
  }
}

// Modes, on a sample at 390 and 1366.
const SAMPLE = [["admin", "/admin/dashboard"], ["admin", "/admin/check-in/station"], ["admin", "/admin/registrations/all"], ["admin", "/admin/settings/control"], ["admin", "/admin/users/team"], ["public", ""], ["public", "/register/details"]]
  .filter(([k]) => !only || k === only);
const modes = [];
for (const [kind, path] of SAMPLE) {
  for (const width of [390, 1366]) {
    await viewport(width);
    await media([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await open(path);
    const motion = await js(`document.getAnimations().filter((a) => a.playState === "running" && (a.effect?.getTiming?.().duration ?? 0) > 200 && a.effect?.getTiming?.().iterations === Infinity).length`);
    await media([{ name: "forced-colors", value: "active" }]);
    await open(path);
    await shot(`forced-${kind}${path.replace(/\//g, "_") || "_home"}@${width}`);
    await media([{ name: "prefers-contrast", value: "more" }]);
    await open(path);
    const contrast = await js(`(async () => { if (!window.axe) { ${axeSource}\n } const r = await axe.run(document, { runOnly: ["color-contrast", "color-contrast-enhanced"] }); return r.violations.map((v) => v.id + ":" + v.nodes.length); })()`).catch(() => ["axe not loaded"]);
    await media([]);
    modes.push({ kind, path, width, endlessAnimationsWithReducedMotion: motion, contrastMore: contrast });
    console.log(`modes ${width}px ${kind} ${path || "/"} animations=${motion} contrast(more)=${contrast.join(" ") || "ok"}`);
  }
}

writeFileSync(join(out, "report.json"), JSON.stringify({ base, when: new Date().toISOString(), widths, results, modes }, null, 2));
const byRule = new Map();
for (const r of results) for (const v of r.violations) {
  const k = `${v.id} (${v.impact})`;
  const e = byRule.get(k) ?? { help: v.help, pages: new Set(), sample: v.sample[0] };
  e.pages.add(`${r.path || "/"}@${r.width}`);
  byRule.set(k, e);
}
const md = [
  `# Accessibility audit, ${new Date().toISOString()}`, "",
  `${results.length} page views (${widths.join(", ")} px). Pages with axe violations: ${results.filter((r) => r.violations.length).length}. Sideways scrolling: ${results.filter((r) => r.overflow.length).length}. Targets under 24 px: ${results.filter((r) => r.small.length).length}. Focus without a visible indicator: ${results.filter((r) => r.keyboard?.missing.length).length}.`, "",
  "## axe rules", "", ...[...byRule].map(([k, e]) => `- **${k}** ${e.help}. ${e.pages.size} views, e.g. ${[...e.pages].slice(0, 4).join(", ")}. Sample: \`${e.sample}\``), "",
  "## Sideways scrolling", "", ...results.filter((r) => r.overflow.length).map((r) => `- ${r.path || "/"}@${r.width}: ${r.overflow.join(", ")}`), "",
  "## Small targets", "", ...results.filter((r) => r.small.length).map((r) => `- ${r.path || "/"}@${r.width}: ${r.small.join(" · ")}`), "",
  "## Keyboard", "", ...results.filter((r) => r.keyboard?.missing.length).map((r) => `- ${r.path || "/"}@${r.width}: ${r.keyboard.missing.join(" · ")}`), "",
  "## Modes", "", ...modes.map((m) => `- ${m.path || "/"}@${m.width}: endless animations with reduced motion ${m.endlessAnimationsWithReducedMotion}; contrast (more) ${m.contrastMore.join(" ") || "ok"}`),
].join("\n");
writeFileSync(join(out, "report.md"), md);
console.log(`\nWrote ${join(out, "report.md")}`);
ws.close();
browser.kill();
process.exit(0);
