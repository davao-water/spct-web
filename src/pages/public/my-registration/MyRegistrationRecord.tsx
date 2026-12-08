import { Alert, Button, Modal, Skeleton } from "antd";
import { Navigate } from "react-router";
import { QRCodeCanvas } from "qrcode.react";
import { LuArrowRight, LuCircleCheck, LuCircleX, LuDownload, LuInfo, LuMail, LuShare2 } from "react-icons/lu";
import Hero from "../../../components/public/common/Hero";
import EventPass from "../../../components/public/pass/EventPass";
import ShareSheet from "../../../components/public/pass/ShareSheet";
import { useMyRegistrationRecordHook } from "../../../hook/public/my.registration.hook";
import useWindowSize from "../../../hook/common/window.size.hook";
import { myRegistrationPath } from "../../../routes/common/main.route";
import { PUBLIC_COLORS as C } from "../../../store/common/theme.store";
import * as pub from "../../../styles/public/public.css";
import * as styles from "../../../styles/public/pass.css";
import { formatPeso, hasClockTime } from "../../../utils/format.utils";

const whenLine = (iso: string) => {
  const day = new Date(iso)
    .toLocaleDateString("en-PH", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Manila" })
    .replace(",", "");
  // No time while only the date is announced.
  if (!hasClockTime(iso)) return day;
  return `${day} · ${new Date(iso).toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" }).toUpperCase()}`;
};

/** My Registration · the registrant's record, pass and payment. */
const MyRegistrationRecord = () => {
  const h = useMyRegistrationRecordHook();
  const isPhone = useWindowSize() === "sm";
  if (!h.signedIn) return <Navigate to={myRegistrationPath} replace />;
  const r = h.registration;

  const rows = r
    ? [
        {
          label: "PAYMENT",
          value: `${formatPeso(r.amountPaid)} of ${formatPeso(r.amountDue)}${r.method ? ` · ${r.method}` : ""}`,
        },
        { label: "GUESTS", value: r.guests.length ? r.guests.join(", ") : "No guests" },
        {
          label: "EVENT",
          value: whenLine(r.event.startsAt),
          sub: r.event.venueArea,
          action: (
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.event.venue}, Toril, Davao City`)}`} target="_blank" rel="noreferrer">
              Map
            </a>
          ),
        },
        { label: "MY DETAILS", value: `${r.phone} · ${r.city}`, sub: r.email },
      ]
    : [];

  return (
    <>
      <Hero
        overline="MY REGISTRATION"
        heading={
          <h1 className={styles.greeting} aria-label={r ? `Hi, ${r.firstName}` : "Hi"}>
            {r ? `Hi, ${r.firstName}` : "Hi"}
          </h1>
        }
      >
        <Button
          ghost
          onClick={h.signOut}
          style={{ height: 40, fontWeight: 800, boxShadow: "inset 0 0 0 1.5px rgba(255,255,255,.8)", border: 0 }}
        >
          Sign out
        </Button>
      </Hero>

      <div className={pub.container}>
        {h.loadError && (
          <Alert style={{ marginTop: 32 }} type="error" showIcon message={h.loadError} action={<Button onClick={() => h.refetch()}>Try again</Button>} />
        )}
        {!r ? (
          !h.loadError && <Skeleton active style={{ marginTop: 40 }} />
        ) : (
          <>
            <div style={{ marginTop: 32 }}>
              {r.paymentStatus === "rejected" && (
                <div className={styles.note.error} role="alert">
                  <LuCircleX size={22} style={{ flex: "none" }} aria-hidden />
                  <span style={{ flex: 1 }}>
                    <strong className={styles.noteTitle}>Payment not accepted</strong>
                    {r.staffNote
                      ? `“${r.staffNote}. You paid ${formatPeso(r.amountPaid)}; the total is ${formatPeso(r.amountDue)}.”`
                      : `You paid ${formatPeso(r.amountPaid)}; the total is ${formatPeso(r.amountDue)}.`}
                  </span>
                  <Button className={pub.goldButton} icon={<LuArrowRight />} iconPosition="end" onClick={h.pay}>
                    Pay again
                  </Button>
                </div>
              )}
              {r.paymentStatus === "unpaid" && (
                <div className={styles.note.info}>
                  <LuInfo size={22} style={{ flex: "none" }} aria-hidden />
                  <span style={{ flex: 1 }}>
                    <strong className={styles.noteTitle}>You haven’t paid yet</strong>
                    Pay {formatPeso(r.amountDue)} and send your proof so your pass works at the gate.
                  </span>
                  <Button className={pub.goldButton} icon={<LuArrowRight />} iconPosition="end" onClick={h.pay}>
                    Pay now
                  </Button>
                </div>
              )}
              {r.paymentStatus === "pending" && (
                <div className={styles.note.info} role="status">
                  <LuInfo size={22} style={{ flex: "none" }} aria-hidden />
                  <span>
                    <strong className={styles.noteTitle}>Payment check in progress</strong>
                    We’re checking your payment and will email you once it’s verified.
                  </span>
                </div>
              )}
              {r.paymentStatus === "verified" && (
                <div className={styles.note.success} role="status">
                  <LuCircleCheck size={22} style={{ flex: "none" }} aria-hidden />
                  <span>
                    <strong className={styles.noteTitle}>{r.checkedIn ? "You’re checked in" : "Payment verified"}</strong>
                    {r.checkedIn ? "Welcome home!" : "Your pass is ready. Show it at the gate."}
                  </span>
                </div>
              )}
            </div>

            <div className={styles.columns} style={{ marginTop: 24 }}>
              <div className={styles.stack}>
                <EventPass registration={r} notchColor="#FFFFFF" />
                <div className={styles.tiles} style={{ ["--cols" as string]: 3 }}>
                  <button type="button" className={styles.tile} onClick={h.savePass}>
                    <span className={styles.tileIcon} aria-hidden><LuDownload size={18} /></span>
                    Download
                  </button>
                  <button type="button" className={styles.tile} onClick={h.emailPass} disabled={h.isEmailing}>
                    <span className={styles.tileIcon} aria-hidden><LuMail size={18} /></span>
                    Resend QR
                  </button>
                  <button type="button" className={styles.tile} onClick={h.openShare}>
                    <span className={styles.tileIcon} aria-hidden><LuShare2 size={18} /></span>
                    Share
                  </button>
                </div>
              </div>

              <section className={pub.panel} style={{ padding: "26px 30px 24px" }} aria-label="Your details">
                <div style={{ display: "flex", flexDirection: "column", alignItems: isPhone ? "center" : "flex-start", gap: 8, marginBottom: 8 }}>
                  <div className={pub.display} style={{ fontWeight: 800, fontSize: 14, letterSpacing: "0.22em", color: C.maroon }}>
                    HOMECOMING 2027
                  </div>
                  <h2 className={pub.ribbon.section}>Your details</h2>
                </div>
                <dl style={{ margin: 0 }}>
                  {rows.map((row) => (
                    <div key={row.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "14px 0", borderBottom: `1px solid ${C.lineSoft}` }}>
                      <div style={{ minWidth: 0 }}>
                        <dt style={{ fontSize: 13, fontWeight: 900, letterSpacing: "0.14em", color: C.maroon }}>{row.label}</dt>
                        <dd style={{ margin: "2px 0 0" }}>
                          <strong style={{ fontSize: 16 }}>{row.value}</strong>
                          {row.sub && <div style={{ fontSize: 14, color: C.muted }}>{row.sub}</div>}
                        </dd>
                      </div>
                      {row.action && <span style={{ fontWeight: 800, fontSize: 15 }}>{row.action}</span>}
                    </div>
                  ))}
                </dl>
                <Button type="text" danger onClick={h.askCancel} style={{ fontWeight: 800, paddingInline: 0, marginTop: 12 }}>
                  Cancel my registration
                </Button>
              </section>
            </div>

            <QRCodeCanvas ref={h.qrCanvasRef} value={r.referenceNo} size={600} marginSize={4} fgColor="#2A1A12" style={{ display: "none" }} />
            <ShareSheet open={h.shareOpen} registration={r} onClose={h.closeShare} onShare={h.share} onCopyLink={h.copyLink} />
          </>
        )}
      </div>

      <Modal
        open={h.cancelOpen}
        onCancel={h.keep}
        title={<span className={pub.display} style={{ fontSize: 22 }}>Cancel registration?</span>}
        centered
        footer={
          <div style={{ display: "flex", flexDirection: isPhone ? "column" : "row", justifyContent: "flex-end", gap: 10 }}>
            <Button size="large" className={pub.outlineButton} onClick={h.keep} disabled={h.isCancelling}>
              Keep my registration
            </Button>
            <Button size="large" type="primary" danger onClick={h.confirmCancel} loading={h.isCancelling} style={{ fontWeight: 900 }}>
              Cancel registration
            </Button>
          </div>
        }
      >
        <p style={{ fontSize: 15, color: "#4A4450" }}>
          Your QR pass will stop working. If you paid, the organizers will contact you.
        </p>
      </Modal>
    </>
  );
};

export default MyRegistrationRecord;
