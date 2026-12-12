import { DatePicker, Form, Input, InputNumber, Modal, Select } from "antd";
import dayjs from "dayjs";
import { PaymentMethodEnum } from "../../enums/payment.method.enum";
import type { IRecordPaymentForm, IRecordPaymentHook } from "../../hook/registrant/record.payment.hook";
import { PAYMENT_METHODS } from "../../utils/registrant.labels.utils";

type IProps = { h: IRecordPaymentHook };

/** Record a payment taken at the office; it is saved as verified. */
const RecordPaymentModal = ({ h }: IProps) => {
  const [form] = Form.useForm<IRecordPaymentForm>();
  const method = Form.useWatch("method", form);
  return (
    <Modal
      open={h.isOpen}
      title="Record payment"
      okText="Record payment"
      onOk={() => form.submit()}
      onCancel={h.close}
      confirmLoading={h.isSaving}
      style={h.themeVars}
      width={480}
      destroyOnHidden
    >
      <Form<IRecordPaymentForm>
        key={h.formKey}
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={h.initialValues}
        onFinish={h.submit}
      >
        {h.fixedRegistrant ? (
          <Form.Item name="registrantId" label="Registrant">
            <Select disabled options={[{ value: h.initialValues.registrantId, label: h.fixedRegistrant }]} />
          </Form.Item>
        ) : (
          <Form.Item name="registrantId" label="Registrant" rules={[{ required: true, message: "Pick who paid." }]}>
            <Select
              showSearch
              filterOption={false}
              onSearch={h.setSearchInput}
              loading={h.isSearching}
              options={h.registrantOptions}
              placeholder="Search name or registration no."
              notFoundContent={h.isSearching ? "Searching…" : "No registrant found"}
            />
          </Form.Item>
        )}
        <Form.Item name="method" label="Method" rules={[{ required: true, message: "Pick how they paid." }]}>
          <Select options={PAYMENT_METHODS} />
        </Form.Item>
        <Form.Item name="amount" label="Amount received" rules={[{ required: true, message: "Enter the amount received." }]}>
          <InputNumber min={1} precision={0} prefix="₱" style={{ width: "100%" }} />
        </Form.Item>
        {method !== PaymentMethodEnum.Cash && (
          <Form.Item name="reference" label="Reference no." rules={[{ required: true, whitespace: true, message: "Enter the reference number." }]}>
            <Input maxLength={60} />
          </Form.Item>
        )}
        <Form.Item name="paidOn" label="Payment date" extra="Today when left empty.">
          <DatePicker style={{ width: "100%" }} disabledDate={(d) => d.isAfter(dayjs(), "day")} />
        </Form.Item>
        <Form.Item name="note" label="Note" extra="For the audit log, e.g. the official receipt number." style={{ marginBottom: 0 }}>
          <Input.TextArea rows={2} maxLength={300} />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default RecordPaymentModal;
