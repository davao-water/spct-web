import { Button, Modal } from "antd";
import { LuPlus, LuShoppingBag, LuTrash2, LuTriangleAlert } from "react-icons/lu";
import type { useMyMerchandiseHook } from "../../../hook/public/my.merchandise.hook";
import * as pub from "../../../styles/public/public.css";
import * as passes from "../../../styles/public/passes.css";
import * as styles from "../../../styles/public/merch.css";
import * as reg from "../../../styles/public/register.css";
import { formatCentavos } from "../../../utils/format.utils";
import MerchPicker, { MerchSelect } from "./MerchPicker";

type IMerch = ReturnType<typeof useMyMerchandiseHook>;

const TONE = { active: passes.pillActive, review: passes.pillReview, cancelled: passes.pillCancelled };

/** My Registration · Merchandise: every order, its payment and pickup, and reserving more. */
const MyMerchandise = ({ merch: m }: { merch: IMerch }) => (
  <section aria-labelledby="merch-heading" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
    <h2 id="merch-heading" className={pub.sectionHead}>
      <span className={pub.sectionDiamond} aria-hidden />
      Merchandise
    </h2>

    {m.orders.length === 0 ? (
      <p style={{ margin: 0 }}>No merchandise reserved.</p>
    ) : (
      <ul className={styles.orders}>
        {m.orders.map((o) => (
          <li key={o.id} className={styles.order}>
            <div className={styles.orderHead}>
              <span className={styles.orderNumber}>{o.number}</span>
              <span className={TONE[o.tone]}>{o.statusLabel}</span>
            </div>
            <span className={pub.muted} style={{ fontSize: 15 }}>
              For <strong style={{ color: "#1F1C1A" }}>{o.name}</strong>
            </span>
            <ul className={styles.orderLines}>
              {o.lines.map((line) => (
                <li key={line.id}>
                  <div className={styles.orderLine}>
                    <span>
                      {line.label} · Qty {line.quantity}
                    </span>
                    <span className={styles.lineAmount}>{formatCentavos(line.unitPrice * line.quantity)}</span>
                  </div>
                  {o.showReleased && (
                    <ul className={styles.partList}>
                      {line.parts.map((part) => (
                        <li key={part.allocationId}>
                          {part.label}: {part.released} of {part.qty} claimed
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
            <div className={styles.orderLine} style={{ fontWeight: 800 }}>
              <span>Total</span>
              <span className={styles.lineAmount}>{formatCentavos(o.total)}</span>
            </div>
            {o.attendeeCancelled && (
              <span className={reg.hint}>{o.name}’s attendance is cancelled. This order stays on file.</span>
            )}
          </li>
        ))}
      </ul>
    )}

    <p className={reg.hint} style={{ margin: 0, fontSize: 14 }}>
      Pay the committee in person or as arranged with them; they record it here.
    </p>

    {m.canAdd ? (
      <div className={passes.toolbar}>
        <Button size="large" className={pub.outlineButton} icon={<LuPlus aria-hidden />} onClick={m.openAdd}>
          Add merchandise
        </Button>
      </div>
    ) : (
      !m.salesOpen && <p className={reg.hint} style={{ margin: 0 }}>Reservations open soon.</p>
    )}
    {m.canAdd && m.waitingNames.length > 0 && (
      <p className={reg.hint} style={{ margin: 0 }}>
        You can reserve merchandise for {m.waitingNames.join(", ")} after the committee’s quick check.
      </p>
    )}

    <Modal
      open={m.open}
      onCancel={m.closeAdd}
      title="Add merchandise"
      okText={m.lines.length ? `Reserve · ${formatCentavos(m.total)}` : "Reserve"}
      onOk={m.reserve}
      confirmLoading={m.isReserving}
      okButtonProps={{ className: pub.goldButton }}
      destroyOnHidden
      width={600}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <MerchSelect id="my-merch-owner" label="For" value={m.owner} onChange={m.setOwner} options={m.people} wide />

        {m.bagCount > 0 && (
          <div className={styles.callout}>
            <span>
              <LuShoppingBag aria-hidden style={{ verticalAlign: -2, marginRight: 8 }} />
              Your shop bag has {m.bagCount} {m.bagCount === 1 ? "item" : "items"}.
            </span>
            <Button className={pub.outlineButton} onClick={m.copyBag}>
              Add bag items
            </Button>
          </div>
        )}

        {m.lines.length > 0 && (
          <ul className={reg.people} aria-label={`Merchandise for ${m.ownerName}`}>
            {m.lines.map((line) => (
              <li key={line.key} className={line.problem ? `${reg.person} ${reg.personError}` : reg.person}>
                <span className={reg.personText}>
                  <span className={reg.personName}>{line.name}</span>
                  <span className={reg.personSub}>
                    {line.sizes && <>{line.sizes} · </>}Qty {line.quantity}
                  </span>
                  {line.problem && <span className={reg.personErrorText}>{line.problem}</span>}
                </span>
                <span className={styles.lineAmount}>{formatCentavos(line.amount)}</span>
                <button type="button" className={reg.iconButton} onClick={() => m.removeLine(line.key)} aria-label={`Remove ${line.name}`}>
                  <LuTrash2 aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}

        <section className={reg.editor} aria-label="Choose an item">
          <MerchPicker picker={m.picker} id="my-merch" />
          <div className={reg.editorActions} style={{ marginTop: 12 }}>
            <Button size="large" className={pub.outlineButton} icon={<LuPlus aria-hidden />} onClick={m.addLine}>
              Add to order
            </Button>
          </div>
        </section>

        <p className={styles.honest} style={{ margin: 0 }}>
          Reserving holds the items for {m.ownerName || "this person"}. Nothing is charged here: the committee records payment in person or as
          arranged with you.
        </p>

        {m.error && (
          <div className={reg.errorBox} role="alert">
            <LuTriangleAlert size={20} style={{ flex: "none" }} aria-hidden />
            {m.error}
          </div>
        )}
      </div>
    </Modal>
  </section>
);

export default MyMerchandise;
