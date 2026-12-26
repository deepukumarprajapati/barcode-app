"use client";

import { useActionState, useState } from "react";
import { Button, Field, FormMessage, Input, Select, Textarea } from "@/components/ui";
import { saveProduct } from "./actions";

export interface ProductFormValues {
  id?: string;
  name: string;
  brand: string | null;
  sku: string | null;
  gtin: string;
  mrp: number | null;
  netQuantity: string | null;
  unit: string | null;
  hsnCode: string | null;
  category: string | null;
  description: string | null;
  imageUrl: string | null;
  countryOfOrigin: string | null;
  foodMark: string | null;
  ingredients: string | null;
  allergens: string | null;
  nutrition: string | null;
  storageInstructions: string | null;
  unitsPerCase: number | null;
  clientBrandId: string | null;
}

export function ProductForm({
  product,
  prefixes,
  clientBrands = [],
}: {
  product?: ProductFormValues;
  prefixes: { id: string; prefix: string; kind: string; label: string | null }[];
  clientBrands?: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(saveProduct, undefined);
  const [gtinMode, setGtinMode] = useState<"auto" | "manual">(prefixes.length ? "auto" : "manual");
  const fe = state?.fieldErrors;
  const isEdit = Boolean(product?.id);

  return (
    <form action={action} className="space-y-5">
      <FormMessage state={state} />
      {product?.id && <input type="hidden" name="id" value={product.id} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Product name" name="name" errors={fe?.name}>
            <Input id="name" name="name" defaultValue={product?.name} placeholder="Masala Biscuits 100 g" required />
          </Field>
        </div>
        <Field label="Brand" name="brand" errors={fe?.brand}>
          <Input id="brand" name="brand" defaultValue={product?.brand ?? ""} />
        </Field>
        <Field label="SKU / item code" name="sku" errors={fe?.sku}>
          <Input id="sku" name="sku" defaultValue={product?.sku ?? ""} />
        </Field>
      </div>

      {isEdit ? (
        <Field label="GTIN" name="gtin" hint="The GTIN cannot change. Create a new product for a new size or variant.">
          <Input value={product!.gtin} disabled className="font-mono" />
        </Field>
      ) : (
        <div className="space-y-3 rounded-lg bg-slate-50 p-4">
          <div className="flex gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input type="radio" checked={gtinMode === "auto"} onChange={() => setGtinMode("auto")} disabled={!prefixes.length} />
              Assign GTIN automatically
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" checked={gtinMode === "manual"} onChange={() => setGtinMode("manual")} />
              Enter existing GTIN
            </label>
          </div>
          {gtinMode === "auto" ? (
            <Field label="From prefix" name="prefixId" errors={fe?.gtin}>
              <Select id="prefixId" name="prefixId">
                {prefixes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.prefix} ({p.kind}){p.label ? ` - ${p.label}` : ""}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <Field label="GTIN" name="gtin" errors={fe?.gtin} hint="8, 12, 13 or 14 digits including the check digit">
              <Input id="gtin" name="gtin" inputMode="numeric" className="font-mono" required />
            </Field>
          )}
          {!prefixes.length && (
            <p className="text-xs text-slate-500">Add a GS1 prefix in Settings to assign GTINs automatically.</p>
          )}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-4">
        <Field label="MRP (Rs.)" name="mrp" errors={fe?.mrp}>
          <Input id="mrp" name="mrp" type="number" step="0.01" min={0} defaultValue={product?.mrp ?? ""} />
        </Field>
        <Field label="Net quantity" name="netQuantity" errors={fe?.netQuantity}>
          <Input id="netQuantity" name="netQuantity" defaultValue={product?.netQuantity ?? ""} placeholder="100" />
        </Field>
        <Field label="Unit" name="unit" errors={fe?.unit}>
          <Select id="unit" name="unit" defaultValue={product?.unit ?? "g"}>
            {["g", "kg", "ml", "L", "pcs", "N", "m", "cm"].map((u) => (
              <option key={u}>{u}</option>
            ))}
          </Select>
        </Field>
        <Field label="HSN code" name="hsnCode" errors={fe?.hsnCode}>
          <Input id="hsnCode" name="hsnCode" inputMode="numeric" defaultValue={product?.hsnCode ?? ""} />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" name="category" errors={fe?.category}>
          <Input id="category" name="category" defaultValue={product?.category ?? ""} />
        </Field>
        <Field label="Country of origin" name="countryOfOrigin" errors={fe?.countryOfOrigin}>
          <Input id="countryOfOrigin" name="countryOfOrigin" defaultValue={product?.countryOfOrigin ?? "India"} />
        </Field>
        <Field label="Food mark" name="foodMark" errors={fe?.foodMark} hint="Printed on the label when selected">
          <Select id="foodMark" name="foodMark" defaultValue={product?.foodMark ?? ""}>
            <option value="">Not a food item</option>
            <option value="VEG">Veg</option>
            <option value="NON_VEG">Non-veg</option>
            <option value="EGG">Contains egg</option>
          </Select>
        </Field>
        <Field label="Units per carton" name="unitsPerCase" errors={fe?.unitsPerCase} hint="Printed on ITF-14 carton labels">
          <Input id="unitsPerCase" name="unitsPerCase" type="number" min={1} defaultValue={product?.unitsPerCase ?? ""} />
        </Field>
      </div>
      {clientBrands.length > 0 && (
        <Field label="Client brand" name="clientBrandId" errors={fe?.clientBrandId} hint="Printing shops: print this brand on the label">
          <Select id="clientBrandId" name="clientBrandId" defaultValue={product?.clientBrandId ?? ""}>
            <option value="">Our own company</option>
            {clientBrands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Field label="Ingredients" name="ingredients" errors={fe?.ingredients}>
        <Textarea id="ingredients" name="ingredients" rows={2} defaultValue={product?.ingredients ?? ""} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Allergens" name="allergens" errors={fe?.allergens}>
          <Input id="allergens" name="allergens" defaultValue={product?.allergens ?? ""} placeholder="Contains wheat, milk" />
        </Field>
        <Field label="Storage" name="storageInstructions" errors={fe?.storageInstructions}>
          <Input id="storageInstructions" name="storageInstructions" defaultValue={product?.storageInstructions ?? ""} placeholder="Store in a cool, dry place" />
        </Field>
      </div>
      <Field label="Nutrition" name="nutrition" errors={fe?.nutrition} hint="Per 100 g or per serve, as printed on the pack">
        <Textarea id="nutrition" name="nutrition" rows={2} defaultValue={product?.nutrition ?? ""} />
      </Field>
      <Field label="Product image" name="imageUrl" errors={fe?.imageUrl} hint="Upload a photo, or paste an image URL. Shown on the public scan page.">
        <Input id="imageUrl" name="imageUrl" defaultValue={product?.imageUrl ?? ""} placeholder="https://..." />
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
            const input = document.getElementById("imageUrl") as HTMLInputElement | null;
            if (res.ok && input && data.url) input.value = data.url;
          }}
        />
      </Field>
      <Field label="Description" name="description" errors={fe?.description}>
        <Textarea id="description" name="description" rows={3} defaultValue={product?.description ?? ""} />
      </Field>

      <Button disabled={pending}>{pending ? "Saving..." : isEdit ? "Save changes" : "Create product"}</Button>
    </form>
  );
}
