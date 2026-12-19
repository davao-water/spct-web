import { Alert, Button, Select, Skeleton } from "antd";
import RaffleTop from "../../../components/spct/raffle/RaffleTop";
import { useRaffleEligibilityHook } from "../../../hook/spct/raffle.eligibility.hook";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as rf from "../../../styles/spct/raffle.css";
import { formatCount } from "../../../utils/format.utils";

/** Raffle · Eligibility: the rules a draw applies, and the batch and source filters for later draws. */
const RaffleEligibility = () => {
  const h = useRaffleEligibilityHook();

  return (
    <>
      <RaffleTop />

      <section className={card} aria-labelledby="rf-who">
        <div className={rf.rules}>
          <h2 id="rf-who" className={cms.cardTitle}>
            Who can win?
          </h2>
          {h.isLoading ? (
            <Skeleton active title={false} paragraph={{ rows: 2 }} />
          ) : (
            <p style={{ margin: 0 }}>{h.who}</p>
          )}

          <div className={rf.filters}>
            <label className={rf.field}>
              Batch
              <Select
                allowClear
                showSearch
                aria-label="Batch"
                placeholder="All batches"
                value={h.batch}
                onChange={h.setBatch}
                options={h.batchOptions}
                optionFilterProp="label"
                status={h.fieldErrors.batch ? "error" : undefined}
              />
              {h.fieldErrors.batch && <span role="alert" className={cms.sub} style={{ color: "inherit" }}>{h.fieldErrors.batch}</span>}
            </label>
            <label className={rf.field}>
              Registration source
              <Select
                allowClear
                aria-label="Registration source"
                placeholder="All sources"
                value={h.source}
                onChange={h.setSource}
                options={h.sourceOptions}
                status={h.fieldErrors.source ? "error" : undefined}
              />
            </label>
          </div>

          <div className={rf.count} aria-live="polite">
            <span className={rf.countValue}>{h.eligible === undefined ? "—" : formatCount(h.eligible)}</span>
            <span>
              eligible {h.changed ? "with these filters" : "now"}
              {h.rule ? ` · ${h.rule}` : ""}
              {h.isFetching ? " · updating…" : ""}
            </span>
          </div>
          {h.error && <Alert type="error" showIcon message={h.error} action={<Button size="small" onClick={h.retry}>Try again</Button>} />}
          {h.pendingDuplicates > 0 && (
            <p className={rf.setupNote}>
              {formatCount(h.pendingDuplicates)} unresolved possible {h.pendingDuplicates === 1 ? "duplicate keeps" : "duplicates keep"} both people
              in each pair out of this count.
            </p>
          )}

          <p className={rf.setupNote}>Filters apply to future draws and redraws. They do not change existing awards.</p>
          <div className={rf.cardActions} style={{ marginTop: 0 }}>
            <Button type="primary" onClick={h.apply} disabled={!h.changed || !!h.fieldErrors.batch}>
              Apply eligibility
            </Button>
            <Button onClick={h.reset} disabled={!h.isFiltered && !h.changed}>
              Reset filters
            </Button>
          </div>
        </div>
      </section>
    </>
  );
};

export default RaffleEligibility;
