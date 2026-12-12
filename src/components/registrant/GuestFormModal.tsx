import { Form, Input, Modal, Select, Switch } from "antd";
import type { IGuestForm, IGuestFormHook } from "../../hook/registrant/guest.form.hook";
import { MEALS, RELATIONSHIPS } from "../../utils/registrant.labels.utils";

type IProps = { h: IGuestFormHook };

/** Add or edit one guest. */
const GuestFormModal = ({ h }: IProps) => {
  const [form] = Form.useForm<IGuestForm>();
  return (
    <Modal
      open={h.isOpen}
      title={h.isNew ? "Add guest" : "Edit guest"}
      okText={h.isNew ? "Add guest" : "Save"}
      onOk={() => form.submit()}
      onCancel={h.close}
      confirmLoading={h.isSaving}
      style={h.themeVars}
      width={480}
      destroyOnHidden
    >
      <Form<IGuestForm>
        key={h.formKey}
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={h.initialValues}
        onFinish={h.submit}
      >
        <Form.Item name="fullName" label="Full name" rules={[{ required: true, whitespace: true, message: "Enter the guest’s name." }]}>
          <Input maxLength={80} autoFocus />
        </Form.Item>
        <Form.Item name="relationship" label="Relationship">
          <Select options={RELATIONSHIPS} />
        </Form.Item>
        <Form.Item name="meal" label="Meal">
          <Select options={MEALS} />
        </Form.Item>
        <Form.Item name="mobile" label="Mobile">
          <Input maxLength={30} />
        </Form.Item>
        <Form.Item name="raffleEligible" label="In the raffle" valuePropName="checked" style={{ marginBottom: 0 }}>
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default GuestFormModal;
