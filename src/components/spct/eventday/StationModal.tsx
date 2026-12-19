import { useEffect } from "react";
import { Alert, Form, Input, Modal, Select } from "antd";
import FormReset from "../FormReset";
import { useStationUpdateHook, type IStationForm } from "../../../hook/spct/eventday.top.hook";
import * as rf from "../../../styles/spct/raffle.css";
import { STATION_STATUSES } from "../../../utils/spct.eventday.utils";
import { errorBesideFields, formatPht } from "../../../utils/spct.merch.utils";

/** A station's lead and status, as staff report it. Each update is kept as history. */
const StationModal = () => {
  const h = useStationUpdateHook();
  const [form] = Form.useForm<IStationForm>();
  const s = h.station;
  const leadError = h.fieldErrors.ownerLabel;
  const stationId = s?.id;

  // One form instance serves every station: start from this station's values each time it opens.
  useEffect(() => {
    if (stationId) form.resetFields();
  }, [stationId, form]);

  return (
    <Modal
      open={h.open}
      title={s?.label ?? "Station"}
      okText="Save status"
      onOk={() => form.submit()}
      confirmLoading={h.isSaving}
      onCancel={h.close}
      styles={{ content: h.themeVars }}
      width={480}
      destroyOnHidden
    >
      {s && (
        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
          initialValues={{ lead: s.lead ?? "", status: s.status, note: "" }}
          onFinish={h.submit}
        >
          <FormReset form={form} />
          {s.updatedAt && (
            <p className={rf.dialogSub}>
              Last reported {formatPht(s.updatedAt)} PHT{s.lead ? ` · ${s.lead}` : ""}
            </p>
          )}
          <Form.Item
            name="lead"
            label="Station lead"
            rules={[{ required: true, whitespace: true, message: "Enter a station lead." }]}
            {...(leadError ? { validateStatus: "error" as const, help: leadError } : {})}
          >
            <Input maxLength={80} aria-label="Station lead" />
          </Form.Item>
          <Form.Item name="status" label="Status" {...(h.fieldErrors.status ? { validateStatus: "error" as const, help: h.fieldErrors.status } : {})}>
            <Select aria-label="Status" options={STATION_STATUSES.map((v) => ({ value: v, label: v }))} />
          </Form.Item>
          <Form.Item name="note" label="Note (optional)" extra="For example, what was tested or what support is needed.">
            <Input.TextArea rows={2} maxLength={500} aria-label="Note" />
          </Form.Item>
        </Form>
      )}
      <p className={rf.note}>Readiness is what staff report. Nothing here checks the station itself.</p>
      {errorBesideFields(h.error, h.fieldErrors, ["ownerLabel", "status"]) && <Alert type="error" showIcon message={h.error} />}
    </Modal>
  );
};

export default StationModal;
