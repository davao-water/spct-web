import { Alert, Button, Input, Radio, Select, Skeleton, Switch } from "antd";
import { LuExternalLink, LuPlus, LuTrash2 } from "react-icons/lu";
import { Link } from "react-router";
import PageHeader from "../../components/common/page/PageHeader";
import {
  HIGHLIGHT_ICONS,
  HOMEPAGE_STATES,
  MAX_HIGHLIGHTS,
  useHomepageCmsHook,
} from "../../hook/cms/homepage.cms.hook";
import { homePath, settingsPath } from "../../routes/common/main.route";
import * as styles from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import { getApiErrorMessage } from "../../utils/error.utils";

/** CMS · Homepage: what the public home page says, and which version of it shows. */
const HomepageCms = () => {
  const h = useHomepageCmsHook();
  const d = h.draft;

  return (
    <>
      <PageHeader
        subtitle={h.subtitle}
        actions={
          <>
            {h.isDirty && <Button onClick={h.discard}>Discard</Button>}
            <Button icon={<LuExternalLink />} href={homePath} target="_blank">
              Preview
            </Button>
            <Button type="primary" onClick={h.publish} loading={h.isPublishing} disabled={!d}>
              Publish changes
            </Button>
          </>
        }
      />

      {h.error && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={getApiErrorMessage(h.error, "The homepage didn’t load.")}
          action={<Button size="small" onClick={() => h.refetch()}>Try again</Button>}
        />
      )}
      {h.isLoading && <Skeleton active paragraph={{ rows: 10 }} />}

      {d && (
        <div className={styles.split}>
          <div className={styles.stack}>
            <section className={card} aria-label="Hero">
              <div className={styles.cardHead}>
                <h2 className={styles.cardTitle}>Hero</h2>
              </div>
              <div className={styles.cardBody}>
                <label className={styles.field}>
                  <span className={styles.label}>Theme title</span>
                  <Input value={d.themeTitle} onChange={(e) => h.update({ themeTitle: e.target.value })} maxLength={40} />
                  <span className={styles.hint}>Shown in the handwritten style. Keep it short, about 12 characters.</span>
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>Line above the title</span>
                  <Input value={d.lineAboveTitle} onChange={(e) => h.update({ lineAboveTitle: e.target.value })} maxLength={80} />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>Slogan</span>
                  <Input value={d.slogan} onChange={(e) => h.update({ slogan: e.target.value })} maxLength={120} />
                </label>
                <span className={styles.hint}>
                  Date, time and venue come from <Link to={`${settingsPath}/event`}>Event Settings</Link>.
                </span>
              </div>
            </section>

            <section className={card} aria-label="The night · highlights">
              <div className={styles.cardHead}>
                <h2 className={styles.cardTitle}>The night · highlights</h2>
                <span className={styles.cardNote}>
                  {h.highlights.length} of {MAX_HIGHLIGHTS} max
                </span>
              </div>
              <div className={styles.cardBody}>
                <label className={styles.field}>
                  <span className={styles.label}>Intro line</span>
                  <Input value={d.highlightsIntro} onChange={(e) => h.update({ highlightsIntro: e.target.value })} maxLength={140} />
                </label>
                {h.highlights.map((highlight, i) => (
                  <div key={i} className={styles.highlightRow}>
                    <Input
                      value={highlight.label}
                      onChange={(e) => h.setHighlight(i, { label: e.target.value })}
                      placeholder="Highlight"
                      maxLength={40}
                      aria-label={`Highlight ${i + 1}`}
                    />
                    <Select
                      value={highlight.icon}
                      onChange={(icon) => h.setHighlight(i, { icon })}
                      options={HIGHLIGHT_ICONS.map((icon) => ({ value: icon.value, label: `Icon: ${icon.label}` }))}
                      style={{ width: 180, flex: "none" }}
                      aria-label={`Icon for highlight ${i + 1}`}
                    />
                    <Button type="text" danger icon={<LuTrash2 />} onClick={() => h.removeHighlight(i)} aria-label={`Remove highlight ${i + 1}`} />
                  </div>
                ))}
                <Button icon={<LuPlus />} onClick={h.addHighlight} disabled={!h.canAddHighlight}>
                  Add highlight
                </Button>
              </div>
            </section>
          </div>

          <div className={styles.stack}>
            <section className={card} aria-label="Sections on the homepage">
              <div className={styles.cardHead}>
                <h2 className={styles.cardTitle}>Sections on the homepage</h2>
              </div>
              {d.sections.map((section) => (
                <label key={section.key} className={styles.toggleRow}>
                  <span className={styles.toggleText}>
                    <span className={styles.strong}>{section.label}</span>
                    <span className={styles.sub}>{section.key === "highlights" ? "Highlights above" : section.sourceNote}</span>
                  </span>
                  <Switch checked={section.isVisible} onChange={(on) => h.toggleSection(section.key, on)} />
                </label>
              ))}
            </section>

            <section className={card} aria-label="Homepage state">
              <div className={styles.cardHead}>
                <h2 className={styles.cardTitle}>Homepage state</h2>
                <span className={styles.cardNote}>one at a time</span>
              </div>
              <Radio.Group value={d.state} onChange={(e) => h.update({ state: e.target.value })} style={{ display: "block" }}>
                {HOMEPAGE_STATES.map((state) => (
                  <label key={state.value} className={styles.stateOption}>
                    <span className={styles.toggleText}>
                      <span className={styles.strong}>{state.label}</span>
                      <span className={styles.sub}>{state.note}</span>
                    </span>
                    <Radio value={state.value} aria-label={state.label} />
                  </label>
                ))}
              </Radio.Group>
            </section>
          </div>
        </div>
      )}
    </>
  );
};

export default HomepageCms;
