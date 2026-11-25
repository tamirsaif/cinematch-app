import type { z } from "zod";

/**
 * What every server action returns. Expected failures (bad input, not allowed) come
 * back as `ok: false` with a message for the UI, instead of thrown errors.
 */
export type ActionResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

export function ok<T>(data: T, message?: string): ActionResult<T> {
  return { ok: true, data, message };
}
export function fail(
  error: string,
  fieldErrors?: Record<string, string[] | undefined>,
): ActionResult<never> {
  return { ok: false, error, fieldErrors };
}

/** Turn a zod failure into a field-error ActionResult. */
export function invalid(error: z.ZodError): ActionResult<never> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return fail("Please check the highlighted fields.", fieldErrors);
}

/** Initial state for useActionState. */
export const idle = { ok: true, data: undefined } as ActionResult<undefined>;
