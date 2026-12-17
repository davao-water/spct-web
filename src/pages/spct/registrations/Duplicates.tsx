import { Alert, Button, Skeleton, Tooltip } from "antd";
import PageHeader from "../../../components/common/page/PageHeader";
import StatusPill from "../../../components/common/status/StatusPill";
import ReasonModal from "../../../components/registrant/ReasonModal";
import { useDuplicatesHook } from "../../../hook/spct/duplicates.hook";
import type { IDuplicateSide } from "../../../models/data/spct/spct.staff.response";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as styles from "../../../styles/spct/staff.css";
import { ATTENDEE_STATUS, formatDateTime } from "../../../utils/spct.format.utils";

const Side = ({ person, label }: { person: IDuplicateSide; label: string }) => (
  <div className={styles.side} aria-label={label}>
    <span className={styles.sideName}>{person.name}</span>
    <span>Batch {person.batch}</span>
    <span>
      <StatusPill tone={ATTENDEE_STATUS[person.status].tone}>{ATTENDEE_STATUS[person.status].label}</StatusPill>
    </span>
    <span>
      Reference <strong>{person.reference}</strong>
    </span>
    <span>Registered {formatDateTime(person.registeredAt)}</span>
  </div>
);

/** Registrations · Duplicates. Merging isn't built yet; "Different people" clears the pair. */
const Duplicates = () => {
  const h = useDuplicatesHook();

  return (
    <>
      <PageHeader subtitle="Same name and batch registered more than once. The newer one waits, without a pass, until someone decides." />

      {h.error && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={h.error}
          action={<Button size="small" onClick={h.refetch}>Try again</Button>}
        />
      )}

      <section className={card} aria-label="Possible duplicates">
        <div className={cms.cardHead}>
          <h2 className={cms.cardTitle}>Waiting for a decision</h2>
          <span className={cms.cardNote}>{h.isLoading ? "" : `${h.rows.length} ${h.rows.length === 1 ? "pair" : "pairs"}`}</span>
        </div>
        {h.isLoading ? (
          <div className={cms.cardBody}>
            <Skeleton active title={false} paragraph={{ rows: 6 }} />
          </div>
        ) : h.rows.length === 0 ? (
          <div className={cms.empty}>No possible duplicates. Nothing to check.</div>
        ) : (
          h.rows.map((row, i) => (
            <div key={row.id} className={styles.pair}>
              <Side person={row.left} label={`Pair ${i + 1}, first registration`} />
              <Side person={row.right} label={`Pair ${i + 1}, second registration`} />
              <div className={styles.pairActions}>
                {h.canDecide && (
                  <>
                    <Button type="primary" onClick={() => h.openDistinct(row)}>
                      Different people
                    </Button>
                    <Tooltip title="Merging isn't available yet. If they're the same person, cancel one registration instead.">
                      {/* A span, so the tooltip still shows over a disabled button. */}
                      <span>
                        <Button block disabled>
                          Merge
                        </Button>
                      </span>
                    </Tooltip>
                  </>
                )}
                <span className={cms.hint}>Flagged {formatDateTime(row.createdAt)}</span>
              </div>
            </div>
          ))
        )}
      </section>

      <ReasonModal
        open={!!h.deciding}
        title="Mark as different people"
        description={
          h.deciding
            ? `${h.deciding.left.name} (${h.deciding.left.reference}) and ${h.deciding.right.name} (${h.deciding.right.reference}) are two different people. Whoever was waiting gets a pass.`
            : undefined
        }
        label="How do you know? (goes in the audit log)"
        okText="Different people"
        required
        loading={h.isResolving}
        themeVars={h.themeVars}
        onCancel={h.closeDistinct}
        onSubmit={h.markDistinct}
      />
    </>
  );
};

export default Duplicates;
