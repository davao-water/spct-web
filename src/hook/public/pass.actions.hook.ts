import { useRef, useState } from "react";
import { useResendPass } from "../data/public/public.hook";
import type { IMyRegistrationResponse } from "../../models/data/public/registration.response";
import { homePath } from "../../routes/common/main.route";
import { useToast } from "../../store/common/toast.store";
import { getApiErrorMessage } from "../../utils/error.utils";

/**
 * What can be done with an event pass: save its QR as an image, email it
 * again, and share the homecoming. Used by the confirmation page and My
 * Registration. `qrCanvasRef` points at a hidden QR canvas the page renders.
 */
export const usePassActionsHook = (registration?: IMyRegistrationResponse) => {
  const toast = useToast();
  const resend = useResendPass();
  const [shareOpen, setShareOpen] = useState(false);
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);
  const siteUrl = `${window.location.origin}${homePath}`;
  const shareText = registration
    ? `I'm coming home! ${registration.event.title} · Batch ${registration.batch}`
    : "I'm coming home!";

  const savePass = () => {
    const canvas = qrCanvasRef.current;
    if (!canvas || !registration) return;
    const link = document.createElement("a");
    link.download = `SPCT-pass-${registration.referenceNo}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    toast("Pass saved to your downloads");
  };

  const emailPass = async () => {
    try {
      const result = await resend.mutateAsync();
      toast(`Pass sent to ${result.maskedEmail}`);
    } catch (error) {
      toast(getApiErrorMessage(error, "Couldn't send your pass. Try again."));
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(siteUrl);
      toast("Link copied");
    } catch {
      toast("Couldn't copy the link");
    }
  };

  const share = async () => {
    setShareOpen(false);
    if (navigator.share) {
      try {
        await navigator.share({ title: registration?.event.title, text: shareText, url: siteUrl });
      } catch {
        // Closing the share sheet is not an error worth showing.
      }
    } else {
      await copyLink();
    }
  };

  return {
    qrCanvasRef,
    savePass,
    emailPass,
    isEmailing: resend.isPending,
    shareOpen,
    openShare: () => setShareOpen(true),
    closeShare: () => setShareOpen(false),
    share,
    copyLink,
  };
};
