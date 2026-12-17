import type { SpctConfig } from "../supabase/functions/_shared/spct/config.ts";
import type { Ctx } from "../supabase/functions/_shared/spct/context.ts";
import { inEvent, type Db } from "../supabase/functions/_shared/spct/db.ts";
import { registerPeople } from "../supabase/functions/_shared/spct/handlers/registration.ts";
import { EVENT_SLUG } from "./rehearsal.ts";

// Made-up people for local rehearsal only. Never load these into a real event.
const FIRST = ["Ana", "Ben", "Carla", "Dodong", "Elena", "Fe", "Gilbert", "Hazel", "Inday", "Jun", "Karen", "Lito", "Mylene", "Nonoy", "Olive", "Paolo", "Queenie", "Rodel", "Susan", "Toto"];
const LAST = ["Abellana", "Bacalso", "Cabahug", "Dalisay", "Enriquez", "Galagar", "Herrera", "Labrador", "Macaraeg", "Pacquiao", "Rabe", "Sumalinog", "Tabanao", "Ubaldo", "Villanueva", "Ybañez"];

/** A deterministic set of groups across batches, so the admin screens have something to show. */
export async function seedSynthetic(db: Db, cfg: SpctConfig, groups: number) {
  let seed = 7;
  const next = (n: number) => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    return seed % n;
  };
  const ctx = {
    cfg,
    now: () => new Date(),
    requestId: crypto.randomUUID(),
  } as Ctx;
  await inEvent(db, EVENT_SLUG, async (scope) => {
    for (let i = 0; i < groups; i++) {
      const batch = 1960 + next(66);
      const last = LAST[next(LAST.length)];
      const first = FIRST[next(FIRST.length)];
      const classmates = Array.from({ length: next(4) }, () => ({ first: FIRST[next(FIRST.length)], last: LAST[next(LAST.length)] }));
      await registerPeople(
        scope,
        ctx,
        {
          contact: { first, last, batch, email: `rehearsal${i}@example.org`, phone: `+63917${String(1000000 + i).slice(-7)}` },
          // Someone must be coming: a contact who stays home always brings at least one classmate.
          attending: next(5) > 0 || classmates.length === 0,
          classmates,
          consentVersion: "draft-1",
          updates: false,
        },
        "online",
        null,
      );
    }
  });
}
