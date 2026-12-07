import { registerConfirmedPath, registerPath } from "../../routes/common/main.route";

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

const step = (n: number, key: string, label: string, title: string, helper: string): IRegisterStep => ({
  n,
  key,
  label,
  title,
  helper,
  path: key === "confirmed" ? registerConfirmedPath : `${registerPath}/${key}`,
});

/** The registration wizard, in order. Step 7 is the confirmation page. */
export const REGISTER_STEPS: IRegisterStep[] = [
  step(1, "about", "About you", "About you", "Tell us who you are. It takes about 5 minutes for all 7 steps."),
  step(2, "years", "Your SPCT years", "Your SPCT years", "Which batch are you coming home with?"),
  step(3, "coming", "How are you coming?", "How are you coming?", "Pick your registration type, shirt size and meal."),
  step(4, "guests", "Guests", "Bringing anyone?", "Add the guests coming with you."),
  step(5, "payment", "Payment", "Payment", "Pay, then add your reference number and proof."),
  step(6, "review", "Review", "Looks right?", "Check your details, then agree and submit."),
  step(7, "confirmed", "Confirmed", "You're registered", ""),
];

export const stepPath = (n: number) => REGISTER_STEPS[n - 1].path;
