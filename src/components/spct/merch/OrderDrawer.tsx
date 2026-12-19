import type { ReactNode } from "react";
import { Alert, Button, Drawer, Form, Input, InputNumber, Modal, Select, Skeleton } from "antd";
import { LuDownload, LuPackageCheck, LuPlus, LuUndo2 } from "react-icons/lu";
import StatusPill from "../../common/status/StatusPill";
import ReasonModal from "../../registrant/ReasonModal";
import { useOrderDrawerHook, type IPaymentForm, type IReleaseForm } from "../../../hook/spct/order.drawer.hook";
import * as checkin from "../../../styles/checkin/checkin.css";
import * as merch from "../../../styles/spct/merch.css";
import * as styles from "../../../styles/spct/staff.css";
import { formatCentavos } from "../../../utils/format.utils";
import { METHOD_LABEL, PAYMENT_PILL, PICKUP_PILL, errorBesideFields, formatPht, linesSummary } from "../../../utils/spct.merch.utils";

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <>
    <dt className={checkin.factLabel}>{label}</dt>
    <dd className={checkin.factValue}>{children}</dd>
  </>
);

/** The order beside the list: lines, money, handovers, and the actions this person may take. */
const OrderDrawer = () => {
  const h = useOrderDrawerHook();
  const d = h.order;
  const [payForm] = Form.useForm<IPaymentForm>();
  const [releaseForm] = Form.useForm<IReleaseForm>();
  const method = Form.useWatch("method", payForm);
  const who = d && (
    <p className={merch.dialogWho}>
      <strong>{d.attendee.name}</strong> · Batch {d.attendee.batch} · {d.number} · {formatCentavos(d.total)}
    </p>
  );

  const primary =
    (h.canPay && (
      <Button type="primary" onClick={() => h.openDialog("pay")}>
        Record payment
      </Button>
    )) ||
    (h.canReady && (
      <Button type="primary" onClick={() => h.openDialog("ready")}>
        Mark ready
      </Button>
    )) ||
    (h.canRelease && (
      <Button type="primary" icon={<LuPackageCheck />} onClick={() => h.openDialog("release")}>
        Release items
      </Button>
    ));

  return (
    <Drawer
      open={h.open}
      onClose={h.close}
      width={520}
      title={d ? `Order ${d.number}` : "Order"}
      destroyOnHidden
      styles={{ content: h.themeVars }}
      footer={
        d && (
          <div className={styles.drawerActions}>
            {primary}
            {h.canCancel && <Button onClick={() => h.openDialog("cancel")}>Cancel order</Button>}
            {h.canReceipt && (
              <Button icon={<LuDownload />} onClick={h.downloadReceipt}>
                Receipt
              </Button>
            )}
            {h.canUndo && (
              <Button icon={<LuUndo2 />} onClick={() => h.openDialog("undo")}>
                Undo last release
              </Button>
            )}
            {h.canReverse && (
              <Button danger type="link" onClick={() => h.openDialog("reverse")}>
                Reverse payment record
              </Button>
            )}
            {h.canNewOrder && (
              <Button type="link" icon={<LuPlus />} onClick={h.newOrderForBuyer}>
                New order for {d.attendee.name.split(" ")[0]}
              </Button>
            )}
          </div>
        )
      }
    >
      {h.isLoading && <Skeleton active paragraph={{ rows: 8 }} />}
      {h.error && (
        <Alert type="error" showIcon message={h.error} action={<Button size="small" onClick={h.refetch}>Try again</Button>} />
      )}
      {h.stale && (
        <Alert
          type="warning"
          showIcon
          closable
          onClose={h.dismissStale}
          style={{ marginBottom: 16 }}
          message="Someone else updated this order first."
          description="It has been reloaded below. Check what changed, then try again if it's still needed."
        />
      )}

      {d && (
        <>
          <div className={styles.drawerWho}>
            <div>
              <h2 className={styles.drawerName}>{d.attendee.name}</h2>
              <span className={styles.meta}>
                Batch {d.attendee.batch} · {d.attendee.reference}
              </span>
            </div>
          </div>

          <dl className={checkin.facts}>
            <Fact label="Status">
              <StatusPill tone={PAYMENT_PILL[d.payment].tone}>{PAYMENT_PILL[d.payment].label}</StatusPill>
              {d.pickup && <StatusPill tone={PICKUP_PILL[d.pickup].tone}>{PICKUP_PILL[d.pickup].label}</StatusPill>}
            </Fact>
            <Fact label="Ordered · PHT">
              {formatPht(d.createdAt)}
              {d.createdBy ? ` · by ${d.createdBy}` : " · by the contact person"}
            </Fact>
            {d.readyAt && <Fact label="Ready · PHT">{`${formatPht(d.readyAt)}${d.readyBy ? ` · by ${d.readyBy}` : ""}`}</Fact>}
            {d.cancelledAt && (
              <Fact label="Cancelled · PHT">
                {formatPht(d.cancelledAt)}
                {d.cancelledBy ? ` · by ${d.cancelledBy}` : ""}
                {d.cancelReason ? ` — “${d.cancelReason}”` : ""}
              </Fact>
            )}
          </dl>

          <h3 className={styles.drawerSection}>Items</h3>
          <ul className={merch.lineList}>
            {d.lines.map((l) => (
              <li key={l.id} className={merch.lineRow}>
                <div>
                  <div>
                    {l.label} × {l.quantity}
                  </div>
                  <ul className={merch.partList}>
                    {l.parts.map((p) => (
                      <li key={p.allocationId}>
                        {p.label}: {p.released} of {p.qty} released
                      </li>
                    ))}
                  </ul>
                </div>
                <span className={merch.money}>{formatCentavos(l.unitPrice * l.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className={merch.totalRow}>
            <span>Total</span>
            <span className={merch.money}>{formatCentavos(d.total)}</span>
          </div>

          <h3 className={styles.drawerSection}>Payment</h3>
          {d.payments.length === 0 ? (
            <span className={styles.meta}>No payment recorded.</span>
          ) : (
            d.payments.map((p) => (
              <div key={p.id} className={merch.evidence}>
                <span className={merch.evidenceHead}>
                  <span className={p.reversedAt ? merch.struck : undefined}>
                    {formatCentavos(p.amount)} · {METHOD_LABEL[p.method]}
                    {p.reference ? ` · ${p.reference}` : ""}
                  </span>
                  {p.reversedAt ? <StatusPill tone="neutral">Reversed</StatusPill> : <StatusPill tone="success">Received</StatusPill>}
                </span>
                <span className={styles.meta}>
                  Received by {p.receivedBy} · {formatPht(p.paidAt)}
                </span>
                {p.reversedAt && (
                  <span className={styles.meta}>
                    Reversed by {p.reversedBy ?? "staff"} · {formatPht(p.reversedAt)}
                    {p.reason ? ` — “${p.reason}”` : ""}
                  </span>
                )}
              </div>
            ))
          )}
          {h.reverseBlocked && (
            <p className={styles.meta}>Items were handed over. Undo the handovers before the payment can be reversed.</p>
          )}

          <h3 className={styles.drawerSection}>Handovers</h3>
          {h.releases.length === 0 ? (
            <span className={styles.meta}>Nothing handed over yet.</span>
          ) : (
            h.releases.map((r) => (
              <div key={r.id} className={merch.evidence}>
                <span className={merch.evidenceHead}>
                  <span className={r.undoAt ? merch.struck : undefined}>Released to {r.recipient}</span>
                  {r.undoAt ? <StatusPill tone="neutral">Undone</StatusPill> : <StatusPill tone="success">Handed over</StatusPill>}
                </span>
                <span className={r.undoAt ? merch.struck : undefined}>
                  {r.lines.map((x) => `${x.label} × ${x.qty}`).join(", ")}
                </span>
                <span className={styles.meta}>
                  Released by {r.releasedBy} · {formatPht(r.releasedAt)}
                </span>
                {r.undoAt && (
                  <span className={styles.meta}>
                    Undone by {r.undoBy ?? "staff"} · {formatPht(r.undoAt)}
                    {r.reason ? ` — “${r.reason}”` : ""}
                  </span>
                )}
              </div>
            ))
          )}

          {/* ─── Record payment ─── */}
          <Modal
            open={h.dialog === "pay"}
            title="Record payment"
            okText="Record payment"
            onOk={() => payForm.submit()}
            confirmLoading={h.isSaving}
            onCancel={h.closeDialog}
            styles={{ content: h.themeVars }}
            width={460}
            destroyOnHidden
          >
            {who}
            <p className={merch.note}>Confirm full payment received outside this portal.</p>
            <Form
              form={payForm}
              preserve={false}
              layout="vertical"
              requiredMark={false}
              initialValues={{ method: h.methods[0] }}
              onFinish={h.recordPayment}
            >
              <Form.Item label="Amount received">
                <strong className={merch.money}>{formatCentavos(d.total)}</strong>
                <span className={styles.meta}> · the full order total; partial payments aren't accepted</span>
              </Form.Item>
              <Form.Item name="method" label="Method" rules={[{ required: true, message: "Choose how they paid." }]}>
                <Select options={h.methods.map((m) => ({ value: m, label: METHOD_LABEL[m] }))} aria-label="Method" />
              </Form.Item>
              <Form.Item
                name="reference"
                label="Reference · required for transfers"
                validateStatus={h.fieldErrors.reference ? "error" : undefined}
                help={h.fieldErrors.reference}
                rules={[{ required: method !== undefined && method !== "cash", whitespace: true, message: "Enter the transfer reference." }]}
              >
                <Input maxLength={100} aria-label="Reference" placeholder={method === "cash" ? "Optional for cash" : "e.g. GCash ref no."} />
              </Form.Item>
            </Form>
            <p className={styles.meta}>Received by · {h.actor}</p>
            {errorBesideFields(h.dialogError, h.fieldErrors, ["reference"]) && <Alert type="error" showIcon message={h.dialogError} />}
          </Modal>

          {/* ─── Mark ready ─── */}
          <Modal
            open={h.dialog === "ready"}
            title="Mark ready for pickup"
            okText="Mark ready"
            onOk={h.markReady}
            confirmLoading={h.isSaving}
            onCancel={h.closeDialog}
            styles={{ content: h.themeVars }}
            width={460}
            destroyOnHidden
          >
            {who}
            <p>{linesSummary(d.lines)}</p>
            <p className={styles.meta}>Handled by · {h.actor}</p>
            {h.dialogError && <Alert type="error" showIcon message={h.dialogError} />}
          </Modal>

          {/* ─── Release items ─── */}
          <Modal
            open={h.dialog === "release"}
            title="Release items"
            okText="Release items"
            onOk={() => releaseForm.submit()}
            confirmLoading={h.isSaving}
            onCancel={h.closeDialog}
            styles={{ content: h.themeVars }}
            width={500}
            destroyOnHidden
          >
            {who}
            <Form
              form={releaseForm}
              preserve={false}
              layout="vertical"
              requiredMark={false}
              initialValues={{
                recipient: d.attendee.name,
                counts: Object.fromEntries(h.remaining.filter((p) => p.left > 0).map((p) => [p.allocationId, p.left])),
              }}
              onFinish={h.releaseItems}
            >
              <Form.Item
                name="recipient"
                label="Received by · buyer or authorized representative"
                rules={[{ required: true, whitespace: true, message: "Who is taking the items?" }]}
              >
                <Input maxLength={100} aria-label="Received by" />
              </Form.Item>
              <p className={merch.note}>Verify authorization for a representative. Set items staying behind to zero.</p>
              {h.remaining.filter((p) => p.left > 0).map((p) => (
                <Form.Item
                  key={p.allocationId}
                  name={["counts", p.allocationId]}
                  label={`${p.label}${p.label === p.line ? "" : ` (${p.line})`} · ${p.left} remaining`}
                  style={{ marginBottom: 12 }}
                >
                  <InputNumber min={0} max={p.left} precision={0} aria-label={`${p.label} to release`} />
                </Form.Item>
              ))}
              {h.remaining.some((p) => p.left === 0) && (
                <p className={styles.meta}>
                  Already handed over: {h.remaining.filter((p) => p.left === 0).map((p) => `${p.label} × ${p.qty}`).join(", ")}
                </p>
              )}
            </Form>
            <p className={styles.meta}>Released by · {h.actor}</p>
            {h.dialogError && <Alert type="error" showIcon message={h.dialogError} />}
          </Modal>

          <ReasonModal
            open={h.dialog === "undo"}
            title="Undo last release"
            description={`Confirm the goods are back in stock. They will remain reserved for ${d.number}.${
              h.latestRelease ? ` Undoing: ${h.latestRelease.lines.map((x) => `${x.label} × ${x.qty}`).join(", ")} to ${h.latestRelease.recipient}.` : ""
            }`}
            label="Reason"
            okText="Undo last release"
            required
            loading={h.isSaving}
            themeVars={h.themeVars}
            onCancel={h.closeDialog}
            onSubmit={h.undoRelease}
          />
          <ReasonModal
            open={h.dialog === "cancel"}
            title="Cancel order"
            description={`Cancels ${d.number} for ${d.attendee.name} and releases all reserved stock.`}
            label="Reason"
            okText="Cancel order"
            danger
            required
            loading={h.isSaving}
            themeVars={h.themeVars}
            onCancel={h.closeDialog}
            onSubmit={h.cancelOrder}
          />
          <ReasonModal
            open={h.dialog === "reverse"}
            title="Reverse payment record"
            description="Removes the payment from collections. Handle refunds separately. The order becomes unpaid and keeps its reserved items."
            label="Reason"
            okText="Reverse payment"
            danger
            required
            loading={h.isSaving}
            themeVars={h.themeVars}
            onCancel={h.closeDialog}
            onSubmit={h.reversePayment}
          />
        </>
      )}
    </Drawer>
  );
};

export default OrderDrawer;
