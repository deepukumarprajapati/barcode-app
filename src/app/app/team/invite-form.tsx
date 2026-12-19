"use client";

import { useActionState, useState } from "react";
import { Alert, Button, Field, Input, Select } from "@/components/ui";
import { inviteMember, type TeamState } from "./actions";

export function InviteForm() {
  const [state, action, pending] = useActionState<TeamState | undefined, FormData>(inviteMember, undefined);
  const [copied, setCopied] = useState(false);
  const fe = state?.fieldErrors;

  return (
    <form action={action} className="mt-4 space-y-3">
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      {state?.success && !state.inviteUrl && <Alert kind="success">{state.success}</Alert>}
      {state?.inviteUrl && (
        <div className="space-y-2">
          <Alert kind="success">{state.success}</Alert>
          <div className="flex gap-2">
            <Input readOnly value={state.inviteUrl} className="font-mono text-xs" onFocus={(e) => e.target.select()} />
            <Button
              type="button"
              variant="secondary"
              onClick={async () => {
                await navigator.clipboard.writeText(state.inviteUrl!);
                setCopied(true);
              }}
            >
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
        </div>
      )}
      <Field label="Email" name="email" errors={fe?.email}>
        <Input id="email" name="email" type="email" required placeholder="staff@company.in" />
      </Field>
      <Field label="Role" name="role">
        <Select id="role" name="role" defaultValue="MEMBER">
          <option value="MEMBER">Member - create labels and products</option>
          <option value="OWNER">Owner - full access including team and billing</option>
        </Select>
      </Field>
      <Button disabled={pending} className="w-full">
        {pending ? "Sending..." : "Send invite"}
      </Button>
    </form>
  );
}
