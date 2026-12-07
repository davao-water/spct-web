import { validated } from "../../utils/form.utils";
import { useState } from "react";
import { Form } from "antd";
import { useCheckDuplicate, useSendSignInLink } from "../data/public/public.hook";
import { useToast } from "../../store/common/toast.store";
import type { IRegistrationDraft } from "../../store/data/public/registration.draft.store";
import { getApiErrorMessage } from "../../utils/error.utils";
import { useRegisterStepHook } from "./register.hook";

export type IAboutValues = Pick<
  IRegistrationDraft,
  "firstName" | "middleName" | "lastName" | "suffix" | "email" | "countryCode" | "mobile" | "city" | "country"
>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Step 1: who they are. When the email is entered, the site checks for an
 * existing registration and offers to email its link instead.
 */
export const useRegisterAboutHook = () => {
  const wizard = useRegisterStepHook(1);
  const toast = useToast();
  const [form] = Form.useForm<IAboutValues>();
  const [photoName, setPhotoName] = useState(wizard.draft.photoFileName);
  const [duplicateFor, setDuplicateFor] = useState("");
  const checkDuplicate = useCheckDuplicate();
  const sendLink = useSendSignInLink();

  const checkEmail = async () => {
    const email = (form.getFieldValue("email") ?? "").trim().toLowerCase();
    if (!wizard.site || !EMAIL.test(email) || email === wizard.draft.duplicateDismissedFor) {
      setDuplicateFor("");
      return;
    }
    try {
      const result = await checkDuplicate.mutateAsync({ eventId: wizard.site.eventId, email });
      setDuplicateFor(result.possibleDuplicate ? email : "");
    } catch {
      // The check is a courtesy; if it fails, registering still works.
      setDuplicateFor("");
    }
  };

  const emailMyLink = async () => {
    if (!wizard.site) return;
    try {
      const result = await sendLink.mutateAsync({ eventId: wizard.site.eventId, email: duplicateFor });
      toast(`Registration link sent to ${result.maskedEmail}`);
    } catch (error) {
      toast(getApiErrorMessage(error, "Couldn't send the link. Try again."));
    }
  };

  const differentPerson = () => {
    wizard.update({ duplicateDismissedFor: duplicateFor });
    setDuplicateFor("");
  };

  const submit = async () => {
    const values = await validated(form);
    if (!values) return;
    wizard.next({ ...values, email: values.email.trim(), photoFileName: photoName });
  };

  return {
    form,
    initialValues: wizard.draft,
    emailPattern: EMAIL,
    duplicateFor,
    checkEmail,
    emailMyLink,
    isSendingLink: sendLink.isPending,
    differentPerson,
    photoName,
    setPhotoName,
    submit,
  };
};
