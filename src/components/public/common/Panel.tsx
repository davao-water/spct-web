import type { ReactNode } from "react";
import { classNames } from "../../../hook/public/home.hook";
import * as styles from "../../../styles/public/info.css";
import { Reveal } from "../home/Reveal";
import BannerHeading from "./BannerHeading";

type IHeadingProps = { overline: string; title: string; align?: "start" | "center" };

/** A card's overline and ribbon; centred on phones. */
export const PanelHeading = ({ overline, title, align = "start" }: IHeadingProps) => (
  <div className={styles.panelHead}>
    <BannerHeading align={align} overline={overline} title={title} />
  </div>
);

type IPanelProps = IHeadingProps & {
  cream?: boolean;
  /** The children place the heading themselves. */
  headless?: boolean;
  className?: string;
  /** For the Reveal wrapper (a sticky card must be the grid item). */
  wrapperClassName?: string;
  children: ReactNode;
};

/** A titled white or cream card that fades in when it scrolls into view. */
const Panel = ({ overline, title, align, cream, headless, className, wrapperClassName, children }: IPanelProps) => (
  <Reveal card className={wrapperClassName}>
    <section aria-label={title} className={classNames(styles.panel, cream && styles.panelCream, className)}>
      {!headless && <PanelHeading overline={overline} title={title} align={align} />}
      {children}
    </section>
  </Reveal>
);

export default Panel;
