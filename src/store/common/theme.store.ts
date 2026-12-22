import { theme, type ThemeConfig } from "antd";
import { create } from "zustand";

const { defaultAlgorithm, darkAlgorithm } = theme;

type States = {
  theme: ThemeConfig;
  siderVisible: boolean;
  drawerVisible: boolean;
  siderCollapse: boolean;
  siderDrawer: boolean;
};

type Actions = {
  setTheme: (theme: ThemeConfig) => void;
  setSiderVisible: (siderVisible: boolean) => void;
  setDrawerVisible: (drawerVisible: boolean) => void;
  setSiderCollapse: (siderCollapse: boolean) => void;
  setSiderDrawer: (siderDrawer: boolean) => void;
};

/**
 * The staff screens' maroon (the SPCT Homecoming design's admin primary). The
 * public site's brighter "fiesta maroon" (#6B1E2A) is for alumni-facing pages;
 * staff screens use this deeper one on a cool grey ground.
 */
export const BRAND_COLOR_PRIMARY = "#5B1E31";

/** The woven-line accent gold, used only as a thin edge detail. */
export const BRAND_COLOR_GOLD = "#C9962B";

/**
 * The admin design's light palette: slate-grey canvas, white cards, slate ink.
 * Layered on top of Ant Design's default algorithm, so it only describes the
 * light palette — dark mode keeps the algorithm's own surfaces and text, which
 * fixed slate-on-white would otherwise survive into and make unreadable.
 * Applied via `buildThemeConfig`, never set directly.
 */
export const LIGHT_SURFACE_TOKEN = {
  colorBgLayout: "#F8FAFC",
  colorBgContainer: "#FFFFFF",
  colorBgElevated: "#FFFFFF",
  colorTextBase: "#0F172A",
  colorText: "#0F172A",
  colorTextHeading: "#0F172A",
  colorTextSecondary: "#475569",
  colorTextTertiary: "#64748B",
  colorTextPlaceholder: "#64748B",
  // Buttons and inputs take colorBorder; cards and table rules take the
  // secondary one.
  colorBorder: "#CBD5E1",
  colorBorderSecondary: "#E2E8F0",
  colorFillTertiary: "#F1F5F9",
  colorFillQuaternary: "#F8FAFC",
  // Ant Design derives greyish tints from these, so the design's own tints are
  // given outright.
  colorPrimaryBg: "#F7EEF1",
  colorPrimaryBgHover: "#F3E4E9",
  colorPrimaryBorder: "#E4C9D1",
  colorPrimaryHover: "#47172A",
  colorSuccess: "#047857",
  colorSuccessBg: "#ECFDF5",
  colorSuccessBorder: "#A7F3D0",
  colorWarning: "#B45309",
  colorWarningBg: "#FFFBEB",
  colorWarningBorder: "#FDE68A",
  colorError: "#B91C1C",
  colorErrorBg: "#FEF2F2",
  colorErrorBorder: "#FECACA",
  colorInfo: "#2A5A8A",
  colorInfoBg: "#E3ECF5",
} as const;

/** Sizes and shapes shared by both modes. */
const SHAPE_TOKEN = {
  fontFamily:
    'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  fontSize: 14,
  borderRadius: 8,
  borderRadiusLG: 12,
  controlHeight: 32,
} as const;

/**
 * Component tweaks from the admin design: flat buttons, tinted table header,
 * dense rows. The light-only colours sit behind `isDarkMode` for the same reason
 * as LIGHT_SURFACE_TOKEN.
 */
