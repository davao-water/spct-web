import { Alert, Button, Skeleton, Table, Tooltip } from "antd";
import { LuArchive, LuArrowDown, LuArrowUp, LuEye, LuHistory, LuPlus, LuSend, LuSquarePen } from "react-icons/lu";
import PageHeader from "../../../components/common/page/PageHeader";
import StatusPill from "../../../components/common/status/StatusPill";
import ContentArchiveModal from "../../../components/spct/content/ContentArchiveModal";
import ContentEditorDrawer from "../../../components/spct/content/ContentEditorDrawer";
import ContentHistoryDrawer from "../../../components/spct/content/ContentHistoryDrawer";
import ContentPreviewModal from "../../../components/spct/content/ContentPreviewModal";
import ContentPublishModal from "../../../components/spct/content/ContentPublishModal";
import { sectionInfo, STATE_PILL } from "../../../hook/spct/content.form.hook";
import { useWebsiteContentHook } from "../../../hook/spct/content.page.hook";
import type { IContentEntry } from "../../../models/data/spct/spct.content.response";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as stat from "../../../styles/dashboard/dashboard.css";
import * as styles from "../../../styles/spct/content.css";
import * as merch from "../../../styles/spct/merch.css";
import { formatPht } from "../../../utils/spct.merch.utils";

/** Under the state pill: which version is live, scheduled or waiting as a draft, in Manila time. */
const StateLines = ({ e }: { e: IContentEntry }) => (
  <>
    {e.live && (
      <span className={styles.stateLine}>
        Version {e.live.revision} live{e.live.publishAt ? ` since ${formatPht(e.live.publishAt)}` : ""}
        {e.live.endAt ? `, until ${formatPht(e.live.endAt)}` : ""}
      </span>
    )}
    {e.scheduled && e.state === "scheduled" && (
      <span className={styles.stateLine}>
        Version {e.scheduled.revision} goes live {e.scheduled.publishAt ? formatPht(e.scheduled.publishAt) : ""}
        {e.scheduled.endAt ? `, until ${formatPht(e.scheduled.endAt)}` : ""}
      </span>
    )}
    {e.draftRevision && e.state !== "draft" && <span className={styles.stateLine}>Draft version {e.draftRevision} not published</span>}
  </>
);

