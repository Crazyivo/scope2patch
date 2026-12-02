import { createHash } from 'node:crypto';
import { assertTarget, validateScope } from './scope.mjs';
const digest = (text) => createHash('sha256').update(text).digest('hex');
function tokenFromEnv(name, env) {
  if (!/^[A-Z_][A-Z0-9_]{0,127}$/.test(name ?? ''))
    throw new Error('Provide the NAME of a token environment variable');
  const value = env[name];
  if (!value || /[\r\n]/.test(value) || value.length > 8192)
    throw new Error('Missing or invalid token environment variable: ' + name);
  return value;
}
async function request(scope, url, token, fetchImpl) {
  assertTarget(scope, url);
  let response;
  try {
    response = await fetchImpl(url, {
      method: 'GET',
      headers: { authorization: 'Bearer ' + token, accept: 'application/json' },
      redirect: 'manual',
      signal: AbortSignal.timeout(scope.timeoutMs),
    });
  } catch {
    throw new Error('Request failed or timed out; response and credentials were not recorded');
  }
  if (response.status >= 300 && response.status < 400) {
    await response.body?.cancel();
    throw new Error('Redirect refused; authorize the final URL explicitly');
  }
  const reader = response.body?.getReader();
  const chunks = [];
  let size = 0;
  try {
    if (reader)
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 262144) {
          await reader.cancel();
          throw new Error('Response exceeds 256 KiB evidence limit');
        }
        chunks.push(value);
      }
  } catch {
    throw new Error('Response could not be read within the evidence limits');
  }
  return { status: response.status, text: Buffer.concat(chunks).toString('utf8') };
}
export async function checkAuthorization(
  { scope, url, ownerEnv, otherEnv, marker },
  { env = process.env, fetchImpl = fetch } = {},
) {
  scope = validateScope(scope);
  const target = assertTarget(scope, url);
  if (target.search)
    throw new Error(
      'Place credentials in environment variables; the GET helper does not accept query strings',
    );
  if (
    typeof marker !== 'string' ||
    marker.length < 8 ||
    marker.length > 160 ||
    !/^S2P_CANARY_[A-Za-z0-9_-]+$/.test(marker)
  )
    throw new Error('Use a synthetic marker such as S2P_CANARY_invoice_alice');
  const owner = tokenFromEnv(ownerEnv, env),
    other = tokenFromEnv(otherEnv, env);
  if (owner === other) throw new Error('Owner and other tokens must differ');
  const baseline = await request(scope, target.href, owner, fetchImpl);
  const baselineValid =
    baseline.status >= 200 && baseline.status < 300 && baseline.text.includes(marker);
  if (!baselineValid)
    return {
      kind: 'authorization-check',
      outcome: 'inconclusive',
      requests: 1,
      baseline: { status: baseline.status, markerPresent: baseline.text.includes(marker) },
      reason: 'Legitimate baseline did not expose the expected synthetic marker.',
      timestamp: new Date().toISOString(),
    };
  const observed = await request(scope, target.href, other, fetchImpl);
  const markerPresent = observed.text.includes(marker);
  const denied = [401, 403, 404].includes(observed.status) && !markerPresent;
  const exposed = observed.status >= 200 && observed.status < 300 && markerPresent;
  return {
    kind: 'authorization-check',
    outcome: exposed ? 'exposed' : denied ? 'denied' : 'inconclusive',
    requests: 2,
    target: { origin: target.origin, path: target.pathname },
    baseline: { status: baseline.status, markerPresent: true, sha256: digest(baseline.text) },
    other: { status: observed.status, markerPresent, sha256: digest(observed.text) },
    timestamp: new Date().toISOString(),
    limits:
      'Checks one declared owner/other/resource relation with a synthetic marker. Tokens and response bodies are never included. Caller must establish the other account should have no access.',
  };
}
