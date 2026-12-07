import type { IHomeView } from "../../../hook/public/home.hook";
import { classNames } from "../../../hook/public/home.hook";
import * as styles from "../../../styles/public/home.css";
import { container, onlyPhone, onlyWide } from "../../../styles/public/public.css";
import { LatticeBackground, WovenCorner } from "../ornaments/Ornaments";
import { DinnerArt, GiftArt, MedalArt, NIGHT_CHIPS } from "./illustrations/NightArt";
import { Reveal } from "./Reveal";

type IProps = { view: IHomeView };

/** "The night": six things to look forward to, beside dinner, medal and gift art. */
const HomeNight = ({ view }: IProps) => (
  <div className={container}>
    <Reveal card>
      <section aria-label="The night" className={styles.night}>
        <LatticeBackground />
        <div className={styles.nightDiagonal} aria-hidden />
        <div className={classNames(styles.layer, onlyWide)} aria-hidden>
          <WovenCorner size={188} corner="top-right" />
          <WovenCorner size={125} corner="bottom-left" />
        </div>

        <div className={styles.nightText}>
          <span className={styles.nightOverline}>{view.nightOverline}</span>
          <h2 className={styles.nightRibbon}>The night</h2>
          <p className={styles.nightLead}>Six things to look forward to when every batch comes home.</p>
          <ul className={styles.chips}>
            {NIGHT_CHIPS.map(({ label, icon: Icon }) => (
              <li key={label} className={styles.chip}>
                <Icon className={styles.chipIcon} />
                {label}
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.nightArt} aria-hidden>
          <div className={classNames(styles.layer, onlyPhone)}>
            <WovenCorner size={80} corner="bottom-right" />
          </div>
          <DinnerArt className={classNames(styles.nightArtItem, styles.nightDinner)} />
          <MedalArt className={classNames(styles.nightArtItem, styles.nightMedal)} />
          <GiftArt className={classNames(styles.nightArtItem, styles.nightGift)} />
        </div>
      </section>
    </Reveal>
  </div>
);

export default HomeNight;
