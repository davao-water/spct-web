import type { CSSProperties } from "react";
import { Alert, Button, Form, Input, Modal } from "antd";
import GrantRoleForm from "./GrantRoleForm";
import { useInviteHook, type IInviteForm } from "../../../hook/spct/users.invite.hook";
import * as styles from "../../../styles/spct/admin.css";

type IProps = {
  open: boolean;
  onClose: () => void;
  themeVars: CSSProperties;
};

/** One invitation, from the form to the next steps. Mounted per opening, so each starts empty. */
const InviteBody = ({ onClose }: { onClose: () => void }) => {
  const h = useInviteHook();
  const done = h.invited;

  if (!done) {
    return (
      <Form<IInviteForm> form={h.form} layout="vertical" onFinish={h.submit} requiredMark={false}>
        <p className={styles.note}>This adds them to the team here. Sign-in itself is set up in Supabase Auth; the next screen says how.</p>
        <Form.Item name="name" label="Full name" rules={[{ required: true, whitespace: true, message: "Enter their name." }]}>
          <Input autoComplete="off" maxLength={80} />
        </Form.Item>
        <Form.Item
          name="email"
          label="Email"
          extra="The address they will sign in with."
          rules={[
            { required: true, whitespace: true, message: "Enter their email address." },
            { type: "email", message: "Enter a valid email address." },
          ]}
        >
          <Input type="email" inputMode="email" autoComplete="off" spellCheck={false} maxLength={254} />
        </Form.Item>
        {h.error && <Alert type="error" showIcon message={h.error} style={{ marginBottom: 16 }} />}
        <div className={styles.dialogFooter}>
          <Button onClick={onClose} disabled={h.isSaving}>
            Cancel
          </Button>
          <Button type="primary" htmlType="submit" loading={h.isSaving}>
            Add to team
          </Button>
        </div>
      </Form>
    );
  }

  return (
    <>
      <h3 ref={h.resultRef} tabIndex={-1} className={styles.sectionTitle} style={{ marginTop: 0 }}>
        {done.existing ? `${done.name} already has an account` : `${done.name} is on the team as invited`}
      </h3>
      {done.existing ? (
        <p className={styles.note}>
          Nothing new was created for {done.email}. Give them a role here and they will see this event when they next sign in. If they have
          never signed in, check that the same email is invited in Supabase Auth.
        </p>
      ) : (
        <>
          <p style={{ margin: "0 0 4px" }}>No email has been sent. To finish:</p>
          <ol className={styles.steps}>
            <li>Give them a role here (below).</li>
            <li>
              In the Supabase dashboard, open <b>Authentication → Users → Invite user</b> and invite <b>{done.email}</b>. Supabase sends the
              sign-in email.
            </li>
            <li>Their first sign-in, with the authenticator step, links the account and makes it active.</li>
          </ol>
        </>
      )}
      <h3 className={styles.sectionTitle}>Role in this event</h3>
      {(done.status === "locked" || done.status === "disabled") && (
        <Alert type="warning" showIcon message={`That account is ${done.status}. It has to be reactivated before it can be given a role here.`} style={{ marginBottom: 8 }} />
      )}
      {h.granted && <Alert type="success" showIcon message="Role given. You can give another, or close this dialog." style={{ marginBottom: 8 }} />}
      <GrantRoleForm h={h.grant} name="invite-grant" submitLabel={h.granted ? "Give another role" : "Give role"} />
      <div className={styles.dialogFooter}>
        <Button type="primary" onClick={onClose}>
          Done
        </Button>
      </div>
    </>
  );
};

/**
 * Invite a team member: the team record first, then a role, then the step only Supabase can take.
 * Nothing here sends email, and the dialog never says it did.
 */
const InviteDialog = ({ open, onClose, themeVars }: IProps) => (
  <Modal open={open} title="Invite a team member" onCancel={onClose} styles={{ content: themeVars }} width={560} footer={null} destroyOnHidden>
    <InviteBody onClose={onClose} />
  </Modal>
);

export default InviteDialog;
