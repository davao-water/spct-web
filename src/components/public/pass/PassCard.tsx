import { useEffect, useRef, useState } from "react";
import { Button } from "antd";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";
import { LuDownload } from "react-icons/lu";
import type { IPassView } from "../../../models/data/spct/spct.pass.model";
import * as pub from "../../../styles/public/public.css";
import * as styles from "../../../styles/public/passes.css";
import { downloadCanvasPng } from "../../../utils/registration.utils";

type IProps = {
  pass: IPassView;
  eventTitle: string;
  theme?: string;
  /** "May 16, 2027" */
  date: string;
  reference?: string;
  /** On paper: no buttons. */
  printed?: boolean;
};

/** One person's pass: their own QR, name, batch and the day. Each attendee gets one. */
const PassCard = ({ pass, eventTitle, theme, date, reference, printed }: IProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // The full-size QR is drawn only for a download, then dropped: a dozen 600 px canvases
  // would sit in memory for nothing.
  const [saving, setSaving] = useState(false);
  const fileName = `SPCT-pass-${pass.name.replace(/[^\p{L}\p{N}]+/gu, "-")}.png`;

  useEffect(() => {
    // The QR draws itself in its own effect, which runs before this one.
    if (!saving || !canvasRef.current) return;
    downloadCanvasPng(canvasRef.current, fileName);
    setSaving(false);
  }, [saving, fileName]);

  return (
    <article className={styles.card} aria-label={`Pass for ${pass.name}`}>
      <div className={styles.cardHead}>
        <div className={styles.cardOverline}>{eventTitle.toUpperCase()}</div>
        {theme && <div className={styles.cardTheme}>{theme}</div>}
      </div>
      <div className={styles.cardTear} aria-hidden />
      <div className={styles.cardBody}>
        <div className={styles.qrFrame}>
          {pass.token ? (
            <QRCodeSVG
              value={pass.token}
              size={168}
              level="M"
              fgColor="#2A1A12"
              bgColor="#FFFFFF"
              role="img"
              aria-label={`QR pass for ${pass.name}`}
            />
          ) : (
            <span role={pass.error ? "alert" : "status"} style={{ lineHeight: 1.4 }}>
              {pass.error ?? (pass.loading ? "Loading pass…" : "Pass not available")}
            </span>
          )}
        </div>
        <h3 className={styles.cardName}>{pass.name}</h3>
        <div className={styles.cardMeta}>
          Batch {pass.batch} · {date}
        </div>
        {reference && <div className={styles.cardRef}>{reference}</div>}
        {!printed && pass.token && (
          <>
            {saving && (
              <QRCodeCanvas ref={canvasRef} value={pass.token} size={600} marginSize={4} fgColor="#2A1A12" className={styles.hidden} />
            )}
            <Button
              className={pub.outlineButton}
              icon={<LuDownload aria-hidden />}
              onClick={() => setSaving(true)}
              aria-label={`Download QR for ${pass.name}`}
              style={{ marginTop: 8 }}
            >
              Download QR
            </Button>
          </>
        )}
      </div>
    </article>
  );
};

export default PassCard;
