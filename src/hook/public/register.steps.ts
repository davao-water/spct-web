import {
  registerClassmatesPath,
  registerDetailsPath,
  registerMerchandisePath,
  registerPassesPath,
  registerReviewPath,
} from "../../routes/common/main.route";

export interface IRegisterStep {
  n: number;
  /** URL segment under /register. */
  key: string;
  /** In the progress list. */
  label: string;
  /** The ribbon title. */
  title: string;
  /** On phones, where the ribbon can't wrap, when the title is too long for it. */
  phoneTitle?: string;
  helper: string;
  path: string;
}

/** The registration wizard, in order. Merchandise is optional: skipping it keeps admission free. */
export const REGISTER_STEPS: IRegisterStep[] = [
  {
    n: 1,
    key: "details",
    label: "Your details",
    title: "Tell us about yourself",
    helper: "No account needed. You can also register classmates without attending yourself.",
    path: registerDetailsPath,
  },
  {
    n: 2,
    key: "classmates",
    label: "Classmates",
    title: "Who’s joining you?",
    helper: "Only add classmates who agreed to attend.",
    path: registerClassmatesPath,
  },
  {
    n: 3,
    key: "merchandise",
    label: "Merchandise",
    title: "Homecoming merchandise",
    phoneTitle: "Merchandise",
    helper: "Optional. Choose a thank-you gift for your donation.",
    path: registerMerchandisePath,
  },
  {
    n: 4,
    key: "review",
    label: "Review",
    title: "Check your registration",
    helper: "Make sure everything is right, then submit.",
    path: registerReviewPath,
  },
  {
    n: 5,
    key: "passes",
    label: "Passes",
    title: "Your passes",
    helper: "Everyone attending gets their own QR pass.",
    path: registerPassesPath,
  },
];

export const MERCH_STEP = 3;
export const REVIEW_STEP = 4;
export const PASSES_STEP = 5;

export const stepPath = (n: number) => REGISTER_STEPS[n - 1].path;

/** Which step asks for a field the server named: contact.* on 1, the list on 2, consent on review. */
export const stepOfField = (path: string) => {
  if (path.startsWith("contact")) return 1;
  if (path === "attending" || path.startsWith("classmates")) return 2;
  return REVIEW_STEP;
};

/** The server's field errors that belong to one step. */
export const errorsForStep = (errors: Record<string, string>, step: number) =>
  Object.fromEntries(Object.entries(errors).filter(([path]) => stepOfField(path) === step));
