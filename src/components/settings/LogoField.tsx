import { useRef } from "react";
import { Button } from "antd";
import { useLogoField } from "../../hook/settings/settings.common.hook";
import type { IStoredImage } from "../../models/data/cms/cms.response";
import * as styles from "../../styles/settings/settings.css";

interface IProps {
  value?: IStoredImage;
  /** Optional so Form.Item can fill both in. */
  onChange?: (logo?: IStoredImage) => void;
}

/** The seal beside Replace and Remove; uploads as soon as a file is picked. */
const LogoField = ({ value, onChange }: IProps) => {
  const input = useRef<HTMLInputElement>(null);
  const h = useLogoField((logo) => onChange?.(logo));

  return (
    <div className={styles.logoRow}>
      <span className={styles.logo}>{value ? <img src={value.url} alt="Current seal" /> : "Seal"}</span>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) h.pick(file);
          e.target.value = "";
        }}
      />
      <Button onClick={() => input.current?.click()} loading={h.isUploading}>
        {value ? "Replace" : "Upload"}
      </Button>
      {value && (
        <Button type="text" danger onClick={h.remove}>
          Remove
        </Button>
      )}
    </div>
  );
};

export default LogoField;
