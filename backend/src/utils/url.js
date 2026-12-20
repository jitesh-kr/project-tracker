export function normalizeProblemUrl(rawUrl) {
  try {
    const u = new URL(rawUrl.trim());
    // Lowercase host & pathname, strip trailing slash, drop query & hash
    const cleanPath = u.pathname.replace(/\/+$/, '').toLowerCase();
    return `${u.protocol}//${u.hostname.toLowerCase()}${cleanPath}`;
  } catch {
    return rawUrl.trim().toLowerCase().replace(/\/+$/, '');
  }
}