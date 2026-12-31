const PROD_API_ORIGIN = 'https://haber.yildizhanpos.com';

export function isNativeApp() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.Capacitor?.isNativePlatform?.() ||
      window.location.protocol === 'capacitor:' ||
      (window.location.hostname === 'localhost' && window.location.protocol === 'https:' && !window.location.port)
  );
}

export function apiUrl(path) {
  if (!path.startsWith('/')) return path;
  return isNativeApp() ? `${PROD_API_ORIGIN}${path}` : path;
}

export function openExternal(url) {
  const clean = String(url || '').trim();
  if (!/^https?:\/\//i.test(clean)) return;
  if (typeof window !== 'undefined' && window.NabizNative?.openExternal) {
    try {
      window.NabizNative.openExternal(clean);
      return;
    } catch {
      // fall through
    }
  }
  window.open(clean, '_blank', 'noopener,noreferrer');
}

export function syncNativeBackState(canGoBack) {
  if (typeof window !== 'undefined' && window.NabizNative?.setCanGoBack) {
    try {
      window.NabizNative.setCanGoBack(Boolean(canGoBack));
    } catch {
      // ignore
    }
  }
}
