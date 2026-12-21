import { Alert, Button, DatePicker, Input, Skeleton } from "antd";
import dayjs from "dayjs";
import { LuDownload, LuSearch } from "react-icons/lu";
import { Link } from "react-router";
import PageHeader from "../../../components/common/page/PageHeader";
import ActivityLogTable from "../../../components/spct/admin/ActivityLogTable";
import { useActivityLogHook } from "../../../hook/spct/activity.log.hook";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as reports from "../../../styles/spct/reports.css";
import { formatCount } from "../../../utils/format.utils";

const DAY = "YYYY-MM-DD";

/** Activity log: every recorded action, newest first, with one filter row and server paging. */
const ActivityLog = () => {
  const h = useActivityLogHook();
  const subtitle = "Who did what, when and why. Days and times are Philippine time.";

  if (h.isProfileLoading)
    return (
      <>
        <PageHeader subtitle={subtitle} />
        <Skeleton active paragraph={{ rows: 8 }} />
      </>
    );

  if (h.noAccess)
    return (
      <>
        <PageHeader subtitle={subtitle} />
        <Alert type="info" showIcon message="The activity log needs the Logs permission" description="Ask an administrator if you need to see it." />
      </>
    );

  const q = h.query;

  return (
    <>
      <PageHeader
        subtitle={subtitle}
        actions={
          h.exportPath && (
            <Link to={h.exportPath} className="ant-btn ant-btn-default" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <LuDownload aria-hidden />
              Export from Reports
            </Link>
          )
        }
      />

      <div className={`${card} ${reports.filters}`} role="group" aria-label="Activity log filters">
        <label className={reports.field}>
          Days · Philippine time
          <DatePicker.RangePicker
            allowEmpty={[true, true]}
            format="D MMM YYYY"
            placeholder={["Start", "Now"]}
            value={[q.from ? dayjs(q.from) : null, q.through ? dayjs(q.through) : null]}
            onChange={(v) => h.setRange(v?.[0]?.format(DAY), v?.[1]?.format(DAY))}
            aria-label="Days"
          />
        </label>
        <label className={reports.field}>
          Search
          <Input
            allowClear
            prefix={<LuSearch aria-hidden />}
            placeholder="User, activity, record or reason"
            value={q.q ?? ""}
            onChange={(e) => h.setSearch(e.target.value)}
            style={{ width: 280, maxWidth: "100%" }}
            aria-label="Search the activity log"
          />
        </label>
        {h.isFiltered && (
          <Button type="link" onClick={h.reset}>
            Reset filters
          </Button>
        )}
      </div>
      <p className={reports.basis}>
        Both days are included.{" "}
        {h.exportPath
          ? "Export from Reports takes these filters to the activity-log report, where the CSV is made and the export is recorded."
          : "Exports need the Reports permission as well."}
      </p>

      {h.error && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }} message={h.error} action={<Button size="small" onClick={h.refetch}>Try again</Button>} />
      )}

      <section className={`${card} ${cms.tableCard}`} aria-labelledby="activity-title">
        <div className={reports.tableHead}>
          <h2 id="activity-title" className={reports.tableTitle}>
            Activity
          </h2>
          {!h.isFirstLoad && (
            <span className={reports.tableNote} role="status">
              {formatCount(h.total)} {h.total === 1 ? "entry" : "entries"}
            </span>
          )}
        </div>
        {h.isFirstLoad && !h.error ? (
          <div className={cms.cardBody} aria-busy="true">
            <Skeleton active title={false} paragraph={{ rows: 8 }} />
          </div>
        ) : (
          <ActivityLogTable
            rows={h.rows}
            total={h.total}
            loading={h.isFetching}
            page={q.page}
            pageSize={q.pageSize}
            sort={q.sort}
            direction={q.direction}
            isFiltered={h.isFiltered}
            onSort={h.setSort}
            onPage={h.onPage}
            onClear={h.reset}
          />
        )}
      </section>
    </>
  );
};

export default ActivityLog;
