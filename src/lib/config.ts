export const APP_ENVS = ["dev", "qa", "staging", "production"] as const;

export type AppEnv = (typeof APP_ENVS)[number];

export interface AppConfig {
  appEnv: AppEnv;
  nodeEnv: string;
  appUrl: string;
  databaseUrl: string;
  sessionSecret: string;
  uploadDir: string;
  awsRegion: string;
  supportPhone: string;
  whatsappNumber: string;
  cookieSecure: boolean;
  allowIndexing: boolean;
  allowSeed: boolean;
  requireHttps: boolean;
}

export interface ConfigIssue {
  level: "error" | "warning";
  message: string;
}

const ENV_ALIASES: Record<string, AppEnv> = {
  dev: "dev",
  development: "dev",
  local: "dev",
  qa: "qa",
  staging: "staging",
  stage: "staging",
  production: "production",
  prod: "production",
  live: "production",
};

function trim(value: string | undefined): string {
  return value?.trim() ?? "";
}

export function resolveAppEnv(
  value: string | undefined = process.env.APP_ENV,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): AppEnv {
  const raw = trim(value).toLowerCase();
  if (raw) {
    const resolved = ENV_ALIASES[raw];
    if (!resolved) {
      throw new Error(`APP_ENV must be one of: ${APP_ENVS.join(", ")}`);
    }
    return resolved;
  }
  return nodeEnv === "production" ? "production" : "dev";
}

export function supportContact(env: Record<string, string | undefined> = process.env) {
  const phone = trim(env.SUPPORT_PHONE) || trim(env.NEXT_PUBLIC_SUPPORT_PHONE);
  const whatsapp = (trim(env.WHATSAPP_NUMBER) || trim(env.NEXT_PUBLIC_WHATSAPP_NUMBER)).replace(/\D/g, "");
  return { phone, whatsapp };
}

export function getConfig(env: Record<string, string | undefined> = process.env): AppConfig {
  const appEnv = resolveAppEnv(env.APP_ENV, env.NODE_ENV);
  const appUrl = (trim(env.APP_URL) || "http://localhost:3000").replace(/\/+$/, "");
  const deployed = appEnv !== "dev";
  return {
    appEnv,
    nodeEnv: env.NODE_ENV ?? "development",
    appUrl,
    databaseUrl: trim(env.DATABASE_URL),
    sessionSecret: trim(env.SESSION_SECRET),
    uploadDir: trim(env.UPLOAD_DIR) || "uploads",
    awsRegion: trim(env.AWS_REGION),
    supportPhone: supportContact(env).phone,
    whatsappNumber: supportContact(env).whatsapp,
    cookieSecure: appUrl.startsWith("https://"),
    allowIndexing: appEnv === "production",
    allowSeed: appEnv === "dev" || appEnv === "qa" || trim(env.ALLOW_SEED) === "true",
    requireHttps: deployed,
  };
}

function isLocalUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return true;
  }
}

export function inspectConfig(env: Record<string, string | undefined> = process.env): ConfigIssue[] {
  const issues: ConfigIssue[] = [];
  let config: AppConfig;
  try {
    config = getConfig(env);
  } catch (error) {
    return [{ level: "error", message: error instanceof Error ? error.message : "Invalid APP_ENV" }];
  }

  if (!config.databaseUrl) issues.push({ level: "error", message: "DATABASE_URL is required" });
  if (config.sessionSecret.length < 32) {
    issues.push({ level: "error", message: "SESSION_SECRET must be set and at least 32 characters" });
  }
  if (!trim(env.APP_URL)) issues.push({ level: "error", message: "APP_URL is required" });

  if (config.requireHttps) {
    if (!config.appUrl.startsWith("https://")) {
      issues.push({ level: "error", message: `${config.appEnv} requires APP_URL to use https://` });
    }
    if (isLocalUrl(config.appUrl)) {
      issues.push({ level: "error", message: `${config.appEnv} APP_URL cannot be localhost` });
    }
  }

  if (config.appEnv === "production" || config.appEnv === "staging") {
    if (!trim(env.RESEND_API_KEY)) {
      issues.push({ level: "warning", message: "RESEND_API_KEY is unset, so invite and reset emails will not be sent" });
    }
    if (!trim(env.RAZORPAY_KEY_ID) || !trim(env.RAZORPAY_KEY_SECRET)) {
      issues.push({ level: "warning", message: "Razorpay keys are unset, so billing stays in local test mode" });
    }
    if (!trim(env.SELLER_GSTIN)) {
      issues.push({ level: "warning", message: "SELLER_GSTIN is unset, so receipts stay payment receipts" });
    }
  }

  if (config.appEnv === "production" && trim(env.ALLOW_SEED) === "true") {
    issues.push({ level: "warning", message: "ALLOW_SEED=true on production will seed demo accounts" });
  }

  return issues;
}

export function assertConfig(env: Record<string, string | undefined> = process.env): AppConfig {
  const issues = inspectConfig(env);
  const errors = issues.filter((issue) => issue.level === "error");
  if (errors.length > 0) {
    throw new Error(errors.map((issue) => issue.message).join("; "));
  }
  for (const warning of issues.filter((issue) => issue.level === "warning")) {
    console.warn(`[config] ${warning.message}`);
  }
  return getConfig(env);
}
