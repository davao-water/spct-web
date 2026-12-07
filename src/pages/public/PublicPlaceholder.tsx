import { Button } from "antd";
import { Link } from "react-router";
import Hero from "../../components/public/common/Hero";
import { homePath } from "../../routes/common/main.route";
import * as styles from "../../styles/public/public.css";

/**
 * Stand-in for a public page that hasn't been built yet: the page's hero, so
 * the menu can be walked end to end, and a way back home.
 */
export const createPublicPlaceholder = (title: string, overline = "SPCT GRAND ALUMNI HOMECOMING 2027") => {
  const Placeholder = () => (
    <>
      <Hero overline={overline} title={title} text="This page is coming soon." />
      <div className={styles.container} style={{ display: "flex", justifyContent: "center", marginTop: 48 }}>
        <Link to={homePath}>
          <Button size="large" className={styles.outlineButton}>
            Back to home
          </Button>
        </Link>
      </div>
    </>
  );
  Placeholder.displayName = `PublicPlaceholder(${title})`;
  return Placeholder;
};
