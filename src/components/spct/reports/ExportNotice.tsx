import { Alert, Button, Space } from "antd";
import type { ExportView } from "../../../hook/spct/reports.export.hook";
import * as styles from "../../../styles/spct/reports.css";
import { formatCount } from "../../../utils/format.utils";
import { EXPORT_TTL_MINUTES } from "../../../utils/spct.reports.utils";

type IProps = {
  view?: ExportView;
  onRetry: () => void;
  onDownload: () => void;
  onDismiss: () => void;
};

/** Where an export stands, in words: being made, downloaded (and until when), or why there's no file. */
const ExportNotice = ({ view, onRetry, onDownload, onDismiss }: IProps) => {
  if (!view) return null;

  if (view.kind === "working")
    return (
      <Alert
        className={styles.exportNotice}
        type="info"
        showIcon
        role="status"
        message={`Preparing the CSV of ${view.title}…`}
        description={
          view.slow
            ? "This is taking longer than usual: files are made in the background. Keep working; it downloads when it's ready."
            : "It downloads by itself when it's ready."
        }
      />
    );

  if (view.kind === "ready")
    return (
      <Alert
        className={styles.exportNotice}
        type="success"
        showIcon
        role="status"
        closable
        onClose={onDismiss}
        message={view.downloading ? `Downloading ${view.filename ?? "the file"}…` : `Downloaded ${view.filename ?? "the file"}`}
        description={
          <>
            {view.rows !== undefined && `${formatCount(view.rows)} ${view.rows === 1 ? "row" : "rows"}. `}
            The file can be downloaded again for {EXPORT_TTL_MINUTES} minutes{view.until ? `, until ${view.until} PHT` : ""}; after that,
            export the report again.
          </>
        }
        action={
          <Button size="small" onClick={onDownload} loading={view.downloading}>
            Download again
          </Button>
        }
      />
    );

  return (
    <Alert
      className={styles.exportNotice}
      type="error"
      showIcon
      closable
      onClose={onDismiss}
      message={`No file for ${view.title}`}
      description={view.message}
      action={
        view.retry && (
          <Space>
            <Button size="small" onClick={onRetry}>
              Export again
            </Button>
          </Space>
        )
      }
    />
  );
};

export default ExportNotice;
