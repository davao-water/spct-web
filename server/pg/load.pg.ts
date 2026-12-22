// @vitest-environment node
// Milestone E, Acceptance.md E.2: the load rehearsal. A synthetic fixture of 2,000 people (1,000
// registrations of a contact and one classmate, sent by 10 clients at once), then 10 gate desks
// scanning every pass as fast as they can while a monitor screen, the dashboard and a desk search
// keep polling. Latency (p50/p95/p99) and error rate are recorded per operation, printed, and written
// to .tmp/load-rehearsal.json. These are measurements on this machine, not capacity targets: the
// organizers still have to confirm the expected attendance and peak scan rate (PROGRESS.md).
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cpus } from "node:os";
import { expect, it } from "vitest";
import type { Reply } from "../../supabase/functions/_shared/spct/context.ts";
import { cipherContext } from "../../supabase/functions/_shared/spct/people.ts";
import { GATE_2, MAIN_ENTRANCE } from "../rehearsal.ts";
import { registration, type Browser } from "../tests/harness.ts";
import { letters, realEnv, unique } from "./support.ts";

const PEOPLE = Number(process.env.SPCT_LOAD_PEOPLE ?? 2000);
const DESKS = Number(process.env.SPCT_LOAD_DESKS ?? 10);

interface Sample { op: string; ms: number; status: number; expected: boolean }

function summarize(samples: Sample[]) {
  const ops = [...new Set(samples.map((s) => s.op))];
  return ops.map((op) => {
    const of = samples.filter((s) => s.op === op);
    const ms = of.map((s) => s.ms).sort((a, b) => a - b);
    const q = (p: number) => Math.round(ms[Math.min(ms.length - 1, Math.floor(p * ms.length))] * 10) / 10;
    const errors = of.filter((s) => !s.expected).length;
    return {
      op, requests: of.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), max: Math.round(ms[ms.length - 1]),
      errors, errorRate: Math.round((errors / of.length) * 10000) / 100,
      statuses: Object.fromEntries([...new Set(of.map((s) => s.status))].map((st) => [st, of.filter((s) => s.status === st).length])),
    };
  });
}

