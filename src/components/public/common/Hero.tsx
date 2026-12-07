import type { ReactNode } from "react";
import heroPhoto from "../../../assets/public/hero-photo.jpg";
import * as styles from "../../../styles/public/public.css";
import { Bunting, WovenCorner, ZigzagEdge } from "../ornaments/Ornaments";

type IProps = {
  overline?: ReactNode;
  /** The ribbon title, or a custom heading (the script greeting). */
  title?: ReactNode;
  /** Replaces the ribbon with a custom heading. */
  heading?: ReactNode;
  text?: ReactNode;
  children?: ReactNode;
  /** Colour behind the bottom zigzag — the section it leads into. */
  edgeBackground?: string;
};

/**
 * The maroon page hero: faint photo, woven corners, bunting, an overline, a
 * gold ribbon title and a line of text, ending in a pennant edge.
 */
const Hero = ({ overline, title, heading, text, children, edgeBackground = "#FFFFFF" }: IProps) => (
  <section className={styles.hero}>
    <img
      src={heroPhoto}
      alt=""
      aria-hidden
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        objectFit: "cover",
        opacity: 0.1,
        mixBlendMode: "luminosity",
      }}
    />
    <WovenCorner size={110} corner="top-left" />
    <WovenCorner size={110} corner="top-right" />
    <Bunting className={styles.heroBunting} />
    <div className={styles.heroInner}>
      {overline && <div className={styles.overline}>{overline}</div>}
      {heading ?? (title && <h1 className={styles.ribbon.hero}>{title}</h1>)}
      {text && <p className={styles.heroText}>{text}</p>}
      {children}
    </div>
    <ZigzagEdge className={styles.heroEdge} height={18} background={edgeBackground} />
  </section>
);

export default Hero;
