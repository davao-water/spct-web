import { Alert, Button, Form, Input, Spin } from "antd";
import { LuMail, LuShieldCheck } from "react-icons/lu";
import { Navigate } from "react-router";
import appSeal from "../../assets/logo/spct-seal.png";
import WovenLine from "../../components/common/brand/WovenLine";
import { useStaffSignInHook } from "../../hook/auth/staff.sign.in.hook";
import * as styles from "../../styles/auth/staff.sign.in.css";

/** Staff sign-in: rehearsal button locally; Supabase email link + authenticator code otherwise. */
const StaffSignIn = () => {
  const h = useStaffSignInHook();
  if (h.stage === "signedIn") return <Navigate to={h.next} replace />;

  return (
    <main className={styles.page} style={h.themeVars}>
      <section className={styles.card} aria-labelledby="staff-sign-in-title">
        <WovenLine height={6} />
        <div className={styles.body}>
          <div className={styles.brand}>
            <img className={styles.seal} src={appSeal} alt="" />
            <div>
              <h1 id="staff-sign-in-title" className={styles.title}>
                Staff sign-in
              </h1>
              <p className={styles.sub}>SPCT Alumni Homecoming 2027</p>
            </div>
          </div>

          {h.reason && <Alert type="error" showIcon message={h.reason} style={{ marginBottom: 16 }} />}
          {h.problem && <Alert type="error" showIcon message={h.problem} style={{ marginBottom: 16 }} />}

          {h.stage === "checking" && (
            <div className={styles.center}>
              <Spin />
            </div>
          )}

          {h.stage === "unavailable" && (
            <Button block onClick={h.retryGateway}>
              Try again
            </Button>
          )}

          {h.stage === "rehearsal" && (
            <>
              <p className={styles.note}>
                This is the local rehearsal: staff sign in without an email or authenticator. The button exists only
                here, never on the real site.
              </p>
              <Button type="primary" block loading={h.isRehearsalPending} onClick={h.signInRehearsal}>
                Sign in as rehearsal administrator
              </Button>
            </>
          )}

          {h.stage === "unconfigured" && (
            <Alert
              type="warning"
              showIcon
              message="Staff sign-in isn't set up here"
              description="This copy of the site has no Supabase Auth keys (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY), so staff can't sign in."
            />
          )}

          {h.stage === "email" && (
            <Form form={h.emailForm} layout="vertical" requiredMark={false} onFinish={h.sendLink}>
              <p className={styles.note}>Enter the email the event team invited you with. We'll send you a link to sign in.</p>
              <Form.Item
                name="email"
                label="Email"
                rules={[{ required: true, type: "email", message: "Enter a valid email address." }]}
              >
                <Input autoComplete="email" autoFocus placeholder="name@example.com" />
              </Form.Item>
              <Button type="primary" htmlType="submit" block loading={h.isSending}>
                Send sign-in link
              </Button>
            </Form>
          )}

          {h.stage === "sent" && (
            <>
              <Alert
                type="success"
                showIcon
                icon={<LuMail />}
                message="Check your email"
                description={`We sent a sign-in link to ${h.sentTo}. Open it on this device to continue.`}
                style={{ marginBottom: 16 }}
              />
              <Button block onClick={h.differentEmail}>
                Use a different email
              </Button>
            </>
          )}

          {(h.stage === "enroll" || h.stage === "verify") && (
            <Form form={h.codeForm} layout="vertical" requiredMark={false} onFinish={h.submitCode}>
              {h.enrollment ? (
                <>
                  <p className={styles.note}>
                    Staff accounts need a second step. Scan this code with an authenticator app (Google Authenticator,
                    Microsoft Authenticator, 1Password…), then enter the 6-digit code it shows.
                  </p>
                  <div className={styles.qr}>
                    <img src={h.enrollment.qrCode} alt="Authenticator set-up QR code" width={180} height={180} />
                  </div>
                  <p className={styles.secret}>
                    Can't scan? Enter this key instead: <code>{h.enrollment.secret}</code>
                  </p>
                </>
              ) : (
                <p className={styles.note}>
                  <LuShieldCheck aria-hidden /> Enter the 6-digit code from your authenticator app
                  {h.loginEmail ? ` for ${h.loginEmail}` : ""}.
                </p>
              )}
              <Form.Item
                name="code"
                label="Code"
                rules={[{ required: true, pattern: /^\s*\d{6}\s*$/, message: "Enter the 6 digits." }]}
              >
                <Input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  autoFocus
                  placeholder="123456"
                  className={styles.code}
                />
              </Form.Item>
              <Button type="primary" htmlType="submit" block loading={h.isVerifying}>
                {h.enrollment ? "Finish set-up and sign in" : "Sign in"}
              </Button>
              <Button type="link" block onClick={h.startOver} loading={h.isRestarting} style={{ marginTop: 8 }}>
                Use a different account
              </Button>
            </Form>
          )}

          {h.stage === "exchanging" && (
            <div className={styles.center}>
              <Spin tip="Signing you in…">
                <span />
              </Spin>
            </div>
          )}

          {h.stage === "failed" && (
            <Button block onClick={h.startOver} loading={h.isRestarting}>
              Start again
            </Button>
          )}
        </div>
      </section>
    </main>
  );
};

export default StaffSignIn;
