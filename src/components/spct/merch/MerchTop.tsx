import { Alert, Button, Empty, Input, Modal } from "antd";
import { LuPlus, LuScanLine } from "react-icons/lu";
import PageHeader from "../../common/page/PageHeader";
import StatusPill from "../../common/status/StatusPill";
import NewOrderModal from "./NewOrderModal";
import OrderDrawer from "./OrderDrawer";
import { useMerchTopHook } from "../../../hook/spct/merch.top.hook";
import { card } from "../../../styles/common/surface.css";
import * as stat from "../../../styles/dashboard/dashboard.css";
import * as merch from "../../../styles/spct/merch.css";
import * as styles from "../../../styles/spct/staff.css";
import { formatCentavos } from "../../../utils/format.utils";
import { PAYMENT_PILL, PICKUP_PILL, linesSummary } from "../../../utils/spct.merch.utils";

/**
 * The head of every merchandise tab: title, metric cards, the pass strip, and the
 * order drawer and New order dialog that any tab (or a scan) can open.
 */
const MerchTop = () => {
  const h = useMerchTopHook();

  return (
    <>
      <PageHeader
        subtitle="Fundraising · Manual payments and pickup"
        actions={
          h.canCreate && (
            <Button type="primary" icon={<LuPlus />} onClick={h.newOrder}>
              New order
            </Button>
          )
        }
      />

      <div className={merch.metrics}>
        {h.metrics.map((m) => (
          <button key={m.key} type="button" className={merch.metricLink} onClick={m.go}>
            <span className={stat.statTitle}>{m.title}</span>
            <span className={stat.statValue}>{m.value}</span>
            <span className={stat.statFoot}>{m.foot}</span>
          </button>
        ))}
      </div>

      <section className={`${card} ${merch.strip}`} aria-label="Petrean pass">
        <span className={merch.stripLabel}>
          <span className={merch.stripTitle}>Petrean pass</span>
          <span className={merch.stripNote}>Find orders without checking in</span>
        </span>
        <form
          className={merch.stripForm}
          onSubmit={(e) => {
            e.preventDefault();
            h.findPass();
          }}
        >
          <Input
            prefix={<LuScanLine aria-hidden />}
            placeholder="Scan or paste the pass"
            aria-label="Petrean pass"
            autoComplete="off"
            value={h.pass}
            onChange={(e) => h.setPass(e.target.value)}
            status={h.passError ? "error" : undefined}
          />
          <Button htmlType="submit" loading={h.isLooking} disabled={!h.pass.trim()}>
            Look up
          </Button>
        </form>
        {h.actor && <span className={merch.stripActor}>{h.actor}</span>}
        {h.passError && <Alert type="error" showIcon message={h.passError} style={{ flexBasis: "100%" }} />}
      </section>

      <Modal
        open={!!h.found}
        title="Merchandise"
        onCancel={h.closeFound}
        styles={{ content: h.themeVars }}
        width={520}
        footer={
          <>
            <Button onClick={h.closeFound}>Close</Button>
            {h.canCreate && h.found?.attendee.status === "active" && (
              <Button type="primary" icon={<LuPlus />} onClick={h.orderForFound}>
                New order
              </Button>
            )}
          </>
        }
      >
        {h.found && (
          <>
            <div className={styles.drawerWho}>
              <div>
                <h2 className={styles.drawerName}>{h.found.attendee.name}</h2>
                <span className={styles.meta}>Batch {h.found.attendee.batch}</span>
              </div>
              {h.found.attendee.status !== "active" && <StatusPill tone="warning">Not active</StatusPill>}
            </div>
            {h.found.orders.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No orders yet." />
            ) : (
              <ul className={merch.buyerList}>
                {h.found.orders.map((o) => (
                  <li key={o.id} className={merch.buyerRow}>
                    <span className={merch.cellStack}>
                      <Button type="link" style={{ padding: 0, height: "auto" }} onClick={() => h.openFoundOrder(o.id)}>
                        {o.number}
                      </Button>
                      <span className={merch.cellSub}>{linesSummary(o.lines)}</span>
                    </span>
                    <span className={merch.pills}>
                      <span className={merch.money}>{formatCentavos(o.total)}</span>
                      <StatusPill tone={PAYMENT_PILL[o.payment].tone}>{PAYMENT_PILL[o.payment].label}</StatusPill>
                      {o.pickup && <StatusPill tone={PICKUP_PILL[o.pickup].tone}>{PICKUP_PILL[o.pickup].label}</StatusPill>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Modal>

      <OrderDrawer />
      <NewOrderModal />
    </>
  );
};

export default MerchTop;
