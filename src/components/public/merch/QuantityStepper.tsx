import { LuMinus, LuPlus } from "react-icons/lu";
import * as styles from "../../../styles/public/merch.css";

type IProps = {
  /** What is being counted, for the buttons' names ("Complete bundle"). */
  label: string;
  value: number;
  onDecrease: () => void;
  onIncrease: () => void;
  canDecrease?: boolean;
  canIncrease?: boolean;
  /** For a label elsewhere that names the count. */
  id?: string;
};

/** − n + with 44 px buttons. */
const QuantityStepper = ({ label, value, onDecrease, onIncrease, canDecrease = true, canIncrease = true, id }: IProps) => (
  <span className={styles.stepper}>
    <button type="button" className={styles.stepButton} onClick={onDecrease} disabled={!canDecrease} aria-label={`Decrease ${label}`}>
      <LuMinus aria-hidden />
    </button>
    <output id={id} className={styles.stepValue} aria-live="polite" aria-label={`Quantity of ${label}`}>
      {value}
    </output>
    <button type="button" className={styles.stepButton} onClick={onIncrease} disabled={!canIncrease} aria-label={`Increase ${label}`}>
      <LuPlus aria-hidden />
    </button>
  </span>
);

export default QuantityStepper;
