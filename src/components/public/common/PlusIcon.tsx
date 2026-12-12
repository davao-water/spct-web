import { classNames } from "../../../hook/public/home.hook";
import * as styles from "../../../styles/public/info.css";

/** The accordion's round +, turned into × while its row is open. */
const PlusIcon = ({ open, className }: { open: boolean; className?: string }) => (
  <span className={classNames(styles.plus, open && styles.plusOpen, className)} aria-hidden>
    <svg className={styles.plusIcon} viewBox="0 0 12 12">
      <path d="M6 1.5v9M1.5 6h9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  </span>
);

export default PlusIcon;
