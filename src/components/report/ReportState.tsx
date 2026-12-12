import { Alert, Button, Skeleton } from "antd";

/** Loading and error states every report shares. */
const ReportState = ({ isLoading, error, onRetry }: { isLoading: boolean; error?: string; onRetry: () => void }) => {
  if (error)
    return (
      <Alert
        type="error"
        showIcon
        style={{ marginBottom: 16 }}
        message={error}
        action={<Button size="small" onClick={onRetry}>Try again</Button>}
      />
    );
  return isLoading ? <Skeleton active paragraph={{ rows: 8 }} /> : null;
};

export default ReportState;
