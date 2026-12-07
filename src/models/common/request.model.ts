import type { AxiosRequestConfig } from "axios";

export interface IRequest<T = undefined> {
  request?: T;
  config?: AxiosRequestConfig;
}