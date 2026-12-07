import { useLocation } from "react-router";
import {
  contactPath,
  faqsPath,
  myRegistrationPath,
  programPath,
} from "../../routes/common/main.route";

/** Where an alumnus who took a wrong turn most likely meant to go. */
const SUGGESTIONS = [
  { label: "Program", to: programPath },
  { label: "My Registration", to: myRegistrationPath },
  { label: "FAQs", to: faqsPath },
  { label: "Contact us", to: contactPath },
];

export const usePublicNotFoundHook = () => {
  const { pathname } = useLocation();
  return { pathname, suggestions: SUGGESTIONS };
};
