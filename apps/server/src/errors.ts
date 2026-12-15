import { Type, type Static } from 'typebox';

/**
 * Body of every error response: a stable `code` the client maps to its own text, and a
 * `message` in English for logs and developers.
 */
export const ErrorBody = Type.Object({ code: Type.String(), message: Type.String() });

/** Type of {@link ErrorBody}. */
export type ErrorBody = Static<typeof ErrorBody>;

/** An expected failure that a route reports to the client with an HTTP status and a stable code. */
export class ApiError extends Error {
  override name = 'ApiError';
  /** HTTP status of the response. */
  readonly statusCode: number;
  /** Stable error code, such as `not_found`. */
  readonly code: string;

  /**
   * Creates an error that the app's error handler turns into an {@link ErrorBody} response.
   * @param statusCode HTTP status of the response.
   * @param code Stable error code, such as `not_found`.
   * @param message Explanation for developers; never holds household data.
   */
  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}
