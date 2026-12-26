"use client";

import { useActionState } from "react";
import { Button, FormMessage, Input } from "@/components/ui";
import { recallSerial } from "../actions";

export function RecallSerialForm({ productId }: { productId: string }) {
  const [state, action, pending] = useActionState(recallSerial, undefined);
  return (
    <form action={action} className="mt-4 space-y-2 border-t border-slate-100 pt-4">
      <p className="text-sm font-medium text-slate-900">Recall a serial number</p>
      <FormMessage state={state} />
      <input type="hidden" name="productId" value={productId} />
      <div className="flex gap-2">
        <Input name="serial" placeholder="Serial number" className="font-mono" required />
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Saving..." : "Recall"}
        </Button>
      </div>
    </form>
  );
}
