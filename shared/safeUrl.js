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

function isPrivateIpv4(ip) {
  const parts = ip.split('.');
  if (parts.length !== 4) return false;
  const nums = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : NaN));
  if (nums.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b, c] = nums;
  if (a === 0) return true;
  if (a === 10) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 0 && c === 0) return true;
  if (a === 192 && b === 168) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

export function isPrivateIpLiteral(ip) {
  if (!ip || typeof ip !== 'string') return true;
  const normalized = ip.trim().toLowerCase().replace(/^\[|\]$/g, '');

  if (normalized.startsWith('::ffff:')) {
    const v4 = normalized.slice(7);
    if (/^\d+\.\d+\.\d+\.\d+$/.test(v4)) return isPrivateIpv4(v4);
    const hexParts = v4.split(':');
    if (hexParts.length === 2) {
      const high = parseInt(hexParts[0], 16);
      const low = parseInt(hexParts[1], 16);
      if (!Number.isNaN(high) && !Number.isNaN(low)) {
        return isPrivateIpv4(
          `${(high >> 8) & 255}.${high & 255}.${(low >> 8) & 255}.${low & 255}`
        );
      }
    }
    return true;
  }

  if (/^\d+\.\d+\.\d+\.\d+$/.test(normalized)) {
    return isPrivateIpv4(normalized);
  }

  if (normalized.includes(':')) {
    if (normalized === '::' || normalized === '::1') return true;
    if (/^fe[89ab][0-9a-f]:/.test(normalized)) return true;
    if (/^f[cd][0-9a-f]{2}:/.test(normalized)) return true;
    if (/^ff[0-9a-f]{2}:/.test(normalized)) return true;
    if (normalized.startsWith('2001:db8:')) return true;
    return false;
  }

  return false;
}

export function assertSafeUrlString(rawUrl) {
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

  // Block decimal/hex IP literals and direct private IPv4/IPv6
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    throw new Error('Geçersiz IP adresi formatı.');
  }
  if (isPrivateIpLiteral(host)) {
    throw new Error('Özel IP adreslerine erişim engellendi.');
  }

  return parsed.toString();
}

export async function readBodyTextWithLimit(res, maxBytes) {
  if (!res.body) return '';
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
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(merged);
}

export async function safeEdgeFetch(rawUrl, options = {}) {
  const {
    timeoutMs = 9500,
    maxBytes = 2.5 * 1024 * 1024,
    maxRedirects = 5,
    headers = {},
  } = options;

  let currentUrl = assertSafeUrlString(rawUrl);

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const res = await fetch(currentUrl, {
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; NabizHaberReader/1.0; +https://haber.yildizhanpos.com)',
        ...headers,
      },
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) throw new Error(`Yönlendirme hedefi eksik (${res.status}).`);
      if (hop === maxRedirects) throw new Error('Çok fazla yönlendirme.');
      currentUrl = assertSafeUrlString(new URL(location, currentUrl).toString());
      continue;
    }

    const contentLength = Number(res.headers.get('content-length') || 0);
    if (contentLength > maxBytes) {
      throw new Error('Yanıt boyutu izin verilen sınırı aşıyor.');
    }

    const text = await readBodyTextWithLimit(res, maxBytes);
    return {
      ok: res.ok,
      status: res.status,
      url: currentUrl,
      contentType: res.headers.get('content-type') || '',
      text,
      headers: res.headers,
    };
  }

  throw new Error('Çok fazla yönlendirme.');
}
