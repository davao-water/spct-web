import { Alert, Button, Form, Input, InputNumber, Modal, Popconfirm, Select, Skeleton, Switch, Table } from "antd";
import { LuPencil, LuPlus, LuTrash2 } from "react-icons/lu";
import PageHeader from "../../components/common/page/PageHeader";
import StatusPill from "../../components/common/status/StatusPill";
import DateField from "../../components/settings/DateField";
import {
  useRegistrationSettingsHook,
  type IPaymentMethodForm,
  type IRegistrationTypeForm,
  type IRegistrationWindowForm,
} from "../../hook/settings/registration.settings.hook";
import { REGISTRATION_STATUSES } from "../../hook/settings/settings.common.hook";
import type {
  IPaymentMethodSetting,
  IRegistrationTypeSetting,
} from "../../models/data/settings/settings.response";
import * as cms from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import * as styles from "../../styles/settings/settings.css";
import { getApiErrorMessage } from "../../utils/error.utils";
import { formatPeso } from "../../utils/format.utils";

const dash = <span className={styles.dash}>—</span>;

const onOff = (on: boolean) => <StatusPill tone={on ? "success" : "neutral"}>{on ? "On" : "Off"}</StatusPill>;

const RULES: { name: keyof IRegistrationWindowForm; title: string; note: string }[] = [
  { name: "flagDuplicates", title: "Flag possible duplicates", note: "Same email, same mobile, or same name and batch" },
  { name: "allowPayLater", title: "Allow pay later", note: "Registrants can submit payment from My registration" },
  { name: "requireProof", title: "Require proof of payment", note: "Except cash" },
];

