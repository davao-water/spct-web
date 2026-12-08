import appSeal from "../../../assets/logo/spct-seal.png";
import heroPhoto from "../../../assets/public/hero-photo.jpg";
import { HeroCluster, SwagBunting, type ISwag } from "../../public/home/illustrations/Flora";
import { ZigzagEdge } from "../../public/ornaments/Ornaments";
import * as home from "../../../styles/public/home.css";
import * as styles from "../../../styles/loading/loading.screen.css";

// The same swags as the home page's hero, so the bunting is unchanged when
// the screen fades into it.
const WIDE_SWAGS: ISwag[] = [
  { from: [380, 0], control: [900, 210], to: [1280, 40], count: 18 },
  { from: [1280, 40], control: [1660, 210], to: [2180, 0], count: 18, mirror: true },
];

const PHONE_SWAGS: ISwag[] = [{ from: [80, 0], control: [195, 90], to: [310, 0], count: 11 }];

const cx = (...names: string[]) => names.join(" ");

type IProps = {
  /** Fades the screen out; the parent unmounts it once the fade is done. */
  hidden?: boolean;
  /** How long the gold ring takes to close round the seal. */
  fillMs?: number;
};

/** The full-screen splash shown while the app loads (and /me answers), dressed as the home page's hero. */
const LoadingScreen = ({ hidden = false, fillMs = 1800 }: IProps) => (
  <div
    className={hidden ? cx(styles.screen, styles.screenHidden) : styles.screen}
    role="status"
    aria-live="polite"
    aria-label="Loading the SPCT 74th Grand Alumni Homecoming"
  >
    <img src={heroPhoto} alt="" aria-hidden className={home.heroPhoto} />

    <div className={home.heroFrame}>
      <HeroCluster position="top" className={cx(home.heroCluster, home.heroClusterTop, home.heroClusterLeft)} />
      <HeroCluster position="top" className={cx(home.heroCluster, home.heroClusterTop, home.heroClusterRight)} />
      <HeroCluster position="bottom" className={cx(home.heroCluster, home.heroClusterBottom, home.heroClusterLeft)} />
      <HeroCluster position="bottom" className={cx(home.heroCluster, home.heroClusterBottom, home.heroClusterRight)} />
    </div>

    <div className={home.heroBunting}>
      <SwagBunting width={2560} height={240} swags={WIDE_SWAGS} half={20} drop={40} className={cx(home.sway, home.heroBuntingWide)} />
      <SwagBunting width={390} height={90} swags={PHONE_SWAGS} half={9} drop={22} className={cx(home.sway, home.heroBuntingPhone)} />
    </div>

    <div className={styles.center}>
      <div className={styles.emblem} aria-hidden>
        <svg className={styles.ring} viewBox="0 0 100 100">
          <circle className={styles.ringTrack} cx={50} cy={50} r={48} fill="none" strokeWidth={2.5} />
          <circle
            className={styles.ringProgress}
            cx={50}
            cy={50}
            r={48}
            fill="none"
            strokeWidth={2.5}
            strokeLinecap="round"
            pathLength={1}
            style={{ animationDuration: `${fillMs}ms` }}
          />
        </svg>
        <div className={styles.disc}>
          <img className={styles.seal} src={appSeal} alt="" />
        </div>
      </div>

      <div className={styles.overline}>SPCT 74TH GRAND ALUMNI HOMECOMING</div>
      <p className={styles.script}>Welcome home</p>
      <svg className={styles.swash} viewBox="0 0 760 40" preserveAspectRatio="none" aria-hidden>
        <path d="M10 26C150 4 320 2 460 16C560 26 660 30 750 10" fill="none" stroke="#E8B931" strokeWidth={6} strokeLinecap="round" />
        <path d="M90 34C250 18 440 18 620 28" fill="none" stroke="#B8541F" strokeWidth={3} strokeLinecap="round" />
      </svg>
      <p className={styles.subtitle}>Please wait while we get things ready.</p>
    </div>

    <ZigzagEdge height={16} className={home.heroEdge} />
  </div>
);

export default LoadingScreen;
