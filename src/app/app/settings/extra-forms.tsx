"use client";

import { useActionState } from "react";
import { Button, Field, FormMessage, Input, Textarea } from "@/components/ui";
import { addClientBrand, createApiKey, deleteApiKey, deleteClientBrand, updateBranding } from "./actions";

export function BrandingForm({
  logoUrl,
  brandColor,
  publicNote,
}: {
  logoUrl: string | null;
  brandColor: string | null;
  publicNote: string | null;
}) {
  const [state, action, pending] = useActionState(updateBranding, undefined);
  return (
    <form action={action} className="mt-4 space-y-3">
      <FormMessage state={state} />
      <Field label="Logo" name="logoUrl" errors={state?.fieldErrors?.logoUrl} hint="Upload a logo, or paste a URL. Shown on the public scan page.">
        <Input id="logoUrl" name="logoUrl" defaultValue={logoUrl ?? ""} placeholder="/api/uploads/..." />
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="mt-2 block w-full text-sm text-slate-600"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const body = new FormData();
            body.set("file", file);
            const res = await fetch("/api/uploads", { method: "POST", body });
            const data = await res.json().catch(() => ({}));
            const input = document.getElementById("logoUrl") as HTMLInputElement | null;
            if (res.ok && input && data.url) input.value = data.url;
          }}
        />
      </Field>
      <Field label="Brand colour" name="brandColor" errors={state?.fieldErrors?.brandColor}>
        <Input id="brandColor" name="brandColor" defaultValue={brandColor ?? "#4f46e5"} />
      </Field>
      <Field label="Public note" name="publicNote" errors={state?.fieldErrors?.publicNote}>
        <Textarea id="publicNote" name="publicNote" rows={2} defaultValue={publicNote ?? ""} />
      </Field>
      <Button disabled={pending}>{pending ? "Saving..." : "Save public page"}</Button>
    </form>
  );
}

export function ClientBrandForm() {
  const [state, action, pending] = useActionState(addClientBrand, undefined);
  return (
    <form action={action} className="mt-4 space-y-3">
      <FormMessage state={state} />
      <Field label="Client brand name" name="name" errors={state?.fieldErrors?.name}>
        <Input id="clientName" name="name" required />
      </Field>
      <Field label="Address" name="address">
        <Input id="clientAddress" name="address" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="City" name="city">
          <Input id="clientCity" name="city" />
        </Field>
        <Field label="State" name="state">
          <Input id="clientState" name="state" />
        </Field>
        <Field label="Phone" name="phone">
          <Input id="clientPhone" name="phone" />
        </Field>
        <Field label="GSTIN" name="gstin" errors={state?.fieldErrors?.gstin}>
          <Input id="clientGstin" name="gstin" />
        </Field>
        <Field label="FSSAI" name="fssaiNo" errors={state?.fieldErrors?.fssaiNo}>
          <Input id="clientFssai" name="fssaiNo" />
        </Field>
      </div>
      <Button disabled={pending}>{pending ? "Saving..." : "Add client brand"}</Button>
    </form>
  );
}

export function ClientBrandList({ brands }: { brands: { id: string; name: string; city: string | null; gstin: string | null }[] }) {
  if (brands.length === 0) return null;
  return (
    <ul className="mt-4 divide-y divide-slate-100 text-sm">
      {brands.map((b) => (
        <li key={b.id} className="flex items-center justify-between py-2">
          <span>
            {b.name}
            {(b.city || b.gstin) && (
              <span className="block text-xs text-slate-500">
                {[b.city, b.gstin].filter(Boolean).join(" · ")}
              </span>
            )}
          </span>
          <form action={deleteClientBrand}>
            <input type="hidden" name="id" value={b.id} />
            <button className="text-red-600">Remove</button>
          </form>
        </li>
      ))}
    </ul>
  );
}

export function ApiKeyForm({ keys }: { keys: { id: string; name: string; prefix: string }[] }) {
  const [state, action, pending] = useActionState(createApiKey, undefined);
  return (
    <div className="mt-4 space-y-3">
      <form action={action} className="space-y-3">
        <FormMessage state={state} />
        {state?.key && <p className="break-all rounded-lg bg-slate-50 p-3 font-mono text-xs">{state.key}</p>}
        <Field label="Key name" name="name" errors={state?.fieldErrors?.name}>
          <Input id="apiKeyName" name="name" placeholder="Billing software" required />
        </Field>
        <Button disabled={pending}>{pending ? "Creating..." : "Create API key"}</Button>
      </form>
      <p className="text-xs text-slate-500">Send the key as Authorization: Bearer lf_... to GET /api/v1/products or GET /api/v1/products/GTIN</p>
      <ul className="divide-y divide-slate-100 text-sm">
        {keys.map((k) => (
          <li key={k.id} className="flex items-center justify-between py-2">
            <span>
              {k.name} <span className="font-mono text-xs text-slate-400">{k.prefix}…</span>
            </span>
            <form action={deleteApiKey}>
              <input type="hidden" name="id" value={k.id} />
              <button className="text-red-600">Revoke</button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
