import { isOpen, loadEvent } from "../event.ts";
import { result, type Handler } from "./types.ts";

/** What the public site needs. A draft event shows only that it is coming; nothing private is ever here. */
export const eventHome: Handler = async (scope, ctx) => {
  const event = await loadEvent(scope);
  const now = ctx.now();
  const s = event.settings;
  return {
    status: 200,
    body: result(
      {
        slug: event.slug,
        title: event.title,
        venue: event.venue,
        startsAt: event.starts_at,
        zone: event.zone,
        timeConfirmed: s.time_unconfirmed !== true,
        host: { batch: event.host_batch, label: event.host_label },
        batches: { min: event.min_batch, max: event.max_batch },
        theme: s.theme,
        slogan: s.slogan,
        state: event.state,
        open: { registration: isOpen(event, "online", now), walkIn: isOpen(event, "walk", now), gate: isOpen(event, "gate", now) },
        classmateLimit: s.classmate_limit ?? 10,
        consentVersion: s.consent_version ?? "draft-1",
        admissionCentavos: 0,
      },
      { version: event.version, status: event.state },
    ),
  };
};

/** Counts per graduation year, every year included (zero rows too). No names, ever. */
export const batchTotals: Handler = async (scope) => {
  const event = await loadEvent(scope);
  const rows = await scope.tx.query<{ batch_year: number; registered: number; present: number }>(
    `select y.year as batch_year, coalesce(b.registered, 0)::int as registered, coalesce(b.present_count, 0)::int as present
     from generate_series($1::int, $2::int) as y(year)
     left join spct_private.v_batches b on b.batch_year = y.year
     order by y.year desc`,
    [event.min_batch, event.max_batch],
  );
  const items = rows.map((r) => ({ batch: r.batch_year, registered: r.registered, present: r.present }));
  return { status: 200, body: { items, total: items.length, page: 1, pageSize: items.length } };
};
