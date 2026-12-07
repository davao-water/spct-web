import type { ReactNode } from "react";
import { Link } from "react-router";
import { classNames, useCountUp, useInView } from "../../../hook/public/home.hook";
import { formatCount } from "../../../utils/format.utils";
import * as styles from "../../../styles/public/home.css";
import { goldButton } from "../../../styles/public/public.css";
import { ArrowIcon } from "./illustrations/CtaArt";

/** Fades and lifts its content in the first time it scrolls into view. */
export const Reveal = ({
  children,
  className,
  card,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  /** Also grows from 96% — for cards. */
  card?: boolean;
  /** Stagger, in ms. */
  delay?: number;
}) => {
  const [ref, shown] = useInView<HTMLDivElement>();
  return (
    <div
      ref={ref}
      className={classNames(styles.reveal, card && styles.revealCard, shown && styles.revealShown, className)}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
};

/** A number that counts up once in view; screen readers get the final value. */
export const CountUp = ({ value, className }: { value: number; className?: string }) => {
  const { ref, value: shown } = useCountUp(value);
  return (
    <span className={className}>
      <span ref={ref} aria-hidden>
        {formatCount(shown)}
      </span>
      <span className={styles.srOnly}>{formatCount(value)}</span>
    </span>
  );
};

/** The marigold REGISTER NOW pill, as a router link. */
export const GoldLink = ({ to, className, children }: { to: string; className?: string; children: ReactNode }) => (
  <Link to={to} className={classNames(goldButton, styles.pill, className)}>
    {children}
    <ArrowIcon className={styles.pillArrow} />
  </Link>
);

/** A maroon-ringed secondary pill, as a router link. */
export const OutlineLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className={classNames(styles.pill, styles.outlinePill)}>
    {children}
    <ArrowIcon className={styles.pillArrow} />
  </Link>
);
