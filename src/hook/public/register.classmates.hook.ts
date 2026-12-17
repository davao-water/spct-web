import { useEffect, useMemo, useState } from "react";
import { Form } from "antd";
import type { IPersonName } from "../../models/data/spct/spct.common.model";
import { useRegistrationDraftStore, type IDraftClassmate } from "../../store/data/public/registration.draft.store";
import { validated } from "../../utils/form.utils";
import { cleanName, parseNameLines } from "../../utils/registration.utils";
import { useRegisterStepHook } from "./register.hook";

const CONTACT_ONLY = "You’re the contact only. Add at least one attendee.";
const NONE_PASTED = "Enter at least one classmate.";

type IEditor = { mode: "add" } | { mode: "edit"; key: string };

const newKey = () => crypto.randomUUID();

/** "classmates.2.last" → 2 */
const rowOf = (path: string) => Number(path.split(".")[1]);

/**
 * Step 2: the classmates coming. One at a time, or pasted one per line with a preview of how
 * each line reads (and what is wrong with it) before anything is added. Capped at the event's
 * classmate limit; a contact who isn't coming must list someone.
 */
export const useRegisterClassmatesHook = () => {
  const wizard = useRegisterStepHook(2);
  const { draft, update, serverErrors, clearStepErrors } = wizard;
  const classmates = draft.classmates;
  const limit = wizard.event?.classmateLimit ?? 10;
  const room = Math.max(0, limit - classmates.length);

  const [form] = Form.useForm<IPersonName>();
  const [editor, setEditor] = useState<IEditor | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pasteError, setPasteError] = useState("");
  const [listError, setListError] = useState("");

  const preview = useMemo(() => parseNameLines(pasteText, classmates, room), [pasteText, classmates, room]);
  const goodRows = preview.filter((row) => row.name);

  // The server's word on a row, by its place in the list it was sent.
  const rowErrors = useMemo(() => {
    const out: Record<number, string> = {};
    for (const [path, message] of Object.entries(serverErrors)) {
      if (/^classmates\.\d+\./.test(path)) out[rowOf(path)] ??= message;
    }
    return out;
  }, [serverErrors]);
  const serverListError = serverErrors.classmates ?? serverErrors.attending;

  const setClassmates = (next: IDraftClassmate[]) => {
    update({ classmates: next });
    // The server's complaints point at rows by position; once the list changes they no longer line up.
    clearStepErrors();
    setListError("");
  };

  // Fill the editor once its Form has mounted (child effects run first), never while it is gone:
  // an add starts blank, an edit starts from the row.
  useEffect(() => {
    if (!editor) return;
    form.resetFields();
    if (editor.mode === "edit") {
      const row = useRegistrationDraftStore.getState().draft.classmates.find((c) => c.key === editor.key);
      if (row) form.setFieldsValue(row);
    }
  }, [editor, form]);

  const openAdd = () => {
    setPasteOpen(false);
    setEditor({ mode: "add" });
  };

  const openEdit = (key: string) => {
    if (!classmates.some((c) => c.key === key)) return;
    setPasteOpen(false);
    setEditor({ mode: "edit", key });
  };

  const closeEditor = () => setEditor(null);

  /** Saves the open editor; false when its fields need fixing. */
  const saveEditor = async () => {
    if (!editor) return true;
    const values = await validated(form);
    if (!values) return false;
    const name = cleanName(values);
    setClassmates(
      editor.mode === "add"
        ? [...classmates, { ...name, key: newKey() }]
        : classmates.map((c) => (c.key === editor.key ? { ...name, key: c.key } : c)),
    );
    closeEditor();
    return true;
  };

  const remove = (key: string) => {
    setClassmates(classmates.filter((c) => c.key !== key));
    if (editor?.mode === "edit" && editor.key === key) closeEditor();
  };

  const openPaste = () => {
    closeEditor();
    setPasteError("");
    setPasteOpen(true);
  };

  /** Adds the lines that read well; the others stay in the box to fix. */
  const addPasted = () => {
    if (!goodRows.length) {
      setPasteError(NONE_PASTED);
      return;
    }
    setClassmates([...classmates, ...goodRows.map((row) => ({ ...row.name!, key: newKey() }))]);
    const left = preview.filter((row) => !row.name).map((row) => row.text);
    setPasteText(left.join("\n"));
    setPasteError("");
    if (!left.length) setPasteOpen(false);
  };

  const submit = async () => {
    // A name typed but not yet saved counts: save it rather than drop it.
    if (editor) {
      const typed = Object.values(form.getFieldsValue()).some((v) => typeof v === "string" && v.trim());
      if (typed) {
        if (!(await saveEditor())) return;
      } else closeEditor();
    }
    // Read from the store: a save just above has already changed it, this render has not.
    const count = useRegistrationDraftStore.getState().draft.classmates.length;
    if (!draft.attending && count === 0) {
      setListError(CONTACT_ONLY);
      return;
    }
    wizard.next();
  };

  return {
    batch: draft.batch,
    attending: !!draft.attending,
    classmates,
    limit,
    room,
    canAdd: room > 0,
    rowErrors,
    listError: listError || serverListError,
    form,
    editor,
    openAdd,
    openEdit,
    closeEditor,
    saveEditor,
    remove,
    pasteOpen,
    pasteText,
    setPasteText: (text: string) => {
      setPasteText(text);
      setPasteError("");
    },
    preview,
    goodCount: goodRows.length,
    pasteError,
    openPaste,
    closePaste: () => setPasteOpen(false),
    addPasted,
    back: wizard.back,
    submit,
  };
};
