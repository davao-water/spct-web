import type { ReactNode } from "react";
import { LuQrCode } from "react-icons/lu";
import * as styles from "../../../styles/spct/comm.css";

type IProps = {
  /** The header line above the subject ("To a•••@example.org", "Template text"). */
  head: ReactNode;
  subject: string;
  text: string;
  pass?: boolean;
};

/** One email as the recipient reads it: plain text, line breaks kept, never markup. */
const MailCopy = ({ head, subject, text, pass }: IProps) => (
  <div className={styles.mail}>
    <div className={styles.mailHead}>{head}</div>
    <div className={styles.mailBody}>
      <h3 className={styles.mailSubject}>{subject || "(No subject)"}</h3>
      {text || "(No message)"}
      {pass && (
        <div>
          <span className={styles.mailPass}>
            <LuQrCode aria-hidden /> The person’s own QR pass is attached.
          </span>
        </div>
      )}
    </div>
  </div>
);

export default MailCopy;
