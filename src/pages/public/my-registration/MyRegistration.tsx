import { Button, Form, Input, Modal, Skeleton } from "antd";
import { Link } from "react-router";
import { QRCodeSVG } from "qrcode.react";
import { LuLogOut, LuMail, LuPlus, LuPrinter, LuQrCode, LuTriangleAlert, LuUserX } from "react-icons/lu";
import Hero from "../../../components/public/common/Hero";
import CodeForm from "../../../components/public/pass/CodeForm";
import PassCard from "../../../components/public/pass/PassCard";
import PrintSheet from "../../../components/public/pass/PrintSheet";
import RehearsalMail from "../../../components/public/pass/RehearsalMail";
import MyMerchandise from "../../../components/public/merch/MyMerchandise";
import ClassmateFields from "../../../components/public/register/ClassmateFields";
import { requiredMark } from "../../../components/public/register/form.rules";
import { SENT_GENERIC, useMyRegistrationHook } from "../../../hook/public/my.registration.hook";
import { registerPath } from "../../../routes/common/main.route";
import * as pub from "../../../styles/public/public.css";
import * as styles from "../../../styles/public/passes.css";
import * as reg from "../../../styles/public/register.css";
import { personFullName } from "../../../utils/registration.utils";

const PANEL = { width: "min(760px, 100%)", margin: "40px 0 56px", padding: "28px 30px 30px", display: "flex", flexDirection: "column" as const, gap: 20 };

const pillFor = (status: string) =>
  status === "active" ? styles.pillActive : status === "review" ? styles.pillReview : styles.pillCancelled;

