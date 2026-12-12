import { Form, Input, Modal } from "antd";
import type { CSSProperties } from "react";

type IProps = {
  open: boolean;
  title: string;
  description?: string;
  label: string;
  okText: string;
  danger?: boolean;
  /** Whether a reason must be given. */
  required?: boolean;
  loading?: boolean;
  themeVars: CSSProperties;
  onCancel: () => void;
  onSubmit: (reason: string) => void;
};

/** A confirmation that asks why: cancelling, waiving, refunding. */
const ReasonModal = ({ open, title, description, label, okText, danger, required, loading, themeVars, onCancel, onSubmit }: IProps) => {
  const [form] = Form.useForm<{ reason?: string }>();
  return (
    <Modal
      open={open}
      title={title}
      okText={okText}
      okButtonProps={{ danger }}
      onOk={() => form.submit()}
      onCancel={onCancel}
      confirmLoading={loading}
      style={themeVars}
      width={460}
      destroyOnHidden
    >
      {description && <p style={{ marginTop: 0 }}>{description}</p>}
      <Form form={form} layout="vertical" requiredMark={false} onFinish={(values) => onSubmit(values.reason?.trim() ?? "")}>
        <Form.Item
          name="reason"
          label={label}
          rules={required ? [{ required: true, whitespace: true, message: "Say why; it goes in the audit log." }] : []}
          style={{ marginBottom: 0 }}
        >
          <Input.TextArea rows={3} maxLength={300} autoFocus />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default ReasonModal;
