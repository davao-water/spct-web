import { Drawer, Layout } from "antd";
import { Navigate, Outlet } from "react-router";
import ProtectedHeader from "../components/common/layout/ProtectedHeader";
import ProtectedSider from "../components/common/layout/ProtectedSider";
import WovenLine from "../components/common/brand/WovenLine";
import { useProtectedLayoutHook } from "../hook/layout/protected.hook";
import { NavTreeContext } from "../hook/layout/nav.hook";
import { navTree } from "../routes/nav.tree";
import { staffSignInPath } from "../routes/common/main.route";
import {
  body,
  content,
  protectedLayout,
  siderWrapper,
} from "../styles/layout/protected.layout.css";

const { Sider, Content } = Layout;

/**
 * The admin shell: a full-width top bar, the section rail on the left (icons
 * only on tablets, a drawer on phones) and the page beside it.
 */
const ProtectedLayout = () => {
  const l = useProtectedLayoutHook();
  if (l.needsSignIn) return <Navigate to={staffSignInPath} replace />;

  return (
    <NavTreeContext.Provider value={navTree}>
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
            <Outlet />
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
