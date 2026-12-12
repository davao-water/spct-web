import { Button, Empty } from "antd";
import { LuBanknote, LuCheck, LuHandCoins } from "react-icons/lu";
import type { IRegistrantDetailHook } from "../../hook/registrant/registrant.detail.hook";
import * as cms from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import * as styles from "../../styles/registrant/registrant.css";
import { formatClock, formatPeso, formatShortDate } from "../../utils/format.utils";
import { methodLabel } from "../../utils/registrant.labels.utils";
import { PAYMENT_STATUS } from "../../utils/registrant.status.utils";
import StatusPill from "../common/status/StatusPill";
import DefRows from "./DefRows";

type IProps = { h: IRegistrantDetailHook };

const when = (iso: string) => `${formatShortDate(iso)}, ${formatClock(iso)}`;

/** The Payment tab: what is owed, every submission and office record, and the payment actions. */
const PaymentSubmissions = ({ h }: IProps) => {
  const r = h.registrant!;
  return (
    <section className={`${card} ${cms.tableCard}`} aria-label="Payment submissions">
      <div className={cms.cardHead}>
        <h2 className={cms.cardTitle}>Payment submissions</h2>
        <span className={styles.submissionActions} style={{ paddingTop: 0 }}>
          {r.proofId && (
            <Button size="small" type="primary" icon={<LuCheck />} onClick={h.openReview}>
              Verify payment
            </Button>
          )}
          <Button size="small" icon={<LuBanknote />} onClick={h.openRecordPayment} disabled={h.isCancelled || h.isSettled}>
            Record payment
          </Button>
          <Button size="small" icon={<LuHandCoins />} onClick={h.askWaive} disabled={h.isCancelled || h.isSettled}>
            Waive fee
          </Button>
        </span>
      </div>
      <div className={styles.totals}>
        <span>
          Total <strong className={styles.totalsStrong}>{formatPeso(r.totalAmount)}</strong>
        </span>
        <span>
          Paid <strong className={styles.totalsStrong}>{formatPeso(r.amountPaid)}</strong>
        </span>
        {r.paymentStatus === "waived" ? (
          <span>Fee waived</span>
        ) : (
          <span>
            Balance <strong className={styles.totalsStrong}>{formatPeso(h.balance)}</strong>
          </span>
        )}
      </div>
      {r.payments.length === 0 && (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No payment yet." style={{ padding: 24 }} />
      )}
      {r.payments.map((p) => (
        <div key={p.id} className={styles.submission}>
          <DefRows
            rows={[
              ["Status", <StatusPill tone={PAYMENT_STATUS[p.status].tone}>{PAYMENT_STATUS[p.status].label}</StatusPill>],
              ["Method", methodLabel(p.method)],
              ["Amount", `${formatPeso(p.amountPaid)} of ${formatPeso(p.amountExpected)}`],
              ["Reference", p.reference],
              ["Payment date", p.paidOn && formatShortDate(p.paidOn)],
              [
                "Proof",
                p.proofUrl ? (
                  <a href={p.proofUrl} target="_blank" rel="noreferrer">
                    {p.fileName}
                  </a>
                ) : (
                  p.fileName ?? (p.loggedBy ? `Recorded by ${p.loggedBy}` : undefined)
                ),
              ],
              ["Reviewed by", p.reviewedBy && p.reviewedAt ? `${p.reviewedBy} · ${when(p.reviewedAt)}` : undefined],
              ...(p.rejectionReason ? [["Rejection reason", p.rejectionReason] as [string, string]] : []),
            ]}
          />
          {(p.status === "verified" || p.status === "refund_pending") && (
            <div className={styles.submissionActions}>
              {p.status === "verified" && (
                <Button size="small" danger onClick={() => h.askRefund(p)}>
                  Refund
                </Button>
              )}
              <Button size="small" onClick={() => h.askRefunded(p)}>
                Mark refunded
              </Button>
            </div>
          )}
        </div>
      ))}
    </section>
  );
};

export default PaymentSubmissions;
