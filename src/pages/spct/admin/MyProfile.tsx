import { Alert, Button, Form, Input, Skeleton } from "antd";
import { LuCheck } from "react-icons/lu";
import PageHeader from "../../../components/common/page/PageHeader";
import StatusPill from "../../../components/common/status/StatusPill";
import { useProfilePageHook, type IProfileForm } from "../../../hook/spct/profile.page.hook";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as styles from "../../../styles/spct/admin.css";
import { formatPht } from "../../../utils/spct.merch.utils";

/** My profile: your name, your roles and permissions here, and your recent sign-ins. */
const MyProfile = () => {
  const h = useProfilePageHook();
  const subtitle = "Your own record. Your sign-in email and roles are managed by an administrator.";

  if (h.isFirstLoad && !h.loadError)
    return (
      <>
        <PageHeader title="My profile" subtitle={subtitle} />
        <Skeleton active paragraph={{ rows: 8 }} />
      </>
    );

  if (h.loadError)
    return (
      <>
        <PageHeader title="My profile" subtitle={subtitle} />
        <Alert type="error" showIcon message={h.loadError} action={<Button size="small" onClick={h.refetch}>Try again</Button>} />
      </>
    );

  return (
    <>
      <PageHeader title="My profile" subtitle={subtitle} />
      <div className={styles.policy}>
        <section className={card} aria-labelledby="profile-details">
          <div className={cms.cardHead}>
            <h2 id="profile-details" className={cms.cardTitle}>
              Details
            </h2>
          </div>
          <div className={cms.cardBody}>
            <Form<IProfileForm> form={h.form} layout="vertical" requiredMark={false} onFinish={h.save}>
              <Form.Item name="name" label="Display name" extra="Shown in the header and in the activity log." rules={[{ required: true, whitespace: true, message: "Enter your name." }]}>
                <Input autoComplete="name" maxLength={80} />
              </Form.Item>
              <Form.Item
                name="email"
                label="Sign-in email"
                extra={h.emailReadOnly ? "Changed only in Supabase Auth, by an administrator." : "Enter the address you sign in with. It is checked against your account."}
                rules={[
                  { required: true, whitespace: true, message: "Enter your sign-in email." },
                  { type: "email", message: "Enter a valid email address." },
                ]}
              >
                <Input type="email" autoComplete="email" readOnly={h.emailReadOnly} spellCheck={false} maxLength={254} />
              </Form.Item>
              {h.error && <Alert type="error" showIcon message={h.error} style={{ marginBottom: 16 }} />}
              <div className={styles.accountActions}>
                <Button type="primary" htmlType="submit" loading={h.isSaving}>
                  Save
                </Button>
                <Button onClick={h.reset} disabled={h.isSaving}>
                  Undo changes
                </Button>
              </div>
            </Form>
          </div>
        </section>

        <section className={card} aria-labelledby="profile-access">
          <div className={cms.cardHead}>
            <h2 id="profile-access" className={cms.cardTitle}>
              Access in this event
            </h2>
          </div>
          <div className={cms.cardBody}>
            <h3 className={styles.sectionTitle} style={{ marginTop: 0 }}>
              Roles
            </h3>
            {h.roles.length ? (
              <ul className={styles.plainList}>
                {h.roles.map((r) => (
                  <li key={`${r.name}-${r.batch ?? ""}`}>{r.batch ? `${r.name} · Batch ${r.batch}` : r.name}</li>
                ))}
              </ul>
            ) : (
              <p className={styles.note}>No role here.</p>
            )}
            <h3 className={styles.sectionTitle}>What you can do</h3>
            <ul className={styles.permissionList}>
              {h.permissions.map((p) => (
                <li key={p.code} className={styles.permissionItem}>
                  <LuCheck className={styles.allowed} aria-hidden />
                  {p.label}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className={card} aria-labelledby="profile-signins">
          <div className={cms.cardHead}>
            <h2 id="profile-signins" className={cms.cardTitle}>
              Recent sign-ins
            </h2>
            <span className={cms.cardNote}>
              {h.openSessions} open session{h.openSessions === 1 ? "" : "s"}
            </span>
          </div>
          <div className={cms.cardBody}>
            {h.signIns.length ? (
              <ul className={styles.signIns}>
                {h.signIns.map((s, i) => (
                  <li key={`${s.at}-${i}`} className={styles.signIn}>
                    <span>{formatPht(s.at)} PHT</span>
                    <StatusPill tone={s.tone}>{s.label}</StatusPill>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.note}>No sign-ins recorded yet.</p>
            )}
            <p className={styles.note}>If you don't recognise a sign-in, tell an administrator: they can end sessions and lock the account.</p>
          </div>
        </section>
      </div>
    </>
  );
};

export default MyProfile;
