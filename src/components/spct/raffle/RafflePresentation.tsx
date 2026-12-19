import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "antd";
import * as rf from "../../../styles/spct/raffle.css";

export interface IStageWinner {
  id: string;
  name: string;
  batch: number;
}

export interface IStagePreview {
  /** "12 eligible Petreans · Checked in · One win · …" */
  line: string;
  /** Empty when the draw can't run; otherwise the confirmation sentence. */
  confirm: string;
  startLabel: string;
  problem?: string;
  starting: boolean;
  error?: string;
  onStart: () => void;
}

type IProps = {
  open: boolean;
  /** A new id restarts the reveal. */
  revealKey?: string;
  overline: string;
  /** Prize category in a preview; "Congratulations, Petreans!" with a result. */
  kicker: string;
  title: string;
  sponsor: string | null;
  /** Undefined in a preview (nothing drawn yet). */
  winners?: IStageWinner[];
  /** Every winner of this round was redrawn. */
  superseded?: boolean;
  /** Count down 3-2-1 before the reveal, with confetti (skipped under reduced motion). */
  animate?: boolean;
  loading?: boolean;
  error?: string;
  preview?: IStagePreview;
  onExit: () => void;
};

const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const CONFETTI = ["#FFC962", "#EE7655", "#60D5BA", "#FFF0DD"];

/**
 * The full-screen raffle presentation, for the stage screen or a projector. A modal dialog over
 * the whole app: the page behind it is inert, Escape (or Exit) leaves, and Full screen asks the
 * browser for real full screen. Winners are only ever shown from a stored draw.
 */
const RafflePresentation = ({
  open, revealKey, overline, kicker, title, sponsor, winners, superseded, animate, loading, error, preview, onExit,
}: IProps) => {
  const ref = useRef<HTMLElement>(null);
  const [tick, setTick] = useState(0);
  const [hint, setHint] = useState("");
  const [confirming, setConfirming] = useState(false);
  const exitRef = useRef(onExit);
  exitRef.current = onExit;

  // The page behind is inert while presenting; focus returns where it was.
  useEffect(() => {
    if (!open) return;
    const root = document.getElementById("root");
    const before = document.activeElement as HTMLElement | null;
    if (root) root.inert = true;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        exitRef.current();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (root) root.inert = false;
      document.body.style.overflow = "";
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      before?.focus?.();
    };
  }, [open]);

  useEffect(() => {
    if (open) ref.current?.querySelector<HTMLButtonElement>("button")?.focus();
  }, [open, revealKey]);

  // 3-2-1, then the winners. Reduced motion shows them at once.
  useEffect(() => {
    if (!open || !animate || reducedMotion()) {
      setTick(0);
      return;
    }
    setTick(3);
    let n = 3;
    const timer = window.setInterval(() => {
      n -= 1;
      setTick(n);
      if (n <= 0) window.clearInterval(timer);
    }, 850);
    return () => window.clearInterval(timer);
  }, [open, animate, revealKey]);

  useEffect(() => {
    setConfirming(false);
    setHint("");
  }, [open, revealKey]);

  if (!open) return null;

  const fullScreen = () => {
    const fallback = () => setHint("Use F11 or your browser's full-screen option.");
    if (document.fullscreenElement) void document.exitFullscreen().catch(fallback);
    else if (ref.current?.requestFullscreen) void ref.current.requestFullscreen().catch(fallback);
    else fallback();
  };

  const revealing = tick > 0;
  const showConfetti = !!animate && !revealing && !!winners?.length && !reducedMotion();

  return createPortal(
    <section ref={ref} className={rf.stage} role="dialog" aria-modal="true" aria-label="Raffle presentation">
      <div className={rf.stageOverline}>{overline}</div>

      <div className={rf.stageCore}>
        <div className={rf.stageOverline}>{kicker}</div>
        <h1 className={rf.stageTitle}>{title}</h1>
        {sponsor && (
          <p className={rf.stageText}>
            Sponsored by <b>{sponsor}</b>
          </p>
        )}

        <div aria-live="polite" style={{ width: "100%" }}>
          {loading ? (
            <p className={rf.stageText}>Loading the stored result…</p>
          ) : error ? (
            <p className={rf.stageError}>{error}</p>
          ) : preview ? (
            <>
              <div className={rf.countdown} aria-hidden>
                ✦
              </div>
              <p className={rf.stageText}>{preview.line}</p>
            </>
          ) : revealing ? (
            <div className={rf.countdown} key={tick}>
              {tick}
            </div>
          ) : winners?.length ? (
            <div className={rf.winGrid}>
              {winners.map((w) => (
                <div key={w.id} className={rf.winCard}>
                  <b className={rf.winName}>{w.name}</b>
                  <span className={rf.winBatch}>Batch {w.batch}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className={rf.stageText}>{superseded ? "This round was superseded." : "No winners in this round."}</p>
          )}
        </div>
      </div>

      <div className={rf.stageTools}>
        {preview && !preview.problem && !confirming && (
          <Button size="large" className={rf.stageButtonPrimary} onClick={() => setConfirming(true)}>
            {preview.startLabel}
          </Button>
        )}
        {preview && confirming && (
          <div className={rf.stageConfirm} role="group" aria-label="Confirm draw">
            <span>{preview.confirm}</span>
            {preview.error && (
              <p className={rf.stageError} role="alert">
                {preview.error}
              </p>
            )}
            <span className={rf.stageTools}>
              <Button className={rf.stageButton} onClick={() => setConfirming(false)} disabled={preview.starting}>
                Cancel
              </Button>
              <Button className={rf.stageButtonPrimary} loading={preview.starting} onClick={preview.onStart}>
                Confirm &amp; reveal
              </Button>
            </span>
          </div>
        )}
        {preview?.problem && <p className={rf.stageText}>{preview.problem}</p>}
        <Button size="large" className={rf.stageButton} onClick={fullScreen}>
          Full screen
        </Button>
        <Button size="large" className={rf.stageButton} onClick={onExit}>
          Exit presentation
        </Button>
      </div>
      <small className={rf.stageHint} role="status">
        {hint}
      </small>

      {showConfetti &&
        Array.from({ length: 56 }, (_, i) => (
          <i
            key={`${revealKey}-${i}`}
            aria-hidden
            className={rf.confetti}
            style={{ left: `${(i * 47) % 100}%`, animationDelay: `${(i % 11) * 0.07}s`, background: CONFETTI[i % 4] }}
          />
        ))}
    </section>,
    document.body,
  );
};

export default RafflePresentation;
