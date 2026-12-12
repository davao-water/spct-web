import { Skeleton } from "antd";
import Hero from "../../../components/public/common/Hero";
import Panel from "../../../components/public/common/Panel";
import { Reveal } from "../../../components/public/home/Reveal";
import { classNames } from "../../../hook/public/home.hook";
import type { ISponsorView, ITierView } from "../../../hook/public/sponsors.hook";
import { useSponsorsPage } from "../../../hook/public/sponsors.hook";
import * as info from "../../../styles/public/info.css";
import { container } from "../../../styles/public/public.css";
import * as styles from "../../../styles/public/sponsors.css";

const external = { target: "_blank", rel: "noopener noreferrer" } as const;

/** The sponsor’s logo, or their initials until one is uploaded. Decorative: the name is beside it. */
const Logo = ({ sponsor, className }: { sponsor: ISponsorView; className: string }) => (
  <span className={classNames(styles.logo, className)} aria-hidden>
    {sponsor.logoUrl ? (
      <img src={sponsor.logoUrl} alt="" className={styles.logoImage} loading="lazy" />
    ) : (
      sponsor.initials
    )}
  </span>
);

/** Top tier: a full card with the logo, a line about them, and their links. */
const FeaturedCard = ({ sponsor, delay }: { sponsor: ISponsorView; delay: number }) => (
  <Reveal card delay={delay}>
    <article className={styles.featured}>
      <Logo sponsor={sponsor} className={styles.featuredLogo} />
      <div>
        <h3 className={styles.featuredName}>{sponsor.name}</h3>
        {sponsor.description && <p className={styles.featuredText}>{sponsor.description}</p>}
      </div>
      {(sponsor.websiteUrl || sponsor.facebookUrl) && (
        <div className={styles.links}>
          {sponsor.websiteUrl && (
            <a href={sponsor.websiteUrl} className={styles.linkPill} {...external}>
              Website <span aria-hidden>↗</span>
            </a>
          )}
          {sponsor.facebookUrl && (
            <a href={sponsor.facebookUrl} className={styles.linkPill} {...external}>
              Facebook <span aria-hidden>↗</span>
            </a>
          )}
        </div>
      )}
    </article>
  </Reveal>
);

/** Second tier: the logo and name, linking to their site when there is one. */
const LogoCard = ({ sponsor, delay }: { sponsor: ISponsorView; delay: number }) => {
  const content = (
    <>
      <Logo sponsor={sponsor} className={styles.cardLogo} />
      <span className={styles.cardName}>{sponsor.name}</span>
    </>
  );
  return (
    <Reveal card delay={delay}>
      {sponsor.websiteUrl ? (
        <a href={sponsor.websiteUrl} className={classNames(styles.card, styles.cardLink)} {...external}>
          {content}
        </a>
      ) : (
        <div className={styles.card}>{content}</div>
      )}
    </Reveal>
  );
};

const STAGGER = 60;

const TierSponsors = ({ tier }: { tier: ITierView }) => {
  if (tier.layout === "featured")
    return (
      <div className={styles.featuredGrid}>
        {tier.sponsors.map((sponsor, i) => (
          <FeaturedCard key={sponsor.id} sponsor={sponsor} delay={i * STAGGER} />
        ))}
      </div>
    );
  if (tier.layout === "cards")
    return (
      <div className={styles.cardGrid}>
        {tier.sponsors.map((sponsor, i) => (
          <LogoCard key={sponsor.id} sponsor={sponsor} delay={Math.min(i, 6) * STAGGER} />
        ))}
      </div>
    );
  return (
    <ul className={styles.nameGrid}>
      {tier.sponsors.map((sponsor, i) => (
        <li key={sponsor.id}>
          <Reveal delay={Math.min(i, 6) * STAGGER}>
            {sponsor.websiteUrl ? (
              <a href={sponsor.websiteUrl} className={classNames(styles.nameChip, styles.nameChipLink)} {...external}>
                {sponsor.name}
              </a>
            ) : (
              <span className={styles.nameChip}>{sponsor.name}</span>
            )}
          </Reveal>
        </li>
      ))}
    </ul>
  );
};

/** The partners who helped bring every batch home, tier by tier. */
const Sponsors = () => {
  const { tiers, isLoading, failed } = useSponsorsPage();

  return (
    <>
      <Hero overline="Thank you" title="Sponsors" text="The partners who helped bring every batch home." />

      <div className={container}>
        {tiers && tiers.length > 0 ? (
          tiers.map((tier) => (
            <section key={tier.name} aria-label={`${tier.name} sponsors`} className={styles.tier}>
              <Reveal>
                <div className={styles.tierHead}>
                  <h2 className={classNames(styles.tierRibbon, styles.ribbonTone[tier.tone])}>{tier.name}</h2>
                  <span className={classNames(styles.tierLine, styles.lineTone[tier.tone])} aria-hidden />
                  <span className={styles.tierCount}>{tier.countLabel}</span>
                </div>
              </Reveal>
              <TierSponsors tier={tier} />
            </section>
          ))
        ) : (
          <div className={styles.empty}>
            {isLoading ? (
              <Skeleton active paragraph={{ rows: 8 }} />
            ) : (
              <Panel overline="Thank you" title="Sponsors" align="center" cream>
                <p className={info.emptyText}>
                  {failed
                    ? "We couldn’t load the sponsors. Please refresh the page."
                    : "Our sponsors will be announced soon."}
                </p>
              </Panel>
            )}
          </div>
        )}
      </div>
    </>
  );
};

export default Sponsors;
