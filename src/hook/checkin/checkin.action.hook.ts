import { useState } from "react";
import { message } from "antd";
import { useCheckIn, useCheckInAttendee, useUndoCheckIn } from "../data/checkin/checkin.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import { showCmsError, useCmsThemeVars } from "../cms/cms.common.hook";

interface ITarget {
  registrantId: string;
  /** Found by reference number or pass code rather than by name. */
  byCode: boolean;
}

/**
 * Checking one person in from a staff screen: the modal's attendee, which of
 * their guests come in with them, the override reason an unverified payment
 * needs, and undoing a check-in. The Live monitor and Attendance share it.
 */
export const useCheckInActionHook = () => {
  const { eventId, event } = useCurrentEventHook();
  const themeVars = useCmsThemeVars();
  const [target, setTarget] = useState<ITarget | null>(null);
  // null until staff change the ticks: every guest not yet in comes along.
  const [picked, setPicked] = useState<string[] | null>(null);
  const [reason, setReason] = useState("");
  const attendee = useCheckInAttendee(target && eventId ? { eventId, registrantId: target.registrantId } : null);
  const checkIn = useCheckIn();
  const undoCheckIn = useUndoCheckIn();

  const person = target ? attendee.data : undefined;
  const waitingGuests = person?.guests.filter((g) => !g.checkedInAt) ?? [];
  const guestIds = picked ?? waitingGuests.map((g) => g.id);
  const isIn = person?.checkedInAt != null;
  const needsReason = person != null && !isIn && !person.paymentVerified;
  const isCancelled = person?.registration === "cancelled";

  const open = (registrantId: string, byCode = false) => {
    setTarget({ registrantId, byCode });
    setPicked(null);
    setReason("");
  };

  const close = () => setTarget(null);

  const toggleGuest = (id: string, on: boolean) =>
    setPicked(on ? [...new Set([...guestIds, id])] : guestIds.filter((g) => g !== id));

  const submit = () => {
    if (!eventId || !target || !person) return;
    checkIn.mutate(
      { eventId, registrantId: target.registrantId, guestIds, byCode: target.byCode, reason: reason.trim() || undefined },
      {
        onSuccess: () => {
          const guests = guestIds.length ? ` and ${guestIds.length} ${guestIds.length === 1 ? "guest" : "guests"}` : "";
          message.success(isIn ? `Checked in ${guestIds.length} more.` : `${person.fullName}${guests} checked in.`);
          close();
        },
        onError: showCmsError,
      },
    );
  };

  /** Without a guest, the whole party goes back to not checked in. */
  const undo = (registrantId: string, guestId?: string) =>
    undoCheckIn.mutate(
      { registrantId, guestId },
      { onSuccess: () => message.success("Check-in undone."), onError: showCmsError },
    );

  return {
    gatesOpen: event?.gatesOpen ?? false,
    isOpen: target != null,
    open,
    close,
    themeVars,
    person,
    isLoading: attendee.isLoading,
    error: attendee.error,
    guestIds,
    toggleGuest,
    reason,
    setReason,
    isIn,
    needsReason,
    isCancelled,
    canSubmit:
      person != null &&
      !isCancelled &&
      (!isIn || guestIds.length > 0) &&
      (!needsReason || reason.trim().length > 0),
    submitLabel: isIn ? "Check in guests" : "Check in",
    submit,
    isSaving: checkIn.isPending,
    undo,
    isUndoing: undoCheckIn.isPending,
  };
};

export type ICheckInAction = ReturnType<typeof useCheckInActionHook>;
