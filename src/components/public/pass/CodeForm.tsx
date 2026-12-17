import type { FormEvent, ReactNode } from "react";
import { Button, Input } from "antd";
import { LuArrowRight } from "react-icons/lu";
import * as pub from "../../../styles/public/public.css";
import * as styles from "../../../styles/public/passes.css";

type IProps = {
  intro: ReactNode;
  code: string;
  onCode: (code: string) => void;
  onSubmit: () => void;
  loading?: boolean;
  error?: string;
  submitLabel?: string;
  onResend?: () => void;
  resending?: boolean;
  /** Said after a new code was asked for. */
  resent?: string;
  /** Seconds before another code may be asked for. */
  resendIn?: number;
  children?: ReactNode;
};

/** The emailed six-digit code: one field, digits only, filled by the phone's one-time-code suggestion. */
const CodeForm = ({ intro, code, onCode, onSubmit, loading, error, submitLabel = "Show my passes", onResend, resending, resent, resendIn = 0, children }: IProps) => {
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <form className={styles.codeForm} onSubmit={submit} noValidate>
      <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>{intro}</p>
      <label htmlFor="access-code" className={styles.codeLabel}>
        6-digit code
      </label>
      <div className={styles.codeRow}>
        <Input
          id="access-code"
          size="large"
          className={styles.codeInput}
          value={code}
          onChange={(e) => onCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? "access-code-error" : undefined}
        />
        <Button htmlType="submit" size="large" className={pub.goldButton} loading={loading} icon={<LuArrowRight aria-hidden />}>
          {submitLabel}
        </Button>
      </div>
      {error && (
        <div id="access-code-error" className={styles.fieldError} role="alert">
          {error}
        </div>
      )}
      {onResend && (
        <button type="button" className={styles.linkButton} onClick={onResend} disabled={resending || resendIn > 0}>
          {resending ? "Sending…" : resendIn > 0 ? `You can ask for a new code in ${resendIn} s` : "Email me a new code"}
        </button>
      )}
      {resent && (
        <div role="status" style={{ fontSize: 14 }}>
          {resent}
        </div>
      )}
      {children}
    </form>
  );
};

export default CodeForm;
