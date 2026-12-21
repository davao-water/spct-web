import type { CSSProperties } from "react";
import { Form, Input, Modal, type FormInstance } from "antd";
import PersonNameFields from "../PersonNameFields";
import CorrectionAlerts from "./CorrectionAlerts";
import type { INameForm } from "../../../hook/spct/attendee.corrections.hook";
import * as styles from "../../../styles/spct/corrections.css";

type IProps = {
  open: boolean;
  name: string;
  initial?: INameForm;
  form: FormInstance<INameForm>;
  error?: string;
  stale: boolean;
  reloading: boolean;
  saving: boolean;
  themeVars: CSSProperties;
  onReload: () => void;
  onSave: (values: INameForm) => void;
  onCancel: () => void;
  afterClose: () => void;
};

/** Correct a person's name. Status and pass stay as they are. */
const CorrectNameDialog = ({
  open, name, initial, form, error, stale, reloading, saving, themeVars, onReload, onSave, onCancel, afterClose,
}: IProps) => (
  <Modal
    open={open}
    title={`Correct ${name}'s name`}
    okText="Save name"
    cancelText="Close"
    onOk={() => form.submit()}
    onCancel={onCancel}
    confirmLoading={saving}
    okButtonProps={{ className: styles.action, disabled: reloading }}
    cancelButtonProps={{ className: styles.action }}
    afterClose={afterClose}
    // Focus goes back to the opener, or to the outcome after a save (see afterClose).
    focusTriggerAfterClose={false}
    styles={{ content: themeVars }}
    width={560}
    destroyOnHidden
  >
    <p className={styles.hint}>
      Type the name as it should appear. An empty optional part is cleared. The pass stays valid: the QR carries no
      name. If the corrected name matches another registration, it goes to Duplicates for a check.
    </p>
    <CorrectionAlerts name={name} error={error} stale={stale} reloading={reloading} onReload={onReload} />
    <Form form={form} name="correct-name" layout="vertical" requiredMark={false} initialValues={initial} onFinish={onSave}>
      <PersonNameFields path={[]} maiden />
      <Form.Item name="city" label="City (optional)" rules={[{ max: 80, message: "Keep it under 80 characters." }]}>
        <Input autoComplete="off" />
      </Form.Item>
    </Form>
  </Modal>
);

export default CorrectNameDialog;
