"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Alert, Button, Field, Input, Select } from "@/components/ui";
import { importProducts } from "./actions";

export function ImportForm({ prefixes }: { prefixes: { id: string; prefix: string; kind: string; label: string | null }[] }) {
  const [state, action, pending] = useActionState(importProducts, undefined);
  return (
    <form action={action} className="space-y-4">
      {state?.created != null && (
        <Alert kind="success">
          Imported {state.created.toLocaleString("en-IN")} products.{" "}
          <Link href="/app/products" className="font-semibold underline">
            View products
          </Link>
        </Alert>
      )}
      {state?.errors?.length ? (
        <Alert kind="error">
          <p className="font-medium">Nothing was imported. Fix these problems and upload again:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {state.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </Alert>
      ) : null}
      <Field label="CSV file" name="file">
        <Input id="file" name="file" type="file" accept=".csv,text/csv" required />
      </Field>
      <Field label="Assign missing GTINs from" name="prefixId">
        <Select id="prefixId" name="prefixId" defaultValue={prefixes[0]?.id ?? ""}>
          <option value="">Do not assign (every row must have a GTIN)</option>
          {prefixes.map((p) => (
            <option key={p.id} value={p.id}>
              {p.prefix} ({p.kind}){p.label ? ` - ${p.label}` : ""}
            </option>
          ))}
        </Select>
      </Field>
      <Button disabled={pending}>{pending ? "Importing..." : "Import products"}</Button>
    </form>
  );
}
