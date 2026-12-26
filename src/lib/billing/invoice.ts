import "server-only";
import { jsPDF } from "jspdf";
import { PLANS } from "./plans";
import type { PlanTier } from "@/generated/prisma/browser";

export function buildInvoicePdf(input: {
  invoiceNo: string;
  paidAt: Date;
  plan: PlanTier;
  planName?: string;
  amountPaise: number;
  company: { name: string; gstin: string | null; address: string | null; city: string | null; state: string | null; pincode: string | null };
}): ArrayBuffer {
  const sellerGstin = process.env.SELLER_GSTIN?.trim();
  const sellerName = process.env.SELLER_NAME?.trim() || "LabelForge";
  const sellerAddress = process.env.SELLER_ADDRESS?.trim() || "";
  const taxInvoice = Boolean(sellerGstin);
  const total = input.amountPaise / 100;
  const taxable = taxInvoice ? Math.round((total / 1.18) * 100) / 100 : total;
  const gst = taxInvoice ? Math.round((total - taxable) * 100) / 100 : 0;

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(taxInvoice ? "Tax invoice" : "Payment receipt", 20, 24);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(sellerName, 20, 34);
  if (sellerAddress) doc.text(sellerAddress, 20, 40);
  if (sellerGstin) doc.text(`GSTIN: ${sellerGstin}`, 20, 46);

  doc.text(`No. ${input.invoiceNo}`, 140, 24);
  doc.text(`Date: ${input.paidAt.toLocaleDateString("en-IN")}`, 140, 30);

  doc.setFont("helvetica", "bold");
  doc.text("Bill to", 20, 62);
  doc.setFont("helvetica", "normal");
  doc.text(input.company.name, 20, 68);
  const addr = [input.company.address, input.company.city, input.company.state, input.company.pincode].filter(Boolean).join(", ");
  if (addr) doc.text(addr, 20, 74, { maxWidth: 170 });
  if (input.company.gstin) doc.text(`GSTIN: ${input.company.gstin}`, 20, 86);

  doc.text(`LabelForge ${input.planName?.trim() || PLANS[input.plan].name} plan, 1 month`, 20, 104);
  if (taxInvoice) {
    doc.text(`Taxable value: Rs. ${taxable.toFixed(2)}`, 20, 114);
    doc.text(`GST 18%: Rs. ${gst.toFixed(2)}`, 20, 120);
  }
  doc.setFont("helvetica", "bold");
  doc.text(`Total paid: Rs. ${total.toFixed(2)}`, 20, 130);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(
    taxInvoice
      ? "Amount is inclusive of GST. SAC 998314."
      : "This is a payment receipt. A GST tax invoice is issued when the seller GSTIN is configured.",
    20,
    142,
  );
  return doc.output("arraybuffer");
}
