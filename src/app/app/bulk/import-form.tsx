"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Alert, Button, Field, Input } from "@/components/ui";
import { importProducts } from "./actions";

export function ImportForm() {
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
      <Field label="CSV file" name="file" hint="Rows without a GTIN receive the next LabelForge country code, such as IN00000000001.">
        <Input id="file" name="file" type="file" accept=".csv,text/csv" required />
      </Field>
      <Button disabled={pending}>{pending ? "Importing..." : "Import products"}</Button>
    </form>
  );
}
