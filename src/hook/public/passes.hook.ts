import { useMemo } from "react";
import type { IPassView } from "../../models/data/spct/spct.pass.model";
import type { IMyRegistrationResponse } from "../../models/data/spct/spct.public.response";
import { eventDateLabel } from "../../utils/registration.utils";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import { useEventHome, useMyPasses } from "../data/spct/spct.hook";

/** The people in a group who have a working pass. */
export const activeWithPass = (registration?: IMyRegistrationResponse) =>
  registration?.attendees.filter((a) => a.status === "active" && a.hasPass) ?? [];

/**
 * The passes of a signed-in group: one QR per active attendee, and what the cards print with.
 * `enabled` false holds the token requests back (My Registration loads them only to print).
 */
export const usePassesHook = (registration: IMyRegistrationResponse | undefined, enabled = true) => {
  const event = useEventHome();
  const people = activeWithPass(registration);
  const queries = useMyPasses(people.map((p) => p.id), enabled && !!registration);

  const passes: IPassView[] = people.map((p, i) => {
    const q = queries[i];
    return {
      id: p.id,
      name: p.name,
      batch: p.batch,
      token: q?.data?.token,
      loading: !!q?.isLoading,
      error: q?.error ? spctErrorMessage(q.error, "This pass couldn’t be loaded.") : undefined,
    };
  });

  const e = event.data;
  const card = useMemo(
    () => ({
      eventTitle: e?.title ?? "SPCT Grand Alumni Homecoming",
      theme: e?.theme,
      date: e ? eventDateLabel(e.startsAt, e.zone) : "",
      reference: registration?.reference,
    }),
    [e, registration?.reference],
  );

  return {
    passes,
    card,
    allLoaded: passes.every((p) => !p.loading),
    print: () => window.print(),
  };
};
