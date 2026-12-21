import type { CSSProperties } from "react";
import { Alert, Button, Form, Input, Modal, Tooltip } from "antd";
import { LuX } from "react-icons/lu";
import StatusPill from "../../common/status/StatusPill";
import GrantRoleForm from "./GrantRoleForm";
import { STAFF_PILL, roleText } from "./admin.utils";
import { useMemberHook } from "../../../hook/spct/users.member.hook";
import type { IStaffMember } from "../../../models/data/spct/spct.admin.response";
import * as styles from "../../../styles/spct/admin.css";
import { formatPht } from "../../../utils/spct.merch.utils";

type IProps = {
  member: IStaffMember | undefined;
  onClose: () => void;
  themeVars: CSSProperties;
};

const when = (iso: string | undefined) => (iso ? `${formatPht(iso)} PHT` : "Never");

/** One person's record. Mounted per person, so a half-filled form never carries over to the next. */
const MemberBody = ({ member }: { member: IStaffMember }) => {
  const h = useMemberHook(member);
  const pill = STAFF_PILL[member.status];

  return (
    <>
      <p style={{ margin: "0 0 8px", overflowWrap: "anywhere" }}>{member.email ?? "No email on file yet"}</p>
      <StatusPill tone={pill.tone}>{pill.label}</StatusPill>
      {!member.linked && member.status === "invited" && (
        <p className={styles.note}>Hasn't signed in yet. Their first sign-in links the Supabase login with the same email.</p>
      )}

      <dl className={styles.facts}>
        <dt>Invited</dt>
        <dd>
          {when(member.invitedAt)}
          {member.invitedBy ? ` by ${member.invitedBy}` : ""}
        </dd>
        <dt>Last sign-in</dt>
        <dd>{when(member.lastLogin)}</dd>
        <dt>Last active</dt>
        <dd>{when(member.lastSeen)}</dd>
        <dt>Open sessions</dt>
        <dd>{member.activeSessions}</dd>
      </dl>

      <h3 className={styles.sectionTitle}>Roles in this event</h3>
      {member.roles.length ? (
        <ul className={styles.roleList}>
          {member.roles.map((r) => {
            const label = `Remove ${roleText(r)} from ${member.name}`;
            return (
              <li key={r.assignmentId} className={styles.roleItem}>
                <span>{roleText(r)}</span>
                <Tooltip title="Remove role">
                  <Button type="text" className={styles.iconAction} icon={<LuX aria-hidden />} aria-label={label} onClick={() => h.openRemove(r)} />
                </Tooltip>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className={styles.note}>No role here yet. Without one they can't open this event.</p>
      )}
      {h.canGrant ? (
        <GrantRoleForm h={h.grant} name={`grant-${member.id}`} />
      ) : (
        <p className={styles.note}>Reactivate this account before giving it a role.</p>
      )}

      <h3 className={styles.sectionTitle}>Account</h3>
      {member.you ? (
        <p className={styles.note}>This is your own account. Nobody can change their own account state: ask another administrator.</p>
      ) : (
        <div className={styles.accountActions}>
          {h.moves.map((m) => (
            <Button key={m.key} danger={m.danger} onClick={() => h.openMove(m.key)}>
              {m.label}
            </Button>
          ))}
        </div>
      )}

      <Modal
        open={!!h.move}
        title={h.move?.title}
        onCancel={h.closeMove}
        styles={{ content: h.themeVars }}
        width={480}
        maskClosable={!h.isMoving}
        footer={
          <>
            <Button onClick={h.closeMove} disabled={h.isMoving}>
              Cancel
            </Button>
            <Button type="primary" danger={h.move?.danger} htmlType="submit" form={`state-${member.id}`} loading={h.isMoving}>
              {h.move?.label}
            </Button>
          </>
        }
      >
        <p style={{ marginTop: 0 }}>{h.move?.explain}</p>
        <Form form={h.reasonForm} id={`state-${member.id}`} layout="vertical" requiredMark={false} onFinish={h.confirmMove}>
          <Form.Item
            name="reason"
            label="Reason"
            extra="Kept in the activity log with your name."
            rules={[{ required: true, whitespace: true, message: "Say why; it goes in the activity log." }]}
          >
            <Input.TextArea rows={3} maxLength={500} />
          </Form.Item>
        </Form>
        {h.moveError && <Alert type="error" showIcon message={h.moveError} />}
      </Modal>

      <Modal
        open={!!h.removing}
        title="Remove role"
        onCancel={h.closeRemove}
        styles={{ content: h.themeVars }}
        width={460}
        maskClosable={!h.isRemoving}
        footer={
          <>
            <Button onClick={h.closeRemove} disabled={h.isRemoving}>
              Cancel
            </Button>
            <Button type="primary" danger loading={h.isRemoving} onClick={h.confirmRemove}>
              Remove role
            </Button>
          </>
        }
      >
        <p style={{ marginTop: 0 }}>
          Remove <b>{h.removingText}</b> from {member.name}? If it is their last role here, their sessions in this event end now.
        </p>
        {h.removeError && <Alert type="error" showIcon message={h.removeError} />}
      </Modal>
    </>
  );
};

/** Manage a team member: roles here, and their account state. Opened from the Users table. */
const MemberDialog = ({ member, onClose, themeVars }: IProps) => (
  <Modal
    open={!!member}
    title={member ? member.name : "Team member"}
    onCancel={onClose}
    styles={{ content: themeVars }}
    width={560}
    footer={<Button onClick={onClose}>Close</Button>}
  >
    {member && <MemberBody key={member.id} member={member} />}
  </Modal>
);

export default MemberDialog;
