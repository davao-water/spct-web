import { useEffect } from "react";
import { Alert, AutoComplete, Form, Input, InputNumber, Modal, Select } from "antd";
import FormReset from "../FormReset";
import { usePrizeEditorHook, type IPrizeForm } from "../../../hook/spct/raffle.prize.editor.hook";
import * as styles from "../../../styles/spct/staff.css";
import * as rf from "../../../styles/spct/raffle.css";
import { errorBesideFields } from "../../../utils/spct.merch.utils";
import { PRIZE_CATEGORIES } from "../../../utils/spct.raffle.utils";

const fieldProps = (errors: Record<string, string>, name: string) =>
  errors[name] ? { validateStatus: "error" as const, help: errors[name] } : {};

/** Add prize / Edit prize: name, category, sponsor and the total quantity. */
const PrizeModal = () => {
  const h = usePrizeEditorHook();
  const [form] = Form.useForm<IPrizeForm>();
  const p = h.prize;
  const { open } = h;
  const editingId = p?.id;

  // One form instance serves every prize: start from this prize's values each time it opens.
  useEffect(() => {
    if (open) form.resetFields();
  }, [open, editingId, form]);

  return (
    <Modal
      open={h.open}
      title={h.isNew ? "Add prize" : "Edit prize"}
      okText="Save prize"
      onOk={() => form.submit()}
      confirmLoading={h.isSaving}
      onCancel={h.close}
      styles={{ content: h.themeVars }}
      width={520}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={
          p
            ? { name: p.name, category: p.category ?? "Door prize", sponsor: p.sponsor ?? "", qty: p.qty }
            : { category: "Door prize", qty: 1 }
        }
        onFinish={h.save}
      >
        <FormReset form={form} />
        <Form.Item
          name="name"
          label="Prize name"
          rules={[{ required: true, whitespace: true, message: "Enter the prize." }]}
          {...fieldProps(h.fieldErrors, "name")}
        >
          <Input maxLength={120} aria-label="Prize name" />
        </Form.Item>
        <div className={styles.formRow}>
          <Form.Item name="category" label="Category" {...fieldProps(h.fieldErrors, "category")}>
            <Select aria-label="Category" options={PRIZE_CATEGORIES.map((c) => ({ value: c, label: c }))} />
          </Form.Item>
          <Form.Item
            name="qty"
            label="Total quantity"
            rules={[
              { required: true, message: "Enter how many there are." },
              {
                validator: (_, v?: number) =>
                  p && typeof v === "number" && v < p.awarded
                    ? Promise.reject(new Error(`${p.awarded} already awarded. Keep the quantity at that or more.`))
                    : Promise.resolve(),
              },
            ]}
            {...fieldProps(h.fieldErrors, "qty")}
          >
            <InputNumber min={Math.max(1, p?.awarded ?? 1)} max={1000} precision={0} style={{ width: "100%" }} aria-label="Total quantity" />
          </Form.Item>
        </div>
        <Form.Item
          name="sponsor"
          label="Sponsor"
          rules={[{ required: true, whitespace: true, message: "Enter the sponsor." }]}
          {...fieldProps(h.fieldErrors, "sponsor")}
        >
          <AutoComplete
            options={h.sponsors.map((s) => ({ value: s }))}
            filterOption={(input, option) => (option?.value ?? "").toLowerCase().includes(input.toLowerCase())}
            maxLength={80}
            aria-label="Sponsor"
          />
        </Form.Item>
        {p && p.awarded > 0 && (
          <p className={rf.note}>
            {p.awarded} of {p.qty} already awarded. The quantity can't go below that.
          </p>
        )}
      </Form>
      {errorBesideFields(h.formError, h.fieldErrors, ["name", "category", "sponsor", "qty"]) && <Alert type="error" showIcon message={h.formError} />}
    </Modal>
  );
};

export default PrizeModal;
