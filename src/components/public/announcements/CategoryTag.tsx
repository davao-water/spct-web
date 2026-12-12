import type { IAnnouncementCategoryResponse } from "../../../models/data/public/announcement.response";
import { classNames } from "../../../hook/public/home.hook";
import * as styles from "../../../styles/public/announcements.css";

type IProps = {
  category: IAnnouncementCategoryResponse;
  className?: string;
};

const colorOf = (slug: string) =>
  styles.tagColor[slug as keyof typeof styles.tagColor] ?? styles.tagColor.general;

/** The notched tag naming an announcement's category, in that category's colour. */
const CategoryTag = ({ category, className }: IProps) => (
  <span className={classNames(styles.tag, colorOf(category.slug), className)}>
    {category.name}
  </span>
);

export default CategoryTag;
