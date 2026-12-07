import {
  Alert,
  Avatar,
  Button,
  ConfigProvider,
  Drawer,
  Empty,
  Input,
  Segmented,
  Skeleton,
  Tooltip,
} from "antd";
import {
  LuCheck,
  LuChevronLeft,
  LuChevronRight,
  LuRotateCw,
  LuX,
  LuZoomIn,
} from "react-icons/lu";
import { useToken } from "../../App";
import { PaymentMethodEnum } from "../../enums/payment.method.enum";
import { RegistrantStatusEnum } from "../../enums/registrant.status.enum";
import {
  useVerifyPaymentHook,
  type IMethodFilter,
} from "../../hook/payment/verify.payment.hook";
import useWindowSize from "../../hook/common/window.size.hook";
import * as dash from "../../styles/dashboard/dashboard.css";
import * as styles from "../../styles/payment/verify.payment.css";
import {
  formatClock,
  formatCount,
  formatFromNow,
  formatPeso,
  formatShortDate,
  nameInitials,
} from "../../utils/format.utils";
import { REGISTRANT_STATUS } from "../../utils/registrant.status.utils";
import WovenLine from "../common/brand/WovenLine";
import StatusPill from "../common/status/StatusPill";

type IProps = {
  open: boolean;
  startProofId?: number;
  onClose: () => void;
};

const METHODS: { value: IMethodFilter; label: string }[] = [
  { value: PaymentMethodEnum.GCash, label: "GCash" },
  { value: PaymentMethodEnum.Maya, label: "Maya" },
  { value: PaymentMethodEnum.Bank, label: "Bank" },
  { value: "all", label: "All" },
];

const pending = REGISTRANT_STATUS[RegistrantStatusEnum.PendingVerification];

