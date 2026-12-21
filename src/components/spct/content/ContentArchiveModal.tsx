import { Form, Input, Modal } from "antd";
import { useArchiveContentHook } from "../../../hook/spct/content.archive.hook";
import type { IContentEntry } from "../../../models/data/spct/spct.content.response";
import * as rf from "../../../styles/spct/raffle.css";

type IProps = { entry: IContentEntry | undefined; onClose: () => void };

/** Archive: off the website at once, any schedule cancelled. The reason goes to the activity log. */
const ContentArchiveModal = ({ entry, onClose }: IProps) => {
  const h = useArchiveContentHook(entry, onClose);

  return (
    <Modal
      open={h.open}
      title="Archive entry"
      okText="Archive"
      okButtonProps={{ danger: true }}
      onOk={h.submit}
      confirmLoading={h.isSaving}
      onCancel={h.close}
      styles={{ content: h.themeVars }}
      width={480}
      destroyOnHidden
    >
      <p className={rf.dialogSub}>
        <strong>{h.title}</strong> leaves the website now and any schedule is cancelled. Every version is kept, so it can be restored later.
      </p>
      <Form layout="vertical" requiredMark={false} component="div">
        <Form.Item label="Reason" validateStatus={h.error ? "error" : undefined} help={h.error}>
          <Input.TextArea value={h.reason} onChange={(e) => h.setReason(e.target.value)} rows={3} maxLength={500} aria-label="Reason" />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default ContentArchiveModal;
