import type { z } from "zod";

export type FormState =
  | {
      error?: string;
      success?: string;
      fieldErrors?: Record<string, string[] | undefined>;
    }
  | undefined;

export function fieldErrors(error: z.ZodError): FormState {
  const fe: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    (fe[key] ??= []).push(issue.message);
  }
  return { fieldErrors: fe, error: "Please fix the highlighted fields" };
}

/** Converts empty form strings to undefined so optional zod fields work with FormData. */
export function formToObject(formData: FormData): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value !== "string") continue;
    const trimmed = value.trim();
    out[key] = trimmed === "" ? undefined : trimmed;
  }
  return out;
}
