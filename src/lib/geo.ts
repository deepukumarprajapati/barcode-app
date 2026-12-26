import "server-only";

export interface ScanPlace {
  city: string | null;
  region: string | null;
  country: string | null;
}

function isPrivateIp(ip: string): boolean {
  if (ip === "127.0.0.1" || ip === "::1" || ip.startsWith("10.") || ip.startsWith("192.168.")) return true;
  if (ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("fe80:")) return true;
  const match = /^172\.(\d+)\./.exec(ip);
  if (!match) return false;
  const second = Number(match[1]);
  return second >= 16 && second <= 31;
}

/** Looks up an approximate city for a public IP. The IP itself is not stored. */
export async function lookupScanPlace(ip: string | null): Promise<ScanPlace> {
  const empty = { city: null, region: null, country: null };
  if (!ip || isPrivateIp(ip)) return empty;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 800);
  try {
    const res = await fetch(`http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,city,regionName,country`, {
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) return empty;
    const data = (await res.json()) as { status?: string; city?: string; regionName?: string; country?: string };
    if (data.status !== "success") return empty;
    return {
      city: data.city?.slice(0, 80) || null,
      region: data.regionName?.slice(0, 80) || null,
      country: data.country?.slice(0, 80) || null,
    };
  } catch {
    return empty;
  } finally {
    clearTimeout(timer);
  }
}

export function clientIp(headerList: Headers): string | null {
  const forwarded = headerList.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headerList.get("x-real-ip") || null;
}
