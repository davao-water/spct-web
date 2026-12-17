import { useState } from "react";
import { Form } from "antd";
import { useToken } from "../../App";
import type { IPersonName } from "../../models/data/spct/spct.common.model";
import type { IWalkInRequest } from "../../models/data/spct/spct.staff.request";
import type { IWalkInResponse } from "../../models/data/spct/spct.staff.response";
import { SpctStaffServices } from "../../services/data/spct/spct.staff.services";
import { useEventHome, useStaffMutation } from "../data/spct/spct.hook";
import { useWriteKey } from "../common/write.key.hook";
import { validated } from "../../utils/form.utils";
import { spctErrorMessage, spctFieldData } from "../../utils/spct.error.utils";
import { batchOptions } from "../../utils/spct.format.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

type IWalkInValues = {
  name: IPersonName;
  batch?: number;
  email?: string;
  phone?: string;
  consent: boolean;
  checkIn: boolean;
};

const clean = (n: IPersonName): IPersonName => {
  const out: IPersonName = { first: n.first.trim(), last: n.last.trim() };
  if (n.middle?.trim()) out.middle = n.middle.trim();
  if (n.suffix?.trim()) out.suffix = n.suffix.trim();
  return out;
};

type IProps = {
  stationId?: string;
  onClose: () => void;
  /** Called when the walk-in was admitted, so the station shows it like any other arrival. */
  onAdmitted: (r: { name: string; batch: number; arrivedAt: string }) => void;
};

/**
 * Someone who didn't register. Name, batch and consent are required; contact
 * details aren't. A likely duplicate is registered for review and NOT admitted.
 */
export const useWalkInHook = ({ stationId, onClose, onAdmitted }: IProps) => {
  const { token } = useToken();
  const [form] = Form.useForm<IWalkInValues>();
  const event = useEventHome();
  const send = useWriteKey();
  const [outcome, setOutcome] = useState<IWalkInResponse>();
  const [error, setError] = useState<string>();

  const walkIn = useStaffMutation((body: IWalkInRequest) => send(body, (key) => SpctStaffServices.walkIn(body, key)));

  const close = () => {
    form.resetFields();
    setOutcome(undefined);
    setError(undefined);
    onClose();
  };

  const submit = async () => {
    const values = await validated(form);
    if (!values) return;
    if (!stationId) {
      setError("Choose this desk's station first.");
      return;
    }
    const consentVersion = event.data?.consentVersion;
    if (!consentVersion) {
      setError("The event details haven't loaded yet. Try again in a moment.");
      return;
    }
    const name = clean(values.name);
    const body: IWalkInRequest = {
      name,
      batch: values.batch!,
      consentVersion,
      stationId,
      checkIn: values.checkIn,
      ...(values.email?.trim() ? { email: values.email.trim() } : {}),
      ...(values.phone?.trim() ? { phone: values.phone.trim() } : {}),
    };
    setError(undefined);
    try {
      const res = await walkIn.mutateAsync(body);
      const r = res.data;
      if (r.admitted && r.arrivedAt) {
        onAdmitted({ name: [name.first, name.middle, name.last, name.suffix].filter(Boolean).join(" "), batch: body.batch, arrivedAt: r.arrivedAt });
        close();
        return;
      }
      setOutcome(r);
    } catch (e) {
      form.setFields(spctFieldData(e) as Parameters<typeof form.setFields>[0]);
      setError(spctErrorMessage(e, "Couldn't register the walk-in. Try again."));
    }
  };

  return {
    themeVars: themeTokenVars(token),
    form,
    batchOptions,
    initialValues: { checkIn: true, consent: false } as Partial<IWalkInValues>,
    gateOpen: event.data?.open.gate,
    walkInOpen: event.data?.open.walkIn,
    submit,
    isSaving: walkIn.isPending,
    error,
    outcome,
    close,
  };
};
