import { spawn } from "node:child_process";
import { loadAppEnv } from "./load-env.mjs";

const [requestedEnv, command, ...args] = process.argv.slice(2);

if (!requestedEnv || !command) {
  console.error("Usage: node scripts/with-env.mjs <dev|qa|staging|production|auto> <command> [...args]");
  process.exit(1);
}

const appEnv = loadAppEnv(requestedEnv);
if (command === "next" && args[0] === "dev") process.env.NODE_ENV = "development";
if (command === "next" && (args[0] === "start" || args[0] === "build")) process.env.NODE_ENV = "production";

console.log(`LabelForge environment: ${appEnv}`);

const child = spawn(command, args, {
  stdio: "inherit",
  shell: true,
  env: process.env,
});

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
