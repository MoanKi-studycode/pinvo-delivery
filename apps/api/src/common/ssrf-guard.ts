import dns from 'node:dns/promises';
import net from 'node:net';
import { ErrorCode } from '@sme/shared-contracts';
import { env } from '../config/env.js';
import { AppError } from './errors.js';

export interface DnsAddress {
  address: string;
  family: number;
}

export interface SsrfGuardOptions {
  allowedDomains?: readonly string[];
  maxRedirects?: number;
  timeoutMs?: number;
  dnsLookup?: (hostname: string) => Promise<DnsAddress[]>;
  fetchImpl?: typeof fetch;
}

const REDIRECT_STATUS_CODES = new Set([301, 302, 303, 307, 308]);

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }

  const a = parts[0]!;
  const b = parts[1]!;

  // 0.0.0.0/8 (this network)
  if (a === 0) return true;
  // 10.0.0.0/8 (RFC1918 private)
  if (a === 10) return true;
  // 100.64.0.0/10 (Carrier-grade NAT)
  if (a === 100 && b >= 64 && b <= 127) return true;
  // 127.0.0.0/8 (loopback)
  if (a === 127) return true;
  // 169.254.0.0/16 (link-local & cloud metadata 169.254.169.254)
  if (a === 169 && b === 254) return true;
  // 172.16.0.0/12 (RFC1918 private)
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.0.0.0/24 & 192.0.2.0/24 (IETF protocol & TEST-NET-1)
  if (a === 192 && b === 0 && (parts[2] === 0 || parts[2] === 2)) return true;
  // 192.168.0.0/16 (RFC1918 private)
  if (a === 192 && b === 168) return true;
  // 198.18.0.0/15 (benchmarking)
  if (a === 198 && (b === 18 || b === 19)) return true;
  // 198.51.100.0/24 (TEST-NET-2) & 203.0.113.0/24 (TEST-NET-3)
  if (a === 198 && b === 51 && parts[2] === 100) return true;
  if (a === 203 && b === 0 && parts[2] === 113) return true;
  // 224.0.0.0/4 (multicast) & 240.0.0.0/4 (reserved / broadcast)
  if (a >= 224) return true;

  return false;
}

function expandIpv6ToHextets(rawIp: string): number[] | null {
  const withoutZone = rawIp.split('%')[0]!.toLowerCase();
  const hasDoubleColon = withoutZone.includes('::');
  if (withoutZone.indexOf('::') !== withoutZone.lastIndexOf('::')) {
    return null;
  }

  // Handle dotted IPv4 tail (e.g. ::ffff:127.0.0.1)
  let normalized = withoutZone;
  const lastColon = normalized.lastIndexOf(':');
  const tail = normalized.slice(lastColon + 1);
  if (tail.includes('.')) {
    const v4Parts = tail.split('.').map(Number);
    if (v4Parts.length !== 4 || v4Parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return null;
    }
    const hi = ((v4Parts[0]! << 8) | v4Parts[1]!).toString(16);
    const lo = ((v4Parts[2]! << 8) | v4Parts[3]!).toString(16);
    normalized = `${normalized.slice(0, lastColon + 1)}${hi}:${lo}`;
  }

  let groups: string[];
  if (hasDoubleColon) {
    const [leftRaw, rightRaw] = normalized.split('::');
    const left = leftRaw ? leftRaw.split(':') : [];
    const right = rightRaw ? rightRaw.split(':') : [];
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return null;
    groups = [...left, ...Array<string>(missing).fill('0'), ...right];
  } else {
    groups = normalized.split(':');
  }

  if (groups.length !== 8) return null;
  const hextets = groups.map((g) => parseInt(g, 16));
  if (hextets.some((h) => !Number.isInteger(h) || h < 0 || h > 0xffff)) {
    return null;
  }
  return hextets;
}

function isPrivateOrReservedIpv6(ip: string): boolean {
  const hextets = expandIpv6ToHextets(ip);
  if (!hextets) return true;

  const isAllZero = hextets.every((h) => h === 0);
  // ::/128 (unspecified)
  if (isAllZero) return true;

  // ::1/128 (loopback)
  if (hextets.slice(0, 7).every((h) => h === 0) && hextets[7] === 1) return true;

  // ::ffff:0:0/96 (IPv4-mapped IPv6)
  if (hextets.slice(0, 5).every((h) => h === 0) && hextets[5] === 0xffff) {
    const a = (hextets[6]! >> 8) & 0xff;
    const b = hextets[6]! & 0xff;
    const c = (hextets[7]! >> 8) & 0xff;
    const d = hextets[7]! & 0xff;
    return isPrivateOrReservedIpv4(`${a}.${b}.${c}.${d}`);
  }

  const first = hextets[0]!;
  // fc00::/7 (Unique Local Address: fc00..fdff)
  if ((first & 0xfe00) === 0xfc00) return true;
  // fe80::/10 (Link-local: fe80..febf)
  if ((first & 0xffc0) === 0xfe80) return true;
  // fec0::/10 (Deprecated site-local)
  if ((first & 0xffc0) === 0xfec0) return true;
  // ff00::/8 (Multicast)
  if ((first & 0xff00) === 0xff00) return true;
  // 2001:db8::/32 (Documentation)
  if (first === 0x2001 && hextets[1] === 0x0db8) return true;

  return false;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const cleanIp = ip.split('%')[0]!.trim();
  const version = net.isIP(cleanIp);
  if (version === 4) return isPrivateOrReservedIpv4(cleanIp);
  if (version === 6) return isPrivateOrReservedIpv6(cleanIp);
  return true;
}

