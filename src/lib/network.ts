import os from "node:os";

export interface NetworkAddress {
  name: string;
  address: string;
  family: string | number;
  internal: boolean;
}

/** Adapters that are virtual or tunnels and are never reachable from a phone on the Wi-Fi. */
const VIRTUAL_ADAPTER = /vethernet|wsl|hyper-v|docker|virtualbox|vmware|vmnet|loopback|bluetooth|virtual|tailscale|zerotier|tap|tun/i;
/** Adapter names that usually carry the real LAN connection. */
const PHYSICAL_ADAPTER = /wi-?fi|wlan|ethernet|^eth|^en\d/i;

function isIPv4(a: NetworkAddress): boolean {
  return a.family === "IPv4" || a.family === 4;
}

function addressRank(ip: string): number {
  if (ip.startsWith("192.168.")) return 0;
  if (ip.startsWith("10.")) return 1;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return 2;
  return 3;
}

/** Picks the most likely LAN IPv4 address from a list of interfaces (pure, so it can be tested). */
export function pickLanIp(addresses: NetworkAddress[]): string | null {
  const usable = addresses.filter(
    (a) => isIPv4(a) && !a.internal && !a.address.startsWith("169.254.") && !VIRTUAL_ADAPTER.test(a.name),
  );
  const sorted = [...usable].sort((a, b) => {
    const physical = Number(!PHYSICAL_ADAPTER.test(a.name)) - Number(!PHYSICAL_ADAPTER.test(b.name));
    return physical || addressRank(a.address) - addressRank(b.address);
  });
  return sorted[0]?.address ?? null;
}

/** True when the hostname is localhost, loopback, or a private LAN IP (not a public domain). */
export function isLocalHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return (
    h === "localhost" ||
    h === "127.0.0.1" ||
    h === "0.0.0.0" ||
    h === "::1" ||
    h.startsWith("192.168.") ||
    h.startsWith("10.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h)
  );
}

/** The machine's LAN IPv4 address on the real Wi-Fi/Ethernet adapter, or null if offline. */
export function getLanIp(): string | null {
  const list: NetworkAddress[] = [];
  for (const [name, entries] of Object.entries(os.networkInterfaces())) {
    for (const e of entries ?? []) {
      list.push({ name, address: e.address, family: e.family, internal: e.internal });
    }
  }
  return pickLanIp(list);
}
