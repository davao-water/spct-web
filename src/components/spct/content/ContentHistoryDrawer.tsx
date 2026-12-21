import { Alert, Button, Drawer, Skeleton } from "antd";
import StatusPill from "../../common/status/StatusPill";
import { useContentHistoryHook } from "../../../hook/spct/content.history.hook";
import type { IPreviewTarget, IPublishTarget } from "../../../hook/spct/content.page.hook";
import type { ContentSection } from "../../../models/data/spct/spct.content.request";
import * as styles from "../../../styles/spct/content.css";

type IProps = {
  target: { id: string; section: ContentSection; title: string } | undefined;
  canEdit: boolean;
  onClose: () => void;
  onPreview: (t: IPreviewTarget) => void;
  onRestore: (id: string, section: ContentSection, revision: number) => void;
  onPublish: (t: IPublishTarget) => void;
};

/** Every version of an entry, newest first: preview any, publish the current draft, restore an older one as a new draft. */
const ContentHistoryDrawer = ({ target, canEdit, onClose, onPreview, onRestore, onPublish }: IProps) => {
  const h = useContentHistoryHook(target);

  return (
    <Drawer open={h.open} onClose={onClose} width={480} title="Version history" destroyOnHidden styles={{ content: h.themeVars }}>
      {h.error ? (
        <Alert type="error" showIcon message={h.error} />
      ) : h.isLoading ? (
        <Skeleton active paragraph={{ rows: 6 }} />
      ) : (
        <>
          {h.archivedAt && <p className={styles.restoreBanner}>Archived {h.archivedAt}. Restore a version to bring it back as a draft.</p>}
          <ol className={styles.revisions} aria-label={`Versions of ${h.title}`}>
            {h.rows.map((r, i) => (
              <li key={r.revision} className={styles.revision}>
                <span className={styles.revisionHead}>
                  <strong>Version {r.revision}</strong>
                  <StatusPill tone={r.pill.tone}>{r.pill.label}</StatusPill>
                </span>
                <span className={styles.revisionTitle}>{r.title}</span>
                <span className={styles.revisionMeta}>
                  Saved by {r.by}
                  {r.savedAt ? ` · ${r.savedAt}` : ""}
                </span>
                {r.window && <span className={styles.revisionMeta}>{r.window}</span>}
                <span className={styles.revisionActions}>
                  <Button
                    size="small"
                    onClick={() => target && onPreview({ id: target.id, revision: r.revision, section: target.section, title: r.title })}
                  >
                    Preview
                  </Button>
                  {canEdit && target && i === 0 && r.state === "draft" && h.version !== undefined && (
                    <Button
                      size="small"
                      type="primary"
                      onClick={() => onPublish({ id: target.id, version: h.version!, revision: r.revision, section: target.section, title: r.title })}
                    >
                      Publish…
                    </Button>
                  )}
                  {canEdit && target && !(i === 0 && r.state === "draft") && (
                    <Button size="small" onClick={() => onRestore(target.id, target.section, r.revision)}>
                      Restore as draft
                    </Button>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
    </Drawer>
  );
};

export default ContentHistoryDrawer;
