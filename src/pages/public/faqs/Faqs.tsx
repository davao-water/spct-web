import { Skeleton } from "antd";
import { LuMail } from "react-icons/lu";
import { Link } from "react-router";
import Hero from "../../../components/public/common/Hero";
import InlineText from "../../../components/public/common/InlineText";
import Panel from "../../../components/public/common/Panel";
import PlusIcon from "../../../components/public/common/PlusIcon";
import { Reveal } from "../../../components/public/home/Reveal";
import { WovenCorner } from "../../../components/public/ornaments/Ornaments";
import type { IFaqGroupView, ITopicChipView } from "../../../hook/public/faqs.hook";
import { useFaqsPage } from "../../../hook/public/faqs.hook";
import { classNames } from "../../../hook/public/home.hook";
import { contactPath } from "../../../routes/common/main.route";
import { pill } from "../../../styles/public/home.css";
import * as styles from "../../../styles/public/faqs.css";
import * as info from "../../../styles/public/info.css";
import { container, goldButton, onlyPhone, onlyWide, ribbon } from "../../../styles/public/public.css";

type ITopicsProps = { chips: ITopicChipView[]; onPick: (key: string) => void };

/** The web's side card: every topic with its count. */
const TopicList = ({ chips, onPick }: ITopicsProps) => (
  <Panel
    overline="Topics"
    title="Topics"
    cream
    headless
    className={styles.topicsCard}
    wrapperClassName={classNames(info.sticky, onlyWide)}
  >
    <span className={styles.topicsLabel}>Topics</span>
    <div role="group" aria-label="Filter by topic" className={styles.topics}>
      {chips.map((chip) => (
        <button key={chip.key} type="button" className={styles.topic} aria-pressed={chip.active} onClick={() => onPick(chip.key)}>
          {chip.label}
          <span className={styles.topicCount}>{chip.count}</span>
        </button>
      ))}
    </div>
  </Panel>
);

/** Phones: the same topics as a row of pills. */
const TopicRow = ({ chips, onPick }: ITopicsProps) => (
  <div role="group" aria-label="Filter by topic" className={styles.chipRow}>
    {chips.map((chip) => (
      <button key={chip.key} type="button" className={styles.chip} aria-pressed={chip.active} onClick={() => onPick(chip.key)}>
        {chip.label}
      </button>
    ))}
  </div>
);

type IGroupProps = { group: IFaqGroupView; openId: string | null; onToggle: (id: string) => void };

/** One topic's questions; one answer opens at a time. */
const FaqGroup = ({ group, openId, onToggle }: IGroupProps) => (
  <Reveal card>
    <section aria-label={group.name} className={styles.group}>
      <h2 className={styles.groupLabel}>
        <span className={info.diamond} style={{ background: "#C9962B" }} aria-hidden />
        {group.name}
      </h2>
      <ul className={styles.questions}>
        {group.items.map((item) => {
          const open = openId === item.id;
          const answerId = `faq-${item.id}`;
          return (
            <li key={item.id} className={styles.question}>
              <button
                type="button"
                className={classNames(styles.toggle, open && styles.toggleOpen)}
                aria-expanded={open}
                aria-controls={answerId}
                onClick={() => onToggle(item.id)}
              >
                <span>{item.question}</span>
                <PlusIcon open={open} className={open ? styles.plusOpen : undefined} />
              </button>
              {open && (
                <p id={answerId} className={classNames(styles.answer, info.opening)}>
                  <InlineText parts={item.answer} />
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  </Reveal>
);

/** Questions by topic, and the alumni office for anything else. */
const Faqs = () => {
  const { view, isLoading, failed, openId, toggle, pickTopic } = useFaqsPage();

  return (
    <>
      <Hero
        overline="Help"
        heading={<h1 className={classNames(ribbon.hero, styles.heroTitle)}>FAQs</h1>}
      />

      <div className={classNames(container, styles.layout, !(view && view.chips.length > 1) && styles.layoutSingle)}>
        {view && view.chips.length > 1 && (
          <>
            <TopicList chips={view.chips} onPick={pickTopic} />
            <TopicRow chips={view.chips} onPick={pickTopic} />
          </>
        )}

        <div className={styles.main}>
          {view && view.groups.length > 0 ? (
            <div className={styles.groups}>
              {view.groups.map((group) => (
                <FaqGroup key={group.name} group={group} openId={openId} onToggle={toggle} />
              ))}
            </div>
          ) : isLoading ? (
            <Skeleton active paragraph={{ rows: 10 }} />
          ) : (
            <Panel overline="Help" title="FAQs" cream>
              <p className={info.emptyText}>
                {failed
                  ? "We couldn’t load the questions. Please refresh the page."
                  : "Questions and answers will be posted soon."}
              </p>
            </Panel>
          )}

          <Reveal card>
            <section aria-label="Contact the alumni office" className={styles.stuck}>
              <span className={classNames(styles.cornerLayer, onlyWide)} aria-hidden>
                <WovenCorner size={137} corner="bottom-right" />
              </span>
              <span className={classNames(styles.cornerLayer, onlyPhone)} aria-hidden>
                <WovenCorner size={90} corner="bottom-right" />
              </span>
              <div className={styles.stuckText}>
                <h2 className={styles.stuckTitle}>Still stuck?</h2>
                <p className={styles.stuckSub}>The alumni office replies within a day.</p>
              </div>
              <Link to={contactPath} className={classNames(goldButton, pill, styles.stuckButton)}>
                <LuMail className={styles.mailIcon} aria-hidden />
                Contact us
              </Link>
            </section>
          </Reveal>
        </div>
      </div>
    </>
  );
};

export default Faqs;
