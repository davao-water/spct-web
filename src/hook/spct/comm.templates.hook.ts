import { useRef, useState } from "react";
import { Form, message, type InputRef } from "antd";
import type { TextAreaRef } from "antd/es/input/TextArea";
import { useNavigate } from "react-router";
import { useToken } from "../../App";
import type { ITemplateUpdateRequest } from "../../models/data/spct/spct.comm.request";
import type { ITemplate } from "../../models/data/spct/spct.comm.response";
import { commComposePath } from "../../routes/common/main.route";
import { SpctCommServices } from "../../services/data/spct/spct.comm.services";
import { useCommMutation, useTemplates } from "../data/spct/spct.comm.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useStaffAccess } from "./staff.access.hook";
import { AUDIENCE_LABEL, KIND_AUDIENCE, KIND_LABEL, KIND_NOTE, TOKENS } from "../../components/spct/communications/comm.utils";
import { spctErrorMessage, spctFieldErrors } from "../../utils/spct.error.utils";
import { deskErrorMessage, isStaleError, staleMessage } from "../../utils/spct.raffle.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

export type ITemplateForm = ITemplateUpdateRequest;

/**
 * Templates: the seven starting points for a message. Editing one changes what future drafts start
 * from; drafts already made keep their own wording. Saves send the template's version.
 */
export const useCommTemplatesHook = () => {
  const { token } = useToken();
  const navigate = useNavigate();
  const { can } = useStaffAccess();
  const list = useTemplates(can("communication"));
  const [form] = Form.useForm<ITemplateForm>();
  const [editingId, setEditingId] = useState<string>();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const subjectRef = useRef<InputRef>(null);
  const bodyRef = useRef<TextAreaRef>(null);
  const lastField = useRef<"subject" | "body">("body");
  const send = useWriteKey();
  const update = useCommMutation((v: { id: string; version: number; body: ITemplateUpdateRequest }) =>
    send(v, (key) => SpctCommServices.updateTemplate(v.id, v.body, v.version, key)),
  );

  const items = list.data?.items ?? [];
  const editing = items.find((t) => t.id === editingId);

  const close = () => {
    setEditingId(undefined);
    setError(undefined);
    setNotice(undefined);
  };

  const fieldEl = (field: "subject" | "body") => (field === "subject" ? subjectRef.current?.input : bodyRef.current?.resizableTextArea?.textArea);

  return {
    themeVars: themeTokenVars(token),
    isFirstLoad: list.isPending,
    error: list.error ? spctErrorMessage(list.error, "The templates didn't load.") : undefined,
    refetch: () => void list.refetch(),
    tiles: items.map((t) => ({
      ...t,
      label: KIND_LABEL[t.kind] ?? t.kind,
      audience: AUDIENCE_LABEL[KIND_AUDIENCE[t.kind]] ?? "",
      note: KIND_NOTE[t.kind] ?? "",
    })),
    use: (t: ITemplate) => navigate(`${commComposePath}?template=${t.kind}`),
    form,
    subjectRef,
    bodyRef,
    tokens: TOKENS,
    editing,
    editingLabel: editing ? KIND_LABEL[editing.kind] : "",
    open: (t: ITemplate) => {
      setEditingId(t.id);
      setError(undefined);
      setNotice(undefined);
    },
    close,
    saveError: error,
    notice,
    isSaving: update.isPending,
    onFocusField: (field: "subject" | "body") => {
      lastField.current = field;
    },
    insertToken: (t: string) => {
      const field = lastField.current;
      const el = fieldEl(field);
      const value: string = form.getFieldValue(field) ?? "";
      const start = el?.selectionStart ?? value.length;
      const end = el?.selectionEnd ?? start;
      form.setFieldValue(field, `${value.slice(0, start)}{${t}}${value.slice(end)}`);
      void form.validateFields([field]).catch(() => undefined);
      const caret = start + t.length + 2;
      requestAnimationFrame(() => {
        const target = fieldEl(field);
        target?.focus();
        target?.setSelectionRange(caret, caret);
      });
    },
    save: (v: ITemplateForm) => {
      if (!editing) return;
      setError(undefined);
      update.mutate(
        { id: editing.id, version: editing.version, body: { subject: v.subject.trim(), body: v.body.trim() } },
        {
          onSuccess: () => {
            void message.success(`${KIND_LABEL[editing.kind]} saved. New drafts start from it.`);
            close();
          },
          onError: (e) => {
            // The list is read again after every write, so the dialog then holds the newer version.
            if (isStaleError(e)) {
              setNotice(staleMessage("template"));
              return;
            }
            const fields = Object.entries(spctFieldErrors(e)).filter(([k]) => k === "subject" || k === "body");
            if (fields.length) {
              form.setFields(fields.map(([k, msg]) => ({ name: k as "subject" | "body", errors: [msg] })));
              return;
            }
            setError(deskErrorMessage(e, "Couldn't save the template. Try again.", "template"));
          },
        },
      );
    },
  };
};
