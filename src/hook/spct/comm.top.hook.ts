import { useNavigate } from "react-router";
import { commComposePath, commMessagesPath } from "../../routes/common/main.route";
import { useCampaigns } from "../data/spct/spct.comm.hook";
import { useStaffAccess } from "./staff.access.hook";
import { spctErrorMessage } from "../../utils/spct.error.utils";

/** The head of every communications tab: four counts that open Messages filtered to them. */
export const useCommTopHook = () => {
  const navigate = useNavigate();
  const { can } = useStaffAccess();
  const list = useCampaigns({ page: 1, pageSize: 10 }, can("communication"));
  const c = list.data?.counts;
  const go = (status: string) => () => navigate(`${commMessagesPath}?status=${status}`);
  const value = (n: number | undefined) => (n === undefined ? "—" : String(n));

  return {
    error: list.error ? spctErrorMessage(list.error, "The message counts didn't load.") : undefined,
    retry: () => void list.refetch(),
    compose: () => navigate(commComposePath),
    metrics: [
      { key: "draft", title: "Drafts", value: value(c?.draft), foot: "Waiting for review", go: go("draft") },
      { key: "scheduled", title: "Scheduled", value: value(c?.scheduled), foot: "Approved, sending later", go: go("scheduled") },
      { key: "sending", title: "Sending", value: value(c?.sending), foot: "Copies still going out", go: go("sending") },
      { key: "sent", title: "Sent", value: value(c?.sent), foot: "Every copy handled", go: go("sent") },
    ],
  };
};
