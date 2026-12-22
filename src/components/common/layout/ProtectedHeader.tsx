import { Avatar, Button, Dropdown, Modal, type MenuProps } from "antd";
import { ExclamationCircleOutlined } from "@ant-design/icons";
import { LuLogOut, LuMenu, LuMoon, LuSun, LuUser, LuUserRound } from "react-icons/lu";
import { useNavigate } from "react-router";
import appSeal from "../../../assets/logo/spct-seal.png";
import { useProtectedHeaderHook } from "../../../hook/layout/protected.hook";
import { useAccountLogoutHook } from "../../../hook/account/account.logout.hook";
import { profilePath } from "../../../routes/common/main.route";
import { themeTokenVars } from "../../../utils/theme.vars.utils";
import WovenLine from "../brand/WovenLine";
import * as styles from "../../../styles/layout/protected.layout.css";
import { visuallyHidden } from "../../../styles/dashboard/dashboard.css";

type IProps = {
  /** Phone width: the rail is a drawer, and the bar keeps only the essentials. */
  compact?: boolean;
  onOpenMenu?: () => void;
};

/**
 * The top bar across every admin screen: brand, the event, and the signed-in
 * staff member (with light / dark mode and log out). Version 2 serves one
 * event, so there is no event picker; search lives on Registrations.
 */
const ProtectedHeader = ({ compact = false, onOpenMenu }: IProps) => {
  const h = useProtectedHeaderHook();
  const logout = useAccountLogoutHook();
  const navigate = useNavigate();

  const userMenu: MenuProps["items"] = [
    { key: "profile", icon: <LuUserRound />, label: "My profile", onClick: () => navigate(profilePath) },
    {
      key: "theme",
      icon: h.isDarkMode ? <LuSun /> : <LuMoon />,
      label: h.isDarkMode ? "Light mode" : "Dark mode",
      onClick: h.toggleDarkMode,
    },
    { type: "divider" },
    { key: "logout", icon: <LuLogOut />, label: "Log out", danger: true, onClick: logout.openConfirm },
  ];

  return (
    <header className={styles.header}>
      <div className={styles.headerBar}>
        {compact && (
          <Button
            type="text"
            className={styles.iconButton}
            aria-label="Open menu"
            icon={<LuMenu />}
            onClick={onOpenMenu}
          />
        )}
        <button
          type="button"
          className={styles.brand}
          onClick={h.goHome}
        >
          <img className={styles.brandSeal} src={appSeal} alt="" />
          <span className={styles.brandText}>
            <span className={styles.brandName}>SPCT Alumni</span>
            {!compact && <span className={styles.brandSub}>Homecoming 2027 · Staff</span>}
          </span>
          {/* The visible words are the name (voice control users say what they see); this adds where it goes. */}
          <span className={visuallyHidden}>, go to the dashboard</span>
        </button>

        <div className={styles.spacer} />

        <Dropdown trigger={["click"]} placement="bottomRight" menu={{ items: userMenu }}>
          <button type="button" className={styles.user}>
            <Avatar className={styles.userAvatar} size={32} aria-hidden>
              {h.initials || <LuUser />}
            </Avatar>
            <span className={styles.userText}>
              <strong>{h.fullName || "Signed in"}</strong>
              {h.position && <span className={styles.userRole}>{h.position}</span>}
            </span>
            <span className={visuallyHidden}>, account menu</span>
          </button>
        </Dropdown>
      </div>
      <WovenLine height={8} />

      <Modal
        open={logout.confirmOpen}
        title={
          <>
            <ExclamationCircleOutlined style={{ color: h.token.colorWarning }} /> Log out
          </>
        }
        okText="Yes, log out"
        cancelText="Cancel"
        okButtonProps={{ danger: true, loading: logout.isPending }}
        cancelButtonProps={{ disabled: logout.isPending }}
        onOk={logout.handleLogout}
        onCancel={logout.closeConfirm}
        maskClosable={!logout.isPending}
        closable={!logout.isPending}
        styles={{ content: themeTokenVars(h.token) }}
        centered
      >
        Log out of the staff app on this device? You'll need to sign in again.
      </Modal>
    </header>
  );
};

export default ProtectedHeader;
