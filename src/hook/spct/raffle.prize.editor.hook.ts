import { useMemo, useState } from "react";
import { message } from "antd";
import { useToken } from "../../App";
import type { IPrizeCreateRequest, IPrizeUpdateRequest } from "../../models/data/spct/spct.eventday.request";
import type { IPrize, PrizeCategory } from "../../models/data/spct/spct.eventday.response";
import { SpctEventDayServices } from "../../services/data/spct/spct.eventday.services";
import { useRaffleDeskStore } from "../../store/data/spct/raffle.desk.store";
import { useStaffMutation } from "../data/spct/spct.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useAllPrizes } from "./raffle.top.hook";
import { spctFieldErrors } from "../../utils/spct.error.utils";
import { deskErrorMessage, isStaleError, staleMessage } from "../../utils/spct.raffle.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

export interface IPrizeForm {
  name: string;
  category: PrizeCategory;
  sponsor: string;
  qty: number;
}

/** Only what changed, as the PATCH body. */
export const prizeChanges = (p: IPrize, v: IPrizeForm): IPrizeUpdateRequest => {
  const body: IPrizeUpdateRequest = {};
  if (v.name.trim() !== p.name) body.name = v.name.trim();
  if (v.category !== p.category) body.category = v.category;
  if (v.sponsor.trim() !== (p.sponsor ?? "")) body.sponsor = v.sponsor.trim();
  if (v.qty !== p.qty) body.qty = v.qty;
  return body;
};

/** Add prize / Edit prize, opened from any raffle tab. */
export const usePrizeEditorHook = () => {
  const { token } = useToken();
  const editing = useRaffleDeskStore((s) => s.prizeEditor);
  const editPrize = useRaffleDeskStore((s) => s.editPrize);
  const choosePrize = useRaffleDeskStore((s) => s.choosePrize);
  const prizes = useAllPrizes();
  const [formError, setFormError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const sendCreate = useWriteKey();
  const sendUpdate = useWriteKey();

  const create = useStaffMutation((body: IPrizeCreateRequest) => sendCreate(body, (key) => SpctEventDayServices.createPrize(body, key)));
  const update = useStaffMutation((v: { id: string; version: number; body: IPrizeUpdateRequest }) =>
    sendUpdate(v, (key) => SpctEventDayServices.updatePrize(v.id, v.body, v.version, key)),
  );

  const sponsors = useMemo(
    () => [...new Set((prizes.data?.items ?? []).map((p) => p.sponsor).filter((s): s is string => !!s))].sort(),
    [prizes.data],
  );

  const close = () => {
    editPrize(undefined);
    setFormError(undefined);
    setFieldErrors({});
  };

  const failed = (fallback: string) => (error: unknown) => {
    if (isStaleError(error)) {
      // Someone else changed the prize: close, and let them reopen it as it is now.
      close();
      void message.warning(staleMessage("prize"));
      return;
    }
    const fields = spctFieldErrors(error);
    const code = (error as { code?: string }).code;
    // "below_awarded" is about the quantity: show it there.
    setFieldErrors(code === "below_awarded" ? { qty: (error as { message: string }).message } : fields);
    setFormError(deskErrorMessage(error, fallback, "prize"));
  };

  const existing = editing && editing !== "new" ? editing : undefined;

  return {
    themeVars: themeTokenVars(token),
    open: !!editing,
    isNew: editing === "new",
    prize: existing,
    sponsors,
    formError,
    fieldErrors,
    isSaving: create.isPending || update.isPending,
    close,
    save: (v: IPrizeForm) => {
      setFormError(undefined);
      setFieldErrors({});
      if (editing === "new") {
        const body: IPrizeCreateRequest = { name: v.name.trim(), category: v.category, sponsor: v.sponsor.trim(), qty: v.qty };
        create.mutate(body, {
          onSuccess: (r) => {
            close();
            // A new prize is usually the next one drawn.
            if (r.data?.id) choosePrize(r.data.id);
            void message.success(`${body.name} added.`);
          },
          onError: failed("Couldn't add the prize. Try again."),
        });
        return;
      }
      if (!existing) return;
      const body = prizeChanges(existing, v);
      if (!Object.keys(body).length) {
        close();
        return;
      }
      update.mutate(
        { id: existing.id, version: existing.version, body },
        {
          onSuccess: () => {
            close();
            void message.success(`${v.name.trim()} saved.`);
          },
          onError: failed("Couldn't save the prize. Try again."),
        },
      );
    },
  };
};
