import type { SpctConfig } from "./config.ts";
import { sha256, stableJson } from "./crypto.ts";
import type { Db, Scope } from "./db.ts";
import { inEvent, one } from "./db.ts";
import { recheckDelivery, type Kind } from "./handlers/communications.ts";
import { settleContent } from "./handlers/content.ts";
import { expireExports, renderExport } from "./handlers/reports.ts";
import type { Mailer } from "./mail.ts";
import { cipherContext, currentPassToken } from "./people.ts";

/**
 * Background work for one event, run by Supabase Cron in production (supabase/functions/spct-worker)
 * and on a timer in local development. The outbox is authoritative: jobs are claimed in small
 * batches with SKIP LOCKED and a lease, the claim commits before any mail leaves, and an expired
 * lease (a worker that crashed) is simply claimed again. Mail is never promised exactly once: a
 * copy whose outcome is unknown is looked up with the provider before it is ever sent again.
 */

export interface WorkerDeps {
  db: Db;
  cfg: SpctConfig;
  mailer: Mailer;
  now: () => Date;
  /** Jitter source for retry delays; tests pass a fixed one. */
  random?: () => number;
}

export const LEASE_MS = 2 * 60 * 1000;
export const MAX_ATTEMPTS = 5;

export interface Job {
  id: string;
  topic: string;
  payload: Record<string, string>;
  attempts: number;
}

/** 30 s, 1 min, 2 min… up to 30 min, each with up to half again of random jitter. */
export function retryDelay(attempts: number, random: () => number = Math.random) {
  const base = Math.min(30 * 60_000, 30_000 * 2 ** Math.max(0, attempts - 1));
  return Math.round(base * (0.5 + random() * 0.5));
}

/** Claims up to `limit` due jobs. Commits on return, so the lease holds even if this process dies next. */
export function claimJobs(deps: WorkerDeps, slug: string, limit = 20): Promise<Job[]> {
  const now = deps.now();
  return inEvent(deps.db, slug, (s) =>
    s.tx.query<Job>(
      `update spct_private.outbox set lease_until = $2, attempts = attempts + 1
       where id in (
         select id from spct_private.outbox
         where completed_at is null and available_at <= $1 and (lease_until is null or lease_until <= $1)
         order by available_at, id limit $3 for update skip locked)
       returning id, topic, payload, attempts`,
      [now.toISOString(), new Date(now.getTime() + LEASE_MS).toISOString(), limit],
    ),
  );
}

async function complete(s: Scope, jobId: string, now: Date, error?: string) {
  await s.tx.query("update spct_private.outbox set completed_at = $2, lease_until = null, last_error = $3 where id = $1", [jobId, now.toISOString(), error ?? null]);
}

interface DeliveryRow {
  id: string;
  campaign_id: string;
  attendee_id: string;
  contact_hash: string;
  snapshot_cipher: string;
  state: string;
  attempts: number;
}

interface Snapshot {
  to: string;
  subject: string;
  text: string;
  passId?: string;
  holder: string;
}

type Step =
  | { done: string }
  | { send: { snap: Snapshot; eventId: string; passToken?: string; customId: string } }
  | { reconcile: { eventId: string; customId: string } };

const TERMINAL = ["sent", "skipped", "failed", "cancelled", "bounced", "blocked", "spam", "unsubscribed"];

async function lockDelivery(s: Scope, id: string) {
  return one<DeliveryRow>(
    s.tx,
    "select id, campaign_id, attendee_id, contact_hash, snapshot_cipher, state, attempts from spct_private.deliveries where id = $1 for update",
    [id],
  );
}

async function setDelivery(s: Scope, id: string, now: Date, state: string, extra: { reason?: string; providerRef?: string; sentAt?: Date; attempt?: boolean } = {}) {
  await s.tx.query(
    `update spct_private.deliveries set state = $2, reason = coalesce($3, reason), provider_ref = coalesce($4, provider_ref), sent_at = coalesce($5, sent_at),
            attempts = attempts + $6, updated_at = $7 where id = $1`,
    [id, state, extra.reason ?? null, extra.providerRef ?? null, extra.sentAt?.toISOString() ?? null, extra.attempt ? 1 : 0, now.toISOString()],
  );
}

