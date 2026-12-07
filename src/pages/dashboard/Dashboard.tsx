import { Alert, Button } from "antd";
import { LuCheck } from "react-icons/lu";
import PageHeader from "../../components/common/page/PageHeader";
import RegistrantsTable from "../../components/dashboard/RegistrantsTable";
import StatCards from "../../components/dashboard/StatCards";
import VerifyPaymentDrawer from "../../components/payment/VerifyPaymentDrawer";
import { useDashboardHook } from "../../hook/dashboard/dashboard.hook";
import * as styles from "../../styles/dashboard/dashboard.css";
import { formatClock, formatCount } from "../../utils/format.utils";

/** The admin dashboard: headline figures, registrants, quick payment review. */
const Dashboard = () => {
  const h = useDashboardHook();

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={h.subtitle}
        actions={
          <>
            {h.summary && (
              <span className={styles.synced}>
                <span className={styles.liveDot} aria-hidden />
                Synced {formatClock(h.summary.syncedAt)}
              </span>
            )}
            <Button
              type="primary"
              icon={<LuCheck />}
              onClick={() => h.openReview()}
              disabled={h.proofsWaiting === 0}
            >
              Verify payments · {formatCount(h.proofsWaiting)}
            </Button>
          </>
        }
      />

      {h.summaryError && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={h.summaryError}
          action={<Button size="small" onClick={() => h.refetchSummary()}>Try again</Button>}
        />
      )}

      <StatCards summary={h.summary} isLive={h.isLive} />

      <RegistrantsTable h={h} />

      <VerifyPaymentDrawer
        key={h.drawer.session}
        open={h.drawer.open}
        startProofId={h.drawer.proofId}
        onClose={h.closeReview}
      />
    </>
  );
};

export default Dashboard;
