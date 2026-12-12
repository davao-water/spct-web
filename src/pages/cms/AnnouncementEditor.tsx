import { Alert, Button, DatePicker, Input, Modal, Select, Skeleton, Tooltip } from "antd";
import { LuArrowLeft, LuBold, LuExternalLink, LuEye, LuHeading2, LuLink, LuList, LuListOrdered, LuQuote } from "react-icons/lu";
import { Link } from "react-router";
import PageHeader from "../../components/common/page/PageHeader";
import ImageField from "../../components/cms/ImageField";
import ArticleBody from "../../components/public/announcements/ArticleBody";
import { useAnnouncementEditorHook, type IFormat } from "../../hook/cms/announcement.editor.hook";
import { cmsAnnouncementsPath } from "../../routes/common/main.route";
import * as styles from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import { getApiErrorMessage } from "../../utils/error.utils";

const TOOLS: { format: IFormat; label: string; icon: React.ReactNode }[] = [
  { format: "bold", label: "Bold", icon: <LuBold /> },
  { format: "heading", label: "Heading", icon: <LuHeading2 /> },
  { format: "bullets", label: "Bulleted list", icon: <LuList /> },
  { format: "steps", label: "Numbered steps", icon: <LuListOrdered /> },
  { format: "note", label: "Callout", icon: <LuQuote /> },
  { format: "link", label: "Link", icon: <LuLink /> },
];

/** CMS · one announcement: text on the left, publishing and cover on the right. */
const AnnouncementEditor = () => {
  const h = useAnnouncementEditorHook();
  const d = h.draft;

  return (
    <>
      <Link to={cmsAnnouncementsPath} className={styles.back}>
        <LuArrowLeft aria-hidden /> Announcements
      </Link>
      <PageHeader
        title={h.heading}
        actions={
          <>
            {h.publicUrl ? (
              <Button icon={<LuExternalLink />} href={h.publicUrl} target="_blank">
                View live
              </Button>
            ) : null}
            <Button icon={<LuEye />} onClick={h.openPreview}>
              Preview
            </Button>
            <Button onClick={h.save} loading={h.isSaving} disabled={h.isLoading}>
              Save
            </Button>
            <Button type="primary" onClick={h.saveAndLeave} loading={h.isSaving} disabled={h.isLoading}>
              {h.isNew ? "Create" : "Update"}
            </Button>
          </>
        }
      />

      {h.error ? (
        <Alert type="error" showIcon message={getApiErrorMessage(h.error, "This announcement didn’t load.")} />
      ) : h.isLoading ? (
        <Skeleton active paragraph={{ rows: 8 }} />
      ) : (
        <div className={styles.split}>
          <section className={`${card} ${styles.cardBody}`} aria-label="Text">
            <label className={styles.field}>
              <span className={styles.label}>Title</span>
              <Input value={d.title} onChange={(e) => h.update({ title: e.target.value })} maxLength={140} size="large" />
            </label>
            <label className={styles.field}>
              <span className={styles.label}>Summary</span>
              <Input.TextArea
                value={d.summary}
                onChange={(e) => h.update({ summary: e.target.value })}
                rows={2}
                maxLength={220}
                showCount
              />
              <span className={styles.hint}>Shown on cards and the homepage.</span>
            </label>
            <div className={styles.field} style={{ marginBottom: 0 }}>
              <span className={styles.label} id="body-label">Body</span>
              <div className={styles.mdToolbar} role="toolbar" aria-labelledby="body-label">
                {TOOLS.map((tool) => (
                  <Tooltip key={tool.format} title={tool.label}>
                    <Button type="text" size="small" icon={tool.icon} onClick={() => h.format(tool.format)} aria-label={tool.label} />
                  </Tooltip>
                ))}
              </div>
              <Input.TextArea
                ref={(el) => {
                  h.bodyRef.current = el?.resizableTextArea?.textArea ?? null;
                }}
                className={styles.mdBody}
                value={d.body}
                onChange={(e) => h.update({ body: e.target.value })}
                autoSize={{ minRows: 14, maxRows: 30 }}
                aria-labelledby="body-label"
              />
              <span className={styles.hint}>
                Blank line between paragraphs. ## heading · - bullets · 1. steps · &gt; callout · **bold** · [link](https://…)
              </span>
            </div>
          </section>

          <div className={styles.stack}>
            <section className={card} aria-label="Publishing">
              <div className={styles.cardHead}>
                <h2 className={styles.cardTitle}>Publishing</h2>
                {h.authorName && <span className={styles.cardNote}>by {h.authorName}</span>}
              </div>
              <div className={styles.cardBody}>
                <label className={styles.field}>
                  <span className={styles.label}>Status</span>
                  <Select
                    value={d.status}
                    onChange={(status) => h.update({ status })}
                    options={[
                      { value: "draft", label: "Draft" },
                      { value: "published", label: h.isScheduled ? "Scheduled" : "Published" },
                      { value: "archived", label: "Archived" },
                    ]}
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>Publish date</span>
                  <DatePicker
                    showTime={{ format: "h:mm A", minuteStep: 5, use12Hours: true }}
                    format="D MMM YYYY, h:mm A"
                    value={d.publishAt ?? null}
                    onChange={(publishAt) => h.update({ publishAt: publishAt ?? undefined })}
                    placeholder="Now, when published"
                    style={{ width: "100%" }}
                  />
                  <span className={styles.hint}>
                    {h.isScheduled ? "Goes out on this date." : "A later date schedules it."}
                  </span>
                </label>
                <label className={styles.field} style={{ marginBottom: 0 }}>
                  <span className={styles.label}>Category</span>
                  <Select
                    allowClear
                    placeholder="General"
                    value={d.categoryId}
                    onChange={(categoryId) => h.update({ categoryId })}
                    options={h.categories.map((c) => ({ value: c.id, label: c.name }))}
                  />
                </label>
              </div>
            </section>

            <section className={card} aria-label="Cover image">
              <div className={styles.cardHead}>
                <h2 className={styles.cardTitle}>Cover image</h2>
              </div>
              <div className={styles.cardBody}>
                <ImageField
                  bucket="announcements"
                  noun="a cover image"
                  hint="JPG or PNG · at least 1600 × 900"
                  value={d.cover}
                  onChange={(cover) => h.update({ cover })}
                />
              </div>
            </section>
          </div>
        </div>
      )}

      <Modal
        open={h.isPreviewOpen}
        title={d.title || "Untitled"}
        footer={null}
        onCancel={h.closePreview}
        width={720}
        style={h.themeVars}
      >
        {d.summary && <p className={styles.muted}>{d.summary}</p>}
        <ArticleBody blocks={h.previewBlocks} />
      </Modal>
    </>
  );
};

export default AnnouncementEditor;
