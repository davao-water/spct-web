import { useEffect, useRef, useState } from "react";

/** How long the fade-out runs; matches the screen's opacity transition. */
const FADE_MS = 350;

/** How long the emblem takes to fill with water. */
export const WATER_FILL_MS = 1800;

/** A moment at full before the page shows, so the full emblem registers. */
const FULL_HOLD_MS = 300;

/**
 * When the loading screen shows and fades. Once shown it stays up until the
 * emblem has filled with water (and for as long as `loading` is true), then
 * fades out before it is removed.
 */
export const useLoadingScreen = (
  loading: boolean,
  minimumMs = WATER_FILL_MS + FULL_HOLD_MS,
) => {
  const [visible, setVisible] = useState(true);
  const [hidden, setHidden] = useState(false);
  const shownAt = useRef(Date.now());

  useEffect(() => {
    if (loading) {
      shownAt.current = Date.now();
      setVisible(true);
      setHidden(false);
      return;
    }
    const wait = Math.max(0, minimumMs - (Date.now() - shownAt.current));
    const fade = setTimeout(() => setHidden(true), wait);
    const remove = setTimeout(() => setVisible(false), wait + FADE_MS);
    return () => {
      clearTimeout(fade);
      clearTimeout(remove);
    };
  }, [loading, minimumMs]);

  return { visible, hidden, fillMs: WATER_FILL_MS };
};
