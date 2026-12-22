import UsersTop from "../../../components/spct/admin/UsersTop";
import { SECURITY_POLICY } from "../../../components/spct/admin/admin.utils";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as styles from "../../../styles/spct/admin.css";

/**
 * Security: the sign-in and session rules as the API enforces them. Read-only on purpose: none of
 * these is a setting, so the page can't drift from what the server does.
 */
const UsersSecurity = () => (
  <>
    <UsersTop />
    <div className={styles.policy}>
      {SECURITY_POLICY.map((group) => (
        <section key={group.title} className={card} aria-labelledby={`policy-${group.title}`}>
          <div className={cms.cardHead}>
            <h2 id={`policy-${group.title}`} className={cms.cardTitle}>
              {group.title}
            </h2>
          </div>
          <div className={cms.cardBody}>
            <ul className={styles.plainList} style={{ marginTop: 0 }}>
              {group.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </section>
      ))}
    </div>
  </>
);

export default UsersSecurity;
