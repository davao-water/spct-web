export interface IFaqResponse {
  id: string;
  question: string;
  /** A small Markdown subset (bold, links), as markdown.utils reads it. */
  answer: string;
}

/** A topic and its published questions; topics without any are left out. */
export interface IFaqTopicResponse {
  name: string;
  items: IFaqResponse[];
}
