import { Alert, Button } from "antd";
import { LuUserPlus } from "react-icons/lu";
import PageHeader from "../../common/page/PageHeader";
import InviteDialog from "./InviteDialog";
import { useUsersTopHook } from "../../../hook/spct/users.top.hook";
import * as stat from "../../../styles/dashboard/dashboard.css";
import * as merch from "../../../styles/spct/merch.css";

/** The head of every User management tab: title and tabs, the four counts, and Invite user. */
const UsersTop = () => {
  const h = useUsersTopHook();

  return (
    <>
      <PageHeader
        subtitle="Committee accounts and their roles in this event. Sign-in is handled by Supabase Auth with a second step."
        actions={
          <Button type="primary" icon={<LuUserPlus aria-hidden />} onClick={h.invite}>
            Invite user
          </Button>
        }
      />

      {h.error && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }} message={h.error} action={<Button size="small" onClick={h.retry}>Try again</Button>} />
      )}

      <div className={merch.metrics}>
        {h.metrics.map((m) => (
          <button key={m.key} type="button" className={merch.metricLink} onClick={m.go}>
            <span className={stat.statTitle}>{m.title}</span>
            <span className={stat.statValue}>{m.value}</span>
            <span className={stat.statFoot}>{m.foot}</span>
          </button>
        ))}
      </div>

      <InviteDialog open={h.inviting} onClose={h.closeInvite} themeVars={h.themeVars} />
    </>
  );
};

export default UsersTop;
