import { useMemo } from "react";
import { useParams } from "react-router";
import { parseMarkdown, readingMinutes } from "../../utils/markdown.utils";
import { useAnnouncement } from "../data/public/announcement.hook";
import { toCardView } from "./announcements.hook";
import { useShare } from "./share.hook";

const isNotFound = (error: unknown) =>
  typeof error === "object" && error !== null && "status" in error && error.status === 404;

/** One announcement: the hero's details, its body as blocks, and what to read next. */
export const useArticlePage = () => {
  const { slug } = useParams();
  const { data, isLoading, error } = useAnnouncement(slug);
  const shareTools = useShare();

  const view = useMemo(() => {
    if (!data) return undefined;
    return {
      ...toCardView(data),
      readLabel: `${readingMinutes(data.body)} min read`,
      blocks: parseMarkdown(data.body),
      more: data.more.map(toCardView),
    };
  }, [data]);

  const here = () => window.location.href;
  const copyLink = () => shareTools.copyLink(here());
  const share = () =>
    data ? shareTools.share({ title: data.title, text: data.summary || undefined, url: here() }) : copyLink();

  return { view, isLoading, notFound: isNotFound(error), failed: !!error && !isNotFound(error), share, copyLink };
};
