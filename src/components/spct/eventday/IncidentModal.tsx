import { useEffect } from "react";
import { Alert, Button, Form, Input, Modal, Select, Skeleton } from "antd";
import StatusPill from "../../common/status/StatusPill";
import FormReset from "../FormReset";
import { useIncidentModalHook, type IIncidentForm } from "../../../hook/spct/incident.modal.hook";
import * as styles from "../../../styles/spct/staff.css";
import * as ed from "../../../styles/spct/eventday.css";
import { INCIDENT_STATUSES, PRIORITIES, historyAction, historyFacts, incidentTone } from "../../../utils/spct.eventday.utils";
import { errorBesideFields, formatPht } from "../../../utils/spct.merch.utils";

const fieldProps = (errors: Record<string, string>, ...names: string[]) => {
  const name = names.find((n) => errors[n]);
  return name ? { validateStatus: "error" as const, help: errors[name] } : {};
};

/** Log incident / Update incident: owner, priority, status and a note on every save, with the full history. */
const IncidentModal = () => {
  const h = useIncidentModalHook();
  const [form] = Form.useForm<IIncidentForm>();
  const d = h.detail;
  const { open, isNew } = h;
  const recordId = d?.id;

  // One form instance serves every incident: start from this record each time it opens. A reload
  // after a 412 keeps the same id, so what the operator typed stays.
  useEffect(() => {
    if (open && (isNew || recordId)) form.resetFields();
  }, [open, isNew, recordId, form]);

  return (
    <Modal
      open={h.open}
      title={h.isNew ? "Log incident" : "Update incident"}
      okText="Save incident"
      onOk={() => form.submit()}
      okButtonProps={{ disabled: !h.isNew && !d }}
      confirmLoading={h.isSaving}
      onCancel={h.close}
      styles={{ content: h.themeVars }}
      width={600}
      destroyOnHidden
    >
      {h.loadError ? (
        <Alert type="error" showIcon message={h.loadError} action={<Button size="small" onClick={h.retry}>Try again</Button>} />
      ) : h.isLoading ? (
        <Skeleton active title={false} paragraph={{ rows: 8 }} />
      ) : (
        <>
          {h.staleNotice && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message={h.staleNotice} />}
          <Form form={form} layout="vertical" requiredMark={false} initialValues={h.initial(d)} onFinish={h.save}>
            <FormReset form={form} />
            <Form.Item
              name="title"
              label="Short description"
              rules={[{ required: true, whitespace: true, message: "Describe the issue." }]}
              {...fieldProps(h.fieldErrors, "title")}
            >
              <Input maxLength={120} aria-label="Short description" placeholder="e.g. Scanner at Gate 1 not reading passes" />
            </Form.Item>
            <div className={styles.formRow}>
              <Form.Item name="location" label="Location" {...fieldProps(h.fieldErrors, "stationId")}>
                <Select aria-label="Location" options={h.locationOptions} />
              </Form.Item>
              <Form.Item name="priority" label="Priority" {...fieldProps(h.fieldErrors, "priority")}>
                <Select aria-label="Priority" options={PRIORITIES.map((v) => ({ value: v, label: v }))} />
              </Form.Item>
              <Form.Item
                name="ownerLabel"
                label="Assigned to"
                rules={[{ required: true, whitespace: true, message: "Name who owns this." }]}
                {...fieldProps(h.fieldErrors, "ownerLabel")}
              >
                <Input maxLength={80} aria-label="Assigned to" />
              </Form.Item>
              <Form.Item name="status" label="Status" {...fieldProps(h.fieldErrors, "status")}>
                <Select aria-label="Status" options={INCIDENT_STATUSES.map((v) => ({ value: v, label: v }))} />
              </Form.Item>
            </div>
            <Form.Item
              name="note"
              label="Action taken or next step"
              rules={[{ required: true, whitespace: true, message: "Say what was done, or what happens next. Every save needs a note." }]}
              {...fieldProps(h.fieldErrors, "note")}
            >
              <Input.TextArea rows={3} maxLength={500} showCount aria-label="Action taken or next step" />
            </Form.Item>
          </Form>
          <ul className={ed.hints}>
            <li>Contact the assigned lead directly. No alerts are sent.</li>
            <li>Leave medical details out of the register.</li>
          </ul>
          {errorBesideFields(h.error, h.fieldErrors, ["title", "stationId", "priority", "ownerLabel", "status", "note"]) && (
            <Alert type="error" showIcon message={h.error} style={{ marginBottom: 12 }} />
          )}

          {d && (
            <>
              <h3 className={ed.historyTitle}>History</h3>
              <ul className={ed.history} aria-label="Incident history">
                {d.history.map((x, i) => (
                  <li key={`${x.at}-${i}`} className={ed.historyRow}>
                    <span className={ed.historyHead}>
                      <span>{historyAction(x.action)}</span>
                      {x.status && x.status !== historyAction(x.action) && <StatusPill tone={incidentTone(x.status)}>{x.status}</StatusPill>}
                    </span>
                    <span className={ed.lineSub}>
                      {formatPht(x.at)} PHT · {x.by ?? "—"}
                      {historyFacts(x, h.stationLabel) ? ` · ${historyFacts(x, h.stationLabel)}` : ""}
                    </span>
                    {x.note && <span className={ed.historyNote}>{x.note}</span>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </Modal>
  );
};

export default IncidentModal;