export function assertUrlAllowedByAllowlist(
  rawUrl: string,
  allowedDomains: readonly string[] = env.ALLOWED_REDIRECT_DOMAINS,
): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new AppError(400, ErrorCode.SSRF_BLOCKED_URL, 'Invalid URL format');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new AppError(400, ErrorCode.SSRF_BLOCKED_URL, 'Unsupported URL protocol');
  }

  if (parsed.username || parsed.password) {
    throw new AppError(400, ErrorCode.SSRF_BLOCKED_URL, 'Credentials in URL are not allowed');
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
  const cleanHost = hostname.startsWith('[') && hostname.endsWith(']')
    ? hostname.slice(1, -1)
    : hostname;

  // Reject direct IP literals (IPv4 or IPv6)
  if (net.isIP(cleanHost) !== 0) {
    throw new AppError(400, ErrorCode.SSRF_BLOCKED_URL, 'Direct IP addresses are not allowed');
  }

  const normalizedAllowlist = new Set(allowedDomains.map((d) => d.trim().toLowerCase()));
  if (!normalizedAllowlist.has(cleanHost)) {
    throw new AppError(
      400,
      ErrorCode.SSRF_BLOCKED_URL,
      `Domain "${cleanHost}" is not in ALLOWED_REDIRECT_DOMAINS`,
    );
  }

  return parsed;
}

async function defaultDnsLookup(hostname: string): Promise<DnsAddress[]> {
  const results = await dns.lookup(hostname, { all: true, verbatim: true });
  return results.map((r) => ({ address: r.address, family: r.family }));
}

export async function assertSafeHostDns(
  hostname: string,
  dnsLookup: (host: string) => Promise<DnsAddress[]> = defaultDnsLookup,
): Promise<void> {
  let records: DnsAddress[];
  try {
    records = await dnsLookup(hostname);
  } catch (err) {
    const error = new Error(
      `DNS lookup failed for "${hostname}": ${err instanceof Error ? err.message : String(err)}`,
    );
    error.name = 'SsrfNetworkError';
    throw error;
  }

  if (records.length === 0) {
    throw new AppError(400, ErrorCode.SSRF_BLOCKED_URL, 'Hostname resolved to no IP addresses');
  }

  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new AppError(
        400,
        ErrorCode.SSRF_BLOCKED_URL,
        `Hostname "${hostname}" resolved to blocked private/internal IP`,
      );
    }
  }
}

/**
 * OWASP SSRF Guard for expanding short map URLs from Zalo messages:
 * 1. Validates protocol + strict domain allowlist (`ALLOWED_REDIRECT_DOMAINS`).
 * 2. Resolves DNS and blocks all private, loopback, link-local, metadata, and reserved IPs.
 * 3. Follows HTTP redirects manually (`redirect: 'manual'`), re-checking allowlist & DNS at every hop.
 * 4. Enforces hard max redirect count (default 3) and per-hop timeout (default 3000ms).
 */
export async function resolveSafeMapUrl(
  rawUrl: string,
  options: SsrfGuardOptions = {},
): Promise<string> {
  const allowedDomains = options.allowedDomains ?? env.ALLOWED_REDIRECT_DOMAINS;
  const maxRedirects = options.maxRedirects ?? env.SSRF_MAX_REDIRECTS;
  const timeoutMs = options.timeoutMs ?? env.SSRF_TIMEOUT_MS;
  const dnsLookup = options.dnsLookup ?? defaultDnsLookup;
  const fetchImpl = options.fetchImpl ?? fetch;

  let currentUrl = rawUrl.trim();

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const parsed = assertUrlAllowedByAllowlist(currentUrl, allowedDomains);
    const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
    await assertSafeHostDns(hostname, dnsLookup);

    let response: Response;
    try {
      response = await fetchImpl(parsed.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          'user-agent': 'SmeDeliveryMapResolver/1.0',
          accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
        },
      });
    } catch (err) {
      const networkError = new Error(
        `Failed to fetch map URL: ${err instanceof Error ? err.message : String(err)}`,
      );
      networkError.name = 'SsrfNetworkError';
      throw networkError;
    } finally {
      // Cancel body stream immediately on redirects or normal responses to avoid buffering HTML in RAM
    }

    const locationHeader = response.headers.get('location');
    await response.body?.cancel().catch(() => undefined);

    if (REDIRECT_STATUS_CODES.has(response.status) && locationHeader) {
      if (hop >= maxRedirects) {
        throw new AppError(
          400,
          ErrorCode.SSRF_BLOCKED_URL,
          `Exceeded maximum redirect hops (${maxRedirects})`,
        );
      }

      try {
        currentUrl = new URL(locationHeader, parsed).toString();
      } catch {
        throw new AppError(400, ErrorCode.SSRF_BLOCKED_URL, 'Invalid redirect Location header');
      }
      continue;
    }

    if (response.status >= 400) {
      const httpError = new Error(`Map URL returned HTTP ${response.status}`);
      httpError.name = 'SsrfNetworkError';
      throw httpError;
    }

    return parsed.toString();
  }

  throw new AppError(
    400,
    ErrorCode.SSRF_BLOCKED_URL,
    `Exceeded maximum redirect hops (${maxRedirects})`,
  );
}
