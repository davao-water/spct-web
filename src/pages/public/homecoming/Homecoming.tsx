import { Skeleton } from "antd";
import type { IconType } from "react-icons";
import { LuCalendarDays, LuCar, LuClock, LuFlag, LuMail, LuMapPin, LuShirt } from "react-icons/lu";
import Panel, { PanelHeading } from "../../../components/public/common/Panel";
import Hero from "../../../components/public/common/Hero";
import { ArrowIcon, WelcomeArchArt } from "../../../components/public/home/illustrations/CtaArt";
import { GoldLink, Reveal } from "../../../components/public/home/Reveal";
import { LatticeBackground, WovenCorner } from "../../../components/public/ornaments/Ornaments";
import type { IDetailKey, IHomecomingView } from "../../../hook/public/homecoming.hook";
import { useHomecomingPage } from "../../../hook/public/homecoming.hook";
import { classNames } from "../../../hook/public/home.hook";
import { registerPath } from "../../../routes/common/main.route";
import * as styles from "../../../styles/public/homecoming.css";
import { container, onlyPhone, onlyWide, outlineButton } from "../../../styles/public/public.css";

const DETAIL_ICONS: Record<IDetailKey, IconType> = {
  date: LuCalendarDays,
  time: LuClock,
  venue: LuMapPin,
  registerBy: LuFlag,
};

const GOOD_TO_KNOW = [
  { icon: LuCar, title: "Parking", text: "Inside campus, first come, first served. Drop-off is at the gym main entrance." },
  { icon: LuShirt, title: "Dress code", text: "Smart casual. Batch shirts welcome." },
];

/** A drawn map of the venue: two roads, the campus and a pulsing pin. */
const VenueMap = ({ view }: { view: IHomecomingView }) => (
  <div className={styles.map} aria-hidden>
    <LatticeBackground />
    <svg className={styles.mapArt} viewBox="0 0 1100 420" preserveAspectRatio="xMidYMid slice">
      <path d="M-20 300 C 240 250, 460 330, 1120 210" stroke="#FFFFFF" strokeWidth={38} fill="none" />
      <path d="M-20 300 C 240 250, 460 330, 1120 210" stroke="#C9962B" strokeWidth={5} fill="none" strokeDasharray="20 14" />
      <path d="M560 -20 C 540 120, 600 200, 580 440" stroke="#FFFFFF" strokeWidth={22} fill="none" />
      <rect x={610} y={120} width={170} height={110} rx={14} fill="#F6E6E8" stroke="#6B1E2A" strokeWidth={3} />
      <path d="M630 120l65 -40 65 40" fill="#6B1E2A" />
    </svg>
    <span className={styles.mapPin}>
      <LuMapPin />
    </span>
    {view.venue.street && <span className={styles.mapStreet}>{view.venue.street}</span>}
    <span className={styles.mapVenue}>{view.venue.name}</span>
  </div>
);

/** About the homecoming: theme and motto, when and where, getting there, reminders and contact. */
const Homecoming = () => {
  const { view, isLoading } = useHomecomingPage();

  if (!view) {
    return (
      <>
        <Hero overline="The homecoming · Theme" title="Homecoming" />
        <div className={classNames(container, styles.section)}>
          {isLoading ? (
            <Skeleton active title paragraph={{ rows: 8 }} />
          ) : (
            <p className={styles.lead}>We couldn’t load the homecoming details. Please refresh the page.</p>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      <Hero
        overline="The homecoming · Theme"
        heading={
          <>
            <h1 className={styles.theme}>{view.theme}</h1>
            {view.motto && <p className={styles.motto}>“{view.motto}”</p>}
          </>
        }
      />

      <section aria-label="Key details" className={classNames(container, styles.section)}>
        <Reveal>
          <p className={styles.lead}>
            One night for every Petrean batch: dinner, music, recognition and door prizes, back where we started.
          </p>
        </Reveal>
        <ul className={styles.details}>
          {view.details.map((detail, i) => {
            const Icon = DETAIL_ICONS[detail.key];
            return (
              <li key={detail.key}>
                <Reveal card delay={i * 80} className={styles.detail}>
                  <span className={classNames(styles.detailIcon, styles.detailColor[detail.key])} aria-hidden>
                    <Icon />
                  </span>
                  <div>
                    <div className={styles.detailLabel}>{detail.label}</div>
                    <div className={styles.detailValue}>{detail.value}</div>
                  </div>
                </Reveal>
              </li>
            );
          })}
        </ul>
      </section>

      <div className={classNames(container, styles.section)}>
        <div className={styles.venueGrid}>
          <Panel overline="Find us" title="Getting there">
            <VenueMap view={view} />
            <div className={styles.venueRow}>
              <div>
                <strong className={styles.venueName}>{view.venue.name}</strong>
                <span className={styles.venueAddress}>{view.venue.address}</span>
              </div>
              <a
                href={view.venue.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={classNames(outlineButton, styles.mapsButton)}
              >
                <ArrowIcon className={styles.buttonIcon} />
                Open in Maps
              </a>
            </div>
          </Panel>

          <div className={styles.column}>
            <Panel overline="Before you go" title="Good to know" cream>
              <ul className={styles.tips}>
                {GOOD_TO_KNOW.map(({ icon: Icon, title, text }) => (
                  <li key={title} className={styles.tip}>
                    <span className={styles.tipIcon} aria-hidden>
                      <Icon />
                    </span>
                    <div>
                      <div className={styles.tipTitle}>{title}</div>
                      <div className={styles.tipText}>{text}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>

            <Reveal card>
              <section aria-label="Remember" className={styles.remember}>
                <span className={classNames(styles.cornerLayer, onlyWide)} aria-hidden>
                  <WovenCorner size={125} corner="bottom-right" />
                </span>
                <span className={classNames(styles.cornerLayer, onlyPhone)} aria-hidden>
                  <WovenCorner size={90} corner="bottom-right" />
                </span>
                <h2 className={styles.rememberRibbon}>Remember</h2>
                <ol className={styles.reminders}>
                  {view.reminders.map((text, i) => (
                    <li key={text} className={styles.reminder}>
                      <span className={styles.reminderNumber} aria-hidden>
                        {i + 1}
                      </span>
                      <span>{text}</span>
                    </li>
                  ))}
                </ol>
              </section>
            </Reveal>
          </div>
        </div>
      </div>

      <div className={classNames(container, styles.section)}>
        <Panel overline="Questions?" title="Contact" cream headless>
          <div className={styles.contactGrid}>
            <div className={styles.contactMain}>
              <PanelHeading overline="Questions?" title="Contact" />
              {view.contactEmail && (
                <a href={`mailto:${view.contactEmail}`} className={styles.mailCard}>
                  <span className={styles.mailIcon} aria-hidden>
                    <LuMail />
                  </span>
                  <span className={styles.mailText}>
                    <span className={styles.mailName}>SPCT Alumni Office</span>
                    <span className={styles.mailAddress}>{view.contactEmail}</span>
                  </span>
                  <ArrowIcon className={styles.mailArrow} />
                </a>
              )}
            </div>
            <div className={styles.contactSide}>
              <WelcomeArchArt className={styles.arch} />
              <GoldLink to={registerPath} className={styles.registerButton}>
                REGISTER NOW
              </GoldLink>
            </div>
          </div>
        </Panel>
      </div>
    </>
  );
};

export default Homecoming;
