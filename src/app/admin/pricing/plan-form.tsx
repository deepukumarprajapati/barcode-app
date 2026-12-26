"use client";

import { useActionState } from "react";
import { Button, Field, FormMessage, Input, Textarea } from "@/components/ui";
import type { PlanInfo } from "@/lib/billing/plans";
import { savePlan } from "../actions";

export function PlanForm({ plan }: { plan: PlanInfo }) {
  const [state, action, pending] = useActionState(savePlan, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={plan.id} />
      <FormMessage state={state} />
      <Field label="Plan name" name={`name-${plan.id}`}>
        <Input id={`name-${plan.id}`} name="name" defaultValue={plan.name} required />
      </Field>
      <Field label="Tagline" name={`tagline-${plan.id}`}>
        <Input id={`tagline-${plan.id}`} name="tagline" defaultValue={plan.tagline} required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Price (Rs. per 30 days)" name={`price-${plan.id}`} hint={plan.id === "STARTER" ? "Starter stays free" : undefined}>
          <Input id={`price-${plan.id}`} name="priceInr" type="number" min={0} defaultValue={plan.priceInr} required readOnly={plan.id === "STARTER"} />
        </Field>
        <Field label="Product limit" name={`limit-${plan.id}`} hint="Leave blank for unlimited">
          <Input id={`limit-${plan.id}`} name="maxProducts" type="number" min={1} defaultValue={plan.maxProducts ?? ""} />
        </Field>
      </div>
      <Field label="Features" name={`features-${plan.id}`} hint="One feature per line">
        <Textarea id={`features-${plan.id}`} name="features" rows={5} defaultValue={plan.features.join("\n")} required />
      </Field>
      <div className="flex flex-wrap gap-4 text-sm text-slate-700">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="zplExport" defaultChecked={plan.zplExport} />
          Zebra ZPL export
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="bulkImport" defaultChecked={plan.bulkImport} />
          Bulk CSV import
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="serialization" defaultChecked={plan.serialization} />
          Unit serialisation
        </label>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving..." : `Save ${plan.name}`}
      </Button>
    </form>
  );
}
