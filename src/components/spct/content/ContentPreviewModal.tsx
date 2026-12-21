import { Alert, Modal, Segmented, Skeleton } from "antd";
import ArticleBody from "../../public/announcements/ArticleBody";
import { formatProgramTime, HOMEPAGE_PARTS, sectionInfo } from "../../../hook/spct/content.form.hook";
import type { IPreviewTarget } from "../../../hook/spct/content.page.hook";
import { useContentPreviewHook, type PreviewWidth } from "../../../hook/spct/content.preview.hook";
import type { ContentSection } from "../../../models/data/spct/spct.content.request";
import type { IPublicContentEntry } from "../../../models/data/spct/spct.content.response";
import * as styles from "../../../styles/spct/content.css";
import { formatCentavos } from "../../../utils/format.utils";
import { parseMarkdown } from "../../../utils/markdown.utils";

/** The small line above an entry's title, as each section's public page labels it. */
const metaOf = (section: ContentSection, e: IPublicContentEntry) => {
  switch (section) {
    case "announcements":
      return [e.pin ? "Pinned" : "", e.group].filter(Boolean).join(" · ");
    case "program":
      return [formatProgramTime(e.time), e.place].filter(Boolean).join(" · ");
    case "merchandise":
      return e.product ? `${e.product.name} · ${formatCentavos(e.product.price)}` : "";
    case "contact":
      return [e.email, e.phone].filter(Boolean).join(" · ");
    default:
      return e.group ?? "";
  }
};

const Entry = ({ section, entry, focus, revision }: { section: ContentSection; entry: IPublicContentEntry; focus: boolean; revision?: number }) => {
  const meta = metaOf(section, entry);
  return (
    <article className={`${styles.siteEntry} ${focus ? styles.siteEntryFocus : ""}`}>
      {focus && <span className={styles.focusTag}>Previewing version {revision}</span>}
      {meta && <p className={styles.siteMeta}>{meta}</p>}
      <h3 className={styles.siteTitle}>{entry.title}</h3>
      {entry.body && <ArticleBody blocks={parseMarkdown(entry.body)} />}
      {entry.url && (
        <a className={styles.siteLink} href={entry.url} target="_blank" rel="noopener noreferrer">
          {section === "gallery" ? "Watch the video" : entry.url}
        </a>
      )}
    </article>
  );
};

type IProps = { target: IPreviewTarget | undefined; onClose: () => void };

/** One revision in place on the public site, at desktop or phone width (or as a link card, for sharing). */
const ContentPreviewModal = ({ target, onClose }: IProps) => {
  const h = useContentPreviewHook(target);
  const { host } = h;
  const home = h.entries[0];

  const body = () => {
    if (h.isSharing) {
      const s = h.sharing;
      if (!s) return <p className={styles.siteEmpty}>Nothing would be shared.</p>;
      return h.width === "social" ? (
        <div className={styles.social}>
          <div className={styles.socialImage} aria-hidden>
            {s.title}
          </div>
          <div className={styles.socialText}>
            <span className={styles.socialHost}>{host}</span>
            <span className={styles.socialTitle}>{s.title}</span>
            <span className={styles.socialBody}>{s.body}</span>
          </div>
        </div>
      ) : (
        <div className={styles.search}>
          <span className={styles.searchHost}>{host} › spct › alumni</span>
          <h3 className={styles.searchTitle}>{s.title}</h3>
          <span className={styles.searchBody}>{s.body}</span>
        </div>
      );
    }

    const frame = `${styles.site} ${h.width === "mobile" ? styles.siteMobile : ""}`;
    if (h.section === "homepage") {
      const hidden = HOMEPAGE_PARTS.filter((p) => h.homepageHidden.includes(p.key)).map((p) => p.label);
      return (
        <div className={frame}>
          {home ? (
            <>
              <div className={styles.hero}>
                <p className={styles.heroTag}>{home.tag}</p>
                <p className={styles.heroLine}>{home.line1}</p>
                <p className={styles.heroLine}>{home.line2}</p>
                <p className={styles.heroTitle}>{home.title}</p>
                <span className={styles.heroCta}>{home.cta}</span>
              </div>
              {home.body && (
                <div style={{ marginTop: 16 }}>
                  <ArticleBody blocks={parseMarkdown(home.body)} />
                </div>
              )}
              <p className={styles.heroParts}>{hidden.length ? `Hidden on the homepage: ${hidden.join(", ")}.` : "Every homepage section is shown."}</p>
            </>
          ) : (
            <p className={styles.siteEmpty}>The homepage would show its default text.</p>
          )}
        </div>
      );
    }

    const shown = h.entries.some((e) => e.id === h.previewedId);
    return (
      <div className={frame}>
        <p className={styles.siteOverline}>SPCT Grand Alumni Homecoming</p>
        <h2 className={styles.siteHeading}>{sectionInfo(h.section).label}</h2>
        {!shown && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 12 }}
            message="This version wouldn't appear on the website."
            description={h.section === "merchandise" ? "Its product isn't listed any more." : undefined}
          />
        )}
        {h.entries.length ? (
          <div className={styles.siteEntries}>
            {h.entries.map((e) => (
              <Entry key={e.id} section={h.section} entry={e} focus={e.id === h.previewedId} revision={h.revision} />
            ))}
          </div>
        ) : (
          <p className={styles.siteEmpty}>Nothing would be shown in this section.</p>
        )}
      </div>
    );
  };

  return (
    <Modal open={h.open} title={h.title} footer={null} onCancel={onClose} width={1040} styles={{ content: h.themeVars }} destroyOnHidden>
      <div className={styles.previewBar}>
        <span className={styles.revisionMeta}>As the public site would show it with version {h.revision} in place. Nothing is published.</span>
        <Segmented<PreviewWidth> value={h.width} onChange={h.setWidth} options={h.widths} aria-label="Preview size" />
      </div>
      {h.error ? (
        <Alert type="error" showIcon message={h.error} />
      ) : h.isLoading ? (
        <Skeleton active paragraph={{ rows: 6 }} />
      ) : (
        <div className={styles.stage}>{body()}</div>
      )}
    </Modal>
  );
};

export default ContentPreviewModal;
