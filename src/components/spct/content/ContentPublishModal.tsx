import { Alert, DatePicker, Form, Modal, Radio } from "antd";
import { usePublishContentHook } from "../../../hook/spct/content.publish.hook";
import type { IPublishTarget } from "../../../hook/spct/content.page.hook";
import * as styles from "../../../styles/spct/content.css";
import * as rf from "../../../styles/spct/raffle.css";
import { errorBesideFields } from "../../../utils/spct.merch.utils";

type IProps = { target: IPublishTarget | undefined; onClose: () => void };

const PICKER = { showTime: { format: "h:mm A", use12Hours: true, minuteStep: 5 as const }, format: "D MMM YYYY, h:mm A", style: { width: "100%" } };

/** Publish a draft now or at a Manila time; entries other than the homepage and sharing may also end. */
const ContentPublishModal = ({ target, onClose }: IProps) => {
  const h = usePublishContentHook(target, onClose);
  const e = h.fieldErrors;

  return (
    <Modal
      open={h.open}
      title="Publish"
      okText={h.when === "now" ? "Publish now" : "Schedule"}
      onOk={h.submit}
      confirmLoading={h.isSaving}
      onCancel={h.close}
      styles={{ content: h.themeVars }}
      width={520}
      destroyOnHidden
    >
      {h.target && (
        <p className={rf.dialogSub}>
          <strong>{h.target.title}</strong> · version {h.target.revision}
        </p>
      )}
      <Form layout="vertical" requiredMark={false} component="div">
        <Form.Item label="When">
          <Radio.Group value={h.when} onChange={(ev) => h.setWhen(ev.target.value)} className={styles.choice}>
            <Radio value="now">Now. What is live for this entry is replaced at once.</Radio>
            <Radio value="schedule">At a set time (Philippine time). What is live stays until then.</Radio>
          </Radio.Group>
        </Form.Item>
        {h.when === "schedule" && (
          <Form.Item label="Goes live · PHT" validateStatus={e.publishAt ? "error" : undefined} help={e.publishAt}>
            <DatePicker {...PICKER} value={h.publishAt} onChange={h.setPublishAt} disabledDate={h.disabledDate} aria-label="Goes live, Philippine time" />
          </Form.Item>
        )}
        {h.canExpire && (
          <Form.Item
            label="Ends · PHT (optional)"
            validateStatus={e.endAt ? "error" : undefined}
            help={e.endAt}
            extra="Leave empty to keep it on the website until it is archived or replaced."
          >
            <DatePicker {...PICKER} value={h.endAt} onChange={h.setEndAt} disabledDate={h.disabledDate} allowClear aria-label="Ends, Philippine time" />
          </Form.Item>
        )}
      </Form>
      {errorBesideFields(h.formError, h.fieldErrors, ["publishAt", "endAt"]) && <Alert type="error" showIcon message={h.formError} />}
    </Modal>
  );
};

export default ContentPublishModal;
