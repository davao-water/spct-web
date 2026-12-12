import { useMemo } from "react";
import { useParams } from "react-router";
import { useToast } from "../../store/common/toast.store";
import { parseMarkdown, readingMinutes } from "../../utils/markdown.utils";
import { useAnnouncement } from "../data/public/announcement.hook";
import { toCardView } from "./announcements.hook";

const isNotFound = (error: unknown) =>
  typeof error === "object" && error !== null && "status" in error && error.status === 404;

/** One announcement: the hero's details, its body as blocks, and what to read next. */
export const useArticlePage = () => {
  const { slug } = useParams();
  const { data, isLoading, error } = useAnnouncement(slug);
  const toast = useToast();

  const view = useMemo(() => {
    if (!data) return undefined;
    return {
      ...toCardView(data),
      readLabel: `${readingMinutes(data.body)} min read`,
      blocks: parseMarkdown(data.body),
      more: data.more.map(toCardView),
    };
  }, [data]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast("Link copied");
    } catch {
      toast("Couldn’t copy the link. Copy it from the address bar.");
    }
  };

  /** The phone's share sheet where there is one; elsewhere, copy the link. */
  const share = async () => {
    if (!data || typeof navigator.share !== "function") return copyLink();
    try {
      await navigator.share({ title: data.title, text: data.summary || undefined, url: window.location.href });
    } catch (shareError) {
      // Closing the share sheet isn't a failure.
      if (shareError instanceof DOMException && shareError.name === "AbortError") return;
      await copyLink();
    }
  };

  return { view, isLoading, notFound: isNotFound(error), failed: !!error && !isNotFound(error), share, copyLink };
};