it(`rehearses ${PEOPLE} people and ${DESKS} gate desks on a real Postgres`, async () => {
  const env = await realEnv(DESKS * 2 + 10);
  const samples: Sample[] = [];
  const timed = async (op: string, call: () => Promise<Reply>, ok: (r: Reply) => boolean = (r) => r.status === 200) => {
    const t = performance.now();
    const r = await call();
    samples.push({ op, ms: performance.now() - t, status: r.status, expected: ok(r) });
    return r;
  };

  // ── 1. Registrations: 10 clients, each sending its share one after another. ──
  const groups = Math.ceil(PEOPLE / 2);
  let next = 0;
  const regStart = performance.now();
  await Promise.all(Array.from({ length: DESKS }, async () => {
    while (next < groups) {
      next++;
      const b = env.browser();
      await timed("register (contact + 1 classmate)", () => b.post("/registrations", registration({
        attending: true,
        contact: { name: { first: "Load", last: unique() }, batch: 1960 + (next % 66), email: `${letters()}@example.org`, phone: "09000000000" },
        classmates: [{ first: "Sam", last: unique() }],
      })));
    }
  }));
  const regSeconds = (performance.now() - regStart) / 1000;
  // Registration runs for weeks, so autovacuum will have analysed these tables before event day.
  await env.pg.query("analyze");
  const people = (await env.pg.query<{ n: number }>("select count(*)::int n from spct_private.attendees where status = 'active'")).rows[0].n;
  expect(people).toBe(groups * 2);

  // Every current pass, decrypted as a phone would show it.
  const passes = (await env.pg.query<{ id: string; event_id: string; token_cipher: string }>(
    "select id, event_id, token_cipher from spct_private.passes where revoked_at is null",
  )).rows;
  const tokens = await Promise.all(passes.map((p) => env.cfg.cipher.decrypt(p.token_cipher, cipherContext(p.event_id, "passes", p.id, "token"))));
  // Shuffled, with 3% scanned twice (a second desk, a second try) as happens at a gate.
  const queue = [...tokens, ...tokens.slice(0, Math.floor(tokens.length * 0.03))].sort(() => Math.random() - 0.5);

  // ── 2. Event day: 10 desks scanning, plus the screens that poll meanwhile. ──
  const desks: Browser[] = [];
  for (let i = 0; i < DESKS; i++) desks.push(await env.staff("attendance_committee", { name: `Gate ${i + 1}` }));
  const monitor = await env.staff("event_administrator", { name: "Monitor" });
  const search = await env.staff("registration_committee", { name: "Desk search" });
  let scanning = true;
  const pollers = [
    (async () => { while (scanning) { await timed("monitor snapshot", () => monitor.get("/monitor")); await new Promise((r) => setTimeout(r, 1000)); } })(),
    (async () => { while (scanning) { await timed("dashboard", () => monitor.get("/dashboard")); await new Promise((r) => setTimeout(r, 2000)); } })(),
    (async () => { while (scanning) { await timed("desk search", () => search.get(`/attendees?q=load&page=${1 + Math.floor(Math.random() * 20)}&pageSize=20`)); await new Promise((r) => setTimeout(r, 1000)); } })(),
  ];
  let cursor = 0;
  const scanStart = performance.now();
  await Promise.all(desks.map(async (desk, i) => {
    const stationId = i % 2 ? GATE_2 : MAIN_ENTRANCE;
    while (cursor < queue.length) {
      const token = queue[cursor++];
      await timed("gate scan", () => desk.post("/attendance", { stationId, token }), (r) => r.status === 200);
    }
  }));
  const scanSeconds = (performance.now() - scanStart) / 1000;
  scanning = false;
  await Promise.all(pollers);

  // The same reads with the gates quiet: statistics still say nobody has arrived (the worst case
  // before autovacuum catches up; see migration 20261221000200), then once attendance is analysed.
  for (let i = 0; i < 10; i++) {
    await timed("monitor snapshot (quiet, stale statistics)", () => monitor.get("/monitor"));
    await timed("dashboard (quiet, stale statistics)", () => monitor.get("/dashboard"));
  }
  await env.pg.query("analyze spct_private.attendance");
  for (let i = 0; i < 10; i++) {
    await timed("monitor snapshot (quiet, analysed)", () => monitor.get("/monitor"));
    await timed("dashboard (quiet, analysed)", () => monitor.get("/dashboard"));
  }
  // ── 3. The record holds: everyone admitted exactly once, nothing failed. ──
  const present = (await env.pg.query<{ n: number }>("select count(*)::int n from spct_private.attendance where void_at is null")).rows[0].n;
  expect(present).toBe(people);
  const scans = samples.filter((s) => s.op === "gate scan");
  const outcomes = { admitted: present, repeats: scans.length - present };

  const report = {
    when: new Date().toISOString(),
    machine: { cpus: cpus().length, cpu: cpus()[0]?.model, platform: process.platform, node: process.version },
    database: "PostgreSQL 17 (embedded-postgres), fsync off, postgres.js prepare off as through the pooler; API in-process (no gateway, no network hop)",
    fixture: { registrations: groups, people, desks: DESKS, scans: scans.length, ...outcomes },
    throughput: {
      registrationsPerMinute: Math.round((groups / regSeconds) * 60),
      scansPerMinute: Math.round((scans.length / scanSeconds) * 60),
      registrationSeconds: Math.round(regSeconds * 10) / 10,
      scanSeconds: Math.round(scanSeconds * 10) / 10,
    },
    operations: summarize(samples),
  };
  mkdirSync(join(process.cwd(), ".tmp"), { recursive: true });
  writeFileSync(join(process.cwd(), ".tmp", "load-rehearsal.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report.fixture), JSON.stringify(report.throughput));
  console.table(report.operations.map((o) => ({ ...o, statuses: JSON.stringify(o.statuses) })));

  for (const op of report.operations) expect(op.errors, `${op.op}: ${JSON.stringify(op.statuses)}`).toBe(0);
}, 900_000);
