/**
 * Resolves static public/src asset paths against Vite's BASE_URL so images
 * load reliably both at root ('/') and under GitHub Pages subpaths ('./').
 */
export function resolveAssetUrl(path: string): string {
  if (!path) return path;
  if (
    path.startsWith('data:') ||
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('blob:')
  ) {
    return path;
  }

  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;
  return `${normalizedBase}${cleanPath}`;
}
