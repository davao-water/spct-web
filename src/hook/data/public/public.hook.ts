import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import PublicServices from "../../../services/data/public/public.services";
import type {
  IDuplicateCheckRequest,
  IPaymentReportRequest,
  IRegistrationSubmitRequest,
  ISignInLinkRequest,
} from "../../../models/data/public/registration.request";
import type {
  IDuplicateCheckResponse,
  IMyRegistrationResponse,
  IRegistrationSubmitResponse,
  ISignInLinkResponse,
} from "../../../models/data/public/registration.response";
import type { IPublicSiteResponse } from "../../../models/data/public/site.response";
import { useRegistrantSessionStore } from "../../../store/data/public/registrant.session.store";

export const siteQueryKey = ["public", "site"];
export const myRegistrationQueryKey = ["public", "me"];

/** The event, fees, payment details and home-page content. */
export const useSite = () =>
  useQuery<IPublicSiteResponse>({
    queryKey: siteQueryKey,
    queryFn: () => PublicServices.getSite(),
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });

/** Looked up when the email is entered, not on every keystroke. */
export const useCheckDuplicate = () =>
  useMutation<IDuplicateCheckResponse, unknown, IDuplicateCheckRequest>({
    mutationFn: (request) => PublicServices.checkDuplicate(request),
  });

/** Submits the registration and signs the registrant in with what comes back. */
export const useSubmitRegistration = () => {
  const queryClient = useQueryClient();
  const setToken = useRegistrantSessionStore((state) => state.setToken);

  return useMutation<IRegistrationSubmitResponse, unknown, IRegistrationSubmitRequest>({
    mutationFn: (request) => PublicServices.submit(request),
    onSuccess: (response) => {
      setToken(response.accessToken);
      queryClient.setQueryData([...myRegistrationQueryKey, response.accessToken], response.registration);
      queryClient.invalidateQueries({ queryKey: siteQueryKey });
    },
  });
};

/** Uploads a receipt photo or PDF before the payment that cites it is sent. */
export const useUploadReceipt = () =>
  useMutation<{ path: string }, unknown, File>({
    mutationFn: (file) => PublicServices.uploadReceipt(file),
  });

/** Whether this page load is an emailed Supabase sign-in link. */
export const hasSignInLinkLogin = () => PublicServices.hasSignInLink();

/**
 * The emailed link's login, swapped once for a registration session. Cached
 * for good so a re-render or remount never swaps the same link twice.
 */
export const useSignInFromLink = (enabled: boolean) =>
  useQuery<string>({
    queryKey: ["public", "link-sign-in"],
    queryFn: () => PublicServices.signInFromLink(),
    enabled,
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
  });

export const useSendSignInLink = () =>
  useMutation<ISignInLinkResponse, unknown, ISignInLinkRequest>({
    mutationFn: (request) => PublicServices.sendSignInLink(request),
  });

/** The signed-in registrant's record; waits for a session. */
export const useMyRegistration = () => {
  const token = useRegistrantSessionStore((state) => state.token);
  return useQuery<IMyRegistrationResponse>({
    // Keyed by the session, so signing in as someone else never shows the
    // previous person's record.
    queryKey: [...myRegistrationQueryKey, token],
    queryFn: () => PublicServices.getMine(token),
    enabled: !!token,
    gcTime: 10 * 60_000,
  });
};

export const useReportPayment = () => {
  const queryClient = useQueryClient();
  const token = useRegistrantSessionStore((state) => state.token);

  return useMutation<IMyRegistrationResponse, unknown, IPaymentReportRequest>({
    mutationFn: (payment) => PublicServices.reportPayment(token, payment),
    onSuccess: (registration) =>
      queryClient.setQueryData([...myRegistrationQueryKey, token], registration),
  });
};

export const useResendPass = () => {
  const token = useRegistrantSessionStore((state) => state.token);
  return useMutation<{ maskedEmail: string }, unknown, void>({
    mutationFn: () => PublicServices.resendPass(token),
  });
};

/** Cancels, then ends the session: there is nothing left to show. */
export const useCancelRegistration = () => {
  const queryClient = useQueryClient();
  const token = useRegistrantSessionStore((state) => state.token);
  const setToken = useRegistrantSessionStore((state) => state.setToken);

  return useMutation<{ cancelled: boolean }, unknown, void>({
    mutationFn: () => PublicServices.cancel(token),
    onSuccess: () => {
      setToken(null);
      queryClient.removeQueries({ queryKey: myRegistrationQueryKey });
      queryClient.invalidateQueries({ queryKey: siteQueryKey });
    },
  });
};
