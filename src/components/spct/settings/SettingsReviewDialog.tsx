import { Alert, Button, Checkbox, Modal } from "antd";
import type { ISettingsFormHook } from "../../../hook/spct/settings.form.hook";
import * as styles from "../../../styles/spct/settings.css";

type IProps = { h: ISettingsFormHook };

/** v29's review25: every change as "before → after", grouped by tab, then Confirm changes. */
const SettingsReviewDialog = ({ h }: IProps) => (
  <Modal
    open={h.reviewing}
    title="Review changes"
    onCancel={h.cancelReview}
    afterClose={h.afterReviewClose}
    // Focus goes back to Review changes, or to the first field the server refused (see afterClose).
    focusTriggerAfterClose={false}
    styles={{ content: h.themeVars }}
    width={600}
    destroyOnHidden
    footer={
      <>
        <Button onClick={h.cancelReview} disabled={h.isSaving}>
          Cancel
        </Button>
        <Button type="primary" danger={h.archiving} onClick={h.confirm} loading={h.isSaving} disabled={!h.canConfirm}>
          Confirm changes
        </Button>
      </>
    }
  >
    <p style={{ margin: 0 }}>
      {h.changeCount === 1 ? "This change applies" : `These ${h.changeCount} changes apply`} to the event as soon as you confirm, and the
      activity log records them.
    </p>
    {h.reviewGroups.map((g) => (
      <section key={g.tab} className={styles.reviewGroup} aria-label={g.tab}>
        <h3 className={styles.reviewTab}>{g.tab}</h3>
        <ul className={styles.reviewList}>
          {g.rows.map((r) => (
            <li key={r.field} className={styles.reviewRow}>
              <span className={styles.reviewLabel}>{r.label}</span>
              <span className={styles.reviewValue}>
                <span className={styles.reviewBefore}>{r.before}</span> → <strong>{r.after}</strong>
              </span>
            </li>
          ))}
        </ul>
      </section>
    ))}
    {h.archiving && (
      <Alert
        type="error"
        showIcon
        style={{ marginTop: 16 }}
        message="Archiving can't be undone"
        description={
          <Checkbox checked={h.archiveAck} onChange={(e) => h.setArchiveAck(e.target.checked)}>
            I understand that an archived event can't be reopened or changed.
          </Checkbox>
        }
      />
    )}
    {h.dialogError && <Alert type="error" showIcon role="alert" style={{ marginTop: 16 }} message={h.dialogError} />}
  </Modal>
);

export default SettingsReviewDialog;
