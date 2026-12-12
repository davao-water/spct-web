import { useState } from "react";
import { message } from "antd";
import { useToken } from "../../App";
import type { IImageBucket } from "../../models/data/cms/cms.request";
import type { IStoredImage } from "../../models/data/cms/cms.response";
import { getApiErrorMessage } from "../../utils/error.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";
import { useUploadImage } from "../data/cms/cms.hook";

/** Modals are portalled outside the layout, so they carry the theme vars themselves. */
export const useCmsThemeVars = () => {
  const { token } = useToken();
  return themeTokenVars(token);
};

/** Shows the API's reason for a failed call. */
export const showCmsError = (error: unknown) => {
  message.error(getApiErrorMessage(error, "That didn’t save. Try again."));
};

/** Biggest image staff may upload; the buckets serve these to every visitor. */
const MAX_IMAGE_MB = 8;

/**
 * One image field: uploads a picked file to its bucket straight away and
 * hands back the stored path with a URL to preview it.
 */
export const useImageField = (bucket: IImageBucket, onChange: (image?: IStoredImage) => void) => {
  const upload = useUploadImage();
  const [isDragging, setIsDragging] = useState(false);

  const pick = (file: File) => {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      message.error("Use a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      message.error(`Use an image under ${MAX_IMAGE_MB} MB.`);
      return;
    }
    upload.mutate(
      { bucket, file },
      {
        onSuccess: (path) => onChange({ path, url: URL.createObjectURL(file) }),
        onError: showCmsError,
      },
    );
  };

  return {
    isUploading: upload.isPending,
    isDragging,
    pick,
    remove: () => onChange(undefined),
    dragProps: {
      onDragOver: (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
      },
      onDragLeave: () => setIsDragging(false),
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files[0];
        if (file) pick(file);
      },
    },
  };
};
