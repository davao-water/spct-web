import { Skeleton } from "antd";
import { Link, Navigate } from "react-router";
import { QRCodeCanvas } from "qrcode.react";
import { LuDownload, LuFileText, LuInfo, LuMail, LuShare2 } from "react-icons/lu";
import Hero from "../../../components/public/common/Hero";
import EventPass from "../../../components/public/pass/EventPass";
import ShareSheet from "../../../components/public/pass/ShareSheet";
import { useRegisterConfirmedHook } from "../../../hook/public/register.confirmed.hook";
import { myRegistrationPath, myRegistrationRecordPath } from "../../../routes/common/main.route";
import { PUBLIC_COLORS as C } from "../../../store/common/theme.store";
import * as pub from "../../../styles/public/public.css";
import * as styles from "../../../styles/public/pass.css";
import { formatPeso } from "../../../utils/format.utils";

const NOTE: Record<string, { title: string; text: string }> = {
  pending: { title: "Payment check in progress", text: "We’re checking your payment and will email you once it’s verified." },
  unpaid: { title: "Pay to get your pass working", text: "Pay any time before registration closes, then send your proof from My Registration." },
  verified: { title: "Payment verified", text: "Your pass is ready. See you at the gate!" },
  rejected: { title: "Payment not accepted", text: "Check My Registration for what to fix." },
};

/** Step 7 · You're registered: the event pass, share, and what's next. */
const RegisterConfirmed = () => {
  const h = useRegisterConfirmedHook();
  if (!h.signedIn) return <Navigate to={myRegistrationPath} replace />;
  const r = h.registration;
  const note = r ? NOTE[r.paymentStatus] : undefined;
  const day = r ? new Date(r.event.startsAt).toLocaleDateString("en-PH", { day: "numeric", month: "long", timeZone: "Asia/Manila" }) : "";

  return (
    <>
      <Hero
        overline="YOU’RE REGISTERED"
        heading={
          <h1 className={styles.greeting} aria-label={r ? `See you on ${day}, ${r.firstName}.` : "See you soon."}>
            {r ? `See you on ${day}, ${r.firstName}.` : "See you soon."}
          </h1>
        }
        edgeBackground="#F3EBDF"
      />
      <div style={{ background: "linear-gradient(#F3EBDF, #FFFFFF 70%)", paddingBottom: 8 }}>
        <div className={pub.container}>
          {!r ? (
            <Skeleton active style={{ paddingTop: 40 }} />
          ) : (
            <div className={styles.columns} style={{ marginTop: 0, paddingTop: 32 }}>
              <EventPass registration={r} />

              <div className={pub.creamPanel} style={{ padding: 24, display: "flex", flexDirection: "column", gap: 18 }}>
                <div className={pub.onlyWide} style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "flex-start" }}>
                  <div className={pub.display} style={{ fontWeight: 800, fontSize: 16, letterSpacing: "0.24em", color: C.maroon }}>
                    YOUR EVENT PASS
                  </div>
                  <h2 className={pub.ribbon.section}>What’s next</h2>
                </div>

                {note && (
                  <div className={r.paymentStatus === "verified" ? styles.note.success : styles.note.info} role="status">
                    <LuInfo size={22} style={{ flex: "none" }} aria-hidden />
                    <span>
                      <strong className={styles.noteTitle}>{note.title}</strong>
                      {note.text}
                      {r.paymentStatus === "unpaid" && <> Total due: <strong>{formatPeso(r.amountDue)}</strong>.</>}
                    </span>
                  </div>
                )}

                <div className={styles.tiles}>
                  <button type="button" className={styles.tile} onClick={h.savePass}>
                    <span className={styles.tileIcon} aria-hidden><LuDownload size={18} /></span>
                    Save Event Pass
                  </button>
                  <button type="button" className={styles.tile} onClick={h.openShare}>
                    <span className={styles.tileIcon} aria-hidden><LuShare2 size={18} /></span>
                    Share Homecoming
                  </button>
                  <button type="button" className={styles.tile} onClick={h.emailPass} disabled={h.isEmailing}>
                    <span className={styles.tileIcon} aria-hidden><LuMail size={18} /></span>
                    Email Pass
                  </button>
                  <Link to={myRegistrationRecordPath} className={styles.tile}>
                    <span className={styles.tileIcon} aria-hidden><LuFileText size={18} /></span>
                    View Registration
                  </Link>
                </div>

                <p className={pub.onlyWide} style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}>
                  Bring this pass on <strong>{day}</strong>, on your phone or printed. It works once your payment is verified.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {r && (
        <>
          {/* Source for "Save Event Pass": a full-size QR image to download. */}
          <QRCodeCanvas ref={h.qrCanvasRef} value={r.referenceNo} size={600} marginSize={4} fgColor="#2A1A12" style={{ display: "none" }} />
          <ShareSheet open={h.shareOpen} registration={r} onClose={h.closeShare} onShare={h.share} onCopyLink={h.copyLink} />
        </>
      )}
    </>
  );
};

export default RegisterConfirmed;
