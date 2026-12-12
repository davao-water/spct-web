import type { IRegistrantActivityResponse } from "../../models/data/registrant/registrant.response";
import * as styles from "../../styles/registrant/registrant.css";
import { formatClock, formatShortDate } from "../../utils/format.utils";
import { activityLabel } from "../../utils/registrant.labels.utils";

type IProps = { items: IRegistrantActivityResponse[] };

const when = (iso: string) => `${formatShortDate(iso)}, ${formatClock(iso)}`;

/** A registrant's history, newest first. Notes show their text. */
const ActivityList = ({ items }: IProps) => (
  <div>
    {items.map((item) => {
      const label = activityLabel(item.action);
      const isNote = item.action === "note";
      const meta = [item.by && `by ${item.by}`, when(item.at), !isNote && item.details].filter(Boolean).join(" · ");
      return (
        <div key={item.id} className={styles.activity}>
          <span className={styles.activityDot[label.tone]} aria-hidden />
          <div>
            <div className={styles.activityTitle}>{label.title}</div>
            <div className={styles.activityMeta}>{meta}</div>
            {isNote && item.details && <div className={styles.activityNote}>{item.details}</div>}
          </div>
        </div>
      );
    })}
  </div>
);

export default ActivityList;
