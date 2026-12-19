import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { IDisplayFeed } from "../../models/data/spct/spct.eventday.response";
import { SpctEventDayServices } from "../../services/data/spct/spct.eventday.services";
import { eventDayKeys, isUnpaired, useDisplayFeed } from "../data/spct/spct.eventday.hook";
import { useEventHome } from "../data/spct/spct.hook";
import { useNow } from "../common/now.hook";
import type { ISlide } from "../../components/spct/display/LiveSlides";
import { isSpctError, spctErrorMessage } from "../../utils/spct.error.utils";
import {
  clockOffset, currentSlide, formatPairingCode, isCompletePairingCode, isFeedStale, phtClock,
} from "../../utils/spct.display.utils";

/**
 * Remembers that this browser was paired, so a later 401 can say the pairing ended rather
 * than greet the screen as new. Holds no secret: the grant itself is an HttpOnly cookie.
 */
const PAIRED_FLAG = "spct-display-paired";
const IDLE_MS = 3000;

const readFlag = () => {
  try {
    return localStorage.getItem(PAIRED_FLAG) === "1";
  } catch {
    return false;
  }
};
const writeFlag = (on: boolean) => {
  try {
    if (on) localStorage.setItem(PAIRED_FLAG, "1");
    else localStorage.removeItem(PAIRED_FLAG);
  } catch {
    // Private mode: the screen just won't say why it was unpaired.
  }
};

const PAIR_REFUSALS: Record<string, string> = {
  code_invalid: "That code didn't work. Ask the monitor operator for a new one.",
  network: "Couldn't reach the server. Check this computer's connection and try again.",
};

/** What the screen shows for a feed: the slide for the server's current time. */
const slideFor = (feed: IDisplayFeed, now: number): ISlide => {
  if (!feed.open) return { kind: "closed" };
  // Held, the feed carries nothing else ("in" narrows where the nested `hold` flag can't).
  if (!("scenes" in feed) || feed.hold) return { kind: "hold", slogan: feed.slogan };
  const { scene } = currentSlide(feed, feed.scenes, now);
  return {
    kind: "scene",
    scene,
    stats: feed.stats,
    program: feed.program,
    upNext: feed.upNext,
    notice: feed.notice,
    raffle: feed.raffle,
    sponsors: feed.sponsors,
  };
};

/**
 * The venue screen. Unpaired: a code entry. Paired: the feed every `refreshSeconds`, the slide
 * worked out locally on the server's clock, and a stale warning (never a blank screen) when
 * refreshes stop arriving.
 */
export const useVenueDisplayHook = () => {
  const client = useQueryClient();
  const feed = useDisplayFeed();
  const home = useEventHome();
  const localNow = useNow(1000);

  const [code, setCode] = useState("");
  const [pairError, setPairError] = useState<string>();
  const [ended, setEnded] = useState(false);

  const unpaired = isUnpaired(feed.error);
  // A 401 after this browser had paired: the grant was revoked or ran out.
  useEffect(() => {
    if (unpaired && readFlag()) {
      writeFlag(false);
      setEnded(true);
    }
  }, [unpaired]);

  const pair = useMutation({
    mutationFn: (value: string) => SpctEventDayServices.pairDisplay(value),
    onSuccess: () => {
      writeFlag(true);
      setEnded(false);
      setCode("");
      void client.resetQueries({ queryKey: eventDayKeys.display });
    },
    onError: (error) => {
      const known = isSpctError(error) && (PAIR_REFUSALS[error.code] ?? error.fields?.code);
      setPairError(known || spctErrorMessage(error, "Couldn't pair this screen. Try again."));
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!isCompletePairingCode(code)) {
      setPairError("Enter the eight-character code, for example ABCD-1234.");
      return;
    }
    setPairError(undefined);
    pair.mutate(code);
  };

  // ── Idle cursor and the screen's tools ──
  const [idle, setIdle] = useState(false);
  const idleTimer = useRef<number | undefined>(undefined);
  const wake = useCallback(() => {
    setIdle(false);
    window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => setIdle(true), IDLE_MS);
  }, []);
  useEffect(() => {
    wake();
    return () => window.clearTimeout(idleTimer.current);
  }, [wake]);

  const [isFullScreen, setIsFullScreen] = useState(() => typeof document !== "undefined" && !!document.fullscreenElement);
  const [fullScreenError, setFullScreenError] = useState(false);
  useEffect(() => {
    const onChange = () => setIsFullScreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggleFullScreen = () => {
    const fail = () => setFullScreenError(true);
    if (document.fullscreenElement) void document.exitFullscreen().catch(fail);
    else if (document.documentElement.requestFullscreen) void document.documentElement.requestFullscreen().catch(fail);
    else fail();
  };

  const data = unpaired ? undefined : feed.data;
  const now = localNow + clockOffset(data?.serverTime, feed.dataUpdatedAt);
  const refreshSeconds = data?.refreshSeconds ?? 10;
  const stale = !!data && isFeedStale(feed.dataUpdatedAt, refreshSeconds, localNow);
  const host = home.data?.host;

  return {
    phase: unpaired ? ("unpaired" as const) : data ? ("paired" as const) : feed.isError ? ("offline" as const) : ("connecting" as const),
    retry: () => void feed.refetch(),
    // Pairing
    code,
    setCode: (v: string) => {
      setCode(formatPairingCode(v));
      setPairError(undefined);
    },
    submit,
    isPairing: pair.isPending,
    pairError,
    ended,
    // Paired
    title: data?.title ?? home.data?.title ?? "SPCT Homecoming 2027",
    host: host ? { label: host.label, batch: host.batch } : undefined,
    venue: home.data?.venue,
    slide: data ? slideFor(data, now) : undefined,
    now,
    stale,
    staleSince: data ? phtClock(Date.parse(data.serverTime)) : "",
    // Tools
    idle,
    wake,
    isFullScreen,
    fullScreenError,
    toggleFullScreen,
  };
};
