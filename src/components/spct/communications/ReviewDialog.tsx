import { Alert, Button, Input, Modal, Skeleton } from "antd";
import { LuSearch } from "react-icons/lu";
import StatusPill from "../../common/status/StatusPill";
import MailCopy from "./MailCopy";
import { REASON_HINT } from "./comm.utils";
import { useCommReviewHook, type ICommReviewProps } from "../../../hook/spct/comm.review.hook";
import * as styles from "../../../styles/spct/comm.css";

/** Review delivery: counts, exclusions by reason, the recipient list and a personalized copy, then approve. */
const ReviewDialog = (props: ICommReviewProps) => {
  const h = useCommReviewHook(props);

  return (
    <Modal
      open={h.open}
      title="Review delivery"
      onCancel={h.close}
      styles={{ content: h.themeVars }}
      width={720}
      destroyOnHidden
      footer={[
        <Button key="back" onClick={h.close}>
          Back to draft
        </Button>,
        <Button key="approve" type="primary" onClick={h.approve} loading={h.isApproving} disabled={!h.canApprove}>
          {h.approveLabel}
        </Button>,
      ]}
    >
      {h.loadError ? (
        <Alert type="error" showIcon message={h.loadError} action={<Button size="small" onClick={h.retry}>Try again</Button>} />
      ) : h.isLoading ? (
        <Skeleton active title={false} paragraph={{ rows: 8 }} />
      ) : (
        <>
          {h.notice && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message={h.notice} />}

          <div className={styles.figures} aria-busy={h.isFetching}>
            <div className={styles.figure}>
              <span className={styles.figureValue}>{h.eligible}</span>
              Will receive a copy
            </div>
            <div className={styles.figure}>
              <span className={styles.figureValue}>{h.excluded}</span>
              Excluded
            </div>
            <div className={styles.figure}>
              <span className={styles.figureValue} style={{ fontSize: 15 }}>
                {h.when}
              </span>
              Sending
            </div>
          </div>

          {h.eligible === 0 && (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 12 }}
              message="Nobody can receive this message. Change the audience or the template, then review again."
            />
          )}

          {h.reasons.length > 0 && (
            <>
              <h3 className={styles.sectionTitle}>Why some people are excluded</h3>
              <ul className={styles.reasons} aria-label="Exclusion reasons">
                {h.reasons.map((r) => (
                  <li key={r.reason} className={styles.reasonRow}>
                    <span>{r.reason}</span>
                    <span className={styles.reasonCount}>{r.count}</span>
                    {REASON_HINT[r.reason] && <span className={styles.reasonHint}>{REASON_HINT[r.reason]}</span>}
                  </li>
                ))}
              </ul>
            </>
          )}

          <h3 className={styles.sectionTitle}>Recipients</h3>
          <Input
            allowClear
            prefix={<LuSearch aria-hidden />}
            placeholder="Name, batch, email or reason"
            aria-label="Find a recipient"
            value={h.search}
            onChange={(e) => h.setSearch(e.target.value)}
          />
          <p className={styles.listNote}>
            {h.recipients.length} of {h.total} · Exclusions first
          </p>
          {h.recipients.length > 0 && (
            <ul className={styles.people} aria-label="Recipients">
              {h.recipients.map((r) => (
                <li key={r.attendeeId} className={styles.person}>
                  <span className={styles.personMain}>
                    <span>
                      {r.name} · {r.batch}
                    </span>
                    <span className={styles.personSub}>
                      {r.address ?? "No email"}
                      {r.viaGroup && r.address ? " · group contact’s address" : ""}
                    </span>
                  </span>
                  <StatusPill tone={r.reason ? "warning" : "success"}>{r.reason ?? "Will receive"}</StatusPill>
                </li>
              ))}
            </ul>
          )}

          <h3 className={styles.sectionTitle}>Personalized copy · first recipient</h3>
          {h.sample ? (
            <MailCopy head={`To ${h.sample.to}`} subject={h.sample.subject} text={h.sample.text} pass={h.sample.pass} />
          ) : (
            <p className={styles.listNote}>No one is eligible, so there is no copy to show.</p>
          )}

          {h.error && <Alert type="error" showIcon style={{ marginTop: 12 }} message={h.error} />}
        </>
      )}
    </Modal>
  );
};

export default ReviewDialog;
