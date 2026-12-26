import type { Metadata } from "next";
import { LegalShell } from "../(marketing)/legal-shell";

export const metadata: Metadata = { title: "Terms of Use", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return (
    <LegalShell title="Terms of Use">
      <p>LabelForge is software for creating barcodes, printing labels and publishing product verification pages.</p>
      <p>
        You are responsible for the product details you publish, including MRP, dates and manufacturer information, and
        for using GTINs you are entitled to use. A GS1 company prefix must come from GS1 India if you sell through retail
        chains that require it.
      </p>
      <p>Plans renew for the period you pay for. The free Starter plan has the limits shown on the pricing page.</p>
      <p>Do not use the service to publish false product claims or to interfere with other customers&apos; accounts.</p>
      <p>We may suspend an account that breaks these terms. You can stop using the service and delete the account at any time.</p>
    </LegalShell>
  );
}
