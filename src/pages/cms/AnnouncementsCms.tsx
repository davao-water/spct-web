import { Alert, Button, Input, Popconfirm, Select, Table } from "antd";
import { LuPencil, LuPlus, LuSearch, LuTrash2 } from "react-icons/lu";
import { Link } from "react-router";
import PageHeader from "../../components/common/page/PageHeader";
import StatusPill from "../../components/common/status/StatusPill";
import {
  ANNOUNCEMENT_STATUSES,
  announcementStatus,
  useAnnouncementsCmsHook,
} from "../../hook/cms/announcements.cms.hook";
import type { IAdminAnnouncementResponse } from "../../models/data/cms/cms.response";
import { cmsAnnouncementPath } from "../../routes/common/main.route";
import * as styles from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import { getApiErrorMessage } from "../../utils/error.utils";
import { formatClock, formatShortDate } from "../../utils/format.utils";

/** CMS · Announcements: every post for the event, newest first. */
const AnnouncementsCms = () => {
  const h = useAnnouncementsCmsHook();

  return (
    <>
      <PageHeader
        subtitle={h.subtitle}
        actions={
          <Link to={cmsAnnouncementPath("new")}>
            <Button type="primary" icon={<LuPlus />}>
              New announcement
            </Button>
          </Link>
        }
      />

      {h.error && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={getApiErrorMessage(h.error, "The announcements didn’t load.")}
          action={<Button size="small" onClick={() => h.refetch()}>Try again</Button>}
        />
      )}

      <section className={`${card} ${styles.tableCard}`} aria-label="Announcements">
        <div className={styles.toolbar}>
          <Input
            allowClear
            prefix={<LuSearch aria-hidden />}
            placeholder="Search titles"
            value={h.search}
            onChange={(e) => h.setSearch(e.target.value)}
            style={{ width: 280 }}
            aria-label="Search announcements"
          />
          <Select
            allowClear
            placeholder="Category"
            value={h.categoryId}
            onChange={h.setCategoryId}
            options={h.categories.map((c) => ({ value: c.id, label: c.name }))}
            style={{ width: 170 }}
          />
          <Select
            allowClear
            placeholder="Status"
            value={h.status}
            onChange={h.setStatus}
            options={ANNOUNCEMENT_STATUSES.map((s) => ({ value: s.value, label: s.label }))}
            style={{ width: 150 }}
          />
          <span className={styles.spacer} />
          {h.isFiltered && (
            <Button type="link" onClick={h.clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
        <Table<IAdminAnnouncementResponse>
          rowKey="id"
          loading={h.isLoading}
          dataSource={h.rows}
          pagination={{ pageSize: 10, hideOnSinglePage: true }}
          scroll={{ x: 900 }}
          locale={{ emptyText: h.isFiltered ? "Nothing matches these filters." : "No announcements yet." }}
          columns={[
            {
              title: "Title",
              key: "title",
              render: (_, a) => (
                <Link to={cmsAnnouncementPath(a.id)} className={styles.strong} style={{ color: "inherit" }}>
                  {a.title}
                  {a.summary && <span className={`${styles.sub} ${styles.clamp}`}>{a.summary}</span>}
                </Link>
              ),
            },
            {
              title: "Category",
              key: "category",
              width: 150,
              render: (_, a) => h.categoryName(a.categoryId) ?? <span className={styles.muted}>—</span>,
            },
            {
              title: "Status",
              key: "status",
              width: 130,
              render: (_, a) => <StatusPill tone={announcementStatus(a.status).tone}>{announcementStatus(a.status).label}</StatusPill>,
            },
            {
              title: "Publish date",
              key: "publishAt",
              width: 170,
              render: (_, a) =>
                a.publishAt ? (
                  <span style={{ whiteSpace: "nowrap" }}>
                    {formatShortDate(a.publishAt)}
                    <span className={styles.sub}>{formatClock(a.publishAt)}</span>
                  </span>
                ) : (
                  <span className={styles.muted}>—</span>
                ),
            },
            { title: "Author", dataIndex: "authorName", width: 170, render: (v?: string) => v ?? <span className={styles.muted}>—</span> },
            {
              title: <span className={styles.muted}>Edit</span>,
              key: "actions",
              width: 96,
              align: "right",
              render: (_, a) => (
                <span className={styles.rowActions}>
                  <Link to={cmsAnnouncementPath(a.id)} aria-label={`Edit ${a.title}`}>
                    <Button type="text" size="small" icon={<LuPencil />} />
                  </Link>
                  <Popconfirm
                    title="Delete this announcement?"
                    description="It comes off the public site. To keep it, archive it instead."
                    okText="Delete"
                    okButtonProps={{ danger: true }}
                    onConfirm={() => h.remove(a.id)}
                  >
                    <Button type="text" size="small" danger icon={<LuTrash2 />} aria-label={`Delete ${a.title}`} />
                  </Popconfirm>
                </span>
              ),
            },
          ]}
        />
      </section>
    </>
  );
};

export default AnnouncementsCms;
