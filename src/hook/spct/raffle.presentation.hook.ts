import { useEffect } from "react";
import type { IDraw } from "../../models/data/spct/spct.eventday.response";
import { useRaffleDeskStore } from "../../store/data/spct/raffle.desk.store";
import { useEventHome } from "../data/spct/spct.hook";
import { useDraw } from "../data/spct/spct.eventday.hook";
import { spctErrorMessage } from "../../utils/spct.error.utils";

/** The stage's top line: "SPCT / <the event's own title>", in capitals. */
export const useStageOverline = () => {
  const event = useEventHome();
  const title = event.data?.title ?? "Grand Alumni Homecoming";
  return (/^SPCT\b/i.test(title) ? title : `SPCT  /  ${title}`).toUpperCase();
};

/** Winners still standing: a redrawn result is never presented. */
export const currentWinners = (draw: IDraw) =>
  draw.winners.filter((w) => w.status !== "redrawn").map((w) => ({ id: w.id, name: w.name, batch: w.batch }));

/**
 * The presentation opened from any tab: a result just drawn (revealed with the countdown) or a
 * stored round replayed. Replay only reads the stored draw; it never draws.
 */
export const usePresentationHostHook = () => {
  const presentation = useRaffleDeskStore((s) => s.presentation);
  const present = useRaffleDeskStore((s) => s.present);
  const overline = useStageOverline();
  const replayId = presentation?.mode === "replay" ? presentation.drawId : undefined;
  const stored = useDraw(replayId);
  const { refetch } = stored;

  // Present the round as it stands now, even if another desk redrew a winner since it was cached.
  useEffect(() => {
    if (replayId) void refetch();
  }, [replayId, refetch]);

  const draw = presentation?.mode === "result" ? presentation.draw : stored.data?.id === replayId ? stored.data : undefined;
  const winners = draw ? currentWinners(draw) : undefined;

  return {
    open: !!presentation,
    revealKey: draw?.id,
    overline,
    kicker: draw ? "Congratulations, Petreans!" : "Raffle",
    title: draw?.prize.name ?? "",
    sponsor: draw?.prize.sponsor ?? null,
    winners,
    superseded: !!draw && draw.winners.length > 0 && winners?.length === 0,
    animate: presentation?.mode === "result",
    loading: !!replayId && !draw && !stored.error,
    error: stored.error && replayId ? spctErrorMessage(stored.error, "The stored result didn't load.") : undefined,
    exit: () => present(undefined),
  };
};
