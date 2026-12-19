"use client";

import { useActionState } from "react";
import { Button, Field, FormMessage, Input } from "@/components/ui";
import { acceptInvite } from "./actions";

export function AcceptForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(acceptInvite, undefined);
  const fe = state?.fieldErrors;
  return (
    <form action={action} className="mt-6 space-y-4">
      <FormMessage state={state} />
      <input type="hidden" name="token" value={token} />
      <Field label="Your name" name="name" errors={fe?.name}>
        <Input id="name" name="name" autoComplete="name" required />
      </Field>
      <Field label="Choose a password" name="password" errors={fe?.password} hint="At least 8 characters with a letter and a number">
        <Input id="password" name="password" type="password" autoComplete="new-password" required />
      </Field>
      <div className="space-y-1">
        <label className="flex items-start gap-2 text-sm text-slate-600">
          <input type="checkbox" name="consent" className="mt-0.5 rounded border-slate-300" required />
          <span>I agree to the privacy policy and to LabelForge storing my account details to provide this service.</span>
        </label>
        {fe?.consent?.map((e) => (
          <p key={e} className="text-xs text-red-600">
            {e}
          </p>
        ))}
      </div>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Creating account..." : "Join team"}
      </Button>
    </form>
  );
}
