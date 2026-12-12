import { Alert, Button, DatePicker, Dropdown, Empty, Input, Segmented, Select, Table, Tooltip } from "antd";
import { LuBanknote, LuCheck, LuDownload, LuEllipsis, LuExternalLink, LuRotateCw, LuSearch, LuX, LuZoomIn } from "react-icons/lu";
import PageHeader from "../../components/common/page/PageHeader";
import StatusPill from "../../components/common/status/StatusPill";
import ReasonModal from "../../components/registrant/ReasonModal";
import RecordPaymentModal from "../../components/registrant/RecordPaymentModal";
import { usePaymentsHook, type IPaymentsView } from "../../hook/payment/payments.hook";
import type { IPaymentProofResponse, IPaymentRecordResponse } from "../../models/data/payment/payment.response";
import * as cms from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import * as verify from "../../styles/payment/verify.payment.css";
import * as styles from "../../styles/registrant/registrant.css";
import { formatClock, formatCount, formatPeso, formatShortDate } from "../../utils/format.utils";
import { methodLabel, PAYMENT_METHODS } from "../../utils/registrant.labels.utils";
import { PAYMENT_STATUS } from "../../utils/registrant.status.utils";
import DefRows from "../../components/registrant/DefRows";

const RECORD_STATUSES = (["pending_verification", "verified", "rejected", "refund_pending", "refunded"] as const).map((value) => ({
  value,
  label: PAYMENT_STATUS[value].label,
}));

