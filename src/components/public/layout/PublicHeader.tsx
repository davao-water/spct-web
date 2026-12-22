import { useState } from "react";
import { Button, Drawer } from "antd";
import { Link, NavLink } from "react-router";
import { LuMenu, LuX } from "react-icons/lu";
import { srOnly } from "../../../styles/public/home.css";
import appSeal from "../../../assets/logo/spct-seal.png";
import {
  announcementsPath,
  batchesPath,
  faqsPath,
  homecomingPath,
  homePath,
  merchandisePath,
  myRegistrationPath,
  programPath,
  registerPath,
  sponsorsPath,
} from "../../../routes/common/main.route";
import * as styles from "../../../styles/public/public.css";
import { WovenBand, ZigzagEdge } from "../ornaments/Ornaments";

export const MAIN_NAV = [
  { label: "Home", to: homePath, end: true },
  { label: "Homecoming", to: homecomingPath },
  { label: "Program", to: programPath },
  { label: "Batches", to: batchesPath },
  { label: "Announcements", to: announcementsPath },
  { label: "Sponsors", to: sponsorsPath },
  { label: "Merch", to: merchandisePath },
  { label: "FAQs", to: faqsPath },
];

/**
 * The public site's sticky maroon bar. Wide screens show the nav inline with
 * My registration and REGISTER NOW; phones get a hamburger and a drawer.
 */
const PublicHeader = () => {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <div className={styles.headerWrap}>
      <header className={styles.header}>
        <Link to={homePath} className={styles.brand}>
          <img className={styles.seal} src={appSeal} alt="" />
          <span>
            <div className={styles.brandName}>SPCT ALUMNI</div>
            <div className={styles.brandSub}>St. Peter&apos;s College of Toril, Inc.</div>
          </span>
          <span className={srOnly}>, home</span>
        </Link>

        <nav className={styles.nav} aria-label="Main">
          {MAIN_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                isActive ? `${styles.navLink} ${styles.navLinkActive}` : styles.navLink
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className={styles.headerActions}>
          <Link to={myRegistrationPath} className={styles.headerLink}>
            My registration
          </Link>
          <Link to={registerPath}>
            <Button className={styles.headerCta}>REGISTER NOW</Button>
          </Link>
        </div>

        <button
          type="button"
          className={styles.menuButton}
          aria-label="Open menu"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <LuMenu size={22} />
        </button>
      </header>
      <WovenBand height={8} />

      <Drawer
        open={open}
        onClose={close}
        placement="right"
        width={300}
        closable={false}
        styles={{ body: { padding: 0 }, header: { display: "none" } }}
      >
        <ZigzagEdge height={12} pointing="down" />
        <div style={{ display: "flex", justifyContent: "flex-end", padding: "8px 12px 0" }}>
          <Button type="text" icon={<LuX size={18} />} aria-label="Close menu" onClick={close} />
        </div>
        <nav className={styles.drawerLinks} aria-label="Main">
          {MAIN_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={close}
              className={({ isActive }) =>
                isActive ? `${styles.drawerLink} ${styles.drawerLinkActive}` : styles.drawerLink
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className={styles.drawerFoot}>
          <Link to={registerPath} onClick={close}>
            <Button block size="large" className={styles.goldButton}>
              REGISTER NOW
            </Button>
          </Link>
          <Link to={myRegistrationPath} onClick={close} className={styles.drawerMyReg}>
            My registration
          </Link>
        </div>
      </Drawer>
    </div>
  );
};

export default PublicHeader;
