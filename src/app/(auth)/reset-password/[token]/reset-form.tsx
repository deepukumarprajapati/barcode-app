"use client";

import { useActionState } from "react";
import { resetPassword } from "@/app/actions/password";
import { Button, Field, FormMessage, Input } from "@/components/ui";

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPassword, undefined);
  const fe = state?.fieldErrors;
  return (
    <form action={action} className="mt-6 space-y-4">
      <FormMessage state={state} />
      <input type="hidden" name="token" value={token} />
      <Field label="New password" name="password" errors={fe?.password} hint="At least 8 characters with a letter and a number">
        <Input id="password" name="password" type="password" autoComplete="new-password" required />
      </Field>
      <Field label="Confirm new password" name="confirm" errors={fe?.confirm}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Saving..." : "Save new password"}
      </Button>
    </form>
  );
}
