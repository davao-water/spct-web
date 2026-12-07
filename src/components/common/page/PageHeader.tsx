import type { ReactNode } from "react";
import { NavLink } from "react-router";
import { useCurrentSection } from "../../../hook/layout/nav.hook";
import * as styles from "../../../styles/common/page.css";

type IProps = {
  /** Defaults to the sider entry the page sits under. */
  title?: ReactNode;
  subtitle?: ReactNode;
  /** The page's buttons, right-aligned beside the title. */
  actions?: ReactNode;
};

/**
 * A screen's title row and, below it, its section's pages as tabs — read from
 * the route tree, so a new child route appears here without touching the page.
 */
const PageHeader = ({ title, subtitle, actions }: IProps) => {
  const { section, tabs, activeTab } = useCurrentSection();
  const heading = title ?? section?.label;

  return (
    <>
      <div className={styles.head}>
        <div>
          <h1 className={styles.title}>{heading}</h1>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
      <nav
        className={styles.tabs}
        aria-label={typeof heading === "string" ? `${heading} pages` : "Section pages"}
      >
        {tabs.map((tab) => {
          const active = tab === activeTab;
          return (
            <NavLink
              key={tab.key}
              to={tab.path as string}
              className={active ? `${styles.tab} ${styles.tabActive}` : styles.tab}
              aria-current={active ? "page" : undefined}
            >
              {tab.label}
            </NavLink>
          );
        })}
      </nav>
    </>
  );
};

export default PageHeader;
