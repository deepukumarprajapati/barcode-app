"use client";

import { useActionState } from "react";
import { Button, Field, FormMessage, Input, Select } from "@/components/ui";
import { saveOffer } from "../actions";

export interface OfferFormValue {
  id?: string;
  code: string;
  name: string;
  publicLabel: string;
  plan: "ANY" | "BUSINESS" | "ENTERPRISE";
  discountKind: "PERCENT" | "AMOUNT" | "NONE";
  percentOff: string;
  amountOffInr: string;
  extraDays: number;
  startsAt: string;
  endsAt: string;
  maxRedemptions: string;
  active: boolean;
}

export function OfferForm({ offer }: { offer?: OfferFormValue }) {
  const [state, action, pending] = useActionState(saveOffer, undefined);
  const value = offer ?? {
    code: "",
    name: "",
    publicLabel: "",
    plan: "ANY" as const,
    discountKind: "PERCENT" as const,
    percentOff: "10",
    amountOffInr: "",
    extraDays: 0,
    startsAt: "",
    endsAt: "",
    maxRedemptions: "",
    active: true,
  };

  return (
    <form action={action} className="space-y-4">
      {value.id && <input type="hidden" name="id" value={value.id} />}
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Offer name" name="name">
          <Input id="name" name="name" defaultValue={value.name} required />
        </Field>
        <Field label="Offer code" name="code" hint="Customers enter this at checkout">
          <Input id="code" name="code" defaultValue={value.code} required />
        </Field>
      </div>
      <Field label="Public label" name="publicLabel" hint="Optional. Shown on the pricing page and billing page.">
        <Input id="publicLabel" name="publicLabel" defaultValue={value.publicLabel} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Applies to" name="plan">
          <Select id="plan" name="plan" defaultValue={value.plan}>
            <option value="ANY">Business and Enterprise</option>
            <option value="BUSINESS">Business only</option>
            <option value="ENTERPRISE">Enterprise only</option>
          </Select>
        </Field>
        <Field label="Discount" name="discountKind">
          <Select id="discountKind" name="discountKind" defaultValue={value.discountKind}>
            <option value="PERCENT">Percent off</option>
            <option value="AMOUNT">Amount off</option>
            <option value="NONE">No price change</option>
          </Select>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Percent off" name="percentOff">
          <Input id="percentOff" name="percentOff" type="number" min={1} max={100} defaultValue={value.percentOff} />
        </Field>
        <Field label="Amount off (Rs.)" name="amountOffInr">
          <Input id="amountOffInr" name="amountOffInr" type="number" min={1} defaultValue={value.amountOffInr} />
        </Field>
        <Field label="Extra days" name="extraDays">
          <Input id="extraDays" name="extraDays" type="number" min={0} defaultValue={value.extraDays} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Starts" name="startsAt">
          <Input id="startsAt" name="startsAt" type="datetime-local" defaultValue={value.startsAt} />
        </Field>
        <Field label="Ends" name="endsAt">
          <Input id="endsAt" name="endsAt" type="datetime-local" defaultValue={value.endsAt} />
        </Field>
        <Field label="Maximum uses" name="maxRedemptions" hint="Leave blank for no limit">
          <Input id="maxRedemptions" name="maxRedemptions" type="number" min={1} defaultValue={value.maxRedemptions} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" name="active" defaultChecked={value.active} />
        Offer is active
      </label>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving..." : value.id ? "Save offer" : "Create offer"}
      </Button>
    </form>
  );
}
