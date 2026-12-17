/** One person's pass as the public pages draw it. */
export interface IPassView {
  id: string;
  name: string;
  batch: number;
  /** The QR content; absent while it loads or when it couldn't be fetched. */
  token?: string;
  loading: boolean;
  error?: string;
}
