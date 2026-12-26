import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

const ALIASES = {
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

export function resolveAppEnv(value = process.env.APP_ENV, nodeEnv = process.env.NODE_ENV) {
  const raw = (value ?? "").trim().toLowerCase();
  if (raw) {
    const resolved = ALIASES[raw];
    if (!resolved) throw new Error("APP_ENV must be one of: dev, qa, staging, production");
    return resolved;
  }
  return nodeEnv === "production" ? "production" : "dev";
}

export function loadAppEnv(requestedEnv, cwd = process.cwd()) {
  const locked = new Set(Object.keys(process.env));
  const appEnv =
    requestedEnv && requestedEnv !== "auto" ? resolveAppEnv(requestedEnv, process.env.NODE_ENV) : resolveAppEnv();
  const files = [".env", ".env.local", `.env.${appEnv}`, `.env.${appEnv}.local`];

  for (const file of files) {
    const full = path.join(cwd, file);
    if (!fs.existsSync(full)) continue;
    const parsed = dotenv.parse(fs.readFileSync(full));
    for (const [key, value] of Object.entries(parsed)) {
      if (!locked.has(key)) process.env[key] = value;
    }
  }

  process.env.APP_ENV = requestedEnv && requestedEnv !== "auto" ? appEnv : process.env.APP_ENV || appEnv;
  return resolveAppEnv(process.env.APP_ENV, process.env.NODE_ENV);
}
