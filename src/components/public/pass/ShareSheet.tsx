import { Modal } from "antd";
import { LuLink, LuShare2 } from "react-icons/lu";
import useWindowSize from "../../../hook/common/window.size.hook";
import type { IMyRegistrationResponse } from "../../../models/data/public/registration.response";
import { PUBLIC_COLORS as C } from "../../../store/common/theme.store";
import * as pub from "../../../styles/public/public.css";
import * as styles from "../../../styles/public/pass.css";
import { WovenCorner } from "../ornaments/Ornaments";

type IProps = {
  open: boolean;
  registration: IMyRegistrationResponse;
  onClose: () => void;
  onShare: () => void;
  onCopyLink: () => void;
};

/** "I'm coming home": a share card for the homecoming, with share and copy. */
const ShareSheet = ({ open, registration: r, onClose, onShare, onCopyLink }: IProps) => {
  const isPhone = useWindowSize() === "sm";

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      title={<span className={pub.display} style={{ fontSize: 22 }}>Share Homecoming</span>}
      width={isPhone ? "100%" : 560}
      centered={!isPhone}
      style={isPhone ? { top: "auto", bottom: 0, margin: 0, maxWidth: "100%", position: "absolute", left: 0, right: 0, paddingBottom: 0 } : undefined}
      styles={{ content: { borderRadius: isPhone ? "24px 24px 0 0" : 28, padding: 24 } }}
    >
      <div
        style={{
          position: "relative",
          overflow: "hidden",
          borderRadius: 18,
          padding: "28px 18px",
          textAlign: "center",
          color: "#FFF",
          background: `radial-gradient(ellipse at 50% 30%, #7A2433 0%, ${C.maroon} 55%, #4A1420 100%)`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 8,
          marginBottom: 16,
        }}
      >
        <WovenCorner size={70} corner="bottom-left" />
        <WovenCorner size={70} corner="top-right" />
        <div className={styles.headOverline} style={{ fontSize: 11 }}>
          {r.event.title.toUpperCase()} · {r.event.theme.toUpperCase()}
        </div>
        <div className={pub.display} style={{ fontWeight: 900, fontSize: 34, lineHeight: 1.05 }}>
          I&apos;M COMING HOME
        </div>
        <div
          style={{
            background: C.gold,
            color: "#3A1E24",
            fontWeight: 900,
            fontSize: 14,
            letterSpacing: "0.1em",
            padding: "6px 22px",
            clipPath: "polygon(0 0,100% 0,calc(100% - 10px) 50%,100% 100%,0 100%,10px 50%)",
          }}
        >
          BATCH {r.batch}
        </div>
        <div style={{ fontSize: 12, color: "rgba(255,255,255,.85)" }}>“{r.event.motto}”</div>
      </div>
      <div className={styles.tiles} style={{ ["--cols" as string]: 2 }}>
        <button type="button" className={styles.tile} onClick={onShare}>
          <span className={styles.tileIcon} aria-hidden><LuShare2 size={18} /></span>
          Share
        </button>
        <button type="button" className={styles.tile} onClick={onCopyLink}>
          <span className={styles.tileIcon} aria-hidden><LuLink size={18} /></span>
          Copy Link
        </button>
      </div>
    </Modal>
  );
};

export default ShareSheet;
