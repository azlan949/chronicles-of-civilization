/**
 * Resolves a public-directory asset path against Vite's configured `base` URL
 * so assets and datasets load cleanly both at `/` and under a repository subpath
 * (e.g. `/chronicles-of-civilization/` on GitHub Pages).
 */
export function resolveAssetUrl(path: string): string {
  if (!path) return path;
  if (/^(?:https?:|data:|blob:|\/\/)/i.test(path)) {
    return path;
  }
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const normalizedPath = path.startsWith('/') ? path.slice(1) : path;
  if (normalizedBase !== '/' && `/${normalizedPath}`.startsWith(normalizedBase)) {
    return `/${normalizedPath}`;
  }
  return `${normalizedBase}${normalizedPath}`;
}
