import { useDeferredValue, useEffect, useRef, useState } from "react";
import { Form, message, type InputRef } from "antd";
import type { TextAreaRef } from "antd/es/input/TextArea";
import type { Dayjs } from "dayjs";
import { useNavigate, useSearchParams } from "react-router";
import type { CommAudienceKind, CommKind, ICampaignRequest } from "../../models/data/spct/spct.comm.request";
import type { ICampaignDetail } from "../../models/data/spct/spct.comm.response";
import { commMessagesPath } from "../../routes/common/main.route";
import { SpctCommServices } from "../../services/data/spct/spct.comm.services";
import { useCampaign, useCommMutation, useCommPeople, useTemplates } from "../data/spct/spct.comm.hook";
import { useAttendee } from "../data/spct/spct.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useStaffAccess } from "./staff.access.hook";
import {
  AUDIENCE_LABEL, AUDIENCES, CAMPAIGN_PILL, KIND_AUDIENCE, KIND_LABEL, KIND_NOTE, KINDS, PASS_KINDS, TOKENS, isoToManila, manilaNow, manilaToIso,
} from "../../components/spct/communications/comm.utils";
import { spctErrorMessage, spctFieldErrors } from "../../utils/spct.error.utils";
import { batchOptions } from "../../utils/spct.format.utils";
import { deskErrorMessage, isStaleError, staleMessage } from "../../utils/spct.raffle.utils";

export interface ICommForm {
  template?: CommKind;
  audienceKind: CommAudienceKind;
  batch?: number;
  attendeeId?: string;
  subject: string;
  body: string;
  attachPass: boolean;
  timing: "now" | "later";
  sendAt?: Dayjs;
}

const BLANK: ICommForm = { audienceKind: "all", subject: "", body: "", attachPass: false, timing: "now" };

/** The server's field names → the form's. */
const FIELD_OF: Record<string, keyof ICommForm> = {
  subject: "subject",
  body: "body",
  template: "template",
  attachPass: "attachPass",
  sendAt: "sendAt",
  "audience.kind": "audienceKind",
  "audience.batch": "batch",
  "audience.attendeeId": "attendeeId",
};

/** The form as the API's draft. A batch never narrows a message to one person. */
export const toCampaignRequest = (v: ICommForm): ICampaignRequest => ({
  subject: v.subject.trim(),
  body: v.body.trim(),
  audience: {
    kind: v.audienceKind,
    ...(v.audienceKind === "individual" ? { attendeeId: v.attendeeId } : v.batch ? { batch: v.batch } : {}),
  },
  attachPass: !!v.template && PASS_KINDS.includes(v.template) && v.attachPass,
  ...(v.timing === "later" && v.sendAt ? { sendAt: manilaToIso(v.sendAt) } : {}),
  ...(v.template ? { template: v.template } : {}),
});

/** A stored draft as the form. */
export const fromCampaign = (d: ICampaignDetail): ICommForm => ({
  template: d.kind,
  audienceKind: d.audience.kind,
  batch: d.audience.batch,
  attendeeId: d.audience.attendeeId,
  subject: d.subject,
  body: d.body,
  attachPass: d.attachPass,
  timing: d.sendAt ? "later" : "now",
  sendAt: d.sendAt ? isoToManila(d.sendAt) : undefined,
});

/**
 * Compose: a new email, or the draft named by `?id=`. Saving creates the draft (POST) and then
 * changes it (PATCH with its version); Review delivery saves first, so the review is always of
 * what's on screen. `?template=` starts from that template.
 */
