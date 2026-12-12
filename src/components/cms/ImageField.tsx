import { useRef } from "react";
import { Button, Spin } from "antd";
import { LuImagePlus, LuTrash2 } from "react-icons/lu";
import { useImageField } from "../../hook/cms/cms.common.hook";
import type { IImageBucket } from "../../models/data/cms/cms.request";
import type { IStoredImage } from "../../models/data/cms/cms.response";
import * as styles from "../../styles/cms/cms.css";

interface IProps {
  bucket: IImageBucket;
  value?: IStoredImage;
  /** Optional so Form.Item can fill both in. */
  onChange?: (image?: IStoredImage) => void;
  /** What to drop: "a cover image", "the logo". */
  noun: string;
  hint: string;
}

/** Drop or browse for one image; shows it once uploaded, with Replace and Remove. */
const ImageField = ({ bucket, value, onChange, noun, hint }: IProps) => {
  const input = useRef<HTMLInputElement>(null);
  const h = useImageField(bucket, (image) => onChange?.(image));

  const fileInput = (
    <input
      ref={input}
      type="file"
      accept="image/jpeg,image/png,image/webp"
      hidden
      onChange={(e) => {
        const file = e.target.files?.[0];
        if (file) h.pick(file);
        e.target.value = "";
      }}
    />
  );

  if (value) {
    return (
      <div className={styles.preview}>
        {fileInput}
        <img src={value.url} alt="" />
        <div className={styles.previewActions}>
          <Button size="small" onClick={() => input.current?.click()} loading={h.isUploading}>
            Replace
          </Button>
          <Button size="small" danger icon={<LuTrash2 />} onClick={h.remove}>
            Remove
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.drop} {...h.dragProps} style={h.isDragging ? { borderStyle: "solid" } : undefined}>
      {fileInput}
      {h.isUploading ? (
        <Spin />
      ) : (
        <>
          <LuImagePlus size={22} aria-hidden />
          <span>
            Drop {noun} or{" "}
            <button type="button" className={styles.browse} onClick={() => input.current?.click()}>browse</button>
          </span>
          <span className={styles.hint}>{hint}</span>
        </>
      )}
    </div>
  );
};

export default ImageField;
