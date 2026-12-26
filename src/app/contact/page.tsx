import type { Metadata } from "next";
import { LegalShell } from "../(marketing)/legal-shell";

export const metadata: Metadata = { title: "Contact", alternates: { canonical: "/contact" } };

export default function ContactPage() {
  const phone = process.env.NEXT_PUBLIC_SUPPORT_PHONE?.trim();
  const whatsapp = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.trim();
  return (
    <LegalShell title="Contact">
      <p>For product setup, billing or label questions, reach us on WhatsApp or phone.</p>
      {phone && (
        <p>
          Phone:{" "}
          <a className="text-indigo-600 hover:underline" href={`tel:${phone}`}>
            {phone}
          </a>
        </p>
      )}
      {whatsapp && (
        <p>
          WhatsApp:{" "}
          <a className="text-indigo-600 hover:underline" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">
            Chat with support
          </a>
        </p>
      )}
      {!phone && !whatsapp && <p>Support contact details will appear here once they are configured.</p>}
    </LegalShell>
  );
}
