import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import * as styles from "../../../styles/public/passes.css";

/**
 * What "Print all / Save as PDF" puts on paper. It sits straight under <body>, outside the
 * scrolling layout, so every pass prints rather than the one screenful the scroller shows.
 */
const PrintSheet = ({ title, children }: { title: string; children: ReactNode }) =>
  createPortal(
    <div className={styles.printSheet} aria-hidden>
      <h1 style={{ fontSize: 18, margin: "0 0 12px" }}>{title}</h1>
      <div className={styles.printGrid}>{children}</div>
    </div>,
    document.body,
  );

export default PrintSheet;
