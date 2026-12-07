import { Alert, Button, Form, Input } from "antd";
import { Link, Navigate } from "react-router";
import { LuMail } from "react-icons/lu";
import Hero from "../../../components/public/common/Hero";
import { useMyRegistrationSignInHook } from "../../../hook/public/my.registration.hook";
import { myRegistrationRecordPath } from "../../../routes/common/main.route";
import { PUBLIC_COLORS as C } from "../../../store/common/theme.store";
import * as pub from "../../../styles/public/public.css";

/** My Registration · sign in with an emailed link (no password). */
const MyRegistrationSignIn = () => {
  const h = useMyRegistrationSignInHook();
  if (h.signedIn) return <Navigate to={myRegistrationRecordPath} replace />;

  return (
    <>
      <Hero overline="MY REGISTRATION" title="Sign in" text="Check your pass, payment and details anytime." />
      <div className={pub.container} style={{ display: "flex", justifyContent: "center" }}>
        <div className={pub.panel} style={{ width: "min(560px, 100%)", marginTop: 48, padding: "30px 32px 32px", display: "flex", flexDirection: "column", gap: 18 }}>
          {h.expired && !h.sent && (
            <Alert type="warning" showIcon message="That sign-in link has expired. Ask for a new one below." />
          )}

          {!h.sent ? (
            <Form form={h.form} layout="vertical" requiredMark={false} size="large" onFinish={h.submit}>
              <p style={{ margin: "0 0 18px", fontSize: 16, color: "#4A4450" }}>
                We’ll email you a sign-in link. No password.
              </p>
              <Form.Item
                name="email"
                label={<span style={{ fontWeight: 800 }}>Email</span>}
                rules={[
                  { required: true, message: "Enter the email you registered with." },
                  { type: "email", message: "Enter an email like you@example.com." },
                ]}
              >
                <Input type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" />
              </Form.Item>
              <Button htmlType="submit" block size="large" className={pub.goldButton} icon={<LuMail />} loading={h.isSending}>
                Email me a link
              </Button>
            </Form>
          ) : (
            <div role="status" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, textAlign: "center" }}>
              <span style={{ width: 64, height: 64, borderRadius: 999, background: C.green, color: "#FFF", display: "grid", placeItems: "center" }} aria-hidden>
                <LuMail size={28} />
              </span>
              <h2 className={pub.display} style={{ margin: 0, fontSize: 26 }}>Check your email</h2>
              <p style={{ margin: 0, fontSize: 15, color: "#4A4450" }}>
                If <strong>{h.sent.maskedEmail}</strong> is registered, a link is on its way. It works for{" "}
                {h.sent.validMinutes} minutes.
              </p>
              <Button type="link" onClick={h.resend} disabled={!h.canResend} aria-disabled={!h.canResend} style={{ fontWeight: 800 }}>
                {h.resendLabel}
              </Button>
              <Button type="text" onClick={h.differentEmail} style={{ fontWeight: 700, color: C.muted }}>
                Use a different email
              </Button>
              {h.previewLink && (
                <Link to={h.previewLink} style={{ fontSize: 13, color: "#958677" }}>
                  Open the link (preview — no email is sent yet)
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default MyRegistrationSignIn;
