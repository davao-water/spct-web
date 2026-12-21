import type { ReactNode } from "react";
import { Alert, Button, Form, Skeleton } from "antd";
import { Link } from "react-router";
import PageHeader from "../../common/page/PageHeader";
import SettingsReviewDialog from "./SettingsReviewDialog";
import type { ISettingsFormHook } from "../../../hook/spct/settings.form.hook";
import { card } from "../../../styles/common/surface.css";
import * as ed from "../../../styles/spct/eventday.css";
import * as styles from "../../../styles/spct/settings.css";
import { TAB_INFO, TAB_LABEL, type SettingsTab } from "./settings.utils";

type IProps = {
  h: ISettingsFormHook;
  tab: SettingsTab;
  children: ReactNode;
  /** Below the tab's card (the control panel's availability). */
  after?: ReactNode;
};

/**
 * Every settings tab: the title and tabs, v29's event banner, the tab's card with its fields, the
 * footer with Discard edits and Review changes, and the review dialog.
 */
const SettingsShell = ({ h, tab, children, after }: IProps) => {
  const header = <PageHeader subtitle="Manage the homecoming and event-day operations. Times are Philippine time." />;

  if (h.isProfileLoading)
    return (
      <>
        {header}
        <Skeleton active paragraph={{ rows: 8 }} />
      </>
    );

  if (h.noAccess)
    return (
      <>
        {header}
        <Alert
          type="info"
          showIcon
          message="Event settings need the Settings permission"
          description="Only super administrators change event settings. Ask one if something here needs to change."
        />
      </>
    );

  if (h.loadError && !h.values)
    return (
      <>
        {header}
        <Alert type="error" showIcon message={h.loadError} action={<Button size="small" onClick={h.retry}>Try again</Button>} />
      </>
    );

  if (h.isFirstLoad || !h.values)
    return (
      <>
        {header}
        <section className={`${card} ${styles.panel}`} aria-busy="true" aria-label="Loading the event settings">
          <Skeleton active paragraph={{ rows: 8 }} />
        </section>
      </>
    );

  const b = h.banner;

  return (
    <>
      {header}

      {b && (
        <section className={ed.banner} aria-label="Event summary">
          <div>
            <span className={ed.bannerKicker}>{b.kicker}</span>
            <h2 className={ed.bannerTitle}>{b.title}</h2>
            <span className={ed.bannerText}>{b.when}</span>
            {b.motto && <span className={ed.bannerText}>{b.motto}</span>}
          </div>
          <div className={styles.bannerSide}>
            <span className={styles.bannerCount}>{b.enabled}</span>
            <span className={ed.bannerText}>Event is {b.state.label.toLowerCase()}</span>
          </div>
        </section>
      )}

      {h.stale && (
        <Alert
          type="warning"
          showIcon
          role="alert"
          style={{ marginBottom: 16 }}
          message={h.staleBecauseRefused ? "Nothing was saved: someone else changed the settings first" : "Someone else changed the settings while you were editing"}
          description="Reload to see the current settings, then make your edits again. Reloading discards your unsaved edits."
          action={
            <Button size="small" type="primary" onClick={h.reload}>
              Reload settings
            </Button>
          }
        />
      )}

      {h.loadError && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }} message={h.loadError} action={<Button size="small" onClick={h.retry}>Try again</Button>} />
      )}

      {(h.formError || h.errorsElsewhere.length > 0) && (
        <Alert
          type="error"
          showIcon
          role="alert"
          style={{ marginBottom: 16 }}
          message={h.formError ?? "Some settings need attention"}
          description={
            h.errorsElsewhere.length > 0 && (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {h.errorsElsewhere.map((e) => (
                  <li key={e.field}>
                    <Link to={e.path}>
                      {e.tab} · {e.label}
                    </Link>
                    : {e.message}
                  </li>
                ))}
              </ul>
            )
          }
        />
      )}

      <section className={`${card} ${styles.panel}`} aria-labelledby="settings-tab-title">
        <h2 id="settings-tab-title" className={styles.panelTitle}>
          {TAB_LABEL[tab]}
        </h2>
        <p className={styles.panelInfo}>{TAB_INFO[tab]}</p>

        <Form layout="vertical" requiredMark={false} component="div">
          {children}
        </Form>

        <div className={styles.footer}>
          <div className={styles.footerNote}>
            <span>Philippine time (Asia/Manila). Nothing changes until you confirm.</span>
            {h.tabsWithEdits.length > 0 && <span>Also unsaved: edits on {h.tabsWithEdits.join(", ")}. The review includes them.</span>}
            <span role="status">{h.savedNote ?? h.note ?? ""}</span>
          </div>
          <div className={styles.footerActions}>
            <Button onClick={h.discard} disabled={!h.hasEdits || h.isSaving}>
              Discard edits
            </Button>
            <Button ref={h.reviewButton} type="primary" onClick={h.review} disabled={h.stale}>
              Review changes
            </Button>
          </div>
        </div>
      </section>

      {after}

      <SettingsReviewDialog h={h} />
    </>
  );
};

export default SettingsShell;
