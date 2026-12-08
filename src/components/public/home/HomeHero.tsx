import { Link } from "react-router";
import { assignInlineVars } from "@vanilla-extract/dynamic";
import { LuMapPin, LuPartyPopper, LuUsers } from "react-icons/lu";
import appSeal from "../../../assets/logo/spct-seal.png";
import heroPhoto from "../../../assets/public/hero-photo.jpg";
import type { IHomeView, IScriptLines } from "../../../hook/public/home.hook";
import { classNames } from "../../../hook/public/home.hook";
import { programPath, registerPath } from "../../../routes/common/main.route";
import * as styles from "../../../styles/public/home.css";
import { onlyPhone, onlyWide } from "../../../styles/public/public.css";
import { ZigzagEdge } from "../ornaments/Ornaments";
import { HeroCluster, SwagBunting, type ISwag } from "./illustrations/Flora";
import { GoldLink } from "./Reveal";

const WIDE_SWAGS: ISwag[] = [
  { from: [380, 0], control: [900, 210], to: [1280, 40], count: 18 },
  { from: [1280, 40], control: [1660, 210], to: [2180, 0], count: 18, mirror: true },
];

const PHONE_SWAGS: ISwag[] = [{ from: [80, 0], control: [195, 90], to: [310, 0], count: 11 }];

/** The poster's icons for Balik, Magkita and Magsadya, in order. */
const PILLAR_ICONS = [
  { Icon: LuMapPin, tone: "gold" },
  { Icon: LuUsers, tone: "green" },
  { Icon: LuPartyPopper, tone: "orange" },
] as const;

/** Baseline of the first line, the gap between lines, and the room under the last, in drawing units. */
const FIRST_BASELINE = 190;
const LINE_STEP = 235;
const DESCENT = 60;

/** Handwritten lines, written in from left to right. */
const ScriptTitle = ({ title, className }: { title: IScriptLines; className: string }) => (
  <svg
    className={classNames(styles.heroScript, className)}
    viewBox={`0 0 ${title.width} ${FIRST_BASELINE + (title.lines.length - 1) * LINE_STEP + DESCENT}`}
    style={assignInlineVars({ [styles.scriptScale]: String(title.width / 1100) })}
    aria-hidden
  >
    <text
      className={styles.heroHand}
      textAnchor="middle"
      fill="#FFF6E4"
      stroke="#FFF6E4"
      strokeWidth={4}
      strokeLinejoin="round"
      style={{ fontFamily: '"Dancing Script", cursive', fontWeight: 700, fontSize: 230 }}
    >
      {title.lines.map((line, i) => (
        <tspan key={line} x={title.width / 2} y={FIRST_BASELINE + i * LINE_STEP}>
          {line}
        </tspan>
      ))}
    </text>
  </svg>
);

type IProps = { view: IHomeView };

/** The maroon festival hero: woven frame, bunting, the motto handwritten as the title, and the calls to action. */
const HomeHero = ({ view }: IProps) => (
  <section aria-label="Homecoming" className={styles.hero}>
    <img src={heroPhoto} alt="" aria-hidden className={styles.heroPhoto} />

    <div className={styles.heroFrame}>
      <HeroCluster position="top" className={classNames(styles.heroCluster, styles.heroClusterTop, styles.heroClusterLeft)} />
      <HeroCluster position="top" className={classNames(styles.heroCluster, styles.heroClusterTop, styles.heroClusterRight)} />
      <HeroCluster position="bottom" className={classNames(styles.heroCluster, styles.heroClusterBottom, styles.heroClusterLeft)} />
      <HeroCluster position="bottom" className={classNames(styles.heroCluster, styles.heroClusterBottom, styles.heroClusterRight)} />
    </div>

    <div className={styles.heroBunting}>
      <SwagBunting
        width={2560}
        height={240}
        swags={WIDE_SWAGS}
        half={20}
        drop={40}
        className={classNames(styles.sway, styles.heroBuntingWide)}
      />
      <SwagBunting
        width={390}
        height={90}
        swags={PHONE_SWAGS}
        half={9}
        drop={22}
        className={classNames(styles.sway, styles.heroBuntingPhone)}
      />
    </div>

    <div className={styles.heroInner}>
      {/* The host batch and the school, side by side as on the poster. */}
      <div className={styles.heroLogos}>
        {view.host && <img src={view.host.logoUrl} alt={view.host.alt} title={view.host.alt} className={styles.heroHost} />}
        <span className={styles.heroSealDisc}>
          <img src={appSeal} alt="St. Peter's College of Toril seal" title="St. Peter's College of Toril" className={styles.heroSeal} />
        </span>
      </div>

      <div className={styles.heroOverline}>{view.overline}</div>

      <h1 aria-label={view.motto} className={styles.heroTitle}>
        <ScriptTitle title={view.title.wide} className={onlyWide} />
        <ScriptTitle title={view.title.phone} className={onlyPhone} />
      </h1>

      <svg className={styles.swash} viewBox="0 0 760 40" preserveAspectRatio="none" aria-hidden>
        <path className={styles.swashPath} d="M10 26C150 4 320 2 460 16C560 26 660 30 750 10" fill="none" stroke="#E8B931" strokeWidth={6} strokeLinecap="round" />
        <path
          className={classNames(styles.swashPath, styles.swashPathSecond)}
          d="M90 34C250 18 440 18 620 28"
          fill="none"
          stroke="#B8541F"
          strokeWidth={3}
          strokeLinecap="round"
        />
      </svg>

      {view.pillars.length > 0 && (
        <ul className={styles.heroPillars}>
          {view.pillars.map((word, i) => {
            const { Icon, tone } = PILLAR_ICONS[i % PILLAR_ICONS.length];
            return (
              <li key={word} className={styles.heroPillar}>
                <Icon className={styles.heroPillarIcon[tone]} aria-hidden />
                {word}
              </li>
            );
          })}
        </ul>
      )}

      <div className={styles.heroWhen}>
        <span className={onlyWide}>{view.whenLong}</span>
        <span className={onlyPhone}>{view.whenShort}</span>
        <span className={styles.heroDiamond} aria-hidden>
          ◆
        </span>
        <span>{view.place}</span>
      </div>

      <div className={styles.heroActions}>
        <GoldLink to={registerPath} className={styles.heroCta}>
          REGISTER NOW
        </GoldLink>
        <Link to={programPath} className={classNames(styles.pill, styles.heroGhost)}>
          View program
        </Link>
      </div>
    </div>

    <ZigzagEdge height={16} className={styles.heroEdge} />
  </section>
);

export default HomeHero;
