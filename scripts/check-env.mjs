import { loadAppEnv } from "./load-env.mjs";

const requestedEnv = process.argv[2] ?? "auto";
const appEnv = loadAppEnv(requestedEnv);

function trim(value) {
  return value?.trim() ?? "";
}

function isLocalUrl(url) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return true;
  }
}

const errors = [];
const warnings = [];
const appUrl = (trim(process.env.APP_URL) || "http://localhost:3000").replace(/\/+$/, "");
const deployed = appEnv !== "dev";

if (!trim(process.env.DATABASE_URL)) errors.push("DATABASE_URL is required");
if (trim(process.env.SESSION_SECRET).length < 32) errors.push("SESSION_SECRET must be set and at least 32 characters");
if (!trim(process.env.APP_URL)) errors.push("APP_URL is required");

if (deployed) {
  if (!appUrl.startsWith("https://")) errors.push(`${appEnv} requires APP_URL to use https://`);
  if (isLocalUrl(appUrl)) errors.push(`${appEnv} APP_URL cannot be localhost`);
}

if (appEnv === "production" || appEnv === "staging") {
  if (!trim(process.env.RESEND_API_KEY)) warnings.push("RESEND_API_KEY is unset, so invite and reset emails will not be sent");
  if (!trim(process.env.RAZORPAY_KEY_ID) || !trim(process.env.RAZORPAY_KEY_SECRET)) {
    warnings.push("Razorpay keys are unset, so billing stays in local test mode");
  }
  if (!trim(process.env.SELLER_GSTIN)) warnings.push("SELLER_GSTIN is unset, so receipts stay payment receipts");
}

if (errors.length > 0) {
  console.error(`LabelForge ${appEnv} configuration is incomplete:`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`LabelForge ${appEnv} configuration looks usable.`);
for (const warning of warnings) console.warn(`- ${warning}`);
