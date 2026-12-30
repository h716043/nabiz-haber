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