export const useCommComposeHook = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { can } = useStaffAccess();
  const [form] = Form.useForm<ICommForm>();
  const id = params.get("id") ?? undefined;
  const startTemplate = params.get("template") as CommKind | null;
  const templates = useTemplates(can("communication"));
  const campaign = useCampaign(id);
  const [saved, setSaved] = useState<{ id: string; version: number; request: string }>();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [reviewing, setReviewing] = useState(false);
  const [peopleSearch, setPeopleSearch] = useState("");
  const peopleQ = useDeferredValue(peopleSearch.trim());
  const subjectRef = useRef<InputRef>(null);
  const bodyRef = useRef<TextAreaRef>(null);
  const lastField = useRef<"subject" | "body">("body");
  const loadedFor = useRef<string | undefined>(undefined);
  const sendCreate = useWriteKey();
  const sendUpdate = useWriteKey();

  const create = useCommMutation((body: ICampaignRequest) => sendCreate(body, (key) => SpctCommServices.createCampaign(body, key)));
  const update = useCommMutation((v: { id: string; version: number; body: ICampaignRequest }) =>
    sendUpdate(v, (key) => SpctCommServices.updateCampaign(v.id, v.body, v.version, key)),
  );

  const template = Form.useWatch("template", form);
  const audienceKind = Form.useWatch("audienceKind", form);
  const timing = Form.useWatch("timing", form);
  const attendeeId = Form.useWatch("attendeeId", form);
  const subject = Form.useWatch("subject", form);
  const body = Form.useWatch("body", form);
  const attachPass = Form.useWatch("attachPass", form);

  const people = useCommPeople(peopleQ, audienceKind === "individual");
  const options = (people.data?.items ?? []).map((p) => ({ value: p.id, label: `${p.name} · ${p.batch}${p.reference ? ` · ${p.reference}` : ""}` }));
  // A draft to one person who isn't in the current search: name them from their record.
  const known = !attendeeId || options.some((o) => o.value === attendeeId);
  const chosen = useAttendee(known ? undefined : attendeeId);
  const chosenData = chosen.data?.data;
  if (!known && attendeeId) {
    const name = chosenData ? ("displayName" in chosenData ? chosenData.displayName : chosenData.name) : "Loading…";
    options.unshift({ value: attendeeId, label: chosenData ? `${name} · ${chosenData.batch}` : name });
  }

  const detail = id && campaign.data?.id === id ? campaign.data : undefined;
  const locked = !!detail && detail.status !== "draft";
  const current =
    saved && saved.id === id
      ? saved
      : detail
        ? { id: detail.id, version: detail.version!, request: JSON.stringify(toCampaignRequest(fromCampaign(detail.data))) }
        : undefined;

  // Fill the form once per source: the stored draft when it first loads, or the chosen template.
  // Never again for the same source, so a refetch can't overwrite what the operator is typing.
  useEffect(() => {
    if (id) {
      if (detail && loadedFor.current !== id) {
        loadedFor.current = id;
        form.setFieldsValue({ ...BLANK, ...fromCampaign(detail.data) });
      }
      return;
    }
    const source = `new:${startTemplate ?? ""}`;
    if (loadedFor.current === source) return;
    if (startTemplate && KINDS.includes(startTemplate)) {
      const t = templates.data?.items.find((x) => x.kind === startTemplate);
      if (!t) return;
      form.setFieldsValue({ ...BLANK, template: t.kind, subject: t.subject, body: t.body, audienceKind: KIND_AUDIENCE[t.kind], attachPass: t.kind === "qr" });
    } else form.setFieldsValue(BLANK);
    loadedFor.current = source;
  }, [id, detail, startTemplate, templates.data, form]);

  const showFieldErrors = (e: unknown) => {
    const fields = spctFieldErrors(e);
    const named = Object.entries(fields).filter(([k]) => FIELD_OF[k]);
    form.setFields(named.map(([k, msg]) => ({ name: FIELD_OF[k], errors: [msg] })));
    return named.length > 0;
  };

  const failed = (e: unknown) => {
    if (isStaleError(e) && id) {
      setNotice(staleMessage("draft"));
      void campaign.refetch().then((r) => {
        if (r.data?.version !== undefined) setSaved((s) => (s && s.id === id ? { ...s, version: r.data.version!, request: "" } : s));
      });
      return;
    }
    if (showFieldErrors(e)) return;
    setError(deskErrorMessage(e, "Couldn't save the draft. Try again.", "draft"));
  };

  /** Saves what's on screen (only when it changed), then runs `then` with the draft's id and version. */
  const save = (then?: (draft: { id: string; version: number }) => void) => (v: ICommForm) => {
    setError(undefined);
    setNotice(undefined);
    const request = toCampaignRequest(v);
    const signature = JSON.stringify(request);
    if (current && current.request === signature) {
      then?.(current);
      return;
    }
    const done = (r: { id?: string; version?: number }) => {
      const draft = { id: r.id!, version: r.version! };
      setSaved({ ...draft, request: signature });
      if (draft.id !== id) {
        // The new draft is now this page's: later saves change it instead of making another.
        loadedFor.current = draft.id;
        setParams({ id: draft.id }, { replace: true });
      }
      if (then) then(draft);
      else void message.success("Draft saved.");
    };
    if (current) update.mutate({ id: current.id, version: current.version, body: request }, { onSuccess: done, onError: failed });
    else create.mutate(request, { onSuccess: done, onError: failed });
  };

  const fieldEl = (field: "subject" | "body") =>
    field === "subject" ? subjectRef.current?.input : bodyRef.current?.resizableTextArea?.textArea;

  return {
    form,
    initial: BLANK,
    subjectRef,
    bodyRef,
    isEditing: !!id,
    // A draft just created here is already on screen: don't hide the form while it's read back.
    isLoading: !!id && !detail && !campaign.error && saved?.id !== id,
    loadError: campaign.error ? spctErrorMessage(campaign.error, "This draft didn't load.") : undefined,
    retry: () => void campaign.refetch(),
    locked,
    lockedStatus: detail ? CAMPAIGN_PILL[detail.status as keyof typeof CAMPAIGN_PILL]?.label ?? detail.status : undefined,
    templatesError: templates.error ? spctErrorMessage(templates.error, "The templates didn't load.") : undefined,
    templateOptions: KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] })),
    kindNote: template ? KIND_NOTE[template] : "A custom message: the general rules apply (one copy per address, no pass).",
    audienceOptions: AUDIENCES.map((a) => ({ value: a, label: AUDIENCE_LABEL[a] })),
    isIndividual: audienceKind === "individual",
    batchOptions,
    peopleOptions: options,
    peopleLoading: people.isFetching,
    setPeopleSearch,
    canAttachPass: !!template && PASS_KINDS.includes(template),
    isLater: timing === "later",
    disabledDate: (d: Dayjs) => d.isBefore(manilaNow(), "day"),
    /** A past time would just send at approval; say so instead of surprising the operator. */
    futureRule: {
      validator: (_: unknown, v: Dayjs | undefined) =>
        !v || v.isAfter(manilaNow()) ? Promise.resolve() : Promise.reject(new Error("Choose a time in the future (Philippine time).")),
    },
    tokens: TOKENS,
    preview: { subject: subject ?? "", body: body ?? "", pass: !!attachPass && !!template && PASS_KINDS.includes(template) },
    error,
    notice,
    isSaving: create.isPending || update.isPending,
    onFocusField: (field: "subject" | "body") => {
      lastField.current = field;
    },
    /** A new template replaces the wording (as v29 does), and moves the audience to the template's usual one. */
    onTemplate: (kind: CommKind | undefined) => {
      if (!kind) {
        form.setFieldsValue({ attachPass: false });
        return;
      }
      const t = templates.data?.items.find((x) => x.kind === kind);
      form.setFieldsValue({
        ...(t ? { subject: t.subject, body: t.body } : {}),
        audienceKind: KIND_AUDIENCE[kind],
        attachPass: kind === "qr",
        attendeeId: undefined,
      });
      void form.validateFields(["subject", "body"]).catch(() => undefined);
    },
    onAudience: (kind: CommAudienceKind) => {
      if (kind === "individual") form.setFieldsValue({ batch: undefined });
      else form.setFieldsValue({ attendeeId: undefined });
    },
    /** Puts {token} where the cursor was in the subject or message (the message by default). */
    insertToken: (t: string) => {
      const field = lastField.current;
      const el = fieldEl(field);
      const value: string = form.getFieldValue(field) ?? "";
      const start = el?.selectionStart ?? value.length;
      const end = el?.selectionEnd ?? start;
      const next = `${value.slice(0, start)}{${t}}${value.slice(end)}`;
      form.setFieldValue(field, next);
      void form.validateFields([field]).catch(() => undefined);
      const caret = start + t.length + 2;
      requestAnimationFrame(() => {
        const target = fieldEl(field);
        target?.focus();
        target?.setSelectionRange(caret, caret);
      });
    },
    saveDraft: save(),
    reviewDraft: save((draft) => {
      setSaved((s) => (s && s.id === draft.id ? s : { ...draft, request: "" }));
      setReviewing(true);
    }),
    review: reviewing && current ? { campaignId: current.id, sendAt: toCampaignRequest(form.getFieldsValue(true)).sendAt } : undefined,
    closeReview: () => setReviewing(false),
    onApproved: () => {
      setReviewing(false);
      navigate(commMessagesPath);
    },
    newEmail: () => {
      loadedFor.current = "new:";
      form.resetFields();
      form.setFieldsValue(BLANK);
      setSaved(undefined);
      setError(undefined);
      setNotice(undefined);
      setParams({}, { replace: true });
    },
    toMessages: () => navigate(commMessagesPath),
  };
};
