import { useState } from "react";
import { useNavigate } from "react-router";
import { useToken } from "../../App";
import type { IDrawRequest } from "../../models/data/spct/spct.eventday.request";
import type { IAward } from "../../models/data/spct/spct.eventday.response";
import { raffleHistoryPath, rafflePrizesPath } from "../../routes/common/main.route";
import { SpctEventDayServices } from "../../services/data/spct/spct.eventday.services";
import { useRaffleDeskStore } from "../../store/data/spct/raffle.desk.store";
import { useStaffMutation } from "../data/spct/spct.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useAllPrizes, useAppliedSummary } from "./raffle.top.hook";
import { useStageOverline } from "./raffle.presentation.hook";
import { useStaffAccess } from "./staff.access.hook";
import { formatCount } from "../../utils/format.utils";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import {
  DRAW_UNKNOWN, MAX_WINNERS, deskErrorMessage, drawProblem, outcomeUnknown, ruleText, winnersLabel,
} from "../../utils/spct.raffle.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

/**
 * Raffle · Draw: the poster, the set-up card, the confirmation and the latest result. The
 * server picks the winners; a draw whose answer was lost is sent again with the same
 * Idempotency-Key, so it returns the stored winners instead of drawing twice.
 */
export const useRaffleDrawHook = () => {
  const { token } = useToken();
  const navigate = useNavigate();
  const { can } = useStaffAccess();
  const summary = useAppliedSummary();
  const prizes = useAllPrizes();
  const filter = useRaffleDeskStore((s) => s.filter);
  const chosenId = useRaffleDeskStore((s) => s.prizeId);
  const choosePrize = useRaffleDeskStore((s) => s.choosePrize);
  const chosenCount = useRaffleDeskStore((s) => s.count);
  const setCount = useRaffleDeskStore((s) => s.setCount);
  const editPrize = useRaffleDeskStore((s) => s.editPrize);
  const openAward = useRaffleDeskStore((s) => s.openAward);
  const present = useRaffleDeskStore((s) => s.present);
  const overline = useStageOverline();
  const [confirming, setConfirming] = useState(false);
  const [staging, setStaging] = useState(false);
  const [error, setError] = useState<string>();
  const send = useWriteKey();

  const list = prizes.data?.items ?? [];
  const prize = list.find((p) => p.id === chosenId) ?? list.find((p) => p.status === "available") ?? list[0];
  const s = summary.data;
  const eligible = s?.eligible ?? 0;
  const limit = prize ? Math.min(s?.maxWinners ?? MAX_WINNERS, prize.remaining, eligible) : 0;
  const count = Math.max(1, Math.min(chosenCount, limit || 1));
  const problem = s && prize !== undefined ? drawProblem({ open: s.drawOpen, prize, count, eligible }) : s && !list.length && !prizes.isPending ? "Add a prize first." : "";
  const rule = s ? ruleText(s.rules) : "";

  const run = useStaffMutation((body: IDrawRequest) => send(body, (key) => SpctEventDayServices.runDraw(body, key)));

  const start = () => {
    if (!prize || problem) return;
    setError(undefined);
    run.mutate(
      { prizeId: prize.id, count, ...filter },
      {
        onSuccess: (r) => {
          setConfirming(false);
          setStaging(false);
          present({ mode: "result", draw: r.data });
        },
        onError: (e) => setError(outcomeUnknown(e) ? DRAW_UNKNOWN : deskErrorMessage(e, "Couldn't draw. Try again.", "prize")),
      },
    );
  };

  const confirmText = prize ? `Draw ${winnersLabel(count)} from ${formatCount(eligible)} eligible Petreans.` : "";

  return {
    themeVars: themeTokenVars(token),
    overline,
    isLoading: summary.isPending || prizes.isPending,
    loadError: prizes.error ? spctErrorMessage(prizes.error, "The prizes didn't load.") : undefined,
    retry: () => void prizes.refetch(),
    drawOpen: s?.drawOpen !== false,
    canDraw: can("raffle"),
    prize,
    prizeOptions: list.map((p) => ({
      value: p.id,
      label: `${p.name}${p.status === "paused" ? " · Paused" : p.status === "exhausted" ? " · All awarded" : ""}`,
      disabled: p.status === "paused",
    })),
    choosePrize,
    count,
    countOptions: Array.from({ length: Math.max(1, limit) }, (_, i) => ({ value: i + 1, label: String(i + 1) })),
    setCount,
    problem,
    note: s?.rules.repeatWinners
      ? "Repeat winners are allowed in event settings. Merchandise purchases have no effect."
      : "Each Petrean can win once. Merchandise purchases have no effect.",
    drawLabel: `Draw ${winnersLabel(count)}`,
    editPrize: () => prize && editPrize(prize),
    reviewPrizes: () => navigate(rafflePrizesPath),
    eligible,
    rule,

    confirming,
    openConfirm: () => {
      setError(undefined);
      setConfirming(true);
    },
    closeConfirm: () => setConfirming(false),
    confirmText,
    error,
    isDrawing: run.isPending,
    start,

    staging,
    openStage: () => {
      setError(undefined);
      setStaging(true);
    },
    closeStage: () => setStaging(false),
    stagePreview: {
      line: `${formatCount(eligible)} eligible Petreans · ${rule}`,
      confirm: `${confirmText} ${rule}`,
      startLabel: `Start draw · ${winnersLabel(count)}`,
      problem: problem || undefined,
      starting: run.isPending,
      error,
      onStart: start,
    },

    latest: s?.latest ?? null,
    openAward: (a: IAward) => openAward(a),
    presentLatest: () => s?.latest && present({ mode: "replay", drawId: s.latest.id }),
    goHistory: () => navigate(raffleHistoryPath),
  };
};
