import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "antd";
import * as m from "../../../styles/spct/monitor.css";

type IProps = {
  onClose: () => void;
  /** The slides, filling the overlay. */
  children: ReactNode;
  /** The operator's controls (Previous, rotation, Next). */
  tools: ReactNode;
  onKey?: (key: "prev" | "next" | "cycle") => void;
  /** A refused control (someone else changed the display first). */
  alert?: string;
};

/**
 * The audience view full screen in this browser — a preview for the operator, labelled as
 * such. Venue screens are paired separately and never share this staff session.
 */
const AudienceOverlay = ({ onClose, children, tools, onKey, alert }: IProps) => {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => before?.focus?.();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if ((e.target as HTMLElement | null)?.tagName === "BUTTON") return;
      const key = ({ ArrowLeft: "prev", ArrowRight: "next", " ": "cycle" } as const)[e.key as "ArrowLeft"];
      if (key && onKey) {
        e.preventDefault();
        onKey(key);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose, onKey]);

  return createPortal(
    <div className={m.overlay} role="dialog" aria-modal="true" aria-label="Audience preview">
      {children}
      <span className={m.overlayLabel} role="status">
        Preview · This browser{alert ? ` — ${alert}` : ""}
      </span>
      <div className={m.overlayTools}>
        {tools}
        <Button ref={closeRef} onClick={onClose}>
          Close preview
        </Button>
      </div>
    </div>,
    document.body,
  );
};

export default AudienceOverlay;
