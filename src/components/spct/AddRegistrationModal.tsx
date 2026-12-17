import { Alert, Button, Form, Input, Modal, Result, Select, Switch } from "antd";
import { LuPlus, LuX } from "react-icons/lu";
import PersonNameFields from "./PersonNameFields";
import { useRegistrationFormHook } from "../../hook/spct/registration.form.hook";
import * as cms from "../../styles/cms/cms.css";
import * as styles from "../../styles/spct/staff.css";

type IProps = {
  open: boolean;
  onClose: () => void;
};

/** Staff-entered registration: a contact person (attending or not) and the classmates they register. */
const AddRegistrationModal = ({ open, onClose }: IProps) => {
  const h = useRegistrationFormHook(onClose);

  return (
    <Modal
      open={open}
      title="Add registration"
      width={720}
      onCancel={h.close}
      destroyOnHidden
      styles={{ content: h.themeVars }}
      footer={
        h.done ? (
          <>
            <Button onClick={h.addAnother}>Add another</Button>
            <Button type="primary" onClick={h.close}>
              Done
            </Button>
          </>
        ) : (
          <>
            <Button onClick={h.close}>Cancel</Button>
            <Button type="primary" loading={h.isSaving} onClick={h.submit}>
              Save registration
            </Button>
          </>
        )
      }
    >
      {h.done ? (
        <Result
          status="success"
          title={`Registered — reference ${h.done.reference}`}
          subTitle={[
            `${h.done.attendees} ${h.done.attendees === 1 ? "person" : "people"} registered`,
            `${h.done.passes} ${h.done.passes === 1 ? "pass" : "passes"} issued`,
            h.done.review ? `${h.done.review} waiting for a duplicate check (no pass until cleared)` : "",
          ]
            .filter(Boolean)
            .join(" · ")}
        />
      ) : (
        <Form form={h.form} layout="vertical" requiredMark={false} initialValues={h.initialValues} onFinish={h.submit}>
          {h.error && <Alert type="error" showIcon message={h.error} style={{ marginBottom: 16 }} />}
          <h3 className={styles.drawerSection} style={{ marginTop: 0 }}>
            Contact person
          </h3>
          <PersonNameFields path={["contact", "name"]} maiden />
          <div className={styles.formRow}>
            <Form.Item
              name={["contact", "batch"]}
              label="Batch (graduation year)"
              rules={[{ required: true, message: "Choose the batch." }]}
            >
              <Select showSearch options={h.batchOptions} optionFilterProp="label" placeholder="e.g. 1998" />
            </Form.Item>
            <Form.Item name="attending" label="Attending the homecoming?" valuePropName="checked">
              <Switch checkedChildren="Yes" unCheckedChildren="No" />
            </Form.Item>
            <Form.Item
              name={["contact", "email"]}
              label="Email (optional)"
              rules={[{ type: "email", message: "Enter a valid email address." }]}
            >
              <Input autoComplete="off" />
            </Form.Item>
            <Form.Item name={["contact", "phone"]} label="Mobile (optional)">
              <Input autoComplete="off" inputMode="tel" />
            </Form.Item>
          </div>

          <h3 className={styles.drawerSection}>Classmates they register</h3>
          <Form.List name="classmates">
            {(fields, { add, remove }) => (
              <>
                {fields.map((field, index) => (
                  <div key={field.key} className={styles.classmateRow}>
                    <Form.Item
                      name={[field.name, "first"]}
                      label={index === 0 ? "First name" : undefined}
                      rules={[{ required: true, whitespace: true, message: "First name." }]}
                    >
                      <Input aria-label={`Classmate ${index + 1} first name`} />
                    </Form.Item>
                    <Form.Item name={[field.name, "middle"]} label={index === 0 ? "Middle (optional)" : undefined}>
                      <Input aria-label={`Classmate ${index + 1} middle name`} />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, "last"]}
                      label={index === 0 ? "Last name" : undefined}
                      rules={[{ required: true, whitespace: true, message: "Last name." }]}
                    >
                      <Input aria-label={`Classmate ${index + 1} last name`} />
                    </Form.Item>
                    <Form.Item label={index === 0 ? " " : undefined}>
                      <Button
                        type="text"
                        icon={<LuX />}
                        aria-label={`Remove classmate ${index + 1}`}
                        title="Remove"
                        onClick={() => remove(field.name)}
                      />
                    </Form.Item>
                  </div>
                ))}
                <Button
                  icon={<LuPlus />}
                  onClick={() => add({ first: "", last: "" })}
                  disabled={h.classmateLimit != null && fields.length >= h.classmateLimit}
                >
                  Add classmate
                </Button>
                <p className={cms.hint}>
                  Classmates share the contact's batch. Each gets their own QR pass.
                  {h.classmateLimit != null && ` Up to ${h.classmateLimit}.`}
                </p>
              </>
            )}
          </Form.List>
        </Form>
      )}
    </Modal>
  );
};

export default AddRegistrationModal;
