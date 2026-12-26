import { describe, expect, it } from "vitest";
import { buildQrPayload } from "./qr-payload";

describe("buildQrPayload", () => {
  it("adds https to a website link", () => {
    expect(buildQrPayload({ kind: "link", url: "example.com" })).toMatchObject({
      ok: true,
      kind: "link",
      data: "https://example.com/",
    });
  });

  it("builds a WhatsApp link from a 10-digit number", () => {
    expect(buildQrPayload({ kind: "whatsapp", phone: "98765 43210", message: "Hello" })).toMatchObject({
      ok: true,
      kind: "whatsapp",
      data: "https://wa.me/919876543210?text=Hello",
    });
  });

  it("builds a UPI payment string", () => {
    const result = buildQrPayload({
      kind: "upi",
      vpa: "shop@upi",
      name: "Kaveri Store",
      amount: "199.5",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toContain("pa=shop%40upi");
    expect(result.data).toContain("pn=Kaveri+Store");
    expect(result.data).toContain("am=199.50");
    expect(result.data).toContain("cu=INR");
  });

  it("keeps plain text as typed", () => {
    expect(buildQrPayload({ kind: "text", text: "  Batch BB261219  " })).toMatchObject({
      ok: true,
      data: "Batch BB261219",
    });
  });

  it("rejects an incomplete UPI ID", () => {
    expect(buildQrPayload({ kind: "upi", vpa: "shop" })).toMatchObject({
      ok: false,
    });
  });
});
