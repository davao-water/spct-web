import { Avatar, Button, Dropdown, Input, Modal, Popover, type MenuProps } from "antd";
import { ExclamationCircleOutlined } from "@ant-design/icons";
import { LuBell, LuLogOut, LuMenu, LuMoon, LuSearch, LuSun, LuUser } from "react-icons/lu";
import appSeal from "../../../assets/logo/spct-seal.png";
import { useProtectedHeaderHook } from "../../../hook/layout/protected.hook";
import { useAccountLogoutHook } from "../../../hook/account/account.logout.hook";
import { formatFromNow } from "../../../utils/format.utils";
import { themeTokenVars } from "../../../utils/theme.vars.utils";
import WovenLine from "../brand/WovenLine";
import EventSelector from "./EventSelector";
import * as styles from "../../../styles/layout/protected.layout.css";

type IProps = {
  /** Phone width: the rail is a drawer, and the bar keeps only the essentials. */
  compact?: boolean;
  onOpenMenu?: () => void;
};

/**
 * The top bar across every admin screen: brand, event, global search,
 * notifications and the signed-in user (with light / dark mode and log out).
 */
const ProtectedHeader = ({ compact = false, onOpenMenu }: IProps) => {
  const h = useProtectedHeaderHook();
  const logout = useAccountLogoutHook();

  const userMenu: MenuProps["items"] = [
    {
      key: "theme",
      icon: h.isDarkMode ? <LuSun /> : <LuMoon />,
      label: h.isDarkMode ? "Light mode" : "Dark mode",
      onClick: h.toggleDarkMode,
    },
    { type: "divider" },
    { key: "logout", icon: <LuLogOut />, label: "Log out", danger: true, onClick: logout.openConfirm },
  ];

  // The popover is portalled outside the layout, so it carries the theme vars.
  const notificationList = (
    <div className={styles.notifications} style={themeTokenVars(h.token)}>
      {h.notifications.length === 0 && (
        <div className={styles.notificationBody}>Nothing new.</div>
      )}
      {h.notifications.map((n) => (
        <div key={n.id} className={styles.notificationItem}>
          <span
            className={n.read ? `${styles.notificationMark} ${styles.notificationMarkRead}` : styles.notificationMark}
            aria-hidden
          />
          <div>
            <div className={styles.notificationTitle}>{n.title}</div>
            <div className={styles.notificationBody}>{n.body}</div>
            <div className={styles.notificationTime}>{formatFromNow(n.createdAt)}</div>
          </div>
        </div>
      ))}
    </div>
  );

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
          aria-label="SPCT Alumni Event Management — go to the dashboard"
        >
          <img className={styles.brandSeal} src={appSeal} alt="" />
          <span className={styles.brandText}>
            <span className={styles.brandName}>SPCT Alumni</span>
            {!compact && <span className={styles.brandSub}>Event Management</span>}
          </span>
        </button>

        {!compact && (
          <>
            <EventSelector
              events={h.events}
              event={h.event}
              onSelect={h.selectEvent}
              onManage={h.manageEvents}
            />
            <Input
              ref={h.searchRef}
              className={styles.search}
              prefix={<LuSearch aria-hidden />}
              suffix={<kbd className={styles.kbd}>{h.searchHint}</kbd>}
              placeholder="Search registrants, reference no."
              aria-label="Global search"
              value={h.search}
              onChange={(e) => h.setSearch(e.target.value)}
              onPressEnter={h.submitSearch}
            />
          </>
        )}

        <div className={styles.spacer} />

        <Popover
          trigger="click"
          placement="bottomRight"
          title="Notifications"
          content={notificationList}
          onOpenChange={h.onNotificationsOpen}
        >
          <Button
            type="text"
            className={styles.iconButton}
            aria-label={h.unread ? `Notifications, ${h.unread} new` : "Notifications"}
            icon={<LuBell />}
          >
            {h.unread > 0 && <span className={styles.unreadDot} aria-hidden />}
          </Button>
        </Popover>

        <span className={styles.headerDivider} aria-hidden />

        <Dropdown trigger={["click"]} placement="bottomRight" menu={{ items: userMenu }}>
          <button type="button" className={styles.user} aria-label={`Account: ${h.fullName || "signed in"}`}>
            <Avatar className={styles.userAvatar} size={32} src={h.profileImageSrc}>
              {h.initials || <LuUser />}
            </Avatar>
            <span className={styles.userText}>
              <strong>{h.fullName || "Signed in"}</strong>
              {h.position && <span className={styles.userRole}>{h.position}</span>}
            </span>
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
        okButtonProps={{ danger: true, loading: logout.logoutMutation.isPending }}
        cancelButtonProps={{ disabled: logout.logoutMutation.isPending }}
        onOk={logout.handleLogout}
        onCancel={logout.closeConfirm}
        maskClosable={!logout.logoutMutation.isPending}
        closable={!logout.logoutMutation.isPending}
        centered
      >
        Are you sure you want to log out? Your session will be cleared and you
        will be returned to the portal.
      </Modal>
    </header>
  );
};

export default ProtectedHeader;
