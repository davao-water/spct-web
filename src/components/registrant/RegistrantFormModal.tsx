import { Button, Form, Input, InputNumber, Modal, Select, Switch } from "antd";
import { LuPlus, LuTrash2 } from "react-icons/lu";
import type { IRegistrantForm, IRegistrantFormHook } from "../../hook/registrant/registrant.form.hook";
import * as styles from "../../styles/registrant/registrant.css";
import { formatPeso } from "../../utils/format.utils";
import { DEPARTMENTS, MEALS, RELATIONSHIPS } from "../../utils/registrant.labels.utils";

type IProps = { h: IRegistrantFormHook };

const required = (message: string) => [{ required: true, whitespace: true, message }];

/** Add registrant (the office's walk-in registration) and Edit details. */
const RegistrantFormModal = ({ h }: IProps) => (
  <Modal
    open={h.isOpen}
    title={h.isNew ? "Add registrant" : "Edit details"}
    okText={h.isNew ? "Add registrant" : "Save changes"}
    onOk={() => h.form.submit()}
    onCancel={h.close}
    confirmLoading={h.isSaving}
    style={h.themeVars}
    width={720}
    destroyOnHidden
  >
    <Form<IRegistrantForm>
      key={h.formKey}
      form={h.form}
      layout="vertical"
      requiredMark={false}
      initialValues={h.initialValues}
      onFinish={h.submit}
    >
      <p className={styles.formSection}>Name</p>
      <div className={styles.formGrid}>
        <Form.Item name="firstName" label="First name" rules={required("Enter the first name.")}>
          <Input maxLength={60} autoFocus />
        </Form.Item>
        <Form.Item name="lastName" label="Last name" rules={required("Enter the last name.")}>
          <Input maxLength={60} />
        </Form.Item>
        <Form.Item name="middleName" label="Middle name">
          <Input maxLength={60} />
        </Form.Item>
        <Form.Item name="suffix" label="Suffix">
          <Input maxLength={10} placeholder="Jr., III" />
        </Form.Item>
        <Form.Item name="nickname" label="Nickname">
          <Input maxLength={40} />
        </Form.Item>
      </div>

      <p className={styles.formSection}>Contact</p>
      <div className={styles.formGrid}>
        <Form.Item
          name="email"
          label="Email"
          rules={[{ required: true, type: "email", message: "Enter a valid email address." }]}
        >
          <Input maxLength={120} />
        </Form.Item>
        <Form.Item name="mobile" label="Mobile">
          <Input maxLength={30} placeholder="+63 917 555 0101" />
        </Form.Item>
        <Form.Item name="city" label="City">
          <Input maxLength={60} />
        </Form.Item>
        <Form.Item name="country" label="Country">
          <Input maxLength={60} />
        </Form.Item>
      </div>

      <p className={styles.formSection}>School</p>
      <div className={styles.formGrid}>
        <Form.Item name="batch" label="Batch" rules={[{ required: true, message: "Pick the batch year." }]}>
          <InputNumber min={1900} max={h.latestBatch} precision={0} style={{ width: "100%" }} placeholder="2002" />
        </Form.Item>
        <Form.Item name="department" label="Department">
          <Select allowClear options={DEPARTMENTS} />
        </Form.Item>
        <Form.Item name="program" label="Program or course">
          <Input maxLength={80} />
        </Form.Item>
        <Form.Item name="studentNo" label="Student no.">
          <Input maxLength={30} />
        </Form.Item>
      </div>
      <Form.Item name="showOnBatch" label="Show name on the public batch page" valuePropName="checked">
        <Switch />
      </Form.Item>

      <p className={styles.formSection}>Registration</p>
      <div className={styles.formGrid}>
        <Form.Item
          name="typeId"
          label="Registration type"
          rules={[{ required: true, message: "Pick a registration type." }]}
          extra={h.type ? `${formatPeso(h.type.fee)} · up to ${h.type.maxGuests} guests · ${formatPeso(h.type.guestFee)} each` : undefined}
          validateStatus={h.tooManyGuests ? "error" : undefined}
          help={h.tooManyGuests ? `This type allows up to ${h.type?.maxGuests} guests; remove guests first.` : undefined}
        >
          <Select options={h.typeOptions} />
        </Form.Item>
        <Form.Item name="meal" label="Meal">
          <Select allowClear options={MEALS} />
        </Form.Item>
        <Form.Item name="shirtSize" label="Shirt size">
          <Select allowClear options={["XS", "S", "M", "L", "XL", "2XL", "3XL"].map((s) => ({ value: s, label: s }))} />
        </Form.Item>
        <Form.Item name="accessibility" label="Accessibility needs">
          <Input maxLength={200} />
        </Form.Item>
      </div>
      <Form.Item name="instructions" label="Special instructions">
        <Input.TextArea rows={2} maxLength={500} />
      </Form.Item>

      {h.isNew && (
        <>
          <p className={styles.formSection}>Guests</p>
          <Form.List name="guests">
            {(fields, { add, remove }) => (
              <>
                {fields.map((field) => (
                  <div key={field.key} className={styles.guestRow}>
                    <Form.Item name={[field.name, "fullName"]} rules={required("Enter the guest’s name.")} style={{ marginBottom: 0 }}>
                      <Input placeholder="Guest’s full name" maxLength={80} aria-label="Guest’s full name" />
                    </Form.Item>
                    <Form.Item name={[field.name, "relationship"]} initialValue="spouse_partner" style={{ marginBottom: 0 }}>
                      <Select options={RELATIONSHIPS} aria-label="Relationship" />
                    </Form.Item>
                    <Form.Item name={[field.name, "meal"]} initialValue="regular" style={{ marginBottom: 0 }}>
                      <Select options={MEALS} aria-label="Meal" />
                    </Form.Item>
                    <Button type="text" danger icon={<LuTrash2 />} aria-label="Remove guest" onClick={() => remove(field.name)} />
                  </div>
                ))}
                <Button icon={<LuPlus />} onClick={() => add()} disabled={!h.canAddGuest} style={{ marginBottom: 16 }}>
                  Add guest
                </Button>
              </>
            )}
          </Form.List>
          <Form.Item name="note" label="Note" extra="Visible to admins only.">
            <Input.TextArea rows={2} maxLength={500} />
          </Form.Item>
        </>
      )}

      <p className={styles.totals} style={{ borderBottom: 0, padding: 0, margin: 0 }}>
        <span>
          Total <strong className={styles.totalsStrong}>{formatPeso(h.total)}</strong>
        </span>
        {!h.isNew && <span>Guests are added and removed on the Guests tab.</span>}
        {h.isNew && <span>Unpaid until a payment is recorded or verified.</span>}
      </p>
    </Form>
  </Modal>
);

export default RegistrantFormModal;