/** Payments: verify what registrants sent, see every payment, record one taken at the office. */
const Payments = () => {
  const h = usePaymentsHook();
  const p = h.selected;
  const turn = { transform: `scale(${h.zoom}) rotate(${h.rotation}deg)` };

  return (
    <>
      <PageHeader
        title="Payments"
        actions={
          <>
            <Button icon={<LuDownload />} onClick={h.goToExports}>
              Export
            </Button>
            <Button type="primary" icon={<LuBanknote />} onClick={() => h.recordPayment.open()}>
              Record payment
            </Button>
          </>
        }
      />

      <Segmented<IPaymentsView>
        value={h.view}
        onChange={h.setView}
        style={{ marginBottom: 16 }}
        options={[
          { value: "verify", label: `To verify · ${formatCount(h.toVerify)}` },
          { value: "all", label: "All payments" },
        ]}
      />

      {h.view === "verify" ? (
        <div className={styles.reviewGrid}>
          <section className={`${card} ${cms.tableCard}`} aria-label="Payments to verify">
            <div className={cms.toolbar}>
              <span className={styles.filterTag}>Status: Pending verification</span>
              <Select allowClear placeholder="Method" value={h.method} onChange={h.setMethod} options={PAYMENT_METHODS.filter((m) => m.value !== "Cash")} style={{ width: 140 }} />
              <Select allowClear showSearch placeholder="Batch" value={h.batch} onChange={h.setBatch} options={h.batchOptions} optionFilterProp="label" style={{ width: 130 }} />
              <DatePicker.RangePicker value={h.dates} onChange={(range) => h.setDates(range)} placeholder={["Submitted from", "to"]} style={{ width: 250 }} />
              {h.isQueueFiltered && (
                <Button type="link" onClick={h.clearQueueFilters}>
                  Clear filters
                </Button>
              )}
              <span className={cms.spacer} />
              <span className={cms.muted}>{formatCount(h.queueItems.length)} payments · oldest first</span>
            </div>

            {h.queueError && (
              <Alert type="error" showIcon banner message={h.queueError} action={<Button size="small" onClick={() => h.refetchQueue()}>Try again</Button>} />
            )}

            <Table<IPaymentProofResponse>
              rowKey="id"
              loading={h.isQueueLoading}
              dataSource={h.queueItems}
              scroll={{ x: 760 }}
              pagination={{ pageSize: 10, hideOnSinglePage: true, showSizeChanger: false }}
              rowClassName={(row) => `${styles.clickableRow} ${row.id === p?.id ? styles.selectedRow : ""}`}
              onRow={(row) => ({ onClick: () => h.select(row.id) })}
              locale={{ emptyText: h.isQueueFiltered ? "No payments match these filters." : "No payments waiting. Nice work." }}
              columns={[
                { title: "Registrant", dataIndex: "fullName", render: (name: string) => <span className={cms.strong}>{name}</span> },
                { title: "Batch", dataIndex: "batch", width: 80 },
                { title: "Amount", dataIndex: "amountPaid", width: 100, align: "right", render: formatPeso },
                { title: "Method", dataIndex: "method", width: 120, render: methodLabel },
                { title: "Reference", dataIndex: "reference", width: 160 },
                {
                  title: "Proof",
                  key: "proof",
                  width: 70,
                  render: (_, row) =>
                    row.fileName && row.fileName !== "No receipt" ? (
                      <span className={styles.proofCheck} aria-label="Receipt attached">✓</span>
                    ) : (
                      <span className={cms.muted}>None</span>
                    ),
                },
                { title: "Submitted", dataIndex: "uploadedAt", width: 120, render: (at: string) => formatShortDate(at) },
              ]}
            />
          </section>

          <aside className={`${card} ${styles.panel}`} aria-label="Payment under review">
            {!p ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Pick a payment to review." style={{ padding: 32 }} />
            ) : (
              <div className={styles.panelBody}>
                <div className={styles.panelWho}>
                  <span>
                    <a
                      className={cms.strong}
                      href={`#${p.registrantId}`}
                      onClick={(e) => {
                        e.preventDefault();
                        h.openRegistrant(p.registrantId);
                      }}
                    >
                      {p.fullName}
                    </a>{" "}
                    <span className={cms.muted}>· Batch {p.batch}</span>
                  </span>
                  <StatusPill tone="warning">Pending verification</StatusPill>
                </div>

                <figure className={verify.figure}>
                  <div className={verify.proofFrame}>
                    <span className={verify.proofTools}>
                      <Tooltip title={h.zoom >= 2 ? "Reset zoom" : "Zoom in"}>
                        <Button size="small" icon={<LuZoomIn />} aria-label="Zoom in" onClick={h.zoomIn} />
                      </Tooltip>
                      <Tooltip title="Rotate">
                        <Button size="small" icon={<LuRotateCw />} aria-label="Rotate" onClick={h.rotate} />
                      </Tooltip>
                      {p.imageUrl && (
                        <Tooltip title="Full size">
                          <Button size="small" icon={<LuExternalLink />} aria-label="Open full size" href={p.imageUrl} target="_blank" />
                        </Tooltip>
                      )}
                    </span>
                    {p.imageUrl ? (
                      <img className={verify.proofImage} src={p.imageUrl} alt={`${p.method} receipt from ${p.fullName}`} style={turn} />
                    ) : (
                      <div className={verify.receipt} style={turn} aria-label="Receipt details">
                        <strong className={verify.receiptAmount}>{formatPeso(p.amountPaid)}.00</strong>
                        <span>Ref. {p.reference}</span>
                        <span>{formatShortDate(p.paidOn)}</span>
                      </div>
                    )}
                  </div>
                  <figcaption className={verify.caption}>
                    Proof · {p.fileName} · uploaded {formatShortDate(p.uploadedAt)}, {formatClock(p.uploadedAt)}
                  </figcaption>
                </figure>

                <DefRows
                  rows={[
                    ["Expected", formatPeso(p.amountExpected)],
                    [
                      "Paid",
                      <>
                        {formatPeso(p.amountPaid)}
                        {h.shortBy > 0 && <span className={styles.short}> · {formatPeso(h.shortBy)} short</span>}
                      </>,
                    ],
                    ["Method", methodLabel(p.method)],
                    ["Reference", p.reference],
                    ["Payment date", formatShortDate(p.paidOn)],
                  ]}
                />

                {p.warning && <Alert type="warning" showIcon message={p.warning} />}

                <label className={verify.noteLabel}>
                  Note to registrant
                  <Input.TextArea
                    ref={h.noteRef}
                    rows={2}
                    value={h.note}
                    onChange={(e) => h.setNote(e.target.value)}
                    placeholder="Required when rejecting. Sent by email and shown in My Registration."
                  />
                </label>

                <div className={styles.panelActions}>
                  <Button
                    type="primary"
                    icon={<LuCheck />}
                    onClick={h.verify}
                    loading={h.savingDecision === "approve"}
                    disabled={h.savingDecision != null}
                  >
                    Verify
                  </Button>
                  <Button
                    danger
                    icon={<LuX />}
                    onClick={h.reject}
                    loading={h.savingDecision === "reject"}
                    disabled={h.savingDecision != null}
                  >
                    Reject
                  </Button>
                </div>
                <span className={verify.shortcuts}>
                  Shortcuts: <kbd className={verify.key}>V</kbd> verify · <kbd className={verify.key}>R</kbd> reject ·{" "}
                  <kbd className={verify.key}>J</kbd>/<kbd className={verify.key}>K</kbd> next/previous
                </span>
              </div>
            )}
          </aside>
        </div>
      ) : (
        <section className={`${card} ${cms.tableCard}`} aria-label="All payments">
          <div className={cms.toolbar}>
            <Input
              allowClear
              prefix={<LuSearch aria-hidden />}
              placeholder="Search name, registration no. or reference"
              aria-label="Search payments"
              value={h.searchInput}
              onChange={(e) => h.setSearchInput(e.target.value)}
              style={{ width: 320 }}
            />
            <Select
              allowClear
              placeholder="Status: All"
              value={h.status}
              onChange={h.setStatus}
              options={RECORD_STATUSES.map((s) => ({
                ...s,
                label: h.counts ? `${s.label} · ${formatCount(h.counts[s.value])}` : s.label,
              }))}
              style={{ width: 230 }}
            />
            <Select allowClear placeholder="Method: All" value={h.allMethod} onChange={h.setAllMethod} options={PAYMENT_METHODS} style={{ width: 150 }} />
          </div>

          {h.error && (
            <Alert type="error" showIcon banner message={h.error} action={<Button size="small" onClick={() => h.refetch()}>Try again</Button>} />
          )}

          <Table<IPaymentRecordResponse>
            rowKey="id"
            loading={h.isLoading}
            dataSource={h.rows}
            scroll={{ x: 1000 }}
            locale={{ emptyText: "No payments match." }}
            pagination={{
              current: h.page,
              pageSize: h.pageSize,
              total: h.total,
              onChange: h.setPage,
              showSizeChanger: false,
              showTotal: (total, [first, last]) => `Showing ${formatCount(first)}–${formatCount(last)} of ${formatCount(total)}`,
            }}
            columns={[
              {
                title: "Registrant",
                key: "registrant",
                render: (_, row) => (
                  <a
                    className={cms.strong}
                    href={`#${row.registrantId}`}
                    onClick={(e) => {
                      e.preventDefault();
                      h.openRegistrant(row.registrantId);
                    }}
                  >
                    {row.fullName}
                    <span className={cms.sub}>{row.referenceNo}</span>
                  </a>
                ),
              },
              { title: "Batch", dataIndex: "batch", width: 80 },
              {
                title: "Amount",
                key: "amount",
                width: 110,
                align: "right",
                render: (_, row) => formatPeso(row.amountPaid),
              },
              { title: "Method", dataIndex: "method", width: 120, render: methodLabel },
              { title: "Reference", dataIndex: "reference", width: 150, render: (ref?: string) => ref ?? <span className={cms.muted}>—</span> },
              {
                title: "Status",
                dataIndex: "status",
                width: 170,
                render: (status: IPaymentRecordResponse["status"]) => (
                  <StatusPill tone={PAYMENT_STATUS[status].tone}>{PAYMENT_STATUS[status].label}</StatusPill>
                ),
              },
              { title: "Submitted", dataIndex: "submittedAt", width: 120, render: (at: string) => formatShortDate(at) },
              {
                title: "Reviewed by",
                key: "reviewed",
                width: 150,
                render: (_, row) => row.reviewedBy ?? row.loggedBy ?? <span className={cms.muted}>—</span>,
              },
              {
                title: <span className={cms.muted}>Actions</span>,
                key: "actions",
                width: 70,
                align: "right",
                render: (_, row) => (
                  <Dropdown
                    trigger={["click"]}
                    placement="bottomRight"
                    menu={{
                      items: [
                        { key: "open", label: "Open registrant", onClick: () => h.openRegistrant(row.registrantId) },
                        ...(row.status === "pending_verification"
                          ? [{ key: "review", label: "Review", onClick: () => h.reviewPayment(row.id) }]
                          : []),
                        ...(row.status === "verified"
                          ? [{ key: "refund", label: "Refund", danger: true, onClick: () => h.askRefund(row, false) }]
                          : []),
                        ...(row.status === "verified" || row.status === "refund_pending"
                          ? [{ key: "refunded", label: "Mark refunded", onClick: () => h.askRefund(row, true) }]
                          : []),
                      ],
                    }}
                  >
                    <Button type="text" size="small" icon={<LuEllipsis />} aria-label={`Actions for ${row.fullName}’s payment`} />
                  </Dropdown>
                ),
              },
            ]}
          />
        </section>
      )}

      <RecordPaymentModal h={h.recordPayment} />
      <ReasonModal
        open={h.refunding != null}
        title={h.refunding?.title ?? ""}
        description={h.refunding?.description}
        label="Reason"
        okText={h.refunding?.okText ?? "OK"}
        danger={h.refunding?.danger}
        loading={h.isRefunding}
        themeVars={h.themeVars}
        onCancel={h.closeRefund}
        onSubmit={h.submitRefund}
      />
    </>
  );
};

export default Payments;
