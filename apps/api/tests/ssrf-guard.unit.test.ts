import { describe, expect, it, vi } from 'vitest';
import { ErrorCode } from '@sme/shared-contracts';
import { AppError } from '../src/common/errors.js';
import { isPrivateOrReservedIp, resolveSafeMapUrl } from '../src/common/ssrf-guard.js';

const ALLOWLIST = ['maps.app.goo.gl', 'goo.gl', 'www.google.com', 'maps.google.com'];

describe('ssrf-guard — IP & Redirect Security', () => {
  it('blocks all private, loopback, link-local, metadata, and IPv4-mapped IPv6 addresses', () => {
    const blockedIps = [
      '127.0.0.1',
      '127.255.255.254',
      '10.0.0.1',
      '10.255.0.5',
      '172.16.0.1',
      '172.31.255.254',
      '192.168.0.1',
      '192.168.1.100',
      '169.254.169.254',
      '0.0.0.0',
      '100.64.0.1',
      '224.0.0.1',
      '::',
      '::1',
      'fc00::1',
      'fd12:3456:789a::1',
      'fe80::1',
      '::ffff:127.0.0.1',
      '::ffff:169.254.169.254',
      '::ffff:10.0.0.8',
      '::ffff:192.168.1.10',
    ];

    for (const ip of blockedIps) {
      expect(isPrivateOrReservedIp(ip), `Expected ${ip} to be blocked`).toBe(true);
    }

    const publicIps = ['142.250.190.46', '8.8.8.8', '1.1.1.1', '172.32.0.1', '2607:f8b0:4005:80b::200e'];
    for (const ip of publicIps) {
      expect(isPrivateOrReservedIp(ip), `Expected ${ip} to be allowed`).toBe(false);
    }
  });

  it('rejects non-allowlisted domains, direct IP literals, and non-HTTP schemes without making network calls', async () => {
    const fetchMock = vi.fn();
    const dnsMock = vi.fn();

    const blockedUrls = [
      'https://evil.com/maps',
      'https://evil-google.com/maps',
      'https://maps.app.goo.gl.evil.com/abc',
      'http://127.0.0.1/admin',
      'http://169.254.169.254/latest/meta-data/',
      'http://[::1]:3000/health',
      'file:///etc/passwd',
      'ftp://maps.app.goo.gl/xyz',
      'https://user:pass@maps.app.goo.gl/xyz',
    ];

    for (const url of blockedUrls) {
      await expect(
        resolveSafeMapUrl(url, {
          allowedDomains: ALLOWLIST,
          dnsLookup: dnsMock,
          fetchImpl: fetchMock,
        }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof AppError && err.statusCode === 400 && err.code === ErrorCode.SSRF_BLOCKED_URL,
      );
    }

    expect(dnsMock).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('blocks allowlisted domain if DNS resolves to a private/internal IP (DNS rebinding guard)', async () => {
    const fetchMock = vi.fn();
    const dnsMock = vi.fn().mockResolvedValue([{ address: '10.0.0.15', family: 4 }]);

    await expect(
      resolveSafeMapUrl('https://maps.app.goo.gl/abc123', {
        allowedDomains: ALLOWLIST,
        dnsLookup: dnsMock,
        fetchImpl: fetchMock,
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof AppError && err.statusCode === 400 && err.code === ErrorCode.SSRF_BLOCKED_URL,
    );

    expect(dnsMock).toHaveBeenCalledWith('maps.app.goo.gl');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('re-checks allowlist and DNS on every redirect hop and blocks redirect to disallowed host', async () => {
    const dnsMock = vi.fn().mockResolvedValue([{ address: '142.250.190.46', family: 4 }]);
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { location: 'http://169.254.169.254/latest/meta-data/' },
      }),
    );

    await expect(
      resolveSafeMapUrl('https://maps.app.goo.gl/ssrf-redirect', {
        allowedDomains: ALLOWLIST,
        dnsLookup: dnsMock,
        fetchImpl: fetchMock,
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof AppError && err.statusCode === 400 && err.code === ErrorCode.SSRF_BLOCKED_URL,
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('blocks redirect loops exceeding maxRedirects (3 hops)', async () => {
    const dnsMock = vi.fn().mockResolvedValue([{ address: '142.250.190.46', family: 4 }]);
    const fetchMock = vi.fn().mockImplementation(async () => {
      return new Response(null, {
        status: 302,
        headers: { location: 'https://maps.app.goo.gl/loop' },
      });
    });

    await expect(
      resolveSafeMapUrl('https://maps.app.goo.gl/loop', {
        allowedDomains: ALLOWLIST,
        maxRedirects: 3,
        dnsLookup: dnsMock,
        fetchImpl: fetchMock,
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof AppError && err.statusCode === 400 && err.code === ErrorCode.SSRF_BLOCKED_URL,
    );

    // Hop 0 + 3 redirects = 4 requests max before rejecting on 4th 302
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('resolves valid multi-hop allowlisted Google Maps short link safely', async () => {
    const dnsMock = vi.fn().mockResolvedValue([{ address: '142.250.190.46', family: 4 }]);
    const expanded =
      'https://www.google.com/maps/place/Nha+Trang/@12.2385,109.1965,17z/data=!3m1!4b1!4m6!3m5!1s0x0!8m2!3d12.2388!4d109.1967';

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { location: 'https://goo.gl/maps/step2' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { location: expanded },
        }),
      )
      .mockResolvedValueOnce(new Response('ok', { status: 200 }));

    const result = await resolveSafeMapUrl('https://maps.app.goo.gl/xyz', {
      allowedDomains: ALLOWLIST,
      maxRedirects: 3,
      dnsLookup: dnsMock,
      fetchImpl: fetchMock,
    });

    expect(result).toBe(expanded);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
