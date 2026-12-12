import { Alert, Button, Checkbox, Input, Modal, Popconfirm, Skeleton } from "antd";
import StatusPill from "../common/status/StatusPill";
import type { ICheckInAction } from "../../hook/checkin/checkin.action.hook";
import * as styles from "../../styles/checkin/checkin.css";
import { getApiErrorMessage } from "../../utils/error.utils";
import { formatClock, nameInitials } from "../../utils/format.utils";

const REGISTRATION = {
  confirmed: { tone: "success", label: "Confirmed" },
  pending: { tone: "warning", label: "Pending" },
  cancelled: { tone: "error", label: "Cancelled" },
} as const;

interface IProps {
  a: ICheckInAction;
}

/** The staff desk's check-in: the person, their payment, their guests, and undo. */
const CheckInModal = ({ a }: IProps) => {
  const p = a.person;
  const nothingLeft = p != null && a.isIn && p.guests.every((g) => g.checkedInAt);

  return (
    <Modal
      open={a.isOpen}
      title={a.isIn ? "Already checked in" : "Check in"}
      onCancel={a.close}
      style={a.themeVars}
      width={520}
      destroyOnHidden
      footer={
        nothingLeft
          ? <Button onClick={a.close}>Done</Button>
          : [
              <Button key="cancel" onClick={a.close}>Cancel</Button>,
              <Button
                key="ok"
                type="primary"
                onClick={a.submit}
                loading={a.isSaving}
                disabled={!a.canSubmit || !a.gatesOpen}
              >
                {a.submitLabel}
              </Button>,
            ]
      }
    >
      {a.isLoading && <Skeleton active avatar />}
      {a.error != null && (
        <Alert type="error" showIcon message={getApiErrorMessage(a.error, "That registration didn’t load.")} />
      )}

      {p && (
        <>
          <div className={styles.who}>
            <span className={styles.avatar} aria-hidden>{nameInitials(p.fullName)}</span>
            <div>
              <h3 className={styles.whoName}>{p.fullName}</h3>
              <span className={styles.listMeta}>Batch {p.batch} · {p.referenceNo}</span>
            </div>
          </div>

          <dl className={styles.facts}>
            <dt className={styles.factLabel}>Registration</dt>
            <dd className={styles.factValue}>
              <StatusPill tone={REGISTRATION[p.registration].tone}>{REGISTRATION[p.registration].label}</StatusPill>
            </dd>
            <dt className={styles.factLabel}>Payment</dt>
            <dd className={styles.factValue}>
              {p.paymentVerified ? (
                <StatusPill tone="success">Verified</StatusPill>
              ) : (
                <StatusPill tone="warning">Not verified</StatusPill>
              )}
            </dd>
            <dt className={styles.factLabel}>Check-in</dt>
            <dd className={styles.factValue}>
              {p.checkedInAt ? (
                <>
                  <StatusPill tone="solidSuccess">Checked in {formatClock(p.checkedInAt)}</StatusPill>
                  <span className={styles.listMeta}>
                    {[p.by && `by ${p.by}`, p.gate && `at ${p.gate}`].filter(Boolean).join(" ")}
                  </span>
                  <Popconfirm
                    title={`Undo ${p.fullName}’s check-in?`}
                    description="Their guests’ check-ins are undone too."
                    okText="Undo check-in"
                    okButtonProps={{ danger: true }}
                    onConfirm={() => a.undo(p.registrantId)}
                  >
                    <Button size="small" danger loading={a.isUndoing}>Undo</Button>
                  </Popconfirm>
                </>
              ) : (
                <StatusPill tone="neutral">Not checked in</StatusPill>
              )}
            </dd>
          </dl>

          {p.guests.length > 0 && (
            <>
              <p className={styles.sectionLabel}>
                Guests · {p.guests.filter((g) => g.checkedInAt).length} of {p.guests.length} checked in
              </p>
              {p.guests.map((g) => (
                <div key={g.id} className={styles.guestRow}>
                  <Checkbox
                    checked={g.checkedInAt != null || a.guestIds.includes(g.id)}
                    disabled={g.checkedInAt != null}
                    onChange={(e) => a.toggleGuest(g.id, e.target.checked)}
                  >
                    {g.name}
                  </Checkbox>
                  <span style={{ flex: 1 }} />
                  {g.checkedInAt && (
                    <>
                      <span className={styles.listTime}>In at {formatClock(g.checkedInAt)}</span>
                      <Popconfirm
                        title={`Undo ${g.name}’s check-in?`}
                        okText="Undo"
                        okButtonProps={{ danger: true }}
                        onConfirm={() => a.undo(p.registrantId, g.id)}
                      >
                        <Button size="small" type="link" danger>Undo</Button>
                      </Popconfirm>
                    </>
                  )}
                </div>
              ))}
            </>
          )}

          {a.isCancelled && (
            <Alert style={{ marginTop: 16 }} type="error" showIcon message="This registration was cancelled. They can’t be checked in." />
          )}
          {!a.gatesOpen && !nothingLeft && (
            <Alert style={{ marginTop: 16 }} type="warning" showIcon message="The gates are closed. Open them on the Live monitor to check people in." />
          )}
          {a.needsReason && !a.isCancelled && (
            <label className={styles.batchRow} style={{ padding: "16px 0 0" }}>
              <span className={styles.sectionLabel}>Override reason</span>
              <Input
                value={a.reason}
                onChange={(e) => a.setReason(e.target.value)}
                maxLength={200}
                placeholder="Payment pending at door"
              />
              <span className={styles.listMeta}>The payment isn’t verified, so this check-in is logged as an override.</span>
            </label>
          )}
        </>
      )}
    </Modal>
  );
};

export default CheckInModal;
