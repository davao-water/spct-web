import { classNames, useSvgId } from "../../../hook/public/home.hook";
import * as styles from "../../../styles/public/announcements.css";
import { onlyPhone, onlyWide } from "../../../styles/public/public.css";
import { ImageIcon } from "../home/illustrations/CtaArt";
import { WovenCorner } from "../ornaments/Ornaments";

/** Diagonal hatching behind a cover that has no image yet. */
const Hatching = () => {
  const id = useSvgId("cover-hatch");
  return (
    <svg className={styles.coverFill} aria-hidden>
      <defs>
        <pattern id={id} width={16} height={16} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width={16} height={16} fill="#EFE6D8" />
          <rect width={8} height={16} fill="#E9DECD" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
};

type IProps = {
  url?: string;
  /** Sets the height and corners. */
  className?: string;
  /** The woven corner's size on the web and on phones. */
  corner: [wide: number, phone: number];
  /** A smaller placeholder glyph, for small covers. */
  small?: boolean;
  /** A small placeholder glyph on phones only (cards turn into thumbnails there). */
  smallOnPhone?: boolean;
};

/** An announcement's cover photo, or a hatched placeholder with a woven corner until one is set. */
const AnnouncementCover = ({ url, className, corner: [wide, phone], small, smallOnPhone }: IProps) => {
  const glyph = (isSmall: boolean, only?: string) => (
    <span className={classNames(styles.placeholder, isSmall && styles.placeholderSmall, only)} aria-hidden>
      <ImageIcon className={isSmall ? styles.placeholderIconSmall : styles.placeholderIcon} />
      IMAGE
    </span>
  );
  return (
    <span className={classNames(styles.cover, className)}>
      {url ? (
        <img src={url} alt="" className={styles.coverImage} />
      ) : (
        <>
          <Hatching />
          {smallOnPhone ? (
            <>
              {glyph(false, onlyWide)}
              {glyph(true, onlyPhone)}
            </>
          ) : (
            glyph(!!small)
          )}
        </>
      )}
      <span className={classNames(styles.layer, onlyWide)} aria-hidden>
        <WovenCorner size={wide} corner="top-left" />
      </span>
      <span className={classNames(styles.layer, onlyPhone)} aria-hidden>
        <WovenCorner size={phone} corner="top-left" />
      </span>
    </span>
  );
};

export default AnnouncementCover;
