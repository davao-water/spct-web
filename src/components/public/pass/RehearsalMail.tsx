import type { ICapturedMail } from "../../../models/data/spct/spct.staff.response";
import * as styles from "../../../styles/public/passes.css";

/**
 * Local rehearsal only: no email leaves the machine, so the captured message is shown here to
 * read the code from. The live site never has this (the API refuses /dev/mail there).
 */
const RehearsalMail = ({ mail, code }: { mail?: ICapturedMail; code?: string }) => (
  <aside className={styles.rehearsal} aria-label="Rehearsal only: the captured email">
    <span className={styles.rehearsalTag}>Rehearsal only</span>
    {mail ? (
      <>
        <div>
          Captured email to <strong>{mail.recipient}</strong> · {mail.subject}
        </div>
        {code && (
          <div>
            Code: <span className={styles.rehearsalCode}>{code}</span>
          </div>
        )}
        <pre className={styles.rehearsalBody}>{mail.body}</pre>
      </>
    ) : (
      <div>No email captured yet. It shows here a few seconds after it is sent.</div>
    )}
  </aside>
);

export default RehearsalMail;
