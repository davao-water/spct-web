import type { IHomeView } from "../../../hook/public/home.hook";
import { classNames } from "../../../hook/public/home.hook";
import { sponsorsPath } from "../../../routes/common/main.route";
import * as styles from "../../../styles/public/home.css";
import { container } from "../../../styles/public/public.css";
import BannerHeading from "../common/BannerHeading";
import { LatticeBackground } from "../ornaments/Ornaments";
import { SponsorCorner } from "./illustrations/Flora";
import { OutlineLink, Reveal } from "./Reveal";

type IProps = { view: IHomeView };

/** Sponsor logos on the cream lattice, between woven, leafy corners. */
const HomeSponsors = ({ view }: IProps) => {
  if (view.sponsors.length === 0) return null;
  return (
    <section aria-label="Sponsors" className={styles.sponsors}>
      <LatticeBackground />
      <SponsorCorner corner="start" className={classNames(styles.sponsorCorner, styles.sponsorCornerStart)} />
      <SponsorCorner corner="end" className={classNames(styles.sponsorCorner, styles.sponsorCornerEnd)} />
      <div className={classNames(container, styles.sponsorsInner)}>
        <Reveal>
          <BannerHeading overline="With thanks to" title="Our sponsors" />
        </Reveal>
        <ul className={styles.sponsorGrid}>
          {view.sponsors.map((sponsor, i) => (
            <li key={sponsor.id}>
              <Reveal delay={Math.min(i, 6) * 80} className={styles.sponsorTile}>
                {sponsor.logoUrl ? <img src={sponsor.logoUrl} alt={sponsor.name} className={styles.sponsorLogo} /> : sponsor.name}
              </Reveal>
            </li>
          ))}
        </ul>
        <div className={styles.linkRow}>
          <OutlineLink to={sponsorsPath}>All sponsors</OutlineLink>
        </div>
      </div>
    </section>
  );
};

export default HomeSponsors;
