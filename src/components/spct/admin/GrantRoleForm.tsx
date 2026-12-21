import { Alert, Button, Form, Select } from "antd";
import type { IGrantForm, IGrantRoleHook } from "../../../hook/spct/users.grant.hook";
import * as styles from "../../../styles/spct/admin.css";

type IProps = {
  h: IGrantRoleHook;
  /** Distinguishes the field ids when two forms could be on the page. */
  name: string;
  submitLabel?: string;
};

/** Role (and the batch, for a batch coordinator) and the button that grants it. */
const GrantRoleForm = ({ h, name, submitLabel = "Give role" }: IProps) => (
  <Form<IGrantForm> form={h.form} name={name} layout="vertical" onFinish={h.submit} requiredMark={false}>
    {h.rolesError && <Alert type="error" showIcon message={h.rolesError} style={{ marginBottom: 8 }} />}
    <div className={styles.grantRow}>
      <Form.Item name="role" label="Role" className={styles.grantField} rules={[{ required: true, message: "Choose a role." }]}>
        <Select placeholder="Choose a role" options={h.roleOptions} loading={h.isLoadingRoles} onChange={h.onChangeRole} />
      </Form.Item>
      {h.needsBatch && (
        <Form.Item name="batch" label="Batch they coordinate" className={styles.grantField} rules={[{ required: true, message: "Choose a graduation year." }]}>
          <Select placeholder="Graduation year" options={h.batchOptions} showSearch optionFilterProp="label" />
        </Form.Item>
      )}
    </div>
    {h.error && <Alert type="error" showIcon message={h.error} style={{ margin: "8px 0" }} />}
    <Button htmlType="submit" loading={h.isSaving} style={{ marginTop: 8 }}>
      {submitLabel}
    </Button>
  </Form>
);

export default GrantRoleForm;
