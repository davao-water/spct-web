import { LuShoppingBag } from "react-icons/lu";
import * as styles from "../../../styles/public/merch.css";
import { MERCH_PHOTOS } from "../../../utils/merch.photos.utils";

/**
 * A product's photo: its crop of the committee's sheet, at the crop's own ratio. Without a photo
 * (a product added later) a plain tile stands in. `label` names it; leave it out when the
 * surrounding button already does.
 */
const ProductPhoto = ({ code, label }: { code: string; label?: string }) => {
  const p = MERCH_PHOTOS[code];
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  if (!p) {
    return (
      <span className={styles.photoBlank} {...a11y}>
        <LuShoppingBag size={48} />
      </span>
    );
  }
  return (
    <svg
      className={styles.photo}
      viewBox={`${p.x} ${p.y} ${p.w} ${p.h}`}
      preserveAspectRatio="xMidYMid slice"
      style={{ aspectRatio: `${p.w} / ${p.h}` }}
      {...a11y}
    >
      <image href={p.image} width={p.width} height={p.height} />
    </svg>
  );
};

export default ProductPhoto;