/** Rechecks the person and either marks the copy as going out, or settles it (cancelled, skipped). */
async function prepareSend(s: Scope, deps: WorkerDeps, slug: string, job: Job, d: DeliveryRow, now: Date): Promise<Step> {
  const c = await one<{ state: string; kind: Kind | null; attach_pass: boolean }>(
    s.tx,
    "select state, kind, attach_pass from spct_private.campaigns where id = $1",
    [d.campaign_id],
  );
  if (!c || c.state === "cancelled") {
    await setDelivery(s, d.id, now, "cancelled", { reason: "Message cancelled" });
    await complete(s, job.id, now);
    return { done: "cancelled" };
  }
  const snap = JSON.parse(await deps.cfg.cipher.decrypt(d.snapshot_cipher, cipherContext(s.eventId, "deliveries", d.id, "snapshot"))) as Snapshot;
  const why = await recheckDelivery(s, d, c, snap.passId);
  if (why) {
    await setDelivery(s, d.id, now, "skipped", { reason: why });
    await complete(s, job.id, now);
    return { done: "skipped" };
  }
  await setDelivery(s, d.id, now, "sending", { attempt: true });
  const passToken = snap.passId ? await currentPassToken(s, deps, d.attendee_id) : undefined;
  return { send: { snap, eventId: s.eventId, passToken, customId: `${slug}:${d.id}` } };
}

/** One personalized copy, end to end. */
async function deliver(deps: WorkerDeps, slug: string, job: Job): Promise<string> {
  const deliveryId = job.payload.deliveryId;
  let step = await inEvent<Step>(deps.db, slug, async (s) => {
    const now = deps.now();
    const d = await lockDelivery(s, deliveryId);
    if (!d || TERMINAL.includes(d.state)) {
      await complete(s, job.id, now);
      return { done: d?.state ?? "missing" };
    }
    // A copy left "sending" means an earlier attempt may have reached the provider: find out first.
    if (d.state === "sending") return { reconcile: { eventId: s.eventId, customId: `${slug}:${d.id}` } };
    return prepareSend(s, deps, slug, job, d, now);
  });

  if ("reconcile" in step) {
    const { eventId, customId } = step.reconcile;
    if (!deps.mailer.find) {
      // Unknown and not checkable here: leave it for a person to reconcile, never resend blindly.
      await inEvent(deps.db, slug, (s) => complete(s, job.id, deps.now(), "outcome unknown: reconcile with the provider"));
      return "unknown";
    }
    const ref = await deps.mailer.find(eventId, customId);
    step = await inEvent<Step>(deps.db, slug, async (s) => {
      const now = deps.now();
      const d = await lockDelivery(s, deliveryId);
      if (!d || d.state !== "sending") {
        await complete(s, job.id, now);
        return { done: d?.state ?? "missing" };
      }
      if (ref) {
        await setDelivery(s, d.id, now, "sent", { providerRef: ref, sentAt: now });
        await complete(s, job.id, now);
        return { done: "reconciled" };
      }
      return prepareSend(s, deps, slug, job, d, now);
    });
  }
  if ("done" in step) return step.done;
  if (!("send" in step)) return "unknown";

  const { snap, eventId, passToken, customId } = step.send;
  // Outside any transaction: the claim and the "sending" mark are already committed.
  const sent = await deps.mailer.send({
    eventId,
    kind: "campaign",
    to: snap.to,
    subject: snap.subject,
    text: snap.text,
    customId,
    ...(passToken ? { pass: { token: passToken, holder: snap.holder } } : {}),
  });
  await inEvent(deps.db, slug, async (s) => {
    const now = deps.now();
    await setDelivery(s, deliveryId, now, "sent", { providerRef: sent?.providerRef, sentAt: now });
    await complete(s, job.id, now);
  });
  return "sent";
}

/** A failed job comes back later with jitter; after the last try it stops, and its copy is marked failed. */
async function retryLater(deps: WorkerDeps, slug: string, job: Job, error: unknown) {
  const message = (error instanceof Error ? error.message : String(error)).slice(0, 300);
  const now = deps.now();
  await inEvent(deps.db, slug, async (s) => {
    if (job.attempts >= MAX_ATTEMPTS) {
      await complete(s, job.id, now, message);
      if (job.topic === "mail.delivery") {
        await s.tx.query(
          "update spct_private.deliveries set state = 'failed', reason = $2, updated_at = $3 where id = $1 and state in ('queued','sending')",
          [job.payload.deliveryId, `Not delivered after ${MAX_ATTEMPTS} tries`, now.toISOString()],
        );
      }
      if (job.topic === "export.render") {
        await s.tx.query("update spct_private.exports set state = 'failed', error = $2 where id = $1 and state = 'queued'", [job.payload.exportId, "The file couldn’t be made."]);
      }
      return;
    }
    await s.tx.query(
      "update spct_private.outbox set lease_until = null, available_at = $2, last_error = $3 where id = $1",
      [job.id, new Date(now.getTime() + retryDelay(job.attempts, deps.random)).toISOString(), message],
    );
  });
}

