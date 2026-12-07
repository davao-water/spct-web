import { LuTicket } from "react-icons/lu";
import appSeal from "../../../assets/logo/spct-seal.png";
import * as styles from "../../../styles/loading/loading.screen.css";

/** Ring sizes, outermost first; the outermost is drawn boldest. */
const RINGS = [
  "clamp(380px, 80vmin, 860px)",
  "clamp(320px, 64vmin, 680px)",
  "clamp(260px, 49vmin, 520px)",
  "clamp(210px, 36vmin, 390px)",
];

type IProps = {
  /** Fades the screen out; the parent unmounts it once the fade is done. */
  hidden?: boolean;
  /** How long the emblem takes to fill with water. */
  fillMs?: number;
};

/** The full-screen splash shown while the app loads (and /me answers): the seal fills with maroon. */
const LoadingScreen = ({ hidden = false, fillMs = 1800 }: IProps) => (
  <div
    className={hidden ? `${styles.screen} ${styles.screenHidden}` : styles.screen}
    role="status"
    aria-live="polite"
    aria-label="Loading SPCT ALUMNI"
  >
    <div className={styles.brand}>
      <img className={styles.brandLogo} src={appSeal} alt="" />
      <div>
        <div className={styles.brandName}>SPCT Alumni</div>
        <div className={styles.brandSub}>St. Peter&apos;s College of Toril</div>
      </div>
    </div>

    <div className={styles.rings} aria-hidden>
      {RINGS.map((size, i) => (
        <span
          key={size}
          className={i === 0 ? styles.ringOuter : styles.ringStatic}
          style={{ width: size, height: size }}
        />
      ))}
      {[0, 1.05, 2.1].map((delay) => (
        <span
          key={delay}
          className={styles.ringRipple}
          style={{ width: RINGS[1], height: RINGS[1], animationDelay: `${delay}s` }}
        />
      ))}
    </div>

    <div className={styles.center}>
      <div className={styles.emblem} aria-hidden>
        <div className={styles.water} style={{ animationDuration: `${fillMs}ms` }}>
          <svg
            className={styles.waterWave}
            viewBox="0 0 400 30"
            preserveAspectRatio="none"
          >
            <path
              d="M0 15 Q 50 0 100 15 T 200 15 T 300 15 T 400 15 V 30 H 0 Z"
              fill="currentColor"
            />
          </svg>
          <div className={styles.waterBody} />
        </div>
        <div className={styles.disc}>
          <div className={styles.discInner}>
            <div className={styles.discCore}>
              <img className={styles.discSeal} src={appSeal} alt="" />
            </div>
          </div>
        </div>
      </div>

      <span className={styles.tag}>
        <LuTicket aria-hidden />
        SA · EVENT MANAGEMENT
      </span>
      <h1 className={styles.title}>SPCT ALUMNI</h1>
      <p className={styles.subtitle}>Please wait while we get things ready.</p>
    </div>

    <svg
      className={styles.waves}
      viewBox="0 0 1440 130"
      preserveAspectRatio="none"
      aria-hidden
    >
      <path
        d="M0 40 C 360 0, 720 0, 1080 30 S 1440 40, 1440 20 V130 H0 Z"
        fill="#F3E4E9"
      />
      <path
        d="M0 75 C 300 45, 760 40, 1100 70 S 1440 60, 1440 55 V130 H0 Z"
        fill="#EAD3DB"
      />
      <path
        d="M0 105 C 400 90, 900 100, 1440 92 V130 H0 Z"
        fill="#E4C9D1"
      />
    </svg>
    <div className={styles.footer}>
      © {new Date().getFullYear()} St. Peter&apos;s College of Toril, Inc.
    </div>
  </div>
);

export default LoadingScreen;
