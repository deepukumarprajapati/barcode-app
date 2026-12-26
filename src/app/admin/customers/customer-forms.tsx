"use client";

import { useActionState } from "react";
import type { Company } from "@/generated/prisma/browser";
import { Button, Field, FormMessage, Input, Select, Textarea } from "@/components/ui";
import { COUNTRIES } from "@/lib/countries";
import { createCustomerResetLink, deleteCustomerCompany, updateCustomerCompany } from "../actions";

export function AdminCompanyForm({ company, countryLocked }: { company: Company; countryLocked: boolean }) {
  const [state, action, pending] = useActionState(updateCustomerCompany, undefined);
  const fe = state?.fieldErrors;
  const text = (name: keyof Company, label: string, hint?: string) => (
    <Field label={label} name={name} errors={fe?.[name]} hint={hint}>
      <Input id={`admin-${name}`} name={name} defaultValue={(company[name] as string | null) ?? ""} />
    </Field>
  );
  return (
    <form action={action} className="mt-4 space-y-4">
      <input type="hidden" name="companyId" value={company.id} />
      <FormMessage state={state} />
      {text("name", "Company name")}
      <Field label="Country" name="countryCode" errors={fe?.countryCode} hint={countryLocked ? "Fixed after the first product barcode" : undefined}>
        <Select id="admin-countryCode" name="countryCode" defaultValue={company.countryCode || "IN"} required disabled={countryLocked}>
          {COUNTRIES.map((country) => (
            <option key={country.code} value={country.code}>
              {country.name}
            </option>
          ))}
        </Select>
      </Field>
      {countryLocked && <input type="hidden" name="countryCode" value={company.countryCode} />}
      <div className="grid gap-4 sm:grid-cols-2">
        {text("gstin", "GSTIN")}
        {text("fssaiNo", "FSSAI licence no.", "Food businesses only")}
      </div>
      <Field label="Address" name="address" errors={fe?.address}>
        <Textarea id="admin-address" name="address" rows={2} defaultValue={company.address ?? ""} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        {text("city", "City")}
        {text("state", "State")}
        {text("pincode", "PIN code")}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {text("phone", "Phone")}
        {text("email", "Email")}
      </div>
      <Button disabled={pending}>{pending ? "Saving..." : "Save customer details"}</Button>
    </form>
  );
}

export function ResetLinkForm({ userId, email }: { userId: string; email: string }) {
  const [state, action, pending] = useActionState(createCustomerResetLink, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="userId" value={userId} />
      <FormMessage state={state} />
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Creating..." : `Reset link for ${email}`}
      </Button>
    </form>
  );
}

export function DeleteCustomerForm({ companyId }: { companyId: string }) {
  const [state, action, pending] = useActionState(deleteCustomerCompany, undefined);
  return (
    <form action={action} className="mt-3 space-y-3">
      <input type="hidden" name="companyId" value={companyId} />
      <FormMessage state={state} />
      <Input name="confirm" placeholder="Type DELETE to confirm" required />
      <Button variant="danger" disabled={pending}>
        {pending ? "Deleting..." : "Permanently delete customer"}
      </Button>
    </form>
  );
}
