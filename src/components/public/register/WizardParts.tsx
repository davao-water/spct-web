import type { ReactNode } from "react";
import { Button } from "antd";
import { LuArrowLeft, LuArrowRight } from "react-icons/lu";
import * as pub from "../../../styles/public/public.css";
import * as styles from "../../../styles/public/register.css";

/** Gold diamond + caps label over a group of fields. */
export const FormSection = ({ title, children }: { title?: string; children: ReactNode }) => (
  <section className={styles.section} aria-label={title}>
    {title && (
      <h2 className={pub.sectionHead} style={{ marginBottom: 12 }}>
        <span className={pub.sectionDiamond} aria-hidden />
        {title}
      </h2>
    )}
    {children}
  </section>
);

/** A field label with the design's muted "(optional)". */
export const OptionalLabel = ({ children }: { children: ReactNode }) => (
  <>
    {children}
    <span className={styles.optional}>(optional)</span>
  </>
);

type IActionsProps = {
  onBack?: () => void;
  onContinue: () => void;
  continueLabel?: string;
  loading?: boolean;
  /** Looks disabled but still answers, so it can explain what's missing. */
  blocked?: boolean;
  /** Extra links beside Back on the web ("I'll pay later"). */
  extra?: ReactNode;
};

/**
 * Back and Continue. A row closing the card on the web; a sticky bar with a
 * round back button on phones.
 */
export const WizardActions = ({
  onBack,
  onContinue,
  continueLabel = "Continue",
  loading,
  blocked,
  extra,
}: IActionsProps) => (
  <div className={styles.actions}>
    {onBack && (
      <>
        <button type="button" className={styles.backLink} onClick={onBack}>
          <LuArrowLeft aria-hidden /> Back
        </button>
        <Button
          shape="circle"
          className={`${styles.backRound} ${pub.outlineButton}`}
          icon={<LuArrowLeft size={20} />}
          aria-label="Back"
          onClick={onBack}
        />
      </>
    )}
    {extra && <span className={pub.onlyWide}>{extra}</span>}
    <span className={styles.actionsSpacer} />
    <Button
      size="large"
      className={`${pub.goldButton} ${styles.continueButton}`}
      icon={<LuArrowRight aria-hidden />}
      onClick={onContinue}
      loading={loading}
      aria-disabled={blocked || undefined}
      style={blocked ? { opacity: 0.45 } : undefined}
    >
      {continueLabel}
    </Button>
  </div>
);

type IChoice<T extends string> = {
  value: T;
  name: ReactNode;
  sub?: ReactNode;
  aside?: ReactNode;
  disabled?: boolean;
};

/** Radio cards: name and detail on the left, a price or note on the right. */
export const ChoiceCards = <T extends string>({
  label,
  value,
  onChange,
  options,
  columns = 2,
  showDot = true,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: IChoice<T>[];
  columns?: 2 | 4;
  showDot?: boolean;
}) => (
  <div role="radiogroup" aria-label={label} className={columns === 4 ? styles.choices4 : styles.choices}>
    {options.map((option) => {
      const on = option.value === value;
      return (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={on}
          aria-disabled={option.disabled || undefined}
          className={on ? `${styles.choice} ${styles.choiceOn}` : styles.choice}
          onClick={() => !option.disabled && onChange(option.value)}
        >
          {showDot && <span className={styles.radioDot} aria-hidden />}
          <span className={styles.choiceText}>
            <span className={styles.choiceName}>{option.name}</span>
            {option.sub && <span className={styles.choiceSub}>{option.sub}</span>}
          </span>
          {option.aside && <span className={styles.choiceFee}>{option.aside}</span>}
        </button>
      );
    })}
  </div>
);

/** Round pills for a short set of choices (shirt sizes). */
export const PillChoice = ({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value?: string;
  onChange?: (value: string) => void;
  options: string[];
}) => (
  <div role="radiogroup" aria-label={label} className={styles.pills}>
    {options.map((option) => (
      <button
        key={option}
        type="button"
        role="radio"
        aria-checked={option === value}
        className={option === value ? `${styles.pill} ${styles.pillOn}` : styles.pill}
        onClick={() => onChange?.(option)}
      >
        {option}
      </button>
    ))}
  </div>
);