const componentTokens = (isDarkMode: boolean): ThemeConfig["components"] => ({
  Button: {
    fontWeight: 600,
    primaryShadow: "none",
    defaultShadow: "none",
    dangerShadow: "none",
  },
  Input: {
    activeShadow: `0 0 0 3px rgba(91, 30, 49, 0.14)`,
    ...(isDarkMode ? {} : { colorBorder: "#7C8BA1" }),
  },
  Segmented: {
    trackPadding: 2,
    ...(isDarkMode
      ? {}
      : {
          trackBg: "#F1F5F9",
          itemColor: "#475569",
          itemSelectedColor: "#0F172A",
        }),
  },
  Table: {
    cellPaddingBlockSM: 6,
    cellPaddingInlineSM: 16,
    cellFontSizeSM: 13,
    headerSplitColor: "transparent",
    ...(isDarkMode
      ? {}
      : {
          headerBg: "#F8FAFC",
          headerColor: "#475569",
          rowHoverBg: "#F8FAFC",
          rowSelectedBg: "#F7EEF1",
          rowSelectedHoverBg: "#F3E4E9",
          borderColor: "#F1F5F9",
        }),
    // The empty-table message is real text, not a disabled control: Ant's disabled grey fails contrast.
    colorTextDisabled: isDarkMode ? "rgba(255, 255, 255, 0.65)" : "#64748B",
  },
  // The "Off" track carries white text: Ant's quaternary grey under it is too light to read.
  Switch: {
    colorTextQuaternary: isDarkMode ? "#5B6470" : "#64748B",
    colorTextTertiary: isDarkMode ? "#6B7480" : "#475569",
  },
  Drawer: {
    paddingLG: 24,
  },
});

/**
 * Single source of truth for the theme config. Dark mode is the only thing a
 * user can change; the brand colour stays put either way.
 */
/**
 * "Increase contrast" in the operating system: secondary text, placeholders and borders move a step
 * darker (lighter in dark mode), reaching every page through the token CSS vars. Read when the theme
 * is built (start-up and the dark-mode switch).
 */
const prefersMoreContrast = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-contrast: more)").matches;

const MORE_CONTRAST_LIGHT = {
  colorTextSecondary: "#334155",
  colorTextTertiary: "#475569",
  colorTextPlaceholder: "#475569",
  colorBorder: "#64748B",
  colorBorderSecondary: "#94A3B8",
} as const;

const MORE_CONTRAST_DARK = {
  colorTextSecondary: "rgba(255, 255, 255, 0.88)",
  colorTextTertiary: "rgba(255, 255, 255, 0.75)",
  colorTextPlaceholder: "rgba(255, 255, 255, 0.7)",
  colorBorder: "rgba(255, 255, 255, 0.5)",
  colorBorderSecondary: "rgba(255, 255, 255, 0.35)",
} as const;

export const buildThemeConfig = (isDarkMode = false, moreContrast = prefersMoreContrast()): ThemeConfig => ({
  algorithm: isDarkMode ? [defaultAlgorithm, darkAlgorithm] : [defaultAlgorithm],
  token: isDarkMode
    ? { colorPrimary: BRAND_COLOR_PRIMARY, ...SHAPE_TOKEN, ...(moreContrast ? MORE_CONTRAST_DARK : {}) }
    : { colorPrimary: BRAND_COLOR_PRIMARY, ...SHAPE_TOKEN, ...LIGHT_SURFACE_TOKEN, ...(moreContrast ? MORE_CONTRAST_LIGHT : {}) },
  components: componentTokens(isDarkMode),
});

/**
 * The public site's "Maroon Fiesta" palette (design system v3): fiesta maroon
 * on white and cream, Archivo headings over Public Sans, pill buttons, 52px
 * fields. Light only — the public design has no dark mode — and applied by
 * PublicLayout's own ConfigProvider, so it never leaks into the staff app.
 */
export const PUBLIC_COLORS = {
  maroon: "#6B1E2A",
  burgundy: "#8C2A3C",
  gold: "#C9962B",
  goldLight: "#E5C27A",
  orange: "#B8541F",
  violet: "#3B1F5C",
  green: "#2F5233",
  mist: "#F6EFE6",
  cream: "#FBF6EC",
  line: "#E3D7C8",
  lineSoft: "#EDE3D6",
  muted: "#6B6259",
  ink: "#1F1C1A",
  tint: "#F6E6E8",
} as const;

export const PUBLIC_FONTS = {
  display: '"Archivo", "Public Sans", system-ui, sans-serif',
  body: '"Public Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif',
} as const;

