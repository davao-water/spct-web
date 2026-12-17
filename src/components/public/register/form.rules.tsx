import type { ReactNode } from "react";
import * as styles from "../../../styles/public/register.css";
import { nameProblem } from "../../../utils/registration.utils";

/** "First name *": the star is decoration; antd marks the input itself aria-required. */
export const requiredMark = (label: ReactNode, { required }: { required: boolean }) => (
  <>
    {label}
    {required && (
      <span className={styles.requiredStar} aria-hidden>
        *
      </span>
    )}
  </>
);

/** An antd rule from the shared name check, so the form and the server say the same thing. */
export const nameRule = (label: string, required: boolean) => ({
  required,
  validator: (_: unknown, value?: string) => {
    const problem = nameProblem(value, label, required);
    return problem ? Promise.reject(new Error(problem)) : Promise.resolve();
  },
});

export const SUFFIX_OPTIONS = ["Jr.", "Sr.", "II", "III", "IV", "V"].map((s) => ({ value: s, label: s }));
