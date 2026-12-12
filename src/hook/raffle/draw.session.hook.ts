import { useState } from "react";
import { message } from "antd";
import type { IRaffleRules } from "../../models/data/raffle/raffle.response";
import { formatClock, formatCount, formatShortDate, hasClockTime } from "../../utils/format.utils";
import {
  useConfirmDraw,
  useRaffleDraw,
  useRaffleSession,
  useRedraw,
  useSaveRaffleRules,
  useUndoDraw,
} from "../data/raffle/raffle.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import { showCmsError, useCmsThemeVars } from "../cms/cms.common.hook";

const DEFAULT_REDRAW_REASON = "Winner not present";

/**
 * Raffle Control · Draw session: the pool and progress, the prize being
 * drawn, the winner on display (confirm or redraw), the history with undo,
 * and the eligibility rules. The pick itself happens on the server.
 */
export const useDrawSessionHook = () => {
  const { eventId } = useCurrentEventHook();
  const session = useRaffleSession(eventId);
  const draw = useRaffleDraw();
  const confirm = useConfirmDraw();
  const redraw = useRedraw();
  const undo = useUndoDraw();
  const saveRules = useSaveRaffleRules();
  const themeVars = useCmsThemeVars();
  const [chosenPrizeId, setChosenPrizeId] = useState<string | null>(null);
  const [redrawing, setRedrawing] = useState<string | null>(null);
  const [redrawReason, setRedrawReason] = useState(DEFAULT_REDRAW_REASON);

  const data = session.data;
  const prizes = data?.prizes ?? [];
  const draws = data?.draws ?? [];
  const onDisplay = draws.find((d) => d.status === "awaiting");
  // Until staff pick one, the next prize in the draw order with units left.
  const prize =
    prizes.find((p) => p.id === (onDisplay?.prizeId ?? chosenPrizeId)) ??
    prizes.find((p) => p.drawn < p.quantity) ??
    prizes[0];
  const units = prizes.reduce((n, p) => n + p.quantity, 0);
  const drawn = prizes.reduce((n, p) => n + p.drawn, 0);
  const redrawn = draws.filter((d) => d.status === "redrawn");

  const runDraw = () => {
    if (!eventId || !prize) return;
    draw.mutate({ eventId, prizeId: prize.id }, { onError: showCmsError });
  };

  const openRedraw = (drawId: string) => {
    setRedrawing(drawId);
    setRedrawReason(DEFAULT_REDRAW_REASON);
  };

  const submitRedraw = () => {
    if (!redrawing || !redrawReason.trim()) return;
    redraw.mutate(
      { drawId: redrawing, reason: redrawReason.trim() },
      { onSuccess: () => setRedrawing(null), onError: showCmsError },
    );
  };

  const setRule = (key: keyof IRaffleRules, on: boolean) => {
    if (!eventId || !data) return;
    saveRules.mutate({ eventId, ...data.rules, [key]: on }, { onError: showCmsError });
  };

  const startsAt = data?.startsAt;

  return {
    subtitle: startsAt
      ? `Draw session · starts ${hasClockTime(startsAt) ? `${formatClock(startsAt)} on ` : ""}${formatShortDate(startsAt)}`
      : "Draw session",
    data,
    isLoading: session.isLoading,
    error: session.error,
    refetch: session.refetch,
    themeVars,
    prizes,
    draws,
    prize,
    choosePrize: setChosenPrizeId,
    onDisplay,
    canDraw: prize != null && !onDisplay && prize.drawn < prize.quantity && (data?.pool ?? 0) > 0,
    drawHint: !prize
      ? "Add prizes to start drawing."
      : onDisplay
        ? "Confirm or redraw the winner on display first."
        : prize.drawn >= prize.quantity
          ? `Every ${prize.name} has been drawn. Pick another prize.`
          : !data?.pool
            ? "No one is left in the pool."
            : `${formatCount(prize.quantity - prize.drawn)} of ${formatCount(prize.quantity)} left`,
    runDraw,
    isDrawing: draw.isPending,
    confirm: (drawId: string) =>
      confirm.mutate(drawId, { onSuccess: () => message.success("Winner confirmed."), onError: showCmsError }),
    isConfirming: confirm.isPending,
    redrawing,
    openRedraw,
    closeRedraw: () => setRedrawing(null),
    redrawReason,
    setRedrawReason,
    submitRedraw,
    isRedrawing: redraw.isPending,
    undo: (drawId: string) =>
      undo.mutate(drawId, { onSuccess: () => message.success("Draw undone."), onError: showCmsError }),
    stats: {
      pool: data?.pool ?? 0,
      drawn,
      units,
      confirmed: draws.filter((d) => d.status === "confirmed").length,
      redrawn: redrawn.length,
      lastRedrawReason: redrawn[0]?.redrawReason,
    },
    setRule,
    isSavingRules: saveRules.isPending,
  };
};
