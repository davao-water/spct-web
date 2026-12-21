import { useEffect, useMemo, useRef, useState } from "react";
import { Form, message } from "antd";
import { useToken } from "../../App";
import type { IContentWriteRequest } from "../../models/data/spct/spct.content.request";
import { SpctContentServices } from "../../services/data/spct/spct.content.services";
import { useContentItem } from "../data/spct/spct.content.hook";
import { useStaffMutation } from "../data/spct/spct.hook";
import { useStaffProducts } from "../data/spct/spct.merch.hook";
import { useWriteKey } from "../common/write.key.hook";
import type { IEditorTarget, IPublishTarget } from "./content.page.hook";
import {
  applyFormat, BODY_MAX, formFieldErrors, formFromPayload, payloadFromForm, sectionInfo, SHARING_MAX, visibleLength,
  type IContentForm, type IFormat,
} from "./content.form.hook";
import { formatCentavos } from "../../utils/format.utils";
import { spctFieldErrors } from "../../utils/spct.error.utils";
import { parseMarkdown } from "../../utils/markdown.utils";
import { deskErrorMessage, isStaleError, staleMessage } from "../../utils/spct.raffle.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

interface IProps {
  target: IEditorTarget | undefined;
  onClose: () => void;
  /** After "Save and publish": the saved draft, ready for the publish dialog. */
  onPublish: (t: IPublishTarget) => void;
}

/**
 * The entry editor. Saving always makes a draft (a new revision), never changes the website by
 * itself; "Save and publish" then opens the publish dialog for that draft.
 */
export const useContentEditorHook = ({ target, onClose, onPublish }: IProps) => {
  const { token } = useToken();
  const [form] = Form.useForm<IContentForm>();
  const section = target?.section ?? "homepage";
  const info = sectionInfo(section);
  const item = useContentItem(target?.id);
  const products = useStaffProducts(!!target && section === "merchandise");
  const [formError, setFormError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);
  const sendCreate = useWriteKey();
  const sendRevise = useWriteKey();

  const create = useStaffMutation((body: IContentWriteRequest) => sendCreate(body, (key) => SpctContentServices.create(body, key)));
  const revise = useStaffMutation((v: { id: string; version: number; body: IContentWriteRequest }) =>
    sendRevise(v.body, (key) => SpctContentServices.revise(v.id, v.body, v.version, key)),
  );

  const detail = item.data?.data;
  const revisions = useMemo(() => detail?.revisions ?? [], [detail]);
  const base = target?.restoreRevision ? revisions.find((r) => r.revision === target.restoreRevision) : revisions[0];
  const isNew = !target?.id;
  const ready = isNew || !!detail;
  const initial = useMemo(() => formFromPayload(section, base?.payload), [section, base]);

  // One form serves every entry: start from this entry's (or restored revision's) fields each time.
  const formKey = `${target?.id ?? "new"}:${target?.restoreRevision ?? ""}:${ready}`;
  useEffect(() => {
    if (!target || !ready) return;
    form.resetFields();
    form.setFieldsValue(initial);
    setFieldErrors({});
    setFormError(undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when another entry or revision opens
  }, [formKey]);

  const body = Form.useWatch("body", form) ?? "";
  const bodyLength = visibleLength(body);
  const bodyMax = section === "sharing" ? SHARING_MAX : BODY_MAX;

  const close = () => {
    setFormError(undefined);
    setFieldErrors({});
    onClose();
  };

  const failed = (error: unknown) => {
    if (isStaleError(error)) {
      // Someone else changed the entry: close, and let them reopen it as it is now.
      close();
      void message.warning(staleMessage("entry"));
      return;
    }
    const fields = formFieldErrors(spctFieldErrors(error));
    setFieldErrors(fields);
    setFormError(deskErrorMessage(error, "Couldn't save the draft. Try again.", "entry"));
  };

  const save = (values: IContentForm, andPublish: boolean) => {
    if (!target) return;
    setFormError(undefined);
    setFieldErrors({});
    const payload = payloadFromForm(section, values);
    const title = payload.title;
    if (isNew) {
      const request = { section, payload, position: target.position };
      create.mutate(request, {
        onSuccess: (r) => {
          void message.success(`Draft saved: ${title}.`);
          close();
          if (andPublish && r.id && r.version) onPublish({ id: r.id, version: r.version, revision: r.data.revision, section, title });
        },
        onError: failed,
      });
      return;
    }
    if (!detail || item.data?.version === undefined) return;
    const request = { section, payload, position: detail.position };
    revise.mutate(
      { id: target.id!, version: item.data.version, body: request },
      {
        onSuccess: (r) => {
          const unchanged = r.status === "moved";
          // Nothing new was saved: publishing makes sense only if the newest revision is still a draft.
          const draft = !unchanged || revisions[0]?.state === "draft";
          void message.success(unchanged ? "Nothing changed." : `Draft saved: ${title} (version ${r.data.revision}).`);
          close();
          if (andPublish && draft && r.version) onPublish({ id: target.id!, version: r.version, revision: r.data.revision, section, title });
          else if (andPublish) void message.info("This version isn't a draft, so there is nothing new to publish.");
        },
        onError: failed,
      },
    );
  };

  return {
    themeVars: themeTokenVars(token),
    form,
    open: !!target,
    section,
    info,
    isNew,
    isRestore: !!target?.restoreRevision,
    restoreRevision: target?.restoreRevision,
    isLoading: !!target?.id && item.isPending,
    loadError: item.error ? deskErrorMessage(item.error, "This entry didn't load.", "entry") : undefined,
    initial,
    archived: !!detail?.archivedAt,
    productOptions: (products.data?.products ?? [])
      .filter((p) => p.listed !== false)
      .map((p) => ({ value: p.id, label: `${p.name} · ${formatCentavos(p.price)}` })),
    productsLoading: products.isPending && section === "merchandise",
    body,
    bodyLength,
    bodyMax,
    bodyTooLong: bodyLength > bodyMax,
    previewBlocks: section === "sharing" ? [] : parseMarkdown(body),
    bodyRef,
    format: (f: IFormat) => {
      const el = bodyRef.current;
      const text = form.getFieldValue("body") ?? "";
      const start = el?.selectionStart ?? text.length;
      const end = el?.selectionEnd ?? text.length;
      const next = applyFormat(text, start, end, f);
      form.setFieldValue("body", next.text);
      // After React writes the new value, put the caret where the next keystroke belongs.
      requestAnimationFrame(() => {
        el?.focus();
        el?.setSelectionRange(next.caret, next.caret);
      });
    },
    formError,
    fieldErrors,
    /** A server error stays beside its field only until that field is edited. */
    clearFieldErrors: (names: string[]) => {
      if (!names.some((n) => fieldErrors[n])) return;
      setFieldErrors((all) => Object.fromEntries(Object.entries(all).filter(([k]) => !names.includes(k))));
    },
    isSaving: create.isPending || revise.isPending,
    close,
    saveDraft: () => void form.validateFields().then((v) => save(v, false), () => undefined),
    saveAndPublish: () => void form.validateFields().then((v) => save(v, true), () => undefined),
  };
};
