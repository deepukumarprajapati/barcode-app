"use client";

import { useActionState } from "react";
import type { Company } from "@/generated/prisma/browser";
import { Button, Field, FormMessage, Input, Select, Textarea } from "@/components/ui";
import { COUNTRIES } from "@/lib/countries";
import { deleteAccount, updateCompany } from "./actions";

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
      <Field label="Country" name="countryCode" errors={fe?.countryCode}>
        <Select id="countryCode" name="countryCode" defaultValue={company.countryCode || "IN"} required>
          {COUNTRIES.map((country) => (
            <option key={country.code} value={country.code}>
              {country.name}
            </option>
          ))}
        </Select>
      </Field>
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
