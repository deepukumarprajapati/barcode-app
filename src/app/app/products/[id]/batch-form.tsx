"use client";

import { useActionState } from "react";
import { Button, Field, FormMessage, Input } from "@/components/ui";
import { addBatch } from "../actions";

export function BatchForm({ productId }: { productId: string }) {
  const [state, action, pending] = useActionState(addBatch, undefined);
  const fe = state?.fieldErrors;
  return (
    <form action={action} className="mt-4 space-y-3 rounded-lg bg-slate-50 p-4">
      <FormMessage state={state} />
      <input type="hidden" name="productId" value={productId} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Batch no." name="batchNo" errors={fe?.batchNo}>
          <Input id="batchNo" name="batchNo" required />
        </Field>
        <Field label="Quantity" name="quantity" errors={fe?.quantity}>
          <Input id="quantity" name="quantity" type="number" min={0} />
        </Field>
        <Field label="Mfg date" name="mfgDate" errors={fe?.mfgDate}>
          <Input id="mfgDate" name="mfgDate" type="date" />
        </Field>
        <Field label="Expiry date" name="expiry" errors={fe?.expiry}>
          <Input id="expiry" name="expiry" type="date" />
        </Field>
      </div>
      <Button variant="secondary" disabled={pending}>
        {pending ? "Adding..." : "Add batch"}
      </Button>
    </form>
  );
}
