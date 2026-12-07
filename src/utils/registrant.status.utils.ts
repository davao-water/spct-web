import type { IStatusTone } from "../components/common/status/StatusPill";
import { RegistrantStatusEnum } from "../enums/registrant.status.enum";

/** How each registration status reads and looks wherever it is shown. */
export const REGISTRANT_STATUS: Record<
  RegistrantStatusEnum,
  { label: string; tone: IStatusTone }
> = {
  [RegistrantStatusEnum.PendingVerification]: { label: "Pending Verification", tone: "warning" },
  [RegistrantStatusEnum.Verified]: { label: "Verified", tone: "success" },
  [RegistrantStatusEnum.CheckedIn]: { label: "Checked-In", tone: "solidSuccess" },
  [RegistrantStatusEnum.Rejected]: { label: "Rejected", tone: "error" },
};
