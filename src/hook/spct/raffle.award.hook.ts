import { useEffect, useMemo, useState } from "react";
import { message } from "antd";
import { useToken } from "../../App";
import type { IAward } from "../../models/data/spct/spct.eventday.response";
import { SpctEventDayServices } from "../../services/data/spct/spct.eventday.services";
import { useRaffleDeskStore } from "../../store/data/spct/raffle.desk.store";
import { useStaffMutation } from "../data/spct/spct.hook";
import { useDraw, useDraws } from "../data/spct/spct.eventday.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useAppliedSummary } from "./raffle.top.hook";
import { useStaffAccess } from "./staff.access.hook";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import { awardsById, deskErrorMessage, isStaleError, ruleText, staleMessage } from "../../utils/spct.raffle.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

/** Recent rounds, for an award's replacement or predecessor (which sits in another round). */
const RECENT_DRAWS = { page: 1, pageSize: 100 };

/**
 * An award's details, the claim confirmation and the redraw: opened from the Draw tab's latest
 * result, the Winners table or a round's details. Both writes send the award's version; a 412
 * closes the dialog, reloads and says so.
 */
export const useAwardDialogsHook = () => {
  const { token } = useToken();
  const { profile, can } = useStaffAccess();
  const state = useRaffleDeskStore((s) => s.award);
  const openAward = useRaffleDeskStore((s) => s.openAward);
  const closeAward = useRaffleDeskStore((s) => s.closeAward);
  const present = useRaffleDeskStore((s) => s.present);
  const openRound = useRaffleDeskStore((s) => s.openRound);
  const filter = useRaffleDeskStore((s) => s.filter);
  const summary = useAppliedSummary();
  const draws = useDraws(RECENT_DRAWS, !!state && can("raffle"));
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string>();
  const [error, setError] = useState<string>();
  const sendClaim = useWriteKey();
  const sendRedraw = useWriteKey();

  const all = useMemo(() => awardsById(draws.data?.items), [draws.data]);
  // The newer copy of the award: the one just written, or the rounds once they reload.
  const loaded = state ? all.get(state.award.id) : undefined;
  const award: IAward | undefined = state && loaded && loaded.version > state.award.version ? loaded : state?.award;
  const dialog = state?.dialog;
  const awardId = state?.award.id;

  useEffect(() => {
    setReason("");
    setReasonError(undefined);
    setError(undefined);
  }, [awardId, dialog]);

  const claim = useStaffMutation((v: { id: string; version: number }) => sendClaim(v, (key) => SpctEventDayServices.claim(v.id, v.version, key)));
  const redraw = useStaffMutation((v: { id: string; version: number; reason: string }) => {
    const body = { reason: v.reason, ...filter };
    return sendRedraw({ ...v, body }, (key) => SpctEventDayServices.redraw(v.id, body, v.version, key));
  });

  const failed = (fallback: string) => (e: unknown) => {
    if (isStaleError(e)) {
      closeAward();
      void message.warning(staleMessage("award"));
      return;
    }
    setError(deskErrorMessage(e, fallback, "award"));
  };

  const s = summary.data;
  return {
    themeVars: themeTokenVars(token),
    award,
    dialog,
    actor: profile?.name ?? "you",
    replacement: award?.replacedBy ? all.get(award.replacedBy) : undefined,
    replaced: award?.replaces ? all.get(award.replaces) : undefined,
    isLoadingLinks: draws.isPending && !!state,
    canAct: can("raffle") && award?.status === "unclaimed",
    drawOpen: s?.drawOpen !== false,
    eligible: s?.eligible,
    rule: s ? ruleText(s.rules) : "",
    reason,
    setReason: (v: string) => {
      setReason(v);
      setReasonError(undefined);
    },
    reasonError,
    error,
    isClaiming: claim.isPending,
    isRedrawing: redraw.isPending,
    close: closeAward,
    show: (dialogName: "details" | "claim" | "redraw") => award && openAward(award, dialogName),
    openOther: (other: IAward) => openAward(other),
    openRound: () => award && openRound(award.drawId),
    confirmClaim: () => {
      if (!award) return;
      setError(undefined);
      claim.mutate(
        { id: award.id, version: award.version },
        {
          onSuccess: (r) => {
            openAward(r.data);
            void message.success(`Prize release recorded for ${award.name}.`);
          },
          onError: failed("Couldn't record the release. Try again."),
        },
      );
    },
    confirmRedraw: () => {
      if (!award) return;
      const why = reason.trim();
      if (!why) {
        setReasonError("Enter a reason, for example “Absent after final call”.");
        return;
      }
      setError(undefined);
      redraw.mutate(
        { id: award.id, version: award.version, reason: why },
        {
          onSuccess: (r) => {
            const next = r.data.winners[0];
            void message.success(next ? `${next.name} replaces ${award.name}.` : "Redrawn.");
            // Reveal the replacement the way a draw is revealed.
            present({ mode: "result", draw: r.data });
          },
          onError: failed("Couldn't redraw. Try again."),
        },
      );
    },
    linksError: draws.error ? spctErrorMessage(draws.error, "The rounds didn't load.") : undefined,
  };
};

/** One round's details from Draw history: its frozen rules, the redraw reason and its winners now. */
export const useRoundDialogHook = () => {
  const { token } = useToken();
  const roundId = useRaffleDeskStore((s) => s.roundId);
  const openRound = useRaffleDeskStore((s) => s.openRound);
  const openAward = useRaffleDeskStore((s) => s.openAward);
  const present = useRaffleDeskStore((s) => s.present);
  const draw = useDraw(roundId);
  const { refetch } = draw;

  useEffect(() => {
    if (roundId) void refetch();
  }, [roundId, refetch]);

  return {
    themeVars: themeTokenVars(token),
    open: !!roundId,
    draw: draw.data?.id === roundId ? draw.data : undefined,
    isLoading: draw.isPending || draw.isFetching,
    error: draw.error ? spctErrorMessage(draw.error, "This round didn't load.") : undefined,
    retry: () => void refetch(),
    close: () => openRound(undefined),
    openAward: (a: IAward) => openAward(a),
    presentCurrent: () => roundId && present({ mode: "replay", drawId: roundId }),
  };
};
