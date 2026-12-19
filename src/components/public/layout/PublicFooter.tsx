import { Link } from "react-router";
import { LuMapPin } from "react-icons/lu";
import appSeal from "../../../assets/logo/spct-seal.png";
import {
  announcementsPath,
  batchesPath,
  contactPath,
  faqsPath,
  merchandisePath,
  myRegistrationPath,
  privacyPath,
  programPath,
  sponsorsPath,
  termsPath,
} from "../../../routes/common/main.route";
import * as styles from "../../../styles/public/public.css";
import { WovenBand } from "../ornaments/Ornaments";

const COLUMNS = [
  {
    heading: "HOMECOMING",
    links: [
      { label: "Program", to: programPath },
      { label: "Batches", to: batchesPath },
      { label: "Announcements", to: announcementsPath },
      { label: "Sponsors", to: sponsorsPath },
      { label: "Merch", to: merchandisePath },
    ],
  },
  {
    heading: "HELP",
    links: [
      { label: "FAQs", to: faqsPath },
      { label: "Contact", to: contactPath },
      { label: "My registration", to: myRegistrationPath },
    ],
  },
];

/** The maroon footer: brand and motto, site links, address, legal. */
const PublicFooter = () => (
  <footer className={styles.footer}>
    <WovenBand height={10} />
    <div className={styles.container}>
      <div className={styles.footerGrid}>
        <div className={styles.footerBrand}>
          <div className={styles.footerBrandRow}>
            <img className={styles.footerSeal} src={appSeal} alt="" />
            <div>
              <div className={styles.brandName} style={{ fontSize: 17 }}>
                SPCT ALUMNI
              </div>
              <div style={{ fontSize: 13, color: "rgba(255,255,255,.72)" }}>
                St. Peter&apos;s College of Toril, Inc.
              </div>
            </div>
          </div>
          <p className={styles.footerMotto}>“MANAGLAHI MAN ANG DALAN, USA’G GIGIKANAN”</p>
        </div>

        {COLUMNS.map((column) => (
          <nav key={column.heading} aria-label={column.heading}>
            <h2 className={styles.footerHeading}>{column.heading}</h2>
            <div className={styles.footerLinks}>
              {column.links.map((link) => (
                <Link key={link.to} to={link.to} className={styles.footerLink}>
                  {link.label}
                </Link>
              ))}
            </div>
          </nav>
        ))}

        <div>
          <h2 className={styles.footerHeading}>VISIT</h2>
          <address className={styles.footerAddress} style={{ fontStyle: "normal" }}>
            <LuMapPin size={16} color="#E5C27A" style={{ flex: "none", marginTop: 3 }} aria-hidden />
            <span>
              McArthur Highway, Crossing Bayabas,
              <br />
              Toril, Davao City, Philippines
            </span>
          </address>
        </div>
      </div>
    </div>
    <div className={styles.container}>
      <div className={styles.footerBottom}>
        <span>© {new Date().getFullYear()} St. Peter&apos;s College Of Toril, Inc.</span>
        <span className={styles.footerLegal}>
          <Link to={privacyPath} className={styles.footerLink} style={{ fontSize: 13 }}>
            Privacy
          </Link>
          <Link to={termsPath} className={styles.footerLink} style={{ fontSize: 13 }}>
            Terms
          </Link>
        </span>
      </div>
    </div>
  </footer>
);

export default PublicFooter;
