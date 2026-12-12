import { Alert, Button, Form, Input } from "antd";
import { LuMail } from "react-icons/lu";
import appSeal from "../../assets/logo/spct-seal.png";
import WovenLine from "../../components/common/brand/WovenLine";
import { useStaffSignInHook } from "../../hook/auth/staff.sign.in.hook";
import * as styles from "../../styles/auth/staff.sign.in.css";

/** Staff sign-in by emailed link, when the app runs on Supabase. */
const StaffSignIn = () => {
  const h = useStaffSignInHook();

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
              <p className={styles.sub}>SPCT Alumni Homecoming</p>
            </div>
          </div>

          {h.signInError && !h.sentTo && (
            <Alert type="error" showIcon message={h.signInError} style={{ marginBottom: 16 }} />
          )}

          {h.sentTo ? (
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
          ) : (
            <Form form={h.form} layout="vertical" requiredMark={false} onFinish={h.submit}>
              <p className={styles.note}>Enter the email the event team added you with. We’ll send you a link to sign in.</p>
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
        </div>
      </section>
    </main>
  );
};

export default StaffSignIn;
