import type { CSSProperties } from "react";
import { Form, Input, Modal, type FormInstance } from "antd";
import CorrectionAlerts from "./CorrectionAlerts";
import * as styles from "../../../styles/spct/corrections.css";

type IProps = {
  kind: "cancel" | "restore";
  open: boolean;
  name: string;
  /** The record shows a check-in that hasn't been undone. */
  checkedIn: boolean;
  form: FormInstance<{ reason?: string }>;
  error?: string;
  arrived: boolean;
  stale: boolean;
  reloading: boolean;
  saving: boolean;
  themeVars: CSSProperties;
  onReload: () => void;
  onSubmit: (reason: string) => void;
  onCancel: () => void;
  afterClose: () => void;
};

const MAX_REASON = 500;

/** Cancel or restore a registration, with the consequences spelled out before confirming. */
const CorrectionReasonDialog = ({
  kind, open, name, checkedIn, form, error, arrived, stale, reloading, saving, themeVars, onReload, onSubmit, onCancel, afterClose,
}: IProps) => {
  const cancelling = kind === "cancel";
  return (
    <Modal
      open={open}
      title={cancelling ? `Cancel ${name}'s registration?` : `Restore ${name}'s registration?`}
      okText={cancelling ? "Cancel registration" : "Restore registration"}
      // Never a bare "Cancel" beside "Cancel registration".
      cancelText={cancelling ? "Keep registration" : "Close"}
      onOk={() => form.submit()}
      onCancel={onCancel}
      confirmLoading={saving}
      okButtonProps={{ className: styles.action, danger: cancelling, disabled: reloading }}
      cancelButtonProps={{ className: styles.action }}
      afterClose={afterClose}
      focusTriggerAfterClose={false}
      styles={{ content: themeVars }}
      width={480}
      destroyOnHidden
    >
      <p className={styles.consequences}>
        {cancelling
          ? `${name} comes off the list and their pass is revoked: the QR stops working at once, and anyone holding it is turned away at the gate. You can restore the registration later; it then gets a new pass.`
          : `${name} goes back on the list with a new pass; the old QR stays revoked. If the name matches someone already registered, it waits in Duplicates with no pass until a reviewer decides. A classmate counts toward the group's limit again.`}
      </p>
      <CorrectionAlerts
        name={name}
        error={error}
        stale={stale}
        arrived={cancelling && (arrived || checkedIn)}
        reloading={reloading}
        onReload={onReload}
      />
      <Form
        form={form}
        name="correction-reason"
        layout="vertical"
        requiredMark={false}
        onFinish={(v) => onSubmit(v.reason?.trim() ?? "")}
      >
        <Form.Item
          name="reason"
          label="Reason (kept in the audit log)"
          rules={[
            { required: true, whitespace: true, message: "Say why; it goes in the audit log." },
            { max: MAX_REASON, message: `Keep it under ${MAX_REASON} characters.` },
          ]}
          style={{ marginBottom: 0 }}
        >
          <Input.TextArea rows={3} maxLength={MAX_REASON} showCount autoFocus />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default CorrectionReasonDialog;
