import { Alert, Button, DatePicker, Form, Input, Modal, Select, Skeleton, Table } from "antd";
import dayjs from "dayjs";
import { LuSearch, LuWallet } from "react-icons/lu";
import StatusPill from "../../../components/common/status/StatusPill";
import MerchTop from "../../../components/spct/merch/MerchTop";
import { PAGE_SIZES, showTotal } from "../../../components/spct/merch/OrderTableParts";
import { COLLECTION_FILTERS, useMerchCollectionsHook, type ICountForm } from "../../../hook/spct/merch.collections.hook";
import type { ICashierDay, ICollectionRow } from "../../../models/data/spct/spct.merch.response";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as merch from "../../../styles/spct/merch.css";
import * as styles from "../../../styles/spct/staff.css";
import { formatCentavos, formatCount } from "../../../utils/format.utils";
import { METHOD_LABEL, errorBesideFields, formatPht, parsePesos } from "../../../utils/spct.merch.utils";

const DAY = "YYYY-MM-DD";

const Variance = ({ value }: { value: number }) =>
  value === 0 ? (
    <StatusPill tone="success">Balanced</StatusPill>
  ) : (
    <StatusPill tone="error">
      {value > 0 ? "Over" : "Short"} · {formatCentavos(Math.abs(value))}
    </StatusPill>
  );

