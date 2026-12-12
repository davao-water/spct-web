import type { ReactNode } from "react";
import * as styles from "../../styles/registrant/registrant.css";

type IProps = {
  /** Label and value; an empty value shows a dash. */
  rows: [string, ReactNode | undefined][];
};

/** Label beside value, one per line, as the record's tabs lay them out. */
const DefRows = ({ rows }: IProps) => (
  <div>
    {rows.map(([label, value]) => (
      <div key={label} className={styles.def}>
        <span className={styles.defLabel}>{label}</span>
        <span>{value === undefined || value === null || value === "" ? "—" : value}</span>
      </div>
    ))}
  </div>
);

export default DefRows;
