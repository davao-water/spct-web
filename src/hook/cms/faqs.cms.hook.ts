import { useState } from "react";
import { Form, message } from "antd";
import type { IFaqSaveRequest } from "../../models/data/cms/cms.request";
import type { IAdminFaqResponse } from "../../models/data/cms/cms.response";
import { useCmsFaqs, useDeleteFaq, useDeleteFaqTopic, useSaveFaq, useSaveFaqTopic } from "../data/cms/cms.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import { showCmsError, useCmsThemeVars } from "./cms.common.hook";

export type IFaqForm = Omit<IFaqSaveRequest, "eventId" | "id">;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** CMS · FAQs: topics as chips, the chosen topic's questions, and their forms. */
export const useFaqsCmsHook = () => {
  const { eventId } = useCurrentEventHook();
  const faqs = useCmsFaqs(eventId);
  const save = useSaveFaq();
  const remove = useDeleteFaq();
  const saveTopic = useSaveFaqTopic();
  const removeTopic = useDeleteFaqTopic();
  const themeVars = useCmsThemeVars();
  const [form] = Form.useForm<IFaqForm>();
  const [pickedTopicId, setPickedTopicId] = useState<string>();
  const [editing, setEditing] = useState<IAdminFaqResponse | "new" | null>(null);
  const [topicEditing, setTopicEditing] = useState<"new" | "rename" | null>(null);
  const [topicName, setTopicName] = useState("");

  const topics = faqs.data ?? [];
  // The picked topic, or the first while none is picked (or it was removed).
  const topic = topics.find((t) => t.id === pickedTopicId) ?? topics[0];
  const count = topics.reduce((n, t) => n + t.items.length, 0);

  const openForm = (faq: IAdminFaqResponse | "new") => {
    setEditing(faq);
    form.resetFields();
    form.setFieldsValue(faq === "new" ? { topicId: topic?.id, isPublished: true } : { ...faq });
  };

  const submit = (values: IFaqForm) => {
    if (!eventId) return;
    save.mutate(
      { ...values, eventId, id: editing === "new" ? undefined : editing?.id },
      {
        onSuccess: (saved) => {
          message.success(editing === "new" ? "Question added." : "Question saved.");
          setPickedTopicId(saved.topicId);
          setEditing(null);
        },
        onError: showCmsError,
      },
    );
  };

  const openTopic = (mode: "new" | "rename") => {
    setTopicEditing(mode);
    setTopicName(mode === "rename" ? (topic?.name ?? "") : "");
  };

  const submitTopic = () => {
    if (!eventId || !topicName.trim()) return;
    saveTopic.mutate(
      { eventId, id: topicEditing === "rename" ? topic?.id : undefined, name: topicName },
      {
        onSuccess: (id) => {
          setPickedTopicId(id);
          setTopicEditing(null);
        },
        onError: showCmsError,
      },
    );
  };

  return {
    subtitle: faqs.data ? `${plural(count, "question")} in ${plural(topics.length, "topic")}` : "",
    topics,
    topic,
    pickTopic: setPickedTopicId,
    isLoading: faqs.isLoading,
    error: faqs.error,
    refetch: faqs.refetch,
    themeVars,
    form,
    editing,
    openForm,
    closeForm: () => setEditing(null),
    submit,
    isSaving: save.isPending,
    remove: (id: string) =>
      remove.mutate(id, { onSuccess: () => message.success("Question removed."), onError: showCmsError }),
    topicEditing,
    topicName,
    setTopicName,
    openTopic,
    closeTopic: () => setTopicEditing(null),
    submitTopic,
    isSavingTopic: saveTopic.isPending,
    removeTopic: (id: string) =>
      removeTopic.mutate(id, {
        onSuccess: () => {
          message.success("Topic removed.");
          setPickedTopicId(undefined);
        },
        onError: showCmsError,
      }),
  };
};