/** Merchandise · Collections: the day's reconciliation per cashier, then every recorded payment. */
const MerchCollections = () => {
  const h = useMerchCollectionsHook();
  const [form] = Form.useForm<ICountForm>();
  const typed = Form.useWatch("counted", form);
  const typedCentavos = parsePesos(typed);
  const expected = h.counting?.expected;
  const differs = typedCentavos !== undefined && expected !== undefined && typedCentavos !== expected;

  return (
    <>
      <MerchTop />

      <section className={card} aria-labelledby="reconcile" style={{ marginBottom: 16 }}>
        <div className={cms.cardHead}>
          <h2 id="reconcile" className={cms.cardTitle}>
            Daily reconciliation
          </h2>
          {h.canCount && (
            <Button icon={<LuWallet />} onClick={() => h.openCount(h.canAll ? undefined : h.cashiers[0])}>
              Count cash
            </Button>
          )}
        </div>
        <div className={merch.reconcileFilters} style={{ paddingTop: 16 }}>
          <label className={merch.filterField}>
            Payment day · PHT
            <DatePicker
              allowClear={false}
              value={dayjs(h.day)}
              format="D MMM YYYY"
              disabledDate={(d) => d.format(DAY) > h.today}
              onChange={(d) => h.setDay(d?.format(DAY))}
              aria-label="Payment day"
            />
          </label>
          {h.canAll && (
            <label className={merch.filterField}>
              Cashier
              <Select
                allowClear
                placeholder="All cashiers"
                aria-label="Cashier"
                value={h.cashierId}
                onChange={h.setCashierId}
                options={h.cashierOptions}
                style={{ width: 220 }}
              />
            </label>
          )}
        </div>

        {h.summaryError && (
          <Alert type="error" showIcon style={{ margin: "0 20px 16px" }} message={h.summaryError} action={<Button size="small" onClick={h.refetchSummary}>Try again</Button>} />
        )}
        {h.summaryLoading ? (
          <div className={cms.cardBody}>
            <Skeleton active title={false} paragraph={{ rows: 3 }} />
          </div>
        ) : (
          <>
            <div className={merch.methodTotals}>
              {h.methodTotals.map((m) => (
                <div key={m.key} className={merch.methodTotal}>
                  <span>{m.label}</span>
                  <span className={merch.methodNet}>{formatCentavos(m.net)}</span>
                  <span>
                    {formatCentavos(m.gross)} received · {formatCentavos(m.reversed)} reversed · {formatCount(m.count)} paid
                  </span>
                </div>
              ))}
            </div>

            <Table<ICashierDay>
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={h.cashiers}
              scroll={{ x: 760 }}
              locale={{ emptyText: "No payments received or reversed on this day." }}
              columns={[
                { title: "Cashier", dataIndex: "name", key: "name" },
                {
                  title: "Expected cash",
                  key: "expected",
                  render: (_, c) => (
                    <span className={merch.cellStack}>
                      <span className={merch.money}>{formatCentavos(c.cash.net)}</span>
                      <span className={merch.cellSub}>
                        {formatCount(c.cash.count)} cash · {formatCentavos(c.cash.reversed)} reversed
                      </span>
                    </span>
                  ),
                },
                {
                  title: "GCash and bank",
                  key: "other",
                  render: (_, c) => <span className={merch.money}>{formatCentavos(c.other.net)}</span>,
                },
                {
                  title: "Latest count",
                  key: "count",
                  render: (_, c) =>
                    c.counts[0] ? (
                      <span className={merch.cellStack}>
                        <span className={merch.money}>{formatCentavos(c.counts[0].counted)}</span>
                        <span className={merch.cellSub}>
                          {c.counts[0].recordedBy} · {formatPht(c.counts[0].at)}
                          {c.counts.length > 1 ? ` · ${c.counts.length} counts` : ""}
                        </span>
                        {c.counts[0].note && <span className={merch.cellSub}>“{c.counts[0].note}”</span>}
                      </span>
                    ) : (
                      <StatusPill tone="warning">Not counted</StatusPill>
                    ),
                },
                {
                  title: "Variance",
                  key: "variance",
                  render: (_, c) => (c.counts[0] ? <Variance value={c.counts[0].variance} /> : <span className={cms.muted}>—</span>),
                },
                ...(h.canCount
                  ? [
                      {
                        title: "",
                        key: "action",
                        width: 120,
                        render: (_: unknown, c: ICashierDay) => (
                          <Button size="small" onClick={() => h.openCount(c)}>
                            Count cash
                          </Button>
                        ),
                      },
                    ]
                  : []),
              ]}
            />
            <p className={merch.boxNote} style={{ paddingTop: 12 }}>
              Expected physical cash = cash received that day minus cash reversals posted that day. Counts are never edited; a recount is saved as a new count.
            </p>
          </>
        )}
      </section>

      {h.error && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={h.error}
          action={<Button size="small" onClick={h.refetch}>Try again</Button>}
        />
      )}

      <section className={`${card} ${cms.tableCard}`} aria-label="Payment register">
        <div className={cms.cardHead}>
          <h2 className={cms.cardTitle}>Payment register</h2>
          <span className={cms.cardNote}>{h.canAll ? "Every payment recorded, reversed ones included" : "Payments you received"}</span>
        </div>
        <div className={cms.toolbar}>
          <Input
            allowClear
            prefix={<LuSearch aria-hidden />}
            placeholder="Order, name or reference"
            aria-label="Search payments"
            value={h.searchInput}
            onChange={(e) => h.setSearchInput(e.target.value)}
            style={{ width: 260 }}
          />
          <Select
            allowClear
            placeholder="Method: All"
            aria-label="Method or status"
            value={h.status}
            onChange={h.setStatus}
            options={COLLECTION_FILTERS}
            style={{ width: 170 }}
          />
          {h.canAll && (
            <Select
              allowClear
              placeholder="Cashier: All"
              aria-label="Register cashier"
              value={h.registerCashier}
              onChange={h.setRegisterCashier}
              options={h.cashierOptions}
              style={{ width: 180 }}
            />
          )}
          <DatePicker.RangePicker
            aria-label="Paid between"
            value={h.range ? [dayjs(h.range[0]), dayjs(h.range[1])] : null}
            format="D MMM YYYY"
            onChange={(v) => h.setRange(v?.[0] && v?.[1] ? [v[0].format(DAY), v[1].format(DAY)] : undefined)}
          />
          <span className={cms.spacer} />
          {h.isFiltered && (
            <Button type="link" onClick={h.clearFilters}>
              Clear filters
            </Button>
          )}
        </div>

        {h.isFirstLoad ? (
          <div className={cms.cardBody}>
            <Skeleton active title={false} paragraph={{ rows: 6 }} />
          </div>
        ) : (
          <Table<ICollectionRow>
            rowKey="id"
            loading={h.isFetching}
            dataSource={h.rows}
            scroll={{ x: 1000 }}
            onChange={h.onTableChange}
            locale={{
              emptyText: h.isFiltered ? (
                <span>
                  No payments match.{" "}
                  <Button type="link" onClick={h.clearFilters}>
                    Clear filters
                  </Button>
                </span>
              ) : (
                "No payments recorded yet."
              ),
            }}
            pagination={{
              current: h.page,
              pageSize: h.pageSize,
              total: h.total,
              showSizeChanger: true,
              pageSizeOptions: PAGE_SIZES,
              showTotal,
            }}
            columns={[
              {
                title: "Order",
                key: "number",
                sorter: true,
                sortOrder: h.sortOrder("number"),
                render: (_, r) => (
                  <span className={merch.cellStack}>
                    <a
                      className={merch.cellMain}
                      href={`#${r.orderId}`}
                      onClick={(e) => {
                        e.preventDefault();
                        h.openOrder(r.orderId);
                      }}
                    >
                      {r.number}
                    </a>
                    <span className={merch.cellSub}>
                      {r.attendee.name} · {r.attendee.batch}
                    </span>
                  </span>
                ),
              },
              {
                title: "Method",
                key: "method",
                width: 130,
                sorter: true,
                sortOrder: h.sortOrder("method"),
                render: (_, r) => METHOD_LABEL[r.method],
              },
              {
                title: "Amount",
                key: "amount",
                width: 120,
                sorter: true,
                sortOrder: h.sortOrder("amount"),
                render: (_, r) => <span className={`${merch.money} ${r.reversedAt ? merch.struck : ""}`}>{formatCentavos(r.amount)}</span>,
              },
              { title: "Reference", key: "reference", width: 150, render: (_, r) => r.reference ?? <span className={cms.muted}>—</span> },
              {
                title: "Received by · PHT",
                key: "paid",
                sorter: true,
                sortOrder: h.sortOrder("paid"),
                render: (_, r) => (
                  <span className={merch.cellStack}>
                    <span>{r.receivedBy.name}</span>
                    <span className={merch.cellSub}>{formatPht(r.paidAt)}</span>
                  </span>
                ),
              },
              {
                title: "Status",
                key: "status",
                width: 220,
                render: (_, r) =>
                  r.reversedAt ? (
                    <span className={merch.cellStack}>
                      <span>
                        <StatusPill tone="neutral">Reversed</StatusPill>
                      </span>
                      <span className={merch.cellSub}>
                        {r.reversedBy ?? "staff"} · {formatPht(r.reversedAt)}
                        {r.reason ? ` — “${r.reason}”` : ""}
                      </span>
                    </span>
                  ) : (
                    <StatusPill tone="success">Received</StatusPill>
                  ),
              },
            ]}
          />
        )}
      </section>

      <Modal
        open={!!h.counting}
        title="Count cash"
        okText="Save count"
        onOk={() => form.submit()}
        confirmLoading={h.isCounting}
        onCancel={h.closeCount}
        styles={{ content: h.themeVars }}
        width={460}
        destroyOnHidden
      >
        {h.counting && (
          <>
            <p className={merch.dialogWho}>
              <strong>{h.counting.name}</strong> · {dayjs(h.day).format("D MMM YYYY")} (PHT)
              {expected !== undefined && <> · expected {formatCentavos(expected)}</>}
            </p>
            {h.canAll && !h.counting.cashierId && (
              <p className={merch.note}>This records a count of your own drawer. To count another cashier's, use Count cash on their row.</p>
            )}
            <Form form={form} layout="vertical" requiredMark={false} onFinish={h.saveCount}>
              <Form.Item
                name="counted"
                label="Cash counted (₱)"
                rules={[{ required: true, whitespace: true, message: "Enter the cash counted." }]}
                {...(h.countFields.counted ? { validateStatus: "error" as const, help: h.countFields.counted } : {})}
              >
                <Input inputMode="decimal" prefix="₱" aria-label="Cash counted in pesos" autoFocus />
              </Form.Item>
              {differs && (
                <p className={styles.meta}>
                  Difference: {typedCentavos! > expected! ? "+" : "−"}
                  {formatCentavos(Math.abs(typedCentavos! - expected!))}. Explain it below.
                </p>
              )}
              <Form.Item
                name="note"
                label={differs ? "Note · required when the count differs" : "Note"}
                rules={[{ required: differs, whitespace: true, message: "Explain the difference." }]}
                {...(h.countFields.note ? { validateStatus: "error" as const, help: h.countFields.note } : {})}
              >
                <Input.TextArea rows={2} maxLength={500} aria-label="Note" />
              </Form.Item>
            </Form>
            <p className={styles.meta}>The expected amount is worked out by the server from the payments recorded. Recorded by · {h.actor}</p>
            {errorBesideFields(h.countError, h.countFields, ["counted", "note"]) && <Alert type="error" showIcon message={h.countError} />}
          </>
        )}
      </Modal>
    </>
  );
};

export default MerchCollections;