export async function processJob(deps: WorkerDeps, slug: string, job: Job): Promise<string> {
  switch (job.topic) {
    case "mail.delivery":
      return deliver(deps, slug, job);
    case "export.render":
      return inEvent(deps.db, slug, async (s) => {
        const now = deps.now();
        const outcome = await renderExport(s, { cipher: deps.cfg.cipher, now }, job.payload.exportId);
        await complete(s, job.id, now);
        return outcome;
      });
    default:
      await inEvent(deps.db, slug, (s) => complete(s, job.id, deps.now(), `unknown topic ${job.topic}`));
      return "ignored";
  }
}

export interface WorkerRun {
  activated: number;
  expired: number;
  exportsExpired: number;
  jobs: Array<{ id: string; topic: string; outcome: string }>;
}

/** One pass: settle content and exports by the clock, then work through due jobs. */
export async function runWorker(deps: WorkerDeps, slug: string, limit = 20): Promise<WorkerRun> {
  const settled = await inEvent(deps.db, slug, (s) => settleContent(s, deps.now()));
  const exportsExpired = await inEvent(deps.db, slug, (s) => expireExports(s, deps.now()));
  const jobs = await claimJobs(deps, slug, limit);
  const out: WorkerRun["jobs"] = [];
  for (const job of jobs) {
    try {
      out.push({ id: job.id, topic: job.topic, outcome: await processJob(deps, slug, job) });
    } catch (e) {
      await retryLater(deps, slug, job, e);
      out.push({ id: job.id, topic: job.topic, outcome: "retry" });
    }
  }
  return { ...settled, exportsExpired, jobs: out };
}

// ── Provider callbacks ───────────────────────────────────────────────────────

/** Mailjet's event callback shape (the fields used). Other providers would map onto this. */
export interface ProviderEvent {
  event: string;
  time?: number;
  MessageID?: number | string;
  CustomID?: string;
  hard_bounce?: boolean;
  [key: string]: unknown;
}

const OUTCOME: Record<string, string> = { bounce: "bounced", blocked: "blocked", spam: "spam", unsub: "unsubscribed" };

/**
 * Records delivery events once each: the provider retries callbacks and may repeat events, so a
 * receipt keyed by the event's identity is written first and a repeat changes nothing. A bounce,
 * block, spam report or unsubscribe marks the copy and suppresses the address for later messages.
 */
export async function recordProviderEvents(deps: WorkerDeps, events: ProviderEvent[]) {
  const outcome = { recorded: 0, duplicates: 0, unknown: 0 };
  for (const e of events) {
    const [slug, deliveryId] = String(e.CustomID ?? "").split(":");
    if (!slug || !deliveryId) {
      outcome.unknown += 1;
      continue;
    }
    // The address is left out of the key and of what is stored.
    const key = await sha256(stableJson({ event: e.event, time: e.time ?? null, message: e.MessageID ?? null, custom: e.CustomID }));
    const result = await inEvent(deps.db, slug, async (s) => {
      const d = await one<{ id: string; contact_hash: string; state: string }>(
        s.tx,
        "select id, contact_hash, state from spct_private.deliveries where id = $1 for update",
        [/^[0-9a-f-]{36}$/i.test(deliveryId) ? deliveryId : "00000000-0000-0000-0000-000000000000"],
      );
      if (!d) return "unknown";
      const fresh = await s.tx.query(
        `insert into spct_private.provider_events (event_id, id, provider, event_key, kind, delivery_id, occurred_at)
         values ($1, $2, 'mailjet', $3, $4, $5, $6) on conflict (event_id, provider, event_key) do nothing returning id`,
        [s.eventId, crypto.randomUUID(), key, String(e.event), d.id, e.time ? new Date(e.time * 1000).toISOString() : null],
      );
      if (!fresh.length) return "duplicate";
      const now = deps.now();
      const state = OUTCOME[e.event];
      if (e.event === "sent" && d.state === "sending") await setDelivery(s, d.id, now, "sent", { providerRef: String(e.MessageID ?? ""), sentAt: now });
      if (state && !(e.event === "bounce" && e.hard_bounce === false)) {
        await setDelivery(s, d.id, now, state);
        await s.tx.query(
          "insert into spct_private.mail_suppressions (event_id, contact_hash, reason) values ($1, $2, $3) on conflict do nothing",
          [s.eventId, d.contact_hash, state],
        );
      }
      return "recorded";
    }).catch(() => "unknown");
    if (result === "recorded") outcome.recorded += 1;
    else if (result === "duplicate") outcome.duplicates += 1;
    else outcome.unknown += 1;
  }
  return outcome;
}
