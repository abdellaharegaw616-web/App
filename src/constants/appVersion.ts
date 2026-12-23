export const APP_JS_VERSION = '1.0.26';
export const REQUIRED_CHANNEL_VERIFY_VERSION = 'v3';
export const GITHUB_LATEST_RELEASE_API =
  'https://api.github.com/repos/abdellaharegaw616-web/App/releases/latest';
export const GITHUB_LATEST_RELEASE_PAGE =
  'https://github.com/abdellaharegaw616-web/App/releases/latest';

/**
 * Compares dotted numeric versions like "1.0.14" vs "v1.0.15".
 * Returns -1 if a < b, 0 if equal, 1 if a > b.
 */
export function compareVersions(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va < vb) return -1;
    if (va > vb) return 1;
  }
  return 0;
}
