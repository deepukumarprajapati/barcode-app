import { readFile } from "node:fs/promises";
import path from "node:path";
import { getConfig } from "@/lib/config";

const TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export async function GET(_request: Request, context: { params: Promise<{ companyId: string; file: string }> }) {
  const { companyId, file } = await context.params;
  if (!/^[a-z0-9]+$/i.test(companyId) || !/^[a-f0-9]+\.(jpg|png|webp)$/.test(file)) {
    return new Response("Not found", { status: 404 });
  }
  const ext = file.split(".").pop()!;
  try {
    const bytes = await readFile(path.join(process.cwd(), getConfig().uploadDir, companyId, file));
    return new Response(bytes, {
      headers: { "Content-Type": TYPES[ext], "Cache-Control": "public, max-age=86400" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
