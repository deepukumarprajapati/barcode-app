"use client";

import { useActionState } from "react";
import type { Company } from "@/generated/prisma/browser";
import { Button, Field, FormMessage, Input, Select, Textarea } from "@/components/ui";
import { addPrefix, deleteAccount, updateCompany } from "./actions";

export function CompanyForm({ company }: { company: Company }) {
  const [state, action, pending] = useActionState(updateCompany, undefined);
  const fe = state?.fieldErrors;
  const text = (name: keyof Company, label: string, hint?: string) => (
    <Field label={label} name={name} errors={fe?.[name]} hint={hint}>
      <Input id={name} name={name} defaultValue={(company[name] as string | null) ?? ""} />
    </Field>
  );
  return (
    <form action={action} className="mt-4 space-y-4">
      <FormMessage state={state} />
      {text("name", "Company name")}
      <div className="grid gap-4 sm:grid-cols-2">
        {text("gstin", "GSTIN")}
        {text("fssaiNo", "FSSAI licence no.", "Food businesses only")}
      </div>
      <Field label="Address" name="address" errors={fe?.address}>
        <Textarea id="address" name="address" rows={2} defaultValue={company.address ?? ""} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        {text("city", "City")}
        {text("state", "State")}
        {text("pincode", "PIN code")}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {text("phone", "Customer care phone")}
        {text("email", "Customer care email")}
      </div>
      <Button disabled={pending}>{pending ? "Saving..." : "Save details"}</Button>
    </form>
  );
}

export function PrefixForm() {
  const [state, action, pending] = useActionState(addPrefix, undefined);
  const fe = state?.fieldErrors;
  return (
    <form action={action} className="mt-4 space-y-3 border-t border-slate-100 pt-4">
      <FormMessage state={state} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Prefix" name="prefix" errors={fe?.prefix}>
          <Input id="prefix" name="prefix" inputMode="numeric" placeholder="8901234" required />
        </Field>
        <Field label="Type" name="kind">
          <Select id="kind" name="kind" defaultValue="GS1">
            <option value="GS1">GS1 company prefix</option>
            <option value="RCN">Restricted circulation (20-29)</option>
          </Select>
        </Field>
        <Field label="Label (optional)" name="label">
          <Input id="label" name="label" placeholder="Main brand" />
        </Field>
        <Field label="Next item number" name="startAt" errors={fe?.startAt} hint="Skip numbers you already used">
          <Input id="startAt" name="startAt" type="number" min={0} defaultValue={0} />
        </Field>
      </div>
      <Button disabled={pending} variant="secondary">
        {pending ? "Adding..." : "Add prefix"}
      </Button>
    </form>
  );
}

export function DeleteAccountForm({ isOwner }: { isOwner: boolean }) {
  const [state, action, pending] = useActionState(deleteAccount, undefined);
  return (
    <details className="mt-6 border-t border-slate-100 pt-4">
      <summary className="cursor-pointer text-sm font-medium text-red-600">Delete account</summary>
      <form action={action} className="mt-3 space-y-3">
        <p className="text-sm text-slate-600">
          {isOwner
            ? "This permanently deletes your company, all users, products, batches, barcodes and scan history."
            : "This permanently deletes your user account."}
        </p>
        <FormMessage state={state} />
        <Input name="password" type="password" placeholder="Your password" required />
        <Input name="confirm" placeholder="Type DELETE to confirm" required />
        <Button variant="danger" disabled={pending}>
          {pending ? "Deleting..." : "Permanently delete"}
        </Button>
      </form>
    </details>
  );
}