export const buildPublicThemeConfig = (): ThemeConfig => ({
  algorithm: [defaultAlgorithm],
  token: {
    colorPrimary: PUBLIC_COLORS.maroon,
    colorPrimaryHover: PUBLIC_COLORS.burgundy,
    colorPrimaryActive: PUBLIC_COLORS.burgundy,
    colorPrimaryBg: PUBLIC_COLORS.tint,
    colorPrimaryBorder: "#E4C3C9",
    colorLink: PUBLIC_COLORS.maroon,
    colorLinkHover: PUBLIC_COLORS.burgundy,
    colorText: PUBLIC_COLORS.ink,
    colorTextBase: PUBLIC_COLORS.ink,
    colorTextHeading: PUBLIC_COLORS.ink,
    colorTextSecondary: PUBLIC_COLORS.muted,
    colorTextTertiary: PUBLIC_COLORS.muted,
    colorTextPlaceholder: "#8A8178",
    colorBorder: PUBLIC_COLORS.line,
    colorBorderSecondary: PUBLIC_COLORS.lineSoft,
    colorBgLayout: "#FFFFFF",
    colorBgContainer: "#FFFFFF",
    colorBgElevated: "#FFFFFF",
    colorFillTertiary: PUBLIC_COLORS.mist,
    colorFillQuaternary: PUBLIC_COLORS.cream,
    colorSuccess: "#2F6B3A",
    colorSuccessBg: "#E6F0E7",
    colorSuccessBorder: "#BFD8C3",
    colorWarning: "#8A5A00",
    colorWarningBg: "#F7EDD8",
    colorWarningBorder: "#E8D3A6",
    colorError: "#A3261F",
    colorErrorBg: "#FBEDEC",
    colorErrorBorder: "#F0C7C3",
    colorInfo: "#2A5A8A",
    colorInfoBg: "#E3ECF5",
    fontFamily: PUBLIC_FONTS.body,
    fontSize: 16,
    borderRadius: 12,
    borderRadiusLG: 16,
    controlHeight: 44,
    controlHeightLG: 52,
    controlOutline: "rgba(107, 30, 42, 0.12)",
    controlOutlineWidth: 4,
  },
  components: {
    Button: {
      borderRadius: 999,
      borderRadiusLG: 999,
      borderRadiusSM: 999,
      fontWeight: 700,
      primaryShadow: "none",
      defaultShadow: "none",
      dangerShadow: "none",
      contentFontSizeLG: 15,
      paddingInlineLG: 22,
    },
    Input: { lineWidth: 1.5, activeShadow: "0 0 0 4px rgba(107, 30, 42, 0.12)" },
    InputNumber: { lineWidth: 1.5, activeShadow: "0 0 0 4px rgba(107, 30, 42, 0.12)" },
    Select: { lineWidth: 1.5, optionSelectedBg: PUBLIC_COLORS.tint, optionSelectedColor: PUBLIC_COLORS.maroon },
    DatePicker: { lineWidth: 1.5, activeShadow: "0 0 0 4px rgba(107, 30, 42, 0.12)" },
    Checkbox: { borderRadiusSM: 6 },
    Form: { labelFontSize: 14, verticalLabelPadding: "0 0 6px", itemMarginBottom: 18 },
    Drawer: { colorBgElevated: "#FFFFFF" },
  },
});

const initialValues: States = {
  theme: buildThemeConfig(),
  siderCollapse: false,
  siderVisible: false,
  drawerVisible: false,
  siderDrawer: false,
};

export const useThemeStore = create<States & Actions>((set) => ({
  ...initialValues,
  setTheme: (theme: ThemeConfig) => set(() => ({ theme })),
  setSiderVisible: (siderVisible: boolean) => set(() => ({ siderVisible })),
  setDrawerVisible: (drawerVisible: boolean) => set(() => ({ drawerVisible })),
  setSiderCollapse: (siderCollapse: boolean) => set(() => ({ siderCollapse })),
  setSiderDrawer: (siderDrawer: boolean) => set(() => ({ siderDrawer })),
}));
