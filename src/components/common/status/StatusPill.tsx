import type { ReactNode } from "react";
import { diamond, pill } from "../../../styles/common/status.css";

export type IStatusTone = keyof typeof pill;

type IProps = {
  tone: IStatusTone;
  children: ReactNode;
};

/** A status label: diamond, word and colour together. */
const StatusPill = ({ tone, children }: IProps) => (
  <span className={pill[tone]}>
    <span className={diamond} aria-hidden />
    {children}
  </span>
);

export default StatusPill;