/** My Registration: sign in with the emailed code, then the group and everyone's passes. */
const MyRegistration = () => {
  const h = useMyRegistrationHook();
  const r = h.registration;
  const s = h.signIn;

  return (
    <>
      <Hero
        overline="MY REGISTRATION"
        title={r ? `Hi, ${r.contact.name.first}` : "My Registration"}
        text={r ? "Your group, everyone’s passes, and changes." : "See your passes, add a classmate, or cancel someone’s attendance."}
      />
      <div className={pub.container} style={{ display: "flex", justifyContent: "center" }}>
        <div className={pub.panel} style={PANEL}>
          {h.isLoading ? (
            <Skeleton active />
          ) : h.loadError ? (
            <div className={reg.errorBox} role="alert">
              <LuTriangleAlert size={20} style={{ flex: "none" }} aria-hidden />
              <span>
                {h.loadError}{" "}
                <button type="button" className={styles.linkButton} onClick={h.retry} style={{ minHeight: 0 }}>
                  Try again
                </button>
              </span>
            </div>
          ) : h.signedOut || !r ? (
            !s.sent ? (
              <Form form={s.form} layout="vertical" requiredMark={requiredMark} size="large" onFinish={s.request} name="my-registration-sign-in">
                <p style={{ margin: "0 0 18px", fontSize: 16, lineHeight: 1.5 }}>
                  Enter your registration reference and the email you registered with. We’ll email you a 6-digit code. No password.
                </p>
                <Form.Item
                  name="reference"
                  label="Registration reference"
                  rules={[{ required: true, whitespace: true, message: "Enter your registration reference." }]}
                  extra={<span className={reg.hint}>It looks like SPCT-7K3Q-9XW2 and is in your confirmation email.</span>}
                >
                  <Input autoComplete="off" autoCapitalize="characters" placeholder="SPCT-XXXX-XXXX" />
                </Form.Item>
                <Form.Item
                  name="email"
                  label="Email address"
                  rules={[
                    { required: true, whitespace: true, message: "Enter the email you registered with." },
                    { type: "email", message: "Enter an email like you@example.com." },
                  ]}
                >
                  <Input type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" />
                </Form.Item>
                {s.requestError && (
                  <div className={reg.errorBox} role="alert" style={{ marginBottom: 16 }}>
                    <LuTriangleAlert size={20} style={{ flex: "none" }} aria-hidden />
                    {s.requestError}
                  </div>
                )}
                <Button htmlType="submit" block size="large" className={pub.goldButton} icon={<LuMail aria-hidden />} loading={s.isRequesting}>
                  Email me a code
                </Button>
                <p style={{ margin: "18px 0 0", fontSize: 15 }}>
                  Not registered yet? <Link to={registerPath} style={{ fontWeight: 800 }}>Register. Admission is free.</Link>
                </p>
              </Form>
            ) : (
              <>
                <CodeForm
                  intro={
                    <>
                      {SENT_GENERIC} It goes to <strong>{s.sent.email}</strong> and works once, for 10 minutes.
                    </>
                  }
                  code={s.code}
                  onCode={s.setCode}
                  onSubmit={s.verify}
                  loading={s.isVerifying}
                  error={s.codeError}
                  submitLabel="Sign in"
                  onResend={s.resend}
                  resending={s.isRequesting}
                  resent={s.resent}
                  resendIn={s.resendIn}
                >
                  <button type="button" className={styles.linkButton} onClick={s.startAgain}>
                    Use a different reference or email
                  </button>
                </CodeForm>
                {s.rehearsal.show && <RehearsalMail mail={s.rehearsal.mail} code={s.rehearsal.code} />}
              </>
            )
          ) : (
            <>
              <section className={styles.summary} aria-label="Your group">
                <span className={styles.summaryLabel}>GROUP REFERENCE</span>
                <span className={styles.reference}>{r.reference}</span>
                <dl className={styles.facts}>
                  <div className={styles.fact}>
                    <dt>Contact</dt>
                    <dd>{personFullName(r.contact.name)}</dd>
                  </div>
                  <div className={styles.fact}>
                    <dt>Batch</dt>
                    <dd>{r.contact.batch}</dd>
                  </div>
                  <div className={styles.fact}>
                    <dt>Attending</dt>
                    <dd>{h.attending}</dd>
                  </div>
                  <div className={styles.fact}>
                    <dt>Admission</dt>
                    <dd>Free</dd>
                  </div>
                </dl>
              </section>

              <section aria-labelledby="attendees-heading" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <h2 id="attendees-heading" className={pub.sectionHead}>
                  <span className={pub.sectionDiamond} aria-hidden />
                  Attendees &amp; passes
                </h2>
                {h.attendees.length === 0 ? (
                  <p style={{ margin: 0 }}>No one is on the list.</p>
                ) : (
                  <ul className={styles.attendees}>
                    {h.attendees.map((a) => (
                      <li key={a.id} className={styles.attendee}>
                        <span className={styles.attendeeText}>
                          <span className={styles.attendeeName}>
                            {a.name}
                            {a.organizer && <span className={pub.muted} style={{ fontWeight: 600 }}> · you</span>}
                          </span>
                          <span className={pillFor(a.status)}>
                            <span aria-hidden>{a.status === "active" ? "✓" : a.status === "review" ? "◷" : "✕"}</span>
                            {a.statusLabel}
                          </span>
                          {a.arrivedLabel && <span className={pub.muted} style={{ fontSize: 14 }}>Checked in {a.arrivedLabel}</span>}
                        </span>
                        <span className={styles.attendeeActions}>
                          {a.canShowPass && (
                            <Button className={pub.outlineButton} icon={<LuQrCode aria-hidden />} onClick={() => h.showPass(a.id)} aria-label={`Show pass for ${a.name}`}>
                              Show pass
                            </Button>
                          )}
                          {a.canCancel && (
                            <Button type="text" icon={<LuUserX aria-hidden />} onClick={() => h.openCancel(a)} aria-label={`Cancel attendance for ${a.name}`} style={{ fontWeight: 700 }}>
                              Cancel attendance
                            </Button>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className={styles.toolbar}>
                  {h.canAdd && (
                    <Button size="large" className={pub.outlineButton} icon={<LuPlus aria-hidden />} onClick={h.openAdd}>
                      Add classmate
                    </Button>
                  )}
                  {h.canPrint && (
                    <Button size="large" className={pub.goldButton} icon={<LuPrinter aria-hidden />} onClick={h.printAll} loading={h.printing}>
                      Print all active passes
                    </Button>
                  )}
                </div>
                {h.canAdd && (
                  <p className={reg.hint} style={{ margin: 0 }}>
                    You can add {h.classmatesLeft} more {h.classmatesLeft === 1 ? "classmate" : "classmates"}. Only add classmates who agreed to attend.
                  </p>
                )}
              </section>

              <MyMerchandise merch={h.merch} />

              <div style={{ borderTop: "1px solid #EDE3D6", paddingTop: 16, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
                <span className={pub.muted} style={{ fontSize: 14 }}>
                  {r.contact.email} · {r.contact.phone}
                </span>
                <Button type="text" icon={<LuLogOut aria-hidden />} onClick={h.signOut} loading={h.isSigningOut} style={{ fontWeight: 800 }}>
                  Sign out
                </Button>
              </div>
            </>
          )}
        </div>
      </div>

      <Modal
        open={!!h.shownPerson}
        onCancel={h.closePass}
        footer={null}
        title={h.shownPerson ? `Pass for ${h.shownPerson.name}` : "Pass"}
        width={380}
        destroyOnHidden
        centered
      >
        {h.shownPerson && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, textAlign: "center" }}>
            <div className={styles.qrFrame}>
              {h.shownPass ? (
                <QRCodeSVG value={h.shownPass.token} size={168} level="M" fgColor="#2A1A12" role="img" aria-label={`QR pass for ${h.shownPerson.name}`} />
              ) : (
                <span role={h.shownError ? "alert" : "status"}>{h.shownError || "Loading pass…"}</span>
              )}
            </div>
            <strong style={{ fontSize: 18 }}>{h.shownPerson.name}</strong>
            <span className={pub.muted}>
              Batch {h.shownPerson.batch} · {h.dateLabel}
            </span>
            <span className={pub.muted} style={{ fontSize: 13 }}>Show this at the gate, on your phone or printed.</span>
          </div>
        )}
      </Modal>

      <Modal
        open={h.adding}
        onCancel={h.closeAdd}
        title="Add a classmate"
        okText="Add classmate"
        onOk={h.submitAdd}
        confirmLoading={h.isAdding}
        okButtonProps={{ className: pub.goldButton }}
        destroyOnHidden
      >
        <p style={{ marginTop: 0 }}>
          They join Batch {r?.contact.batch} and get their own pass. They don’t need to provide contact details.
        </p>
        <Form form={h.addForm} layout="vertical" requiredMark={requiredMark} size="large" name="add-classmate" onFinish={h.submitAdd}>
          <ClassmateFields />
        </Form>
        {h.addError && (
          <div className={reg.errorBox} role="alert">
            <LuTriangleAlert size={20} style={{ flex: "none" }} aria-hidden />
            {h.addError}
          </div>
        )}
      </Modal>

      <Modal
        open={!!h.cancelling}
        onCancel={h.closeCancel}
        title={h.cancelling ? `Cancel ${h.cancelling.name}’s attendance?` : "Cancel attendance"}
        okText="Cancel attendance"
        cancelText="Keep"
        okButtonProps={{ danger: true }}
        onOk={h.submitCancel}
        confirmLoading={h.isCancelling}
        destroyOnHidden
      >
        <p style={{ marginTop: 0 }}>Their pass stops working. Someone who has already checked in can’t be cancelled. Merchandise orders stay on file.</p>
        <label htmlFor="cancel-reason" style={{ fontWeight: 800, fontSize: 14 }}>
          Reason<span className={reg.requiredStar} aria-hidden>*</span>
        </label>
        <Input.TextArea
          id="cancel-reason"
          rows={3}
          maxLength={500}
          value={h.reason}
          onChange={(e) => h.setReason(e.target.value)}
          aria-required
          aria-invalid={!!h.cancelError || undefined}
          aria-describedby={h.cancelError ? "cancel-error" : undefined}
          style={{ fontSize: 16, marginTop: 6 }}
          placeholder="e.g. Can’t make it after all"
        />
        {h.cancelError && (
          <div id="cancel-error" className={styles.fieldError} role="alert" style={{ marginTop: 8 }}>
            {h.cancelError}
          </div>
        )}
      </Modal>

      {h.printing && r && (
        <PrintSheet title={`${h.card.eventTitle} · ${r.reference}`}>
          {h.printPasses.map((p) => (
            <PassCard key={p.id} pass={p} {...h.card} printed />
          ))}
        </PrintSheet>
      )}
    </>
  );
};

export default MyRegistration;