/** Settings · Registration: when registration is open, its rules, fees and payment methods. */
const RegistrationSettings = () => {
  const h = useRegistrationSettingsHook();

  return (
    <>
      <PageHeader
        subtitle="Changes apply to new registrations"
        actions={
          <Button type="primary" onClick={() => h.form.submit()} loading={h.isSaving} disabled={!h.hasData}>
            Save changes
          </Button>
        }
      />

      {h.error && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={getApiErrorMessage(h.error, "The registration settings didn’t load.")}
          action={<Button size="small" onClick={() => h.refetch()}>Try again</Button>}
        />
      )}
      {h.isLoading && <Skeleton active paragraph={{ rows: 10 }} />}

      <div className={cms.stack} hidden={!h.hasData}>
        <Form<IRegistrationWindowForm> form={h.form} layout="vertical" requiredMark={false} onFinish={h.submit}>
          <div className={cms.stack}>
            <section className={card} aria-label="Registration window">
              <div className={cms.cardHead}>
                <h2 className={cms.cardTitle}>Registration window</h2>
              </div>
              <div className={styles.fieldGrid}>
                <Form.Item name="opensOn" label="Opens">
                  <DateField />
                </Form.Item>
                <Form.Item name="closesOn" label="Closes">
                  <DateField />
                </Form.Item>
                <Form.Item name="capacity" label="Capacity">
                  <InputNumber min={1} max={100000} style={{ width: "100%" }} />
                </Form.Item>
                <Form.Item name="status" label="Status">
                  <Select
                    options={REGISTRATION_STATUSES.map((s) => ({
                      value: s.value,
                      label: <StatusPill tone={s.tone}>{s.label}</StatusPill>,
                    }))}
                  />
                </Form.Item>
                <Form.Item name="paymentDeadline" label="Payment deadline" extra="When unpaid registrations lapse.">
                  <DateField />
                </Form.Item>
              </div>
            </section>

            <section className={card} aria-label="Rules">
              <div className={cms.cardHead}>
                <h2 className={cms.cardTitle}>Rules</h2>
              </div>
              {RULES.map((rule) => (
                <div key={rule.name} className={cms.toggleRow}>
                  <span className={cms.toggleText}>
                    <span className={cms.strong}>{rule.title}</span>
                    <span className={cms.sub}>{rule.note}</span>
                  </span>
                  <Form.Item name={rule.name} valuePropName="checked" noStyle>
                    <Switch aria-label={rule.title} />
                  </Form.Item>
                </div>
              ))}
            </section>
          </div>
        </Form>

        <section className={`${card} ${cms.tableCard}`} aria-label="Registration types and fees">
          <div className={cms.cardHead}>
            <h2 className={cms.cardTitle}>Registration types and fees</h2>
            <Button size="small" icon={<LuPlus />} onClick={() => h.openType("new")}>
              Add type
            </Button>
          </div>
          <Table<IRegistrationTypeSetting>
            rowKey="id"
            dataSource={h.types}
            pagination={false}
            scroll={{ x: 700 }}
            locale={{ emptyText: "No registration types yet. Add the first one." }}
            columns={[
              { title: "Type", dataIndex: "name", render: (name: string) => <span className={cms.strong}>{name}</span> },
              { title: "Alumni fee", dataIndex: "fee", render: (fee: number) => (fee ? formatPeso(fee) : "Free") },
              { title: "Guests", dataIndex: "maxGuests", render: (n: number) => (n ? `Up to ${n}` : dash) },
              {
                title: "Guest fee",
                key: "guestFee",
                render: (_, t) => (t.maxGuests && t.guestFee ? formatPeso(t.guestFee) : dash),
              },
              { title: "Status", dataIndex: "isAvailable", render: onOff },
              {
                title: <span className={cms.muted}>Edit</span>,
                key: "actions",
                width: 96,
                align: "right",
                render: (_, t) => (
                  <span className={cms.rowActions}>
                    <Button type="text" size="small" icon={<LuPencil />} onClick={() => h.openType(t)} aria-label={`Edit ${t.name}`} />
                    <Popconfirm
                      title={`Remove ${t.name}?`}
                      description="It disappears from the registration form."
                      okText="Remove"
                      okButtonProps={{ danger: true }}
                      onConfirm={() => h.removeType(t.id)}
                    >
                      <Button type="text" size="small" danger icon={<LuTrash2 />} aria-label={`Remove ${t.name}`} />
                    </Popconfirm>
                  </span>
                ),
              },
            ]}
          />
        </section>

        <section className={`${card} ${cms.tableCard}`} aria-label="Payment methods">
          <div className={cms.cardHead}>
            <h2 className={cms.cardTitle}>Payment methods</h2>
            <Button size="small" icon={<LuPlus />} onClick={() => h.openMethod("new")} disabled={!h.canAddMethod}>
              Add method
            </Button>
          </div>
          <Table<IPaymentMethodSetting>
            rowKey="id"
            dataSource={h.methods}
            pagination={false}
            scroll={{ x: 700 }}
            locale={{ emptyText: "No payment methods yet. Add the first one." }}
            columns={[
              { title: "Method", dataIndex: "name", render: (name: string) => <span className={cms.strong}>{name}</span> },
              { title: "Account name", dataIndex: "accountName", render: (v: string) => v || dash },
              { title: "Account", dataIndex: "accountNo", render: (v: string) => v || dash },
              { title: "Status", dataIndex: "isActive", render: onOff },
              {
                title: <span className={cms.muted}>Edit</span>,
                key: "actions",
                width: 96,
                align: "right",
                render: (_, m) => (
                  <span className={cms.rowActions}>
                    <Button type="text" size="small" icon={<LuPencil />} onClick={() => h.openMethod(m)} aria-label={`Edit ${m.name}`} />
                    <Popconfirm
                      title={`Remove ${m.name}?`}
                      description="Registrants can no longer choose it."
                      okText="Remove"
                      okButtonProps={{ danger: true }}
                      onConfirm={() => h.removeMethod(m.id)}
                    >
                      <Button type="text" size="small" danger icon={<LuTrash2 />} aria-label={`Remove ${m.name}`} />
                    </Popconfirm>
                  </span>
                ),
              },
            ]}
          />
        </section>
      </div>

      <Modal
        open={h.editingType != null}
        title={h.editingType === "new" ? "Add registration type" : "Edit registration type"}
        okText={h.editingType === "new" ? "Add type" : "Save"}
        onOk={() => h.typeForm.submit()}
        onCancel={h.closeType}
        confirmLoading={h.isSavingType}
        style={h.themeVars}
        destroyOnHidden
      >
        <Form<IRegistrationTypeForm> form={h.typeForm} layout="vertical" onFinish={h.submitType} requiredMark={false}>
          <Form.Item name="name" label="Type" rules={[{ required: true, whitespace: true, message: "Name the type." }]}>
            <Input maxLength={60} placeholder="Alumni + Guest" />
          </Form.Item>
          <Form.Item name="description" label="Line under the name (optional)" extra="Left empty, it says how many guests and what each costs.">
            <Input maxLength={80} />
          </Form.Item>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
            <Form.Item name="fee" label="Alumni fee" rules={[{ required: true, message: "Enter the fee." }]}>
              <InputNumber min={0} step={100} prefix="₱" style={{ width: "100%" }} />
            </Form.Item>
            <Form.Item name="maxGuests" label="Guests, up to" rules={[{ required: true, message: "Enter 0 for none." }]}>
              <InputNumber min={0} max={20} style={{ width: "100%" }} />
            </Form.Item>
            <Form.Item name="guestFee" label="Guest fee">
              <InputNumber min={0} step={100} prefix="₱" style={{ width: "100%" }} disabled={!h.typeAllowsGuests} />
            </Form.Item>
          </div>
          <Form.Item name="isAvailable" label="Offered on the registration form" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={h.editingMethod != null}
        title={h.editingMethod === "new" ? "Add payment method" : "Edit payment method"}
        okText={h.editingMethod === "new" ? "Add method" : "Save"}
        onOk={() => h.methodForm.submit()}
        onCancel={h.closeMethod}
        confirmLoading={h.isSavingMethod}
        style={h.themeVars}
        destroyOnHidden
      >
        <Form<IPaymentMethodForm> form={h.methodForm} layout="vertical" onFinish={h.submitMethod} requiredMark={false}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Form.Item name="method" label="Method" rules={[{ required: true, message: "Pick a method." }]}>
              <Select options={h.methodChoices} onChange={h.pickMethod} />
            </Form.Item>
            <Form.Item name="name" label="Shown as" rules={[{ required: true, whitespace: true, message: "Name the method." }]}>
              <Input maxLength={40} />
            </Form.Item>
          </div>
          <Form.Item name="accountName" label="Account name">
            <Input maxLength={80} placeholder="SPCT Alumni Association" />
          </Form.Item>
          <Form.Item name="accountNo" label="Account" extra="As registrants see it; for cash, the office hours.">
            <Input maxLength={80} />
          </Form.Item>
          <Form.Item name="hint" label="Note (optional)" extra="Short, e.g. Instant or 1–2 days.">
            <Input maxLength={40} />
          </Form.Item>
          <Form.Item name="isActive" label="Offered to registrants" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default RegistrationSettings;
