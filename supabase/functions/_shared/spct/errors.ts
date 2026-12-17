/** An error the API returns as {code, message, requestId, fields?} with this HTTP status. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string>;

  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export const notFound = (message = "That record doesn’t exist.") => new ApiError(404, "not_found", message);
export const forbidden = (message = "You don’t have access to that.") => new ApiError(403, "forbidden", message);
export const unauthenticated = (message = "Sign in to continue.") => new ApiError(401, "unauthenticated", message);
export const conflict = (code: string, message: string) => new ApiError(409, code, message);
export const invalid = (fields: Record<string, string>, message = "Check the highlighted fields.") =>
  new ApiError(422, "invalid", message, fields);

/** Postgres raised a unique violation (both postgres.js and PGlite expose the SQLSTATE as `code`). */
export const isUniqueViolation = (e: unknown) => (e as { code?: string } | null)?.code === "23505";
