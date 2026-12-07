import type { IHomeView } from "../../../hook/public/home.hook";
import { classNames } from "../../../hook/public/home.hook";
import { registerPath } from "../../../routes/common/main.route";
import * as styles from "../../../styles/public/home.css";
import { container, onlyPhone, onlyWide } from "../../../styles/public/public.css";
import { WovenCorner } from "../ornaments/Ornaments";
import { CapsArt, WelcomeArchArt } from "./illustrations/CtaArt";
import { SwagBunting, type ISwag } from "./illustrations/Flora";
import { GoldLink, Reveal } from "./Reveal";

const CTA_SWAGS: ISwag[] = [{ from: [0, -10], control: [600, 140], to: [1010, 0], count: 16, offset: 2 }];

type IProps = { view: IHomeView };

/** "Come home, Petrean." — the closing register block on green and maroon. */
const HomeRegisterCta = ({ view }: IProps) => (
  <div className={container}>
    <Reveal card>
      <section aria-label="Register" className={styles.cta}>
        <div className={styles.ctaMaroon} aria-hidden />
        <div className={classNames(styles.layer, onlyWide)} aria-hidden>
          <WovenCorner size={138} corner="top-left" />
          <WovenCorner size={138} corner="bottom-right" />
        </div>
        <div className={classNames(styles.layer, onlyPhone)} aria-hidden>
          <WovenCorner size={52} corner="top-left" />
          <WovenCorner size={76} corner="bottom-right" />
        </div>
        <SwagBunting width={1000} height={150} swags={CTA_SWAGS} half={27} drop={40} className={styles.ctaBunting} />

        <div className={styles.ctaText}>
          <span className={styles.ctaCloses}>{view.closesLabel}</span>
          <h2 className={styles.ctaTitle}>Come home, Petrean.</h2>
          <GoldLink to={registerPath} className={styles.ctaButton}>
            REGISTER NOW
          </GoldLink>
        </div>

        <div className={styles.ctaArt} aria-hidden>
          <WelcomeArchArt className={styles.ctaArch} />
          <CapsArt className={styles.ctaCaps} />
        </div>
      </section>
    </Reveal>
  </div>
);

export default HomeRegisterCta;
