"use server";

import { toDisplayGtin } from "@/lib/barcode/gtin";
import { parseScan } from "@/lib/barcode/scan-parse";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";

export interface CheckResult {
  tone: "green" | "amber" | "red";
  title: string;
  body: string;
  input: string;
  details: { label: string; value: string }[];
}

/** Today's date in India as YYYY-MM-DD, so expiry is judged on the local calendar day. */
function todayIst(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

/** Converts a stored DATE to YYMMDD (the GS1 AI 17 format). */
function toYymmdd(date: Date): string {
  const iso = date.toISOString().slice(0, 10);
  return iso.slice(2, 4) + iso.slice(5, 7) + iso.slice(8, 10);
}

/**
 * Staff check of a scanned code against this company's own records.
 * Unlike the public verification page, this does NOT record a consumer scan,
 * so warehouse and shop checks do not inflate scan analytics.
 */
export async function checkScan(input: string): Promise<CheckResult> {
  const { companyId } = await requireCompany();
  const text = input.trim().slice(0, 500);
  const parsed = parseScan(text);

  if (!parsed.gtin) {
    return {
      tone: "red",
      title: "Could not read this code",
      body: parsed.error ?? "Scan a GS1 barcode, GS1 QR code or retail barcode.",
      input: text,
      details: [],
    };
  }

  const product = await db.product.findFirst({
    where: { companyId, gtin: { in: [parsed.gtin, toDisplayGtin(parsed.gtin)] } },
    select: { id: true, name: true, gtin: true, netQuantity: true, unit: true },
  });
  if (!product) {
    return {
      tone: "red",
      title: "Not in your product list",
      body: "No product with this GTIN is registered in your account. It may belong to another brand, or the code may be copied.",
      input: text,
      details: [{ label: "GTIN", value: toDisplayGtin(parsed.gtin) }],
    };
  }

  const [batch, serialRecord] = await Promise.all([
    parsed.batch
      ? db.batch.findUnique({
          where: { productId_batchNo: { productId: product.id, batchNo: parsed.batch } },
        })
      : null,
    parsed.serial
      ? db.barcode.findFirst({ where: { companyId, productId: product.id, serial: parsed.serial } })
      : null,
  ]);

  const details: { label: string; value: string }[] = [
    { label: "Product", value: product.name },
    { label: "GTIN", value: toDisplayGtin(parsed.gtin) },
  ];
  if (product.netQuantity) details.push({ label: "Net quantity", value: `${product.netQuantity} ${product.unit ?? ""}`.trim() });
  if (parsed.batch) details.push({ label: "Batch", value: parsed.batch });
  if (batch?.expiry) details.push({ label: "Expiry (records)", value: batch.expiry.toLocaleDateString("en-IN", { timeZone: "UTC" }) });
  if (parsed.serial) details.push({ label: "Serial", value: parsed.serial });

  const base = { input: text, details };

  if (batch?.recalled || serialRecord?.recalled) {
    return {
      ...base,
      tone: "red",
      title: "Recalled",
      body: "This batch or serial has been recalled. Do not sell or use it.",
    };
  }
  if (parsed.serial && !serialRecord) {
    return {
      ...base,
      tone: "red",
      title: "Serial not issued by your account",
      body: "This serial number was not printed by your account for this product. Treat the item as suspicious.",
    };
  }
  if (parsed.batch && !batch) {
    return {
      ...base,
      tone: "amber",
      title: "Batch not found",
      body: `Batch ${parsed.batch} is not recorded for this product. Check the batch number on the pack.`,
    };
  }
  if (serialRecord?.batchId && batch && serialRecord.batchId !== batch.id) {
    return {
      ...base,
      tone: "amber",
      title: "Serial belongs to a different batch",
      body: "The serial number was printed for another batch than the one on this code.",
    };
  }
  if (batch?.expiry && parsed.expiry && toYymmdd(batch.expiry) !== parsed.expiry) {
    return {
      ...base,
      tone: "amber",
      title: "Expiry does not match records",
      body: "The expiry date encoded in this code differs from the batch record. Verify the pack before use.",
    };
  }
  if (batch?.expiry && batch.expiry.toISOString().slice(0, 10) < todayIst()) {
    return {
      ...base,
      tone: "amber",
      title: "Expired",
      body: `This batch expired on ${batch.expiry.toLocaleDateString("en-IN", { timeZone: "UTC" })}. Do not sell or use it.`,
    };
  }

  if (parsed.serial) {
    return { ...base, tone: "green", title: "Genuine - serial registered", body: `Serial ${parsed.serial} is registered for ${product.name}.` };
  }
  return {
    ...base,
    tone: "green",
    title: "Product found",
    body: parsed.batch
      ? "Product and batch are registered. Scan a serialised QR code to check an individual unit."
      : "Product is registered in your account.",
  };
}
