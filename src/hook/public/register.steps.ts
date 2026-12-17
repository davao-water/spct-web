import {
  registerClassmatesPath,
  registerDetailsPath,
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
  helper: string;
  path: string;
}

/**
 * The registration wizard, in order. The approved design also has a Merchandise step between
 * Classmates and Review; it comes in a later milestone.
 */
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
    key: "review",
    label: "Review",
    title: "Check your registration",
    helper: "Make sure everything is right, then submit.",
    path: registerReviewPath,
  },
  {
    n: 4,
    key: "passes",
    label: "Passes",
    title: "Your passes",
    helper: "Everyone attending gets their own QR pass.",
    path: registerPassesPath,
  },
];

export const PASSES_STEP = 4;

export const stepPath = (n: number) => REGISTER_STEPS[n - 1].path;

/** Which step asks for a field the server named: contact.* on 1, the list on 2, consent on 3. */
export const stepOfField = (path: string) => {
  if (path.startsWith("contact")) return 1;
  if (path === "attending" || path.startsWith("classmates")) return 2;
  return 3;
};

/** The server's field errors that belong to one step. */
export const errorsForStep = (errors: Record<string, string>, step: number) =>
  Object.fromEntries(Object.entries(errors).filter(([path]) => stepOfField(path) === step));
