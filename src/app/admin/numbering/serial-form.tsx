"use client";

import { useActionState } from "react";
import { Button, FormMessage, Input } from "@/components/ui";
import { setCountryNextSerial } from "../actions";

export function NextSerialForm({ countryCode, nextSerial }: { countryCode: string; nextSerial: number }) {
  const [state, action, pending] = useActionState(setCountryNextSerial, undefined);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="countryCode" value={countryCode} />
      <Input name="nextSerial" type="number" min={nextSerial} defaultValue={nextSerial} className="w-36" required />
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Saving..." : "Set next"}
      </Button>
      <div className="w-full">
        <FormMessage state={state} />
      </div>
    </form>
  );
}
