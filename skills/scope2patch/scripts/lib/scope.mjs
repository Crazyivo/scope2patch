import { readJson } from './io.mjs';
export function origin(value) {
  const u = new URL(value);
  if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password)
    throw new Error('Use HTTP(S) URLs without embedded credentials');
  return u.origin;
}
export function validateScope(input) {
  if (!input || input.version !== 1) throw new Error('Unsupported scope version');
  if (input.authorization !== 'owned-or-authorized')
    throw new Error('Scope must record owned-or-authorized testing');
  if (
    !Array.isArray(input.allowedOrigins) ||
    input.allowedOrigins.length < 1 ||
    input.allowedOrigins.length > 20
  )
    throw new Error('Specify 1–20 exact allowed origins');
  const allowedOrigins = [
    ...new Set(
      input.allowedOrigins.map((value) => {
        const u = new URL(value);
        const normalized = origin(value);
        if (u.pathname !== '/' || u.search || u.hash)
          throw new Error('allowedOrigins must contain origins, without paths or wildcards');
        return normalized;
      }),
    ),
  ];
  const exclusions = input.excludedPathPrefixes ?? [];
  if (
    !Array.isArray(exclusions) ||
    exclusions.some(
      (p) =>
        typeof p !== 'string' ||
        !p.startsWith('/') ||
        p.includes('..') ||
        p.includes('%') ||
        p.includes('\\') ||
        p.includes('?') ||
        p.includes('#'),
    )
  )
    throw new Error('Invalid excluded path prefix');
  const expires = Date.parse(input.expiresAt);
  if (!Number.isFinite(expires) || expires <= Date.now())
    throw new Error('Scope has expired or has no valid expiresAt');
  const maxRequests = input.maxRequests ?? 20;
  if (!Number.isSafeInteger(maxRequests) || maxRequests < 2 || maxRequests > 1000)
    throw new Error('maxRequests must be 2–1000 per invocation');
  const timeoutMs = input.timeoutMs ?? 5000;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 30000)
    throw new Error('timeoutMs must be 100–30000');
  return {
    version: 1,
    authorization: input.authorization,
    allowedOrigins,
    excludedPathPrefixes: exclusions,
    expiresAt: new Date(expires).toISOString(),
    maxRequests,
    timeoutMs,
  };
}
export async function loadScope(file) {
  return validateScope(await readJson(file));
}
export function assertTarget(scope, value) {
  validateScope(scope);
  const u = new URL(value);
  if (u.hash || u.username || u.password || !scope.allowedOrigins.includes(origin(value)))
    throw new Error('Target is outside the exact authorized origins');
  let decoded;
  try {
    decoded = decodeURIComponent(u.pathname);
  } catch {
    throw new Error('Invalid target path encoding');
  }
  if (
    decoded.includes('%') ||
    decoded.includes('\\') ||
    decoded.split('/').some((s) => s === '..' || s === '.')
  )
    throw new Error('Ambiguous target path encoding');
  if (scope.excludedPathPrefixes.some((prefix) => decoded.startsWith(prefix)))
    throw new Error('Target path is excluded from scope');
  return u;
}
export function scopeTemplate(url) {
  return validateScope({
    version: 1,
    authorization: 'owned-or-authorized',
    allowedOrigins: [origin(url)],
    excludedPathPrefixes: ['/logout', '/delete', '/admin/delete'],
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    maxRequests: 20,
    timeoutMs: 5000,
  });
}
