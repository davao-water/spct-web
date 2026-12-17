import { Alert, Button, Drawer, Layout, Result, Spin } from "antd";
import { Navigate, Outlet, useLocation } from "react-router";
import ProtectedHeader from "../components/common/layout/ProtectedHeader";
import ProtectedSider from "../components/common/layout/ProtectedSider";
import WovenLine from "../components/common/brand/WovenLine";
import { useProtectedLayoutHook } from "../hook/layout/protected.hook";
import { NavTreeContext } from "../hook/layout/nav.hook";
import { navTree } from "../routes/nav.tree";
import { staffSignInPath } from "../routes/common/main.route";
import { spctErrorMessage } from "../utils/spct.error.utils";
import {
  body,
  centered,
  content,
  protectedLayout,
  siderWrapper,
} from "../styles/layout/protected.layout.css";

const { Sider, Content } = Layout;

/**
 * The admin shell: a full-width top bar, the section rail on the left (icons
 * only on tablets, a drawer on phones) and the page beside it. Nobody gets
 * past it without a staff session.
 */
const ProtectedLayout = () => {
  const l = useProtectedLayoutHook(navTree);
  const location = useLocation();

  if (l.signedOut) {
    return (
      <Navigate
        to={staffSignInPath}
        replace
        state={{ from: location.pathname + location.search, reason: l.signedOutReason }}
      />
    );
  }
  if (l.isLoading || l.loadError) {
    return (
      <div className={centered} style={l.themeVars}>
        {l.loadError ? (
          <Alert
            type="error"
            showIcon
            message={spctErrorMessage(l.loadError, "Couldn't reach the server.")}
            action={<Button size="small" onClick={l.retry}>Try again</Button>}
          />
        ) : (
          <Spin size="large" tip="Checking your sign-in…">
            <span />
          </Spin>
        )}
      </div>
    );
  }
  if (l.redirectTo) return <Navigate to={l.redirectTo} replace />;

  return (
    <NavTreeContext.Provider value={l.allowedTree}>
      <Layout className={protectedLayout} style={l.themeVars}>
        <ProtectedHeader compact={l.drawerVisible} onOpenMenu={l.openDrawer} />
        <Layout className={body}>
          {l.siderVisible && (
            <Sider
              className={siderWrapper}
              width={216}
              collapsedWidth={64}
              collapsed={l.siderCollapse}
              trigger={null}
            >
              <ProtectedSider collapsed={l.siderCollapse} />
            </Sider>
          )}
          <Content ref={l.contentRef} className={content}>
            {l.noSections ? (
              <Result
                status="403"
                title="Nothing to open yet"
                subTitle="Your role in this event has no staff screens in this version. Ask an administrator if that's wrong."
              />
            ) : (
              <Outlet />
            )}
          </Content>
        </Layout>
        <Drawer
          placement="left"
          width={280}
          title="SPCT Alumni"
          onClose={l.closeDrawer}
          open={l.siderDrawer}
          styles={{ body: { padding: 0 }, header: { borderBottom: 0 } }}
        >
          <WovenLine height={6} />
          <ProtectedSider onNavigate={l.closeDrawer} />
        </Drawer>
      </Layout>
    </NavTreeContext.Provider>
  );
};

export default ProtectedLayout;
