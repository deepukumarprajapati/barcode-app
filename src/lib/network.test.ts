import { describe, expect, it } from "vitest";
import { isLocalHost, pickLanIp, type NetworkAddress } from "./network";

const v4 = (name: string, address: string, internal = false): NetworkAddress => ({
  name,
  address,
  family: "IPv4",
  internal,
});

describe("pickLanIp", () => {
  it("ignores the WSL virtual adapter and uses Wi-Fi", () => {
    expect(
      pickLanIp([v4("vEthernet (WSL (Hyper-V firewall))", "172.23.80.1"), v4("Wi-Fi", "192.168.1.14")]),
    ).toBe("192.168.1.14");
  });

  it("uses Wi-Fi even when it is on a 10.x or 172.x network", () => {
    expect(pickLanIp([v4("vEthernet (Default Switch)", "192.168.50.1"), v4("Wi-Fi", "10.0.0.7")])).toBe("10.0.0.7");
    expect(pickLanIp([v4("Wi-Fi", "172.20.10.3")])).toBe("172.20.10.3");
  });

  it("prefers 192.168 over 10 over 172 among physical adapters", () => {
    expect(pickLanIp([v4("Ethernet", "10.1.1.5"), v4("Wi-Fi", "192.168.0.9")])).toBe("192.168.0.9");
  });

  it("skips loopback, link-local, IPv6 and virtual/tunnel adapters", () => {
    expect(
      pickLanIp([
        v4("Loopback Pseudo-Interface 1", "127.0.0.1", true),
        v4("Wi-Fi", "169.254.10.10"),
        { name: "Wi-Fi", address: "fe80::1", family: "IPv6", internal: false },
        v4("Tailscale", "100.101.102.103"),
        v4("Docker", "172.17.0.1"),
      ]),
    ).toBeNull();
  });

  it("accepts numeric family values from newer Node versions", () => {
    expect(pickLanIp([{ name: "Wi-Fi", address: "192.168.1.20", family: 4, internal: false }])).toBe("192.168.1.20");
  });

  it("falls back to another physical adapter when Wi-Fi is absent", () => {
    expect(pickLanIp([v4("Ethernet 2", "192.168.2.44")])).toBe("192.168.2.44");
  });
});

describe("isLocalHost", () => {
  it("recognises localhost and private LAN IPs as local", () => {
    expect(isLocalHost("localhost")).toBe(true);
    expect(isLocalHost("127.0.0.1")).toBe(true);
    expect(isLocalHost("192.168.1.14")).toBe(true);
    expect(isLocalHost("10.0.0.5")).toBe(true);
    expect(isLocalHost("172.20.10.2")).toBe(true);
  });

  it("recognises public domains as production", () => {
    expect(isLocalHost("labelforge.in")).toBe(false);
    expect(isLocalHost("app.jivanyaenterprises.in")).toBe(false);
  });
});
