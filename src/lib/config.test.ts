import { describe, expect, it } from "vitest";
import { assertConfig, getConfig, inspectConfig, resolveAppEnv, supportContact } from "./config";

const base = {
  DATABASE_URL: "postgresql://barcode:barcode@localhost:5433/barcode?schema=public",
  SESSION_SECRET: "12345678901234567890123456789012",
  APP_URL: "http://localhost:3000",
};

describe("resolveAppEnv", () => {
  it("maps aliases and defaults", () => {
    expect(resolveAppEnv("development", "development")).toBe("dev");
    expect(resolveAppEnv("stage", "production")).toBe("staging");
    expect(resolveAppEnv("prod", "production")).toBe("production");
    expect(resolveAppEnv("", "production")).toBe("production");
    expect(resolveAppEnv(undefined, "development")).toBe("dev");
  });

  it("rejects unknown names", () => {
    expect(() => resolveAppEnv("uat", "production")).toThrow(/APP_ENV/);
  });
});

describe("getConfig", () => {
  it("keeps local http cookies and indexing rules", () => {
    const config = getConfig({ ...base, APP_ENV: "dev", NODE_ENV: "development" });
    expect(config.cookieSecure).toBe(false);
    expect(config.allowIndexing).toBe(false);
    expect(config.allowSeed).toBe(true);
  });

  it("requires https behaviour for deployed environments", () => {
    const config = getConfig({
      ...base,
      APP_ENV: "qa",
      APP_URL: "https://qa.example.test",
      NODE_ENV: "production",
    });
    expect(config.cookieSecure).toBe(true);
    expect(config.allowIndexing).toBe(false);
    expect(config.allowSeed).toBe(true);
  });

  it("indexes only production and blocks seed unless allowed", () => {
    const config = getConfig({
      ...base,
      APP_ENV: "production",
      APP_URL: "https://app.example.test",
      NODE_ENV: "production",
    });
    expect(config.allowIndexing).toBe(true);
    expect(config.allowSeed).toBe(false);
  });
});

describe("inspectConfig", () => {
  it("allows local dev http", () => {
    expect(inspectConfig({ ...base, APP_ENV: "dev" }).filter((issue) => issue.level === "error")).toEqual([]);
  });

  it("rejects localhost https gaps on staging", () => {
    const errors = inspectConfig({ ...base, APP_ENV: "staging", NODE_ENV: "production" })
      .filter((issue) => issue.level === "error")
      .map((issue) => issue.message);
    expect(errors.some((message) => message.includes("https://"))).toBe(true);
    expect(errors.some((message) => message.includes("localhost"))).toBe(true);
  });

  it("warns when production go-live keys are missing", () => {
    const warnings = inspectConfig({
      ...base,
      APP_ENV: "production",
      APP_URL: "https://app.example.test",
      NODE_ENV: "production",
    })
      .filter((issue) => issue.level === "warning")
      .map((issue) => issue.message);
    expect(warnings.length).toBeGreaterThan(0);
    expect(() =>
      assertConfig({
        ...base,
        APP_ENV: "production",
        APP_URL: "https://app.example.test",
        NODE_ENV: "production",
      }),
    ).not.toThrow();
  });
});

describe("supportContact", () => {
  it("prefers runtime server values and keeps the public fallback", () => {
    expect(
      supportContact({
        SUPPORT_PHONE: "+910000000000",
        NEXT_PUBLIC_SUPPORT_PHONE: "+911111111111",
        WHATSAPP_NUMBER: "910000000000",
      }),
    ).toEqual({ phone: "+910000000000", whatsapp: "910000000000" });
    expect(supportContact({ NEXT_PUBLIC_SUPPORT_PHONE: " +911111111111 ", NEXT_PUBLIC_WHATSAPP_NUMBER: "91-111" })).toEqual({
      phone: "+911111111111",
      whatsapp: "91111",
    });
  });
});
