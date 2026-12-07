import type { IRegistrationTypeResponse } from "../models/data/public/site.response";
import { formatPeso } from "./format.utils";

export interface IPriceLine {
  label: string;
  amount: number;
}

/**
 * What a registration costs: the alumnus's fee plus each guest at the type's
 * guest rate ("Alumni + Guest ₱1,500" + "2 guests × ₱800 ₱1,600" = ₱3,100).
 */
export const priceRegistration = (type: IRegistrationTypeResponse | undefined, guestCount: number) => {
  if (!type) return { lines: [] as IPriceLine[], total: 0 };
  const guests = Math.min(guestCount, type.maxGuests);
  const lines: IPriceLine[] = [{ label: type.name, amount: type.fee }];
  if (guests > 0) {
    lines.push({
      label: `${guests} ${guests === 1 ? "guest" : "guests"} × ${formatPeso(type.guestFee)}`,
      amount: guests * type.guestFee,
    });
  }
  return { lines, total: lines.reduce((sum, line) => sum + line.amount, 0) };
};

/** "No guests", "1 guest", "2 guests". */
export const guestCountLabel = (count: number) =>
  count === 0 ? "No guests" : `${count} ${count === 1 ? "guest" : "guests"}`;
