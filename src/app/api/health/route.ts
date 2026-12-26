import { getConfig } from "@/lib/config";
import { db } from "@/lib/db";

export async function GET() {
  const config = getConfig();
  try {
    await db.$queryRaw`SELECT 1`;
    return Response.json({
      ok: true,
      env: config.appEnv,
    });
  } catch {
    return Response.json(
      {
        ok: false,
        env: config.appEnv,
      },
      { status: 503 },
    );
  }
}
