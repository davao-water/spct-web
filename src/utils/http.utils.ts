import axios from "axios";
import type {
  AxiosError,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from "axios";
import { getStoredToken } from "./auth.storage.utils";

/**
 * The primary API client. Every request carries the signed-in user's bearer
 * token. A failed request rejects with the API's error body
 * (`error.response.data`, see IApiError) rather than the AxiosError, so that
 * body is what reaches a query's or mutation's `onError`.
 *
 * Another backend gets its own instance here, set up the same way — or, for a
 * key-authenticated service, with `withCredentials: false` and its key in a
 * header instead of the user's token.
 */
const requests = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL_DEV,
  withCredentials: true,
});

requests.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getStoredToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (error: AxiosError) => Promise.reject(error),
);

requests.interceptors.response.use(
  (response: AxiosResponse) => response,
  (error: AxiosError) => Promise.reject(error.response?.data || error),
);

export default requests;
