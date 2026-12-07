import React, { useMemo } from "react";
import { Badge, ConfigProvider, Menu, type MenuProps } from "antd";
import { NavLink } from "react-router";
import { useToken } from "../../../App";
import { useCurrentSection } from "../../../hook/layout/nav.hook";
import { useNavBadgesHook } from "../../../hook/layout/protected.hook";
import {
  menu,
  menuCount,
  menuLabel,
} from "../../../styles/layout/protected.layout.css";

type MenuItem = Required<MenuProps>["items"][number];

type IProps = {
  /** Icons only — the tablet rail. */
  collapsed?: boolean;
  /** Called after a page is picked, so the phone drawer can close itself. */
  onNavigate?: () => void;
};

/**
 * The admin sections, one entry each. A section's own pages are tabs under its
 * title (PageHeader), so the rail stays flat.
 */
const ProtectedMenu = ({ collapsed = false, onNavigate }: IProps) => {
  const { token } = useToken();
  const { navTree, section } = useCurrentSection();
  const badges = useNavBadgesHook();

  const items = useMemo<MenuItem[]>(
    () =>
      navTree.map((route) => {
        const count = route.badge ? badges[route.badge] : undefined;
        const Icon = route.icon;
        const icon = Icon ? React.createElement(Icon) : undefined;
        return {
          key: String(route.key),
          // The narrow rail has no room for the number, so a dot stands in.
          icon: collapsed && count ? <Badge dot offset={[-2, 2]}>{icon}</Badge> : icon,
          label: (
            <NavLink to={route.path as string}>
              <span className={menuLabel}>{route.label}</span>
              {!!count && (
                <span className={menuCount} aria-label={`${count} waiting`}>
                  {count}
                </span>
              )}
            </NavLink>
          ),
        };
      }),
    [navTree, badges, collapsed],
  );

  return (
    <ConfigProvider
      theme={{
        components: {
          Menu: {
            itemHeight: 40,
            itemBorderRadius: 8,
            itemMarginInline: 0,
            itemMarginBlock: 2,
            itemPaddingInline: 12,
            iconSize: 18,
            collapsedIconSize: 18,
            iconMarginInlineEnd: 12,
            fontSize: 13.5,
            itemColor: token.colorText,
            itemHoverColor: token.colorText,
            itemHoverBg: token.colorFillTertiary,
            itemActiveBg: token.colorFillSecondary,
            itemSelectedBg: token.colorPrimary,
            itemSelectedColor: "#FFFFFF",
          },
        },
      }}
    >
      <Menu
        className={menu}
        mode="inline"
        inlineCollapsed={collapsed}
        items={items}
        selectedKeys={section?.key ? [section.key] : []}
        onClick={() => onNavigate?.()}
        aria-label="Admin sections"
      />
    </ConfigProvider>
  );
};

export default ProtectedMenu;
