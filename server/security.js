import dns from 'node:dns/promises';
import net from 'node:net';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata.internal',
]);

export function sanitizeHttpUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function isPrivateIp(ip) {
  if (!ip || typeof ip !== 'string') return true;
  const normalized = ip.trim().toLowerCase();

  if (normalized.startsWith('::ffff:')) {
    const v4 = normalized.slice(7);
    if (net.isIPv4(v4)) return isPrivateIp(v4);
    const hexParts = v4.split(':');
    if (hexParts.length === 2) {
      const high = parseInt(hexParts[0], 16);
      const low = parseInt(hexParts[1], 16);
      if (!Number.isNaN(high) && !Number.isNaN(low)) {
        const reconstructed = `${(high >> 8) & 255}.${high & 255}.${(low >> 8) & 255}.${low & 255}`;
        return isPrivateIp(reconstructed);
      }
    }
    return true;
  }

  const version = net.isIP(normalized);
  if (version === 4) {
    const parts = normalized.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b, c] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
    if (a === 127) return true; // loopback
    if (a === 169 && b === 254) return true; // link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
    if (a === 192 && b === 0 && c === 0) return true; // IETF protocol
    if (a === 192 && b === 168) return true; // RFC1918
    if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
    if (a >= 224) return true; // multicast / reserved
    return false;
  }

  if (version === 6) {
    if (normalized === '::' || normalized === '::1') return true;
    if (/^fe[89ab][0-9a-f]:/.test(normalized)) return true; // fe80::/10 link-local
    if (/^f[cd][0-9a-f]{2}:/.test(normalized)) return true; // fc00::/7 ULA
    if (/^ff[0-9a-f]{2}:/.test(normalized)) return true; // multicast
    if (normalized.startsWith('2001:db8:')) return true; // documentation
    return false;
  }

  return true;
}

export async function validateExternalUrl(rawUrl) {
  const clean = sanitizeHttpUrl(rawUrl);
  if (!clean) {
    throw new Error('Geçersiz URL. Sadece http:// veya https:// adreslerine izin verilir.');
  }
  const parsed = new URL(clean);
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');

  if (
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    throw new Error('Yerel veya özel ağ adreslerine erişim engellendi.');
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error('Özel IP adreslerine erişim engellendi.');
    }
    return parsed.toString();
  }

  let addresses;
  try {
    addresses = await dns.lookup(host, { all: true, verbatim: true });
  } catch {
    throw new Error('Alan adı çözümlenemedi.');
  }

  if (!addresses || addresses.length === 0) {
    throw new Error('Alan adı IP adresi döndürmedi.');
  }

  for (const addr of addresses) {
    if (isPrivateIp(addr.address)) {
      throw new Error('Bu adres özel bir ağa işaret ettiği için engellendi.');
    }
  }

  return parsed.toString();
}

export async function safeFetch(rawUrl, options = {}) {
  const {
    timeoutMs = 8000,
    maxBytes = 2 * 1024 * 1024,
    maxRedirects = 5,
    headers = {},
  } = options;

  let currentUrl = await validateExternalUrl(rawUrl);

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const res = await fetch(currentUrl, {
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; NabizHaberReader/1.0; +https://nabiz.local)',
        ...headers,
      },
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) {
        throw new Error(`Yönlendirme hedefi eksik (${res.status}).`);
      }
      if (hop === maxRedirects) {
        throw new Error('Çok fazla yönlendirme.');
      }
      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = await validateExternalUrl(nextUrl);
      continue;
    }

    const contentLength = Number(res.headers.get('content-length') || 0);
    if (contentLength > maxBytes) {
      throw new Error('Yanıt boyutu izin verilen sınırı aşıyor.');
    }

    const buffer = await readBodyWithLimit(res, maxBytes);
    const contentType = res.headers.get('content-type') || '';

    return {
      ok: res.ok,
      status: res.status,
      url: currentUrl,
      contentType,
      buffer,
      text: buffer.toString('utf8'),
      headers: res.headers,
    };
  }

  throw new Error('Çok fazla yönlendirme.');
}

async function readBodyWithLimit(res, maxBytes) {
  if (!res.body) return Buffer.alloc(0);
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error('Yanıt boyutu izin verilen sınırı aşıyor.');
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, total);
}
