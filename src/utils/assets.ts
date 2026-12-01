/**
 * Resolves local public/src asset paths relative to Vite's BASE_URL so the app
 * works both at root "/" and on GitHub Pages subpath deployments ("./").
 */
export function resolveAssetUrl(path: string): string {
  if (
    !path ||
    path.startsWith('data:') ||
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('blob:')
  ) {
    return path;
  }

  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = path.replace(/^\/+/, '');
  return `${normalizedBase}${cleanPath}`;
}
