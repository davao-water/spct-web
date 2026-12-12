import { useToast } from "../../store/common/toast.store";

export interface IShareRequest {
  title: string;
  text?: string;
  url: string;
  /** What the toast says once the link is on the clipboard. */
  copied?: string;
}

/** The phone's share sheet where there is one; elsewhere (or if it fails), copy the link. */
export const useShare = () => {
  const toast = useToast();

  const copyLink = async (url: string, copied = "Link copied") => {
    try {
      await navigator.clipboard.writeText(url);
      toast(copied);
    } catch {
      toast("Couldn’t copy the link. Copy it from the address bar.");
    }
  };

  const share = async ({ title, text, url, copied }: IShareRequest) => {
    if (typeof navigator.share !== "function") return copyLink(url, copied);
    try {
      await navigator.share({ title, text, url });
    } catch (shareError) {
      // Closing the share sheet isn't a failure.
      if (shareError instanceof DOMException && shareError.name === "AbortError") return;
      await copyLink(url, copied);
    }
  };

  return { share, copyLink };
};
