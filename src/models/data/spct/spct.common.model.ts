/** The v2 API's error body. `fields` names each invalid field ("contact.email", "classmates.2.first"). */
export interface ISpctError {
  status: number;
  code: string;
  message: string;
  requestId?: string;
  fields?: Record<string, string>;
}

/** The contract's Result: {id?, version?, status?, data}. */
export interface ISpctResult<T> {
  id?: string;
  version?: number;
  status?: string;
  data: T;
}

/** The contract's Page. */
export interface ISpctPage<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface IPersonName {
  first: string;
  last: string;
  middle?: string;
  maiden?: string;
  suffix?: string;
  city?: string;
}

export type AttendeeStatus = "active" | "review" | "cancelled" | "merged";
export type RegistrationSource = "online" | "admin" | "walk_in";
