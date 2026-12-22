import { Alert, Button, Skeleton } from "antd";
import { LuCheck } from "react-icons/lu";
import UsersTop from "../../../components/spct/admin/UsersTop";
import { useUsersRolesHook } from "../../../hook/spct/users.roles.hook";
import * as dash from "../../../styles/dashboard/dashboard.css";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as styles from "../../../styles/spct/admin.css";

/**
 * Roles & permissions: the role templates, read-only. A person's access is the roles they hold;
 * changing what a role allows is a reviewed database change, so nothing here edits it.
 */
const UsersRoles = () => {
  const h = useUsersRolesHook();

  return (
    <>
      <UsersTop />

      {h.error && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }} message={h.error} action={<Button size="small" onClick={h.refetch}>Try again</Button>} />
      )}

      <section className={`${card} ${cms.tableCard}`} aria-labelledby="roles-title">
        <div className={cms.cardHead}>
          <h2 id="roles-title" className={cms.cardTitle}>
            Roles &amp; permissions
          </h2>
          <span className={cms.cardNote}>The same in every event · read-only</span>
        </div>
        <p className={styles.note} style={{ margin: "0 16px 12px" }}>
          Give people access by giving them one or more roles on the Users tab. What a role allows changes only through a reviewed database
          change, never from here. Roles marked "administrator" carry Manage users or Manage event configuration and are given only by a
          super administrator.
        </p>

        {h.isFirstLoad && !h.error ? (
          <div className={cms.cardBody} aria-busy="true">
            <Skeleton active title={false} paragraph={{ rows: 8 }} />
          </div>
        ) : h.isPhone ? (
          <div className={styles.roleCards}>
            {h.roles.map((r) => (
              <section key={r.code} className={styles.roleCard} aria-labelledby={`role-${r.code}`}>
                <h3 id={`role-${r.code}`} className={styles.roleCardTitle}>
                  {r.name}
                </h3>
                <span className={cms.cardNote}>
                  {r.count} permission{r.count === 1 ? "" : "s"}
                  {r.privileged ? " · administrator" : ""}
                  {r.needsBatch ? " · one batch" : ""}
                </span>
                <ul className={styles.plainList}>
                  {r.labels.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          // Focusable so a keyboard user can scroll the wide matrix sideways.
          <div className={styles.matrixWrap} tabIndex={0} role="region" aria-labelledby="roles-title">
            <table className={styles.matrix}>
              <caption className={dash.visuallyHidden}>Which permissions each role carries. A tick means the role has the permission.</caption>
              <thead>
                <tr>
                  <th scope="col">Permission</th>
                  {h.roles.map((r) => (
                    <th key={r.code} scope="col">
                      {r.name}
                      {r.privileged && (
                        <>
                          <br />
                          <span style={{ fontWeight: 400 }}>administrator</span>
                        </>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {h.rows.map((row) => (
                  <tr key={row.code}>
                    <th scope="row">{row.label}</th>
                    {row.allowed.map((yes, i) =>
                      yes ? (
                        <td key={h.roles[i].code}>
                          <LuCheck className={styles.allowed} aria-label="Yes" role="img" />
                        </td>
                      ) : (
                        <td key={h.roles[i].code} className={styles.denied}>
                          <span aria-label="No" role="img">
                            –
                          </span>
                        </td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
};

export default UsersRoles;
