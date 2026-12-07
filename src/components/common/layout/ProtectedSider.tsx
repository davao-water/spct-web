import { useNavigate } from "react-router";
import { useToken } from "../../../App";
import { useCurrentEventHook } from "../../../hook/event/current.event.hook";
import { eventsPath } from "../../../routes/common/main.route";
import { themeTokenVars } from "../../../utils/theme.vars.utils";
import EventSelector from "./EventSelector";
import ProtectedMenu from "./ProtectedMenu";
import {
  drawerEventButton,
  drawerHead,
  siderContainer,
  siderContainerCollapsed,
} from "../../../styles/layout/protected.layout.css";

type IProps = {
  /** The icons-only tablet rail. */
  collapsed?: boolean;
  /**
   * Set inside the phone drawer: picking a page closes it, and the event
   * selector the top bar has no room for moves in here.
   */
  onNavigate?: () => void;
};

/** The navigation rail, in the layout's Sider or the phone drawer. */
const ProtectedSider = ({ collapsed = false, onNavigate }: IProps) => {
  const { token } = useToken();
  const navigate = useNavigate();
  const current = useCurrentEventHook();
  const inDrawer = !!onNavigate;

  return (
    // The drawer is portalled outside the Layout, so the rail carries its own
    // copy of the theme vars.
    <div style={themeTokenVars(token)}>
      {inDrawer && (
        <div className={drawerHead}>
          <EventSelector
            className={drawerEventButton}
            events={current.events}
            event={current.event}
            onSelect={current.selectEvent}
            onManage={() => {
              navigate(eventsPath);
              onNavigate();
            }}
          />
        </div>
      )}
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
