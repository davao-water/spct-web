import { useEffect, useRef } from "react";
import { ConfigProvider } from "antd";
import { Outlet, useLocation } from "react-router";
import PublicFooter from "../components/public/layout/PublicFooter";
import PublicHeader from "../components/public/layout/PublicHeader";
import { buildPublicThemeConfig } from "../store/common/theme.store";
import { useToastStore } from "../store/common/toast.store";
import * as styles from "../styles/public/public.css";

const publicTheme = buildPublicThemeConfig();

/**
 * The registrant-facing site: its own Maroon Fiesta theme (light only, never
 * the staff app's dark mode), the maroon header and footer, and the toast.
 */
const PublicLayout = () => {
  const { pathname } = useLocation();
  const toast = useToastStore();

  // This div is the scroller (the body is fixed for the staff app's layout),
  // so a new page has to be sent back to the top by hand.
  const scrollerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scrollerRef.current?.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <ConfigProvider theme={publicTheme}>
      <div ref={scrollerRef} className={styles.page} id="public-scroller">
        <PublicHeader />
        <main className={styles.main}>
          <Outlet />
        </main>
        <PublicFooter />
        {toast.text && (
          <div key={toast.key} className={styles.toast} role="status" aria-live="polite">
            {toast.text}
          </div>
        )}
      </div>
    </ConfigProvider>
  );
};

export default PublicLayout;
