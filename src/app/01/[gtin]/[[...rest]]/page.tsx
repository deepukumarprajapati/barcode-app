import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

export const metadata: Metadata = { title: "Product verification", robots: { index: false } };

function parseQualifiers(rest: string[] | undefined) {
  const out: { batch?: string; serial?: string } = {};
  for (let i = 0; rest && i + 1 < rest.length; i += 2) {
    const value = decodeURIComponent(rest[i + 1]);
    if (rest[i] === "10") out.batch = value;
    if (rest[i] === "21") out.serial = value;
  }
  return out;
}

/**
 * GS1 Digital Link entry point (/01/{gtin}/10/{batch}/21/{serial}).
 * Redirects to the public product summary, keeping batch and serial, so every
 * product QR code shows the same redesigned page. The summary page records the scan.
 */
export default async function DigitalLinkPage({ params }: PageProps<"/01/[gtin]/[[...rest]]">) {
  const { gtin, rest } = await params;
  if (!/^\d{14}$/.test(gtin)) notFound();
  const { batch, serial } = parseQualifiers(rest);

  const query = new URLSearchParams();
  if (batch) query.set("batch", batch);
  if (serial) query.set("serial", serial);
  const qs = query.toString();
  redirect(`/summary/${gtin}${qs ? `?${qs}` : ""}`);
}
