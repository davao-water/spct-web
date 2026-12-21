import { Alert, Button, Skeleton } from "antd";
import { LuDownload, LuPrinter } from "react-icons/lu";
import PageHeader from "../../../components/common/page/PageHeader";
import ExportNotice from "../../../components/spct/reports/ExportNotice";
import PrintPreview from "../../../components/spct/reports/PrintPreview";
import ReportFilterBar from "../../../components/spct/reports/ReportFilterBar";
import ReportSummary from "../../../components/spct/reports/ReportSummary";
import ReportTable from "../../../components/spct/reports/ReportTable";
import { PRINT_LIMIT, useReportPrintHook } from "../../../hook/spct/reports.print.hook";
import { useReportsPageHook } from "../../../hook/spct/reports.page.hook";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as styles from "../../../styles/spct/reports.css";
import { formatCount } from "../../../utils/format.utils";

/** Reports: the areas, the area's cards and charts, one filter row, the server-paged report, its CSV and its printout. */
const Reports = () => {
  const h = useReportsPageHook();
  const printer = useReportPrintHook(h.query?.report, h.filters);

  if (h.isProfileLoading)
    return (
      <>
        <PageHeader />
        <Skeleton active paragraph={{ rows: 8 }} />
      </>
    );

  if (h.noAccess || !h.query || !h.area)
    return (
      <>
        <PageHeader />
        <Alert
          type="info"
          showIcon
          message="Reports need the Reports permission"
          description="Every report, including the activity log, needs Reports access; the administration reports also need Logs. Ask an administrator."
        />
      </>
    );

  const q = h.query;

  return (
    <>
      <PageHeader
        subtitle="Compare participation, collections and prize distribution. Days are Philippine time."
        actions={
          <>
            <Button icon={<LuPrinter aria-hidden />} onClick={printer.show}>
              Print preview
            </Button>
            <Button type="primary" icon={<LuDownload aria-hidden />} loading={h.exporter.isBusy} onClick={h.exporter.start}>
              Export CSV
            </Button>
          </>
        }
      />

      <nav className={styles.areas} aria-label="Report areas">
        {h.areas.map((a) => (
          <button
            key={a.key}
            type="button"
            className={a.key === q.area ? `${styles.area} ${styles.areaActive}` : styles.area}
            aria-current={a.key === q.area ? "true" : undefined}
            onClick={() => h.chooseArea(a.key)}
          >
            {a.title}
          </button>
        ))}
      </nav>

      <nav className={styles.reports} aria-label={`${h.area.title} reports`}>
        {h.area.reports.map((r) => (
          <button
            key={r.key}
            type="button"
            className={r.key === q.report ? `${styles.report} ${styles.reportActive}` : styles.report}
            aria-current={r.key === q.report ? "page" : undefined}
            onClick={() => h.chooseReport(r.key)}
          >
            {r.title}
          </button>
        ))}
      </nav>

      <ReportFilterBar
        from={q.from}
        through={q.through}
        batch={q.batch}
        search={q.q}
        status={q.status}
        current={h.current}
        full={h.full}
        batchOptions={h.batchOptions}
        tags={h.tags}
        tagLabel={h.tagLabel}
        isFiltered={h.isFiltered}
        onRange={h.setRange}
        onBatch={h.setBatch}
        onSearch={h.setSearch}
        onStatus={h.setStatus}
        onReset={h.reset}
      />
      <p className={styles.basis}>
        {h.meta ? `By ${h.meta.basis.charAt(0).toLowerCase()}${h.meta.basis.slice(1)}${h.current ? "" : ", Philippine time"}. ` : ""}
        {h.tags.length ? `Search and the ${h.tagLabel.toLowerCase()} filter apply` : "Search applies"} to the table, the printout and the export; the
        cards follow the days and batch.
      </p>

      <ExportNotice view={h.exporter.view} onRetry={h.exporter.start} onDownload={h.exporter.downloadAgain} onDismiss={h.exporter.dismiss} />

      <ReportSummary
        cards={h.cards}
        charts={h.charts}
        loading={h.isSummaryLoading}
        error={h.summaryError}
        onCard={h.chooseCard}
        onBar={h.chooseBar}
      />

      {h.error && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }} message={h.error} action={<Button size="small" onClick={h.refetch}>Try again</Button>} />
      )}

      <section className={`${card} ${cms.tableCard}`} aria-labelledby="report-title">
        <div className={styles.tableHead}>
          <h2 id="report-title" className={styles.tableTitle}>
            {h.def?.title}
          </h2>
          {!h.isFirstLoad && (
            <span className={styles.tableNote}>
              {formatCount(h.total)} {h.total === 1 ? "row" : "rows"}
            </span>
          )}
          {h.meta?.note && <span className={styles.tableNote}>{h.meta.note}</span>}
        </div>
        {h.isFirstLoad ? (
          <div className={cms.cardBody}>
            <Skeleton active title={false} paragraph={{ rows: 8 }} />
          </div>
        ) : (
          <ReportTable
            columns={h.columns}
            rows={h.rows}
            total={h.total}
            totals={h.totals}
            zone={h.zone}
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

      <PrintPreview
        open={printer.open}
        title={h.title}
        eventTitle={printer.eventTitle}
        filterText={printer.meta ? h.filterText : ""}
        generated={printer.generated}
        operator={printer.operator}
        note={printer.meta?.note}
        cards={h.cards}
        columns={printer.meta?.columns ?? h.columns}
        rows={printer.rows}
        total={printer.total}
        totals={printer.meta?.totals ?? {}}
        zone={printer.meta?.zone}
        limited={printer.limited}
        limit={PRINT_LIMIT}
        loading={printer.isLoading}
        error={printer.error}
        portalVars={printer.portalVars}
        onPrint={printer.print}
        onClose={printer.close}
      />
    </>
  );
};

export default Reports;
