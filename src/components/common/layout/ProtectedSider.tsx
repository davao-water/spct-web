import { useToken } from "../../../App";
import { themeTokenVars } from "../../../utils/theme.vars.utils";
import ProtectedMenu from "./ProtectedMenu";
import {
  siderContainer,
  siderContainerCollapsed,
} from "../../../styles/layout/protected.layout.css";

type IProps = {
  /** The icons-only tablet rail. */
  collapsed?: boolean;
  /** Set inside the phone drawer: picking a page closes it. */
  onNavigate?: () => void;
};

/** The navigation rail, in the layout's Sider or the phone drawer. */
const ProtectedSider = ({ collapsed = false, onNavigate }: IProps) => {
  const { token } = useToken();

  return (
    // The drawer is portalled outside the Layout, so the rail carries its own
    // copy of the theme vars.
    <div style={themeTokenVars(token)}>
      <nav
        className={collapsed ? `${siderContainer} ${siderContainerCollapsed}` : siderContainer}
        aria-label="Admin sections"
      >
        <ProtectedMenu collapsed={collapsed} onNavigate={onNavigate} />
      </nav>
    </div>
  );
};

export default ProtectedSider;
