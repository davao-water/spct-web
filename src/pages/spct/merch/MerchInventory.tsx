import { Alert, Button, Form, Input, InputNumber, Modal, Select, Skeleton, Table, Tooltip } from "antd";
import { LuSearch, LuSlidersHorizontal } from "react-icons/lu";
import StatusPill from "../../../components/common/status/StatusPill";
import MerchTop from "../../../components/spct/merch/MerchTop";
import { PAGE_SIZES, showTotal } from "../../../components/spct/merch/OrderTableParts";
import { STOCK_FILTERS, useMerchInventoryHook, type IAdjustForm } from "../../../hook/spct/merch.inventory.hook";
import type { IStockRow } from "../../../models/data/spct/spct.merch.response";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as merch from "../../../styles/spct/merch.css";
import * as styles from "../../../styles/spct/staff.css";
import { formatCount } from "../../../utils/format.utils";
import { errorBesideFields } from "../../../utils/spct.merch.utils";

const num = (n: number) => <span className={merch.money}>{formatCount(n)}</span>;

/** Merchandise · Inventory: stock per product and size. Adjustments always carry a reason. */
const MerchInventory = () => {
  const h = useMerchInventoryHook();
  const [form] = Form.useForm<IAdjustForm>();
  const delta = Form.useWatch("delta", form) ?? 0;
  const a = h.adjusting;

  return (
    <>
      <MerchTop />

      {h.error && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={h.error}
          action={<Button size="small" onClick={h.refetch}>Try again</Button>}
        />
      )}

      <section className={`${card} ${cms.tableCard}`} aria-label="Inventory">
        <div className={cms.toolbar}>
          <Input
            allowClear
            prefix={<LuSearch aria-hidden />}
            placeholder="Product or size"
            aria-label="Search inventory"
            value={h.searchInput}
            onChange={(e) => h.setSearchInput(e.target.value)}
            style={{ width: 260 }}
          />
          <Select
            allowClear
            placeholder="Filter: All"
            aria-label="Stock filter"
            value={h.status}
            onChange={h.setStatus}
            options={STOCK_FILTERS}
            style={{ width: 180 }}
          />
          <span className={cms.spacer} />
          {h.lowThreshold !== undefined && <span className={cms.muted}>Low stock: {h.lowThreshold} or fewer available</span>}
          {h.isFiltered && (
            <Button type="link" onClick={h.clearFilters}>
              Clear filters
            </Button>
          )}
        </div>

        {h.isFirstLoad ? (
          <div className={cms.cardBody}>
            <Skeleton active title={false} paragraph={{ rows: 8 }} />
          </div>
        ) : (
          <Table<IStockRow>
            rowKey="id"
            loading={h.isFetching}
            dataSource={h.rows}
            scroll={{ x: 900 }}
            onChange={h.onTableChange}
            locale={{
              emptyText: h.isFiltered ? (
                <span>
                  No stock lines match.{" "}
                  <Button type="link" onClick={h.clearFilters}>
                    Clear filters
                  </Button>
                </span>
              ) : (
                "No stock lines yet."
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
                title: "Product · size",
                key: "product",
                sorter: true,
                sortOrder: h.sortOrder("product"),
                render: (_, r) => (
                  <span className={merch.cellStack}>
                    <span className={merch.cellMain}>{r.label}</span>
                    <span className={merch.cellSub}>
                      {r.code} · {r.category}
                      {r.listed ? "" : " · hidden"}
                    </span>
                  </span>
                ),
              },
              { title: "On hand", key: "onHand", width: 110, sorter: true, sortOrder: h.sortOrder("onHand"), render: (_, r) => num(r.onHand) },
              { title: "Reserved", key: "reserved", width: 110, sorter: true, sortOrder: h.sortOrder("reserved"), render: (_, r) => num(r.reserved) },
              { title: "Released", key: "released", width: 110, render: (_, r) => num(r.released) },
              {
                title: "Available",
                key: "available",
                width: 190,
                sorter: true,
                sortOrder: h.sortOrder("available"),
                render: (_, r) => (
                  <span className={merch.pills}>
                    {r.available <= 0 ? (
                      <StatusPill tone="error">Out · 0</StatusPill>
                    ) : r.low ? (
                      <StatusPill tone="warning">Low · {formatCount(r.available)}</StatusPill>
                    ) : (
                      <StatusPill tone="success">{formatCount(r.available)}</StatusPill>
                    )}
                    {!r.reconciled && (
                      <Tooltip title="The counters don't match the stock movements. Count this line and tell the system administrator.">
                        <span>
                          <StatusPill tone="error">Check</StatusPill>
                        </span>
                      </Tooltip>
                    )}
                  </span>
                ),
              },
              ...(h.canAdjust
                ? [
                    {
                      title: "",
                      key: "adjust",
                      width: 56,
                      render: (_: unknown, r: IStockRow) => (
                        <Tooltip title={`Adjust stock for ${r.label}`}>
                          <Button type="text" icon={<LuSlidersHorizontal />} aria-label={`Adjust stock for ${r.label}`} onClick={() => h.openAdjust(r)} />
                        </Tooltip>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        )}
      </section>

      <Modal
        open={!!a}
        title="Adjust stock"
        okText="Save adjustment"
        onOk={() => form.submit()}
        confirmLoading={h.isSaving}
        onCancel={h.close}
        styles={{ content: h.themeVars }}
        width={460}
        destroyOnHidden
      >
        {a && (
          <>
            <p className={merch.dialogWho}>
              <strong>{a.label}</strong> · {a.onHand} on hand · {a.reserved} reserved · {a.available} available
            </p>
            <p className={merch.note}>
              Add a delivery with a positive number; remove damaged or missing units with a negative one. On hand can't go
              below what is reserved for orders ({a.reserved}) — cancel or release those orders first.
            </p>
            <Form form={form} layout="vertical" requiredMark={false} onFinish={h.save} initialValues={{ delta: undefined, reason: "" }}>
              <Form.Item
                name="delta"
                label="Change in units (+ or −)"
                rules={[
                  { required: true, message: "Enter how many units to add or remove." },
                  { validator: (_, v?: number) => (v === 0 ? Promise.reject(new Error("Enter a change other than zero.")) : Promise.resolve()) },
                ]}
                {...(h.fieldErrors.delta ? { validateStatus: "error" as const, help: h.fieldErrors.delta } : {})}
              >
                <InputNumber precision={0} min={-a.onHand} max={100000} aria-label="Change in units" style={{ width: 160 }} />
              </Form.Item>
              <Form.Item
                name="reason"
                label="Reason"
                rules={[{ required: true, whitespace: true, message: "Say why; it goes in the stock ledger." }]}
                {...(h.fieldErrors.reason ? { validateStatus: "error" as const, help: h.fieldErrors.reason } : {})}
              >
                <Input.TextArea rows={2} maxLength={300} aria-label="Reason" placeholder="e.g. Second delivery counted" />
              </Form.Item>
            </Form>
            <p className={styles.meta}>
              After saving: {formatCount(a.onHand + (delta || 0))} on hand · {formatCount(a.available + (delta || 0))} available
            </p>
            {errorBesideFields(h.formError, h.fieldErrors, ["delta", "reason"]) && <Alert type="error" showIcon message={h.formError} />}
          </>
        )}
      </Modal>
    </>
  );
};

export default MerchInventory;