/** Website content: what the public site shows, section by section, as drafts, schedules and versions. */
const WebsiteContent = () => {
  const h = useWebsiteContentHook();
  const noun = h.info.noun;

  return (
    <>
      <PageHeader
        subtitle="Edit the public website and review changes before publishing. Times are Philippine time."
        actions={
          h.canEdit &&
          !h.status &&
          (h.info.singleton ? (
            <Button
              type="primary"
              icon={h.singletonEntry ? <LuSquarePen /> : <LuPlus />}
              onClick={() => (h.singletonEntry ? h.editEntry(h.singletonEntry) : h.addEntry())}
              disabled={h.isFirstLoad}
            >
              {h.singletonEntry ? `Edit ${noun}` : `Create ${noun}`}
            </Button>
          ) : (
            <Button type="primary" icon={<LuPlus />} onClick={h.addEntry} disabled={h.isFirstLoad}>
              Add {noun}
            </Button>
          ))
        }
      />

      {h.error && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }} message={h.error} action={<Button size="small" onClick={h.refetch}>Try again</Button>} />
      )}

      <div className={styles.metrics}>
        {h.metrics.map((m) => (
          <button
            key={m.key}
            type="button"
            className={`${merch.metricLink} ${m.active ? styles.metricActive : ""}`}
            aria-pressed={m.active}
            onClick={() => h.toggleStatus(m.key)}
          >
            <span className={stat.statTitle}>{m.title}</span>
            <span className={stat.statValue}>{m.value}</span>
            <span className={stat.statFoot}>{m.foot}</span>
          </button>
        ))}
      </div>

      <nav className={styles.sections} aria-label="Website sections">
        {h.sections.map((s) => {
          const active = !h.status && s.key === h.section;
          return (
            <button
              key={s.key}
              type="button"
              className={`${cms.chip} ${active ? cms.chipActive : ""}`}
              aria-current={active ? "page" : undefined}
              onClick={() => h.setSection(s.key)}
            >
              {s.label}
            </button>
          );
        })}
      </nav>

      <section className={`${card} ${cms.tableCard}`} aria-label={h.status ? `${h.statusLabel} entries` : h.info.label}>
        <div className={cms.cardHead}>
          <h2 className={cms.cardTitle}>{h.status ? `${h.statusLabel} · every section` : h.info.label}</h2>
          {h.status ? (
            <Button type="link" onClick={h.clearStatus}>
              Clear filter
            </Button>
          ) : (
            <span className={cms.cardNote}>In website order</span>
          )}
        </div>

        {h.isFirstLoad ? (
          <div className={cms.cardBody}>
            <Skeleton active title={false} paragraph={{ rows: 5 }} />
          </div>
        ) : (
          <Table<IContentEntry>
            rowKey="id"
            loading={h.isFetching}
            dataSource={h.rows}
            pagination={false}
            scroll={{ x: 900 }}
            locale={{
              emptyText: h.status
                ? "No entries in this state."
                : h.info.singleton
                  ? `No ${noun} yet. Use Create ${noun}.`
                  : `No entries here yet. Use Add ${noun}.`,
            }}
            columns={[
              {
                title: "Entry",
                key: "title",
                render: (_, e) => (
                  <span className={merch.cellStack}>
                    <span className={merch.cellMain}>{e.title || "Untitled"}</span>
                    <span className={merch.cellSub}>
                      {h.status ? sectionInfo(e.section).label : sectionInfo(e.section).noun.replace(/^./, (c) => c.toUpperCase())} · version {e.revision}
                    </span>
                  </span>
                ),
              },
              {
                title: "Status",
                key: "state",
                width: 260,
                render: (_, e) => (
                  <span className={styles.stateCell}>
                    <StatusPill tone={STATE_PILL[e.state].tone}>{STATE_PILL[e.state].label}</StatusPill>
                    <StateLines e={e} />
                  </span>
                ),
              },
              {
                title: "Updated · PHT",
                key: "updated",
                width: 200,
                render: (_, e) => (
                  <span className={merch.cellStack}>
                    <span>{e.updatedAt ? formatPht(e.updatedAt) : "—"}</span>
                    {e.updatedBy && <span className={merch.cellSub}>{e.updatedBy}</span>}
                  </span>
                ),
              },
              {
                title: "Action",
                key: "actions",
                width: 270,
                render: (_, e) => (
                  <span className={cms.rowActions} style={{ justifyContent: "flex-start", flexWrap: "wrap" }}>
                    {h.canEdit && (
                      <Tooltip title="Edit">
                        <Button type="text" icon={<LuSquarePen />} aria-label={`Edit ${e.title}`} onClick={() => h.editEntry(e)} />
                      </Tooltip>
                    )}
                    <Tooltip title="Preview this version">
                      <Button type="text" icon={<LuEye />} aria-label={`Preview ${e.title}`} onClick={() => h.previewEntry(e)} />
                    </Tooltip>
                    <Tooltip title="Version history">
                      <Button type="text" icon={<LuHistory />} aria-label={`Version history of ${e.title}`} onClick={() => h.showHistory(e)} />
                    </Tooltip>
                    {h.canEdit && e.draftRevision && (
                      <Tooltip title={`Publish draft version ${e.draftRevision}`}>
                        <Button type="text" icon={<LuSend />} aria-label={`Publish ${e.title}`} onClick={() => h.publishDraft(e)} />
                      </Tooltip>
                    )}
                    {h.canMove(e, -1) && (
                      <Tooltip title="Move up">
                        <Button type="text" icon={<LuArrowUp />} aria-label={`Move ${e.title} up`} loading={h.movingId === e.id} onClick={() => h.move(e, -1)} />
                      </Tooltip>
                    )}
                    {h.canMove(e, 1) && (
                      <Tooltip title="Move down">
                        <Button type="text" icon={<LuArrowDown />} aria-label={`Move ${e.title} down`} loading={h.movingId === e.id} onClick={() => h.move(e, 1)} />
                      </Tooltip>
                    )}
                    {h.canArchive(e) && (
                      <Tooltip title="Archive">
                        <Button type="text" icon={<LuArchive />} aria-label={`Archive ${e.title}`} onClick={() => h.archiveEntry(e)} />
                      </Tooltip>
                    )}
                  </span>
                ),
              },
            ]}
          />
        )}
      </section>
      <p className={styles.footNote}>
        Saving makes a draft; nothing changes on the website until it is published. Pinned announcements appear first, newest next; every other
        section follows the order above.
      </p>

      <ContentEditorDrawer target={h.editor} onClose={h.closeEditor} onPublish={h.openPublish} />
      <ContentPublishModal target={h.publish} onClose={h.closePublish} />
      <ContentArchiveModal entry={h.archive} onClose={h.closeArchive} />
      <ContentHistoryDrawer
        target={h.history}
        canEdit={h.canEdit}
        onClose={h.closeHistory}
        onPreview={h.openPreview}
        onRestore={h.restore}
        onPublish={h.openPublish}
      />
      <ContentPreviewModal target={h.preview} onClose={h.closePreview} />
    </>
  );
};

export default WebsiteContent;
