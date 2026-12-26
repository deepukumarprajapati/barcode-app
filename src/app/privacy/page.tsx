import type { Metadata } from "next";
import { LegalShell } from "../(marketing)/legal-shell";

export const metadata: Metadata = { title: "Privacy Policy", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return (
    <LegalShell title="Privacy Policy">
      <p>LabelForge stores the account, product, batch, label and scan records needed to run the service.</p>
      <p>
        We use your email to sign you in, send invites and password-reset links, and contact you about the account.
        Payment card details are handled by Razorpay and are not stored on our servers.
      </p>
      <p>
        A public product page records a scan event with the time, browser user agent, and an approximate city looked up
        from the network address. The network address itself is not stored. Search-engine crawlers are not recorded as
        scans. A customer can also send a product report, which may include an optional phone number or email.
      </p>
      <p>
        You can export your company data from Settings, and the owner can delete the account. We keep records only while
        the account is active, unless the law requires us to keep a payment record.
      </p>
      <p>Questions: use the Contact page.</p>
    </LegalShell>
  );
}
