import { useEffect, useMemo, useState } from "react";
import { manilaDay } from "../../../utils/spct.merch.utils";
import { eventDay, toFaqTopics, toProgram, toSponsorTiers } from "../../../utils/spct.content.utils";
import { useEventHome } from "../spct/spct.hook";
import { usePublicContent } from "../spct/spct.content.public.hook";

// Kept for the v1 CMS hook, which still marks them stale after an edit.
export const programQueryKey = ["public", "program"];
export const sponsorsQueryKey = ["public", "sponsors"];
export const faqsQueryKey = ["public", "faqs"];

/** How often an open Program page checks again on event day. */
const LIVE_MS = 60_000;

/** The time now, moved on every `everyMs` while `enabled`. */
const useClock = (enabled: boolean, everyMs: number) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    const timer = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(timer);
  }, [enabled, everyMs]);
  return now;
};

/**
 * The timeline. Each item's status follows the clock, so on event day an open page works it out
 * again every minute and fetches the content again (staff may move or add an item on the night).
 */
export const useProgram = () => {
  const event = useEventHome();
  const isToday = !!event.data && eventDay(event.data) === manilaDay();
  const content = usePublicContent(isToday ? LIVE_MS : false);
  const now = useClock(isToday, LIVE_MS);
  const data = useMemo(
    () => (content.data && event.data ? toProgram(content.data, event.data, now) : undefined),
    [content.data, event.data, now],
  );
  return { data, isLoading: content.isLoading || event.isLoading, error: content.error ?? event.error };
};

/** Sponsors by tier, top tier first. */
export const useSponsors = () => {
  const { data: content, isLoading, error } = usePublicContent();
  const data = useMemo(() => (content ? toSponsorTiers(content) : undefined), [content]);
  return { data, isLoading, error };
};

/** Questions by topic. */
export const useFaqs = () => {
  const { data: content, isLoading, error } = usePublicContent();
  const data = useMemo(() => (content ? toFaqTopics(content) : undefined), [content]);
  return { data, isLoading, error };
};
