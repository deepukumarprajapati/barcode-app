export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const { assertConfig } = await import("@/lib/config");
  const config = assertConfig();
  console.log(`LabelForge started in ${config.appEnv}`);
}
