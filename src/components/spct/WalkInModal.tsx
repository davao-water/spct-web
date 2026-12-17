import { Alert, Button, Checkbox, Form, Input, Modal, Result, Select, Switch } from "antd";
import PersonNameFields from "./PersonNameFields";
import { useWalkInHook } from "../../hook/spct/walkin.hook";
import * as cms from "../../styles/cms/cms.css";
import * as styles from "../../styles/spct/staff.css";

type IProps = {
  open: boolean;
  stationId?: string;
  onClose: () => void;
  onAdmitted: (r: { name: string; batch: number; arrivedAt: string }) => void;
};

/** Register (and usually admit) someone who arrives without registering. */
const WalkInModal = ({ open, stationId, onClose, onAdmitted }: IProps) => {
  const h = useWalkInHook({ stationId, onClose, onAdmitted });
  const o = h.outcome;

  return (
    <Modal
      open={open}
      title="Walk-in"
      width={640}
      onCancel={h.close}
      destroyOnHidden
      styles={{ content: h.themeVars }}
      footer={
        o ? (
          <Button type="primary" onClick={h.close}>
            Done
          </Button>
        ) : (
          <>
            <Button onClick={h.close}>Cancel</Button>
            <Button type="primary" loading={h.isSaving} onClick={h.submit}>
              Register walk-in
            </Button>
          </>
        )
      }
    >
      {o ? (
        o.status === "review" ? (
          <Result
            status="warning"
            title="Registered for review — not admitted"
            subTitle={
              <>
                {o.note ?? "This looks like someone already registered."} Reference {o.reference}. Don't let them in on
                this registration: search their name and check them in on the existing one.
              </>
            }
          />
        ) : (
          <Result
            status="success"
            title={`Registered — reference ${o.reference}`}
            subTitle="Not checked in yet. Scan their pass or find them by name when they come through."
          />
        )
      ) : (
        <Form form={h.form} layout="vertical" requiredMark={false} initialValues={h.initialValues} onFinish={h.submit}>
          {h.walkInOpen === false && (
            <Alert type="warning" showIcon message="Walk-in registration is closed right now." style={{ marginBottom: 16 }} />
          )}
          {h.error && <Alert type="error" showIcon message={h.error} style={{ marginBottom: 16 }} />}
          <PersonNameFields path={["name"]} />
          <div className={styles.formRow}>
            <Form.Item name="batch" label="Batch (graduation year)" rules={[{ required: true, message: "Choose the batch." }]}>
              <Select showSearch options={h.batchOptions} optionFilterProp="label" placeholder="e.g. 1998" />
            </Form.Item>
            <span />
            <Form.Item name="email" label="Email (optional)" rules={[{ type: "email", message: "Enter a valid email address." }]}>
              <Input autoComplete="off" />
            </Form.Item>
            <Form.Item name="phone" label="Mobile (optional)">
              <Input autoComplete="off" inputMode="tel" />
            </Form.Item>
          </div>
          <Form.Item
            name="consent"
            valuePropName="checked"
            rules={[{ validator: (_, v) => (v ? Promise.resolve() : Promise.reject(new Error("They need to agree first."))) }]}
          >
            <Checkbox>They've read the privacy notice and agree to their details being kept for this event.</Checkbox>
          </Form.Item>
          <div className={cms.toggleRow}>
            <Form.Item name="checkIn" valuePropName="checked" noStyle>
              <Switch aria-label="Check in now" />
            </Form.Item>
            <span className={cms.toggleText}>
              <strong>Check in now</strong>
              <span className={cms.sub}>
                {h.gateOpen === false ? "The gate is closed: register only." : "Admit them at this station as soon as they're registered."}
              </span>
            </span>
          </div>
        </Form>
      )}
    </Modal>
  );
};

export default WalkInModal;
