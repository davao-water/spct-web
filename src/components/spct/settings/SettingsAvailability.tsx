import { Link } from "react-router";
import type { IAvailability } from "./settings.utils";
import { card } from "../../../styles/common/surface.css";
import * as styles from "../../../styles/spct/settings.css";

type IProps = { items: IAvailability[]; activityLogPath?: string };

/** What is open right now from the saved settings: the switch, the event state and the window together. */
const SettingsAvailability = ({ items, activityLogPath }: IProps) => (
  <section className={`${card} ${styles.availability}`} aria-labelledby="settings-availability">
    <div className={styles.availabilityHead}>
      <h2 id="settings-availability" className={styles.panelTitle}>
        Current availability
      </h2>
      {activityLogPath && <Link to={activityLogPath}>Activity log →</Link>}
    </div>
    <ul className={styles.availabilityList}>
      {items.map((a) => (
        <li key={a.key} className={styles.availabilityItem}>
          <span className={styles.availabilityLabel}>
            {a.label}: <span className={a.open ? styles.open : styles.closed}>{a.open ? "Open" : "Closed"}</span>
          </span>
          <span className={styles.availabilityWhy}>{a.why}</span>
        </li>
      ))}
    </ul>
    <p className={styles.panelInfo} style={{ margin: "12px 0 0" }}>
      From the saved settings, not unsaved edits.
    </p>
  </section>
);

export default SettingsAvailability;
