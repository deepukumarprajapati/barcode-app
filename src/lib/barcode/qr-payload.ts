export const QR_KINDS = ["link", "whatsapp", "upi", "text"] as const;
export type QrKind = (typeof QR_KINDS)[number];

export const QR_KIND_LABELS: Record<QrKind, string> = {
  link: "Link",
  whatsapp: "WhatsApp",
  upi: "UPI",
  text: "Text",
};

export const MAX_QR_DATA = 800;

export type QrPayloadInput = {
  kind?: unknown;
  url?: unknown;
  phone?: unknown;
  message?: unknown;
  vpa?: unknown;
  name?: unknown;
  amount?: unknown;
  text?: unknown;
};

export type QrPayloadResult =
  | { ok: true; kind: QrKind; data: string; title: string; summary: string }
  | { ok: false; errors: string[] };

function clip(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function isQrKind(value: unknown): value is QrKind {
  return typeof value === "string" && (QR_KINDS as readonly string[]).includes(value);
}

function normalizeLink(raw: string): QrPayloadResult {
  if (!raw) return { ok: false, errors: ["Enter a website link."] };
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return { ok: false, errors: ["Use a website link that starts with http or https."] };
    }
    if (!url.hostname) return { ok: false, errors: ["Enter a valid website link."] };
    const data = url.toString();
    if (data.length > MAX_QR_DATA) return { ok: false, errors: ["This link is too long for a QR code."] };
    return { ok: true, kind: "link", data, title: "Website", summary: data };
  } catch {
    return { ok: false, errors: ["Enter a valid website link."] };
  }
}

function normalizeWhatsApp(phoneRaw: string, messageRaw: string): QrPayloadResult {
  if (!phoneRaw) return { ok: false, errors: ["Enter a WhatsApp mobile number."] };
  let digits = phoneRaw.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10) {
    if (!/^[6-9]/.test(digits)) return { ok: false, errors: ["Enter a 10-digit Indian mobile number."] };
    digits = `91${digits}`;
  } else if (digits.length === 12 && digits.startsWith("91")) {
    if (!/^91[6-9]/.test(digits)) return { ok: false, errors: ["Enter a 10-digit Indian mobile number."] };
  } else if (phoneRaw.trim().startsWith("+") && digits.length >= 10 && digits.length <= 15) {
    // Keep an international number entered with a country code.
  } else {
    return { ok: false, errors: ["Enter a 10-digit Indian mobile number, with or without 91."] };
  }

  const message = messageRaw.slice(0, 300);
  const data = message ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : `https://wa.me/${digits}`;
  if (data.length > MAX_QR_DATA) return { ok: false, errors: ["This WhatsApp message is too long for a QR code."] };
  return {
    ok: true,
    kind: "whatsapp",
    data,
    title: "WhatsApp",
    summary: message ? `+${digits} · ${message}` : `+${digits}`,
  };
}

function normalizeUpi(vpaRaw: string, nameRaw: string, amountRaw: string): QrPayloadResult {
  const vpa = vpaRaw.toLowerCase();
  if (!vpa) return { ok: false, errors: ["Enter a UPI ID."] };
  if (!/^[a-z0-9._-]{2,256}@[a-z][a-z0-9.-]{1,63}$/.test(vpa)) {
    return { ok: false, errors: ["Enter a UPI ID such as name@bank."] };
  }

  const params = new URLSearchParams();
  params.set("pa", vpa);
  const name = nameRaw.slice(0, 50);
  if (name) params.set("pn", name);
  if (amountRaw) {
    if (!/^\d+(\.\d{1,2})?$/.test(amountRaw) || Number(amountRaw) <= 0) {
      return { ok: false, errors: ["Enter an amount in rupees, such as 199 or 199.50."] };
    }
    params.set("am", Number(amountRaw).toFixed(2));
    params.set("cu", "INR");
  }

  const data = `upi://pay?${params.toString()}`;
  const summary = [vpa, name, amountRaw ? `Rs. ${Number(amountRaw).toFixed(2)}` : ""].filter(Boolean).join(" · ");
  return { ok: true, kind: "upi", data, title: "UPI payment", summary };
}

function normalizeText(raw: string): QrPayloadResult {
  if (!raw) return { ok: false, errors: ["Enter the text to put in the QR code."] };
  if (raw.length > MAX_QR_DATA) return { ok: false, errors: ["This text is too long for a QR code."] };
  return { ok: true, kind: "text", data: raw, title: "Text", summary: raw };
}

/** Builds the exact string a phone should read from the QR code. */
export function buildQrPayload(input: QrPayloadInput): QrPayloadResult {
  if (!isQrKind(input.kind)) return { ok: false, errors: ["Choose link, WhatsApp, UPI, or text."] };
  switch (input.kind) {
    case "link":
      return normalizeLink(clip(input.url, MAX_QR_DATA));
    case "whatsapp":
      return normalizeWhatsApp(clip(input.phone, 32), clip(input.message, 300));
    case "upi":
      return normalizeUpi(clip(input.vpa, 80), clip(input.name, 50), clip(input.amount, 12));
    case "text":
      return normalizeText(clip(input.text, MAX_QR_DATA + 1));
  }
}
