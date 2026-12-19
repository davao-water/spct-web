import { Alert, Button, Empty, Form, Input, InputNumber, Modal, Select, Spin } from "antd";
import { LuPlus, LuSearch, LuTrash2 } from "react-icons/lu";
import StatusPill from "../../common/status/StatusPill";
import { MAX_PER_LINE, useNewOrderHook } from "../../../hook/spct/new.order.hook";
import * as merch from "../../../styles/spct/merch.css";
import * as styles from "../../../styles/spct/staff.css";
import { formatCentavos } from "../../../utils/format.utils";
import { ATTENDEE_STATUS } from "../../../utils/spct.format.utils";

/** New order: who it's for, then the cart, then "Reserve order" (stock is held until paid or cancelled). */
const NewOrderModal = () => {
  const h = useNewOrderHook();

  return (
    <Modal
      open={h.open}
      title="New order"
      onCancel={h.close}
      styles={{ content: h.themeVars }}
      width={600}
      destroyOnHidden
      footer={
        <>
          <Button onClick={h.close}>Close</Button>
          <Button type="primary" disabled={!h.canReserve} loading={h.isSaving} onClick={h.reserve}>
            Reserve order
          </Button>
        </>
      }
    >
      {!h.buyer ? (
        <>
          <p className={styles.meta} style={{ marginTop: 0 }}>
            Find the person by name or registration reference, or scan their pass in the strip above.
          </p>
          <Input
            autoFocus
            allowClear
            prefix={<LuSearch aria-hidden />}
            placeholder="Name or reference, at least 2 letters"
            aria-label="Find buyer"
            value={h.searchInput}
            onChange={(e) => h.setSearchInput(e.target.value)}
          />
          {h.buyerError && <Alert type="error" showIcon style={{ marginTop: 8 }} message={h.buyerError} />}
          {h.searching && !h.buyerResults.length && <Spin style={{ display: "block", marginTop: 12 }} />}
          {h.buyerResults.length > 0 && (
            <ul className={merch.buyerList}>
              {h.buyerResults.map((b) => (
                <li key={b.id} className={merch.buyerRow}>
                  <span className={merch.cellStack}>
                    <span className={merch.cellMain}>{b.name}</span>
                    <span className={merch.cellSub}>
                      Batch {b.batch} · {b.reference}
                      {b.orders ? ` · ${b.orders} order${b.orders === 1 ? "" : "s"}` : ""}
                    </span>
                  </span>
                  {b.status === "active" ? (
                    <Button size="small" onClick={() => h.chooseBuyer({ id: b.id, name: b.name, batch: b.batch })}>
                      Choose
                    </Button>
                  ) : (
                    <StatusPill tone="warning">{ATTENDEE_STATUS[b.status as "review"]?.label ?? b.status}</StatusPill>
                  )}
                </li>
              ))}
            </ul>
          )}
          {h.searched && !h.searching && !h.buyerResults.length && (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No registered person matches." />
          )}
        </>
      ) : (
        <>
          <p className={merch.dialogWho}>
            For <strong>{h.buyer.name}</strong> · Batch {h.buyer.batch}{" "}
            {h.changeBuyer && (
              <Button type="link" size="small" onClick={h.changeBuyer}>
                Change
              </Button>
            )}
          </p>

          {!h.salesOpen && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message="Merchandise sales are closed. Orders will be refused." />}
          {h.productsError && <Alert type="error" showIcon style={{ marginBottom: 12 }} message={h.productsError} />}

          <Form layout="vertical" requiredMark={false} className={merch.picker} component="div">
            <Form.Item label="Product" className={merch.pickerWide} style={{ marginBottom: 12 }}>
              <Select
                showSearch
                optionFilterProp="label"
                placeholder="Choose a product"
                aria-label="Product"
                loading={h.productsLoading}
                value={h.productId}
                onChange={h.setProductId}
                options={h.productOptions}
              />
            </Form.Item>
            {h.parts.map((p) => (
              <Form.Item key={p.index} label={p.label} style={{ marginBottom: 12 }}>
                <Select
                  placeholder="Choose a size"
                  aria-label={p.label}
                  value={p.value}
                  onChange={(v) => h.setSize(p.index, v)}
                  options={p.options}
                />
              </Form.Item>
            ))}
            <Form.Item label="Quantity" style={{ marginBottom: 0 }}>
              <InputNumber min={1} max={MAX_PER_LINE} precision={0} value={h.quantity} onChange={h.setQuantity} aria-label="Quantity" />
            </Form.Item>
            <Form.Item label=" " style={{ marginBottom: 0 }}>
              <Button icon={<LuPlus />} disabled={!h.canAdd} onClick={h.addLine}>
                Add item
              </Button>
            </Form.Item>
          </Form>

          {h.lines.length === 0 ? (
            <p className={styles.meta}>No items yet. Choose a product{h.product?.kind === "bundle" ? " and a size for each part" : ""}, then Add item.</p>
          ) : (
            <ul className={merch.lineList} aria-label="Order lines">
              {h.lines.map((l, i) => (
                <li key={`${l.productId}-${l.skuIds.join()}`} className={merch.lineRow}>
                  <span>
                    {l.label} × {l.quantity}
                    <span className={merch.cellSub}>{formatCentavos(l.unitPrice)} each</span>
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span className={merch.money}>{formatCentavos(l.unitPrice * l.quantity)}</span>
                    <Button type="text" size="small" icon={<LuTrash2 />} aria-label={`Remove ${l.label}`} onClick={() => h.removeLine(i)} />
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className={merch.totalRow}>
            <span>Order total</span>
            <span className={merch.money}>{formatCentavos(h.total)}</span>
          </div>
          <p className={styles.meta}>Reserving holds the stock until the order is paid or cancelled. Payment is recorded separately.</p>
          {h.error && <Alert type="error" showIcon message={h.error} />}
        </>
      )}
    </Modal>
  );
};

export default NewOrderModal;
