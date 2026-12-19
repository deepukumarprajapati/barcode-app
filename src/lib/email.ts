import "server-only";

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
}

export type SendResult = { mode: "sent" } | { mode: "logged" };

/**
 * Sends email through Resend when RESEND_API_KEY is set.
 * Without it, the email is written to the server log so the flow can be tested locally.
 */
export async function sendEmail(email: OutgoingEmail): Promise<SendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.log(`\n[email not sent - set RESEND_API_KEY]\nTo: ${email.to}\nSubject: ${email.subject}\n${email.text}\n`);
    return { mode: "logged" };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM ?? "LabelForge <no-reply@labelforge.in>",
      to: email.to,
      subject: email.subject,
      text: email.text,
    }),
  });
  if (!res.ok) throw new Error(`Email delivery failed (${res.status})`);
  return { mode: "sent" };
}
