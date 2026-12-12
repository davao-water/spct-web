import { Skeleton } from "antd";
import { Link } from "react-router";
import Hero from "../../../components/public/common/Hero";
import Panel from "../../../components/public/common/Panel";
import PlusIcon from "../../../components/public/common/PlusIcon";
import { GoldLink } from "../../../components/public/home/Reveal";
import { DinnerArt, GiftArt, MedalArt } from "../../../components/public/program/ProgramArt";
import { classNames } from "../../../hook/public/home.hook";
import type { IProgramItemView } from "../../../hook/public/program.hook";
import { useProgramPage } from "../../../hook/public/program.hook";
import { homecomingPath, registerPath } from "../../../routes/common/main.route";
import { PUBLIC_COLORS as C } from "../../../store/common/theme.store";
import { outlinePill, pill } from "../../../styles/public/home.css";
import * as info from "../../../styles/public/info.css";
import * as styles from "../../../styles/public/program.css";
import { container, onlyWide } from "../../../styles/public/public.css";

const DIAMOND_COLORS = [C.maroon, C.orange, C.green];

const lineClass = (index: number, count: number) => {
  if (count === 1) return styles.lineOnly;
  if (index === 0) return styles.lineFirst;
  if (index === count - 1) return styles.lineLast;
  return undefined;
};

type IItemProps = { item: IProgramItemView; index: number; count: number; open: boolean; onToggle: () => void };

/** One row of the timeline: time, a dot on the line, and the title that opens its details. */
const TimelineItem = ({ item, index, count, open, onToggle }: IItemProps) => {
  const past = item.status === "done" || item.status === "cancelled";
  const cancelled = item.status === "cancelled";
  const detailsId = `program-item-${item.id}`;
  return (
    <li className={classNames(styles.item, item.status === "now" && styles.itemNow)}>
      <div className={classNames(styles.time, past && styles.faded, cancelled && styles.struck)}>{item.time}</div>
      <div className={styles.rail} aria-hidden>
        <span className={classNames(styles.line, lineClass(index, count))} />
        <span className={classNames(styles.dot, styles.dotTone[item.status], item.status === "now" && info.pulsing)} />
      </div>
      <div className={styles.body}>
        <button type="button" className={styles.toggle} onClick={onToggle} aria-expanded={open} aria-controls={detailsId}>
          <span className={styles.heading}>
            <span className={classNames(styles.title, past && styles.titleFaded, cancelled && styles.struck)}>
              {item.title}
            </span>
            <span className={classNames(styles.status, styles.statusTone[item.status])}>
              {item.statusMark && <span aria-hidden>{item.statusMark}</span>}
              {item.statusLabel}
            </span>
          </span>
          <PlusIcon open={open} />
        </button>
        {open && (
          <div id={detailsId} className={classNames(styles.details, info.opening)}>
            {item.description && <span>{item.description}</span>}
            {item.speaker && (
              <span>
                <span className={styles.detailLabel}>Speaker · </span>
                <strong>{item.speaker}</strong>
              </span>
            )}
            {item.place && (
              <span>
                <span className={styles.detailLabel}>Where · </span>
                <strong>{item.place}</strong>
              </span>
            )}
          </div>
        )}
      </div>
    </li>
  );
};

/** The event-day timeline, live on the night, beside what to remember. */
const Program = () => {
  const { view, isLoading, openId, toggle } = useProgramPage();

  return (
    <>
      <Hero
        overline={
          view && (
            <>
              {view.date}
              {/* On phones a long venue name would run under the woven corners. */}
              {view.venue && <span className={onlyWide}> · {view.venue}</span>}
            </>
          )
        }
        title="Program"
      >
        <div className={styles.live}>
          <span className={classNames(styles.liveDot, info.pulsing)} aria-hidden />
          Live on event day. Times may shift.
        </div>
      </Hero>

      <div className={classNames(container, styles.layout)}>
        <Panel overline={view?.day ?? "The evening"} title="The evening" className={styles.timelineCard}>
          {view && view.items.length > 0 ? (
            <ol aria-label="Program timeline" className={styles.timeline}>
              {view.items.map((item, i) => (
                <TimelineItem
                  key={item.id}
                  item={item}
                  index={i}
                  count={view.items.length}
                  open={openId === item.id}
                  onToggle={() => toggle(item.id)}
                />
              ))}
            </ol>
          ) : isLoading ? (
            <Skeleton active paragraph={{ rows: 8 }} />
          ) : (
            <p className={info.emptyText}>
              {view ? "The program will be posted soon." : "We couldn’t load the program. Please refresh the page."}
            </p>
          )}
        </Panel>

        <Panel overline="Tonight" title="Good to know" align="center" cream wrapperClassName={info.sticky}>
          <div className={styles.art}>
            <DinnerArt className={styles.dinnerArt} />
            <MedalArt className={styles.medalArt} />
            <GiftArt className={styles.giftArt} />
          </div>
          {view && (
            <ul className={styles.reminders}>
              {view.reminders.map((text, i) => (
                <li key={text} className={styles.reminder}>
                  <span
                    className={classNames(info.diamond, styles.reminderDiamond)}
                    style={{ background: DIAMOND_COLORS[i % DIAMOND_COLORS.length] }}
                    aria-hidden
                  />
                  {text}
                </li>
              ))}
            </ul>
          )}
          <div className={info.buttonStack}>
            <GoldLink to={registerPath} className={info.stackButton}>
              REGISTER NOW
            </GoldLink>
            <Link to={homecomingPath} className={classNames(pill, outlinePill, info.stackButton)}>
              Homecoming details
            </Link>
          </div>
        </Panel>
      </div>
    </>
  );
};

export default Program;
