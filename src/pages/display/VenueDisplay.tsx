import { useEffect } from "react";
import seal from "../../assets/logo/spct-seal.png";
import LiveSlides from "../../components/spct/display/LiveSlides";
import { useVenueDisplayHook } from "../../hook/display/venue.display.hook";
import * as v from "../../styles/display/venue.css";

/**
 * The venue screen (/spct/alumni/display): no sign-in. A code from the Live event monitor pairs
 * it; from then on it shows only the public-safe projection the server sends, and never links
 * to the staff app.
 */
const VenueDisplay = () => {
  const h = useVenueDisplayHook();

  useEffect(() => {
    const before = document.title;
    document.title = "Venue display · SPCT Homecoming";
    return () => {
      document.title = before;
    };
  }, []);

  const paired = h.phase === "paired" && h.slide;

  return (
    <main
      className={paired && h.idle ? `${v.page} ${v.idle}` : v.page}
      onPointerMove={h.wake}
      onPointerDown={h.wake}
      onKeyDown={h.wake}
    >
      {paired && (
        <LiveSlides
          slide={h.slide!}
          title={h.title}
          host={h.host}
          venue={h.venue}
          now={h.now}
          fill
          // Keeps the last slides up; only says how old they are.
          warning={h.stale ? { title: "Connection lost", detail: `Showing data from ${h.staleSince} PHT` } : undefined}
        />
      )}

      {h.phase === "unpaired" && (
        <section className={v.center} aria-labelledby="pair-title">
          <img className={v.seal} src={seal} alt="" />
          <p className={v.kicker}>Venue display</p>
          <h1 id="pair-title" className={v.heading}>
            Connect this screen
          </h1>
          {h.ended ? (
            <p className={v.message} role="status">
              <span className={v.diamond} aria-hidden />
              This screen was disconnected or its pairing ended. Ask the monitor operator for a new code.
            </p>
          ) : (
            <p className={v.lead}>Enter the pairing code shown on the Live event monitor.</p>
          )}
          <form className={v.form} onSubmit={h.submit} noValidate>
            <input
              className={v.codeInput}
              value={h.code}
              onChange={(e) => h.setCode(e.target.value)}
              placeholder="ABCD-1234"
              aria-label="Pairing code"
              aria-invalid={!!h.pairError}
              aria-describedby={h.pairError ? "pair-error" : undefined}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={9}
              autoFocus
            />
            {h.pairError && (
              <p id="pair-error" className={v.message} role="alert">
                <span className={v.diamond} aria-hidden />
                {h.pairError}
              </p>
            )}
            <button type="submit" className={v.primary} disabled={h.isPairing}>
              {h.isPairing ? "Connecting…" : "Connect screen"}
            </button>
          </form>
        </section>
      )}

      {h.phase === "connecting" && (
        <section className={v.center} aria-live="polite">
          <img className={v.seal} src={seal} alt="" />
          <p className={v.lead}>Connecting…</p>
        </section>
      )}

      {h.phase === "offline" && (
        <section className={v.center}>
          <img className={v.seal} src={seal} alt="" />
          <p className={v.message} role="status">
            <span className={v.diamond} aria-hidden />
            Can't reach the server. Trying again every few seconds.
          </p>
          <button type="button" className={v.primary} onClick={h.retry}>
            Try now
          </button>
        </section>
      )}

      <div className={paired && h.idle ? `${v.tools} ${v.toolsHidden}` : v.tools}>
        {h.fullScreenError && <span className={v.toolNote}>Use the browser's full screen (F11)</span>}
        <button type="button" className={v.toolButton} onClick={h.toggleFullScreen}>
          {h.isFullScreen ? "Exit full screen" : "Full screen"}
        </button>
      </div>
    </main>
  );
};

export default VenueDisplay;
