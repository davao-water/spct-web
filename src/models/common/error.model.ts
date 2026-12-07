/**
 * The error body the API returns on a rejected request, e.g.
 * `{ status: 400, title: "", message: "Only records with ToPost or NoPosting
 * status can be voided.", errors: [] }`.
 *
 * The response interceptor in `http.utils.ts` rejects with this body rather
 * than the AxiosError, so this — not `AxiosError` — is what reaches a query or
 * mutation's `onError`.
 */
export interface IApiError {
  status: number;
  title: string;
  /** The human-readable reason, safe to show to the teller. */
  message: string;
  /** Field-level details when the endpoint supplies them; often empty. */
  errors: unknown[];
}