/** "Quick operations": review payment proofs one after another. */
const VerifyPaymentDrawer = ({ open, startProofId, onClose }: IProps) => {
  const { token } = useToken();
  const windowSize = useWindowSize();
  const h = useVerifyPaymentHook({ open, startProofId, onClose });
  const p = h.proof;
  const turn = { transform: `scale(${h.zoom}) rotate(${h.rotation}deg)` };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      placement="right"
      width={windowSize === "sm" ? "100%" : 760}
      closable={false}
      // Portalled outside the layout, so it carries its own theme vars.
      rootStyle={h.themeVars}
      styles={{
        header: { padding: "16px 24px 12px", borderBottom: 0 },
        body: { padding: 0 },
        footer: { padding: "16px 24px" },
      }}
      title={
        <div>
          <div>Quick operations · Verify payment</div>
          <p className={styles.titleSub}>
            Oldest first{p ? ` · submitted ${formatFromNow(p.uploadedAt)}` : ""}
          </p>
        </div>
      }
      extra={
        <span className={styles.headActions}>
          {h.total > 0 && (
            <span className={styles.position}>
              {formatCount(h.position + 1)} of {formatCount(h.total)}
            </span>
          )}
          <Tooltip title="Previous (K)">
            <Button
              icon={<LuChevronLeft />}
              aria-label="Previous proof"
              onClick={h.previous}
              disabled={h.position === 0}
            />
          </Tooltip>
          <Tooltip title="Next (J)">
            <Button
              icon={<LuChevronRight />}
              aria-label="Next proof"
              onClick={h.next}
              disabled={h.position >= h.total - 1}
            />
          </Tooltip>
          <Button type="text" icon={<LuX />} aria-label="Close panel" onClick={onClose} />
        </span>
      }
      footer={
        p && (
          <div className={styles.footer}>
            <span className={styles.shortcuts}>
              <kbd className={styles.key}>A</kbd> approve · <kbd className={styles.key}>R</kbd>{" "}
              reject · <kbd className={styles.key}>J</kbd>/<kbd className={styles.key}>K</kbd>{" "}
              next/prev
            </span>
            <Button
              type="primary"
              danger
              className={styles.decisionButton}
              icon={<LuX />}
              onClick={h.reject}
              loading={h.savingDecision === "reject"}
              disabled={h.isSaving}
            >
              Reject
            </Button>
            {/* Approve wears the success green, not the brand maroon. */}
            <ConfigProvider theme={{ token: { colorPrimary: token.colorSuccess } }}>
              <Button
                type="primary"
                className={styles.decisionButton}
                icon={<LuCheck />}
                onClick={h.approve}
                loading={h.savingDecision === "approve"}
                disabled={h.isSaving}
              >
                Approve
              </Button>
            </ConfigProvider>
          </div>
        )
      }
    >
      <WovenLine height={6} />
      <div className={styles.body}>
        <Segmented<IMethodFilter>
          block
          value={h.method}
          onChange={h.setMethod}
          options={METHODS.map(({ value, label }) => ({
            value,
            label: `${label} · ${formatCount(
              (value === "all" ? h.counts?.all : h.counts?.[value]) ?? 0,
            )}`,
          }))}
        />

        {h.error && (
          <Alert
            type="error"
            showIcon
            message={h.error}
            action={<Button size="small" onClick={() => h.refetch()}>Try again</Button>}
          />
        )}

        {h.isLoading && <Skeleton active paragraph={{ rows: 8 }} />}

        {!h.isLoading && !p && !h.error && (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="No payments waiting here. Nice work."
          />
        )}

        {p && (
          <>
            <div className={styles.who}>
              <span className={dash.person}>
                <Avatar size={30} className={dash.personAvatar}>
                  {nameInitials(p.fullName)}
                </Avatar>
                <span className={dash.personText}>
                  <strong>{p.fullName}</strong>
                  <span className={dash.personRef}>
                    {p.referenceNo} · Batch {p.batch} · {p.type}
                  </span>
                </span>
              </span>
              <StatusPill tone={pending.tone}>{pending.label}</StatusPill>
            </div>

            <div className={styles.compare}>
              <figure className={styles.figure}>
                <div className={styles.proofFrame}>
                  <span className={styles.proofTools}>
                    <Tooltip title={h.zoom >= 2 ? "Reset zoom" : "Zoom in"}>
                      <Button size="small" icon={<LuZoomIn />} aria-label="Zoom in" onClick={h.zoomIn} />
                    </Tooltip>
                    <Tooltip title="Rotate">
                      <Button size="small" icon={<LuRotateCw />} aria-label="Rotate" onClick={h.rotate} />
                    </Tooltip>
                  </span>
                  {p.imageUrl ? (
                    <img
                      className={styles.proofImage}
                      src={p.imageUrl}
                      alt={`${p.method} receipt from ${p.fullName}`}
                      style={turn}
                    />
                  ) : (
                    <div className={styles.receipt} style={turn} aria-label="Receipt details">
                      <span className={styles.receiptBar} style={{ width: "60%", height: 8 }} />
                      <strong className={styles.receiptAmount}>
                        {formatPeso(p.amountPaid)}.00
                      </strong>
                      <span className={styles.receiptBar} style={{ width: "85%" }} />
                      <span className={styles.receiptBar} style={{ width: "70%" }} />
                      <span style={{ marginTop: 4 }}>Ref. {p.reference}</span>
                      <span>
                        {formatShortDate(p.paidOn)} · {formatClock(p.paidOn)}
                      </span>
                      <span className={styles.receiptBar} style={{ width: "50%" }} />
                    </div>
                  )}
                </div>
                <figcaption className={styles.caption}>
                  {p.fileName} · uploaded {formatShortDate(p.uploadedAt)}, {formatClock(p.uploadedAt)}
                </figcaption>
              </figure>

              <div className={styles.checks}>
                <div className={styles.checkHead}>
                  <span>Field</span>
                  <span>On receipt</span>
                  <span>Our record</span>
                </div>
                {p.checks.map((check) => (
                  <div key={check.field} className={styles.checkRow}>
                    <span className={styles.checkField}>{check.field}</span>
                    <span className={styles.checkReceipt}>{check.onReceipt}</span>
                    <span className={styles.checkRecord}>
                      {check.ok ? (
                        <LuCheck className={styles.checkOk} aria-label="Matches" />
                      ) : (
                        <LuX className={styles.checkBad} aria-label="Doesn't match" />
                      )}
                      {check.ourRecord}
                    </span>
                  </div>
                ))}

                {p.warning && <Alert type="warning" showIcon message={p.warning} />}

                <label className={styles.noteLabel}>
                  Note to registrant
                  <Input.TextArea
                    ref={h.noteRef}
                    rows={3}
                    value={h.note}
                    onChange={(e) => h.setNote(e.target.value)}
                    placeholder="Required when rejecting. Sent by email and shown in My Registration."
                  />
                </label>
              </div>
            </div>
          </>
        )}
      </div>
    </Drawer>
  );
};

export default VerifyPaymentDrawer;
