import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

// Staff can ask the server to open a link, so it must never reach inside our
// own network: https only, default port, public addresses, redirects re-checked.
export function isPublicIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number) as [number, number];
    return !(a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19)));
  }
  const v = ip.toLowerCase();
  // Global unicast only, and not the v4-mapped, NAT64 or 6to4 ranges that can hide a private v4.
  return isIP(ip) === 6 && /^[23]/.test(v) && !v.startsWith("2002:") && !v.startsWith("2001:0:") && !v.startsWith("2001::");
}
export type LinkResult = { ok: boolean; status: string; finalHost?: string };
export async function checkLink(url: string, hops = 4): Promise<LinkResult> {
  let u: URL;
  try { u = new URL(url); } catch { return { ok: false, status: "Not a valid link" }; }
  if (u.protocol !== "https:" || u.port || u.username || isIP(u.hostname.replace(/[[\]]/g, ""))) return { ok: false, status: "Only plain https links can be checked" };
  try {
    const addrs = await lookup(u.hostname, { all: true });
    if (!addrs.length || !addrs.every((a) => isPublicIp(a.address))) return { ok: false, status: "That address can't be checked" };
    const res = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(12_000), headers: { "user-agent": "Mozilla/5.0 EpicenterLinkCheck" } });
    await res.body?.cancel();
    const next = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && next) return hops > 0 ? checkLink(new URL(next, u).toString(), hops - 1) : { ok: false, status: "Too many redirects" };
    if (res.ok) return { ok: true, status: "Opens", finalHost: u.hostname };
    return { ok: false, status: res.status === 403 || res.status === 429 ? "The site refuses automated checks. Open it yourself." : `Responded ${res.status}`, finalHost: u.hostname };
  } catch { return { ok: false, status: "Didn't respond" }; }
}
