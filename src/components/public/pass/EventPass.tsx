import type { CSSProperties } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { IMyRegistrationResponse } from "../../../models/data/public/registration.response";
import * as styles from "../../../styles/public/pass.css";
import { hasClockTime } from "../../../utils/format.utils";
import { WovenCorner } from "../ornaments/Ornaments";

type IProps = {
  registration: IMyRegistrationResponse;
  /** The page colour behind the card, for the tear-line notches. */
  notchColor?: string;
};

/** "Sun, 16 May 2027 · 3:00 PM · SPCT Gymnasium" — no time while only the date is announced. */
const passWhen = (startsAt: string, venue: string) => {
  const date = new Date(startsAt);
  const day = date.toLocaleDateString("en-PH", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Manila" });
  if (!hasClockTime(startsAt)) return `${day.replace(",", "")} · ${venue}`;
  const time = date.toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });
  return `${day.replace(",", "")} · ${time.toUpperCase()} · ${venue}`;
};

/**
 * The event pass: the event on a maroon head, a tear line, then a real QR of
 * the reference number, the registrant, and where their payment stands. The
 * QR shows in full either way (as designed); the caption says when it works.
 */
const EventPass = ({ registration: r, notchColor }: IProps) => {
  const verified = r.paymentStatus === "verified";

  return (
    <article className={styles.pass} aria-label="Event pass" style={notchColor ? ({ "--notch": notchColor } as CSSProperties) : undefined}>
      <div className={styles.head}>
        <WovenCorner size={54} corner="top-left" />
        <WovenCorner size={54} corner="top-right" />
        <div className={styles.headOverline}>{r.event.title.toUpperCase()}</div>
        <div className={styles.script}>{r.event.theme}</div>
        <div className={styles.headWhen}>{passWhen(r.event.startsAt, r.event.venue)}</div>
      </div>
      <div className={styles.perforation} aria-hidden />
      <div className={styles.body}>
        <div className={styles.qrFrame}>
          <QRCodeSVG
            value={r.referenceNo}
            size={150}
            fgColor="#2A1A12"
            bgColor="#FFFFFF"
            level="M"
            aria-label={`QR code for registration ${r.referenceNo}`}
            role="img"
          />
        </div>
        <div className={verified ? `${styles.caption} ${styles.captionOk}` : styles.caption}>
          {r.checkedIn ? "Checked in. Welcome home!" : verified ? "Show this at the gate" : "Works once payment is verified"}
        </div>
        <h2 className={styles.name}>{r.fullName}</h2>
        <div className={styles.batch}>Batch {r.batch}</div>
        <div className={styles.ref}>{r.referenceNo}</div>
        <div className={styles.pills}>
          {r.paymentStatus === "verified" && <span className={styles.pill.verified}>✓ Payment verified</span>}
          {r.paymentStatus === "pending" && <span className={styles.pill.pending}>◷ Payment pending verification</span>}
          {r.paymentStatus === "rejected" && <span className={styles.pill.rejected}>✕ Payment rejected</span>}
          {r.paymentStatus === "unpaid" && <span className={styles.pill.unpaid}>— Unpaid</span>}
        </div>
      </div>
      <div className={styles.foot}>“{r.event.motto.toUpperCase()}”</div>
    </article>
  );
};

export default EventPass;
