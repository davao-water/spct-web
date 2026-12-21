import { Alert, Button } from "antd";
import { Link } from "react-router";
import { checkInArrivalsPath } from "../../../routes/common/main.route";
import * as styles from "../../../styles/spct/corrections.css";

type IProps = {
  name: string;
  error?: string;
  stale: boolean;
  /** The person has checked in (the server's already_arrived, or the record says so). */
  arrived?: boolean;
  reloading: boolean;
  onReload: () => void;
};

/** What stands in the way of a correction, inside its dialog. Each is announced (role="alert"). */
const CorrectionAlerts = ({ name, error, stale, arrived, reloading, onReload }: IProps) => (
  <>
    {stale && (
      <Alert
        className={styles.alert}
        type="warning"
        showIcon
        role="alert"
        message="This record changed since you opened it"
        description="Someone else saved a change to this registration. Reload it, check what changed, then try again."
        action={
          <Button className={styles.action} onClick={onReload} loading={reloading}>
            Reload
          </Button>
        }
      />
    )}
    {arrived && (
      <Alert
        className={styles.alert}
        type="error"
        showIcon
        role="alert"
        message={`${name || "This person"} has checked in`}
        description={
          <>
            A checked-in registration can't be cancelled. If the check-in was a mistake, someone with permission to undo
            check-ins must undo it first at <Link to={checkInArrivalsPath}>Check-in → Arrivals</Link>; then cancel
            again.
          </>
        }
      />
    )}
    {error && <Alert className={styles.alert} type="error" showIcon role="alert" message={error} />}
  </>
);

export default CorrectionAlerts;
