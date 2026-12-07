import { Link } from "react-router";
import Hero from "../../../components/public/common/Hero";
import { GoldLink, OutlineLink } from "../../../components/public/home/Reveal";
import { usePublicNotFoundHook } from "../../../hook/public/not.found.hook";
import { homePath, registerPath } from "../../../routes/common/main.route";
import * as styles from "../../../styles/public/not.found.css";
import { container, ribbon } from "../../../styles/public/public.css";

/** The public site's 404: an unknown address under /spct/alumni, inside the site's header and footer. */
const PublicNotFound = () => {
  const { pathname, suggestions } = usePublicNotFoundHook();

  return (
    <>
      <Hero
        overline="SPCT GRAND ALUMNI HOMECOMING 2027"
        heading={
          <>
            <p className={styles.code} aria-hidden>
              404
            </p>
            <h1 className={ribbon.hero}>Page not found</h1>
          </>
        }
        text={
          <>
            We couldn&apos;t find <span className={styles.path}>{pathname}</span>. The link may be mistyped, or
            the page may have moved.
          </>
        }
      />

      <div className={`${container} ${styles.body}`}>
        <div className={styles.actions}>
          <GoldLink to={homePath} className={styles.homeLink}>
            BACK TO HOME
          </GoldLink>
          <OutlineLink to={registerPath}>Register for the homecoming</OutlineLink>
        </div>

        <p className={styles.suggestTitle}>OR TRY ONE OF THESE</p>
        <ul className={styles.suggestions}>
          {suggestions.map((s) => (
            <li key={s.to}>
              <Link to={s.to} className={styles.suggestion}>
                {s.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
};

export default PublicNotFound;
