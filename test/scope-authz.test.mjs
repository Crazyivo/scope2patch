import test from 'node:test';
import assert from 'node:assert/strict';
import {
  scopeTemplate,
  validateScope,
  assertTarget,
} from '../skills/scope2patch/scripts/lib/scope.mjs';
import { checkAuthorization } from '../skills/scope2patch/scripts/lib/authz.mjs';
const url = 'http://127.0.0.1:3000/invoices/test';
const marker = 'S2P_CANARY_invoice_alice';
const env = { S2P_OWNER: 'synthetic-owner', S2P_OTHER: 'synthetic-other' };
const args = () => ({
  scope: scopeTemplate(url),
  url,
  ownerEnv: 'S2P_OWNER',
  otherEnv: 'S2P_OTHER',
  marker,
});
const response = (status, body) => new Response(body, { status });
test('scope normalizes origins and refuses foreign origins, credentials and excluded paths', () => {
  const s = scopeTemplate(url);
  assert.deepEqual(s.allowedOrigins, ['http://127.0.0.1:3000']);
  assert.equal(assertTarget(s, url).pathname, '/invoices/test');
  for (const target of [
    'http://127.0.0.1:3001/invoices/test',
    'http://evil.test/invoices/test',
    'http://user:secret@127.0.0.1:3000/a',
    'http://127.0.0.1:3000/logout',
    'http://127.0.0.1:3000/%6cogout',
    'http://127.0.0.1:3000/%256cogout',
  ])
    assert.throws(() => assertTarget(s, target));
});
test('scope rejects expired authorization and invalid budgets', () => {
  const s = scopeTemplate(url);
  for (const change of [
    { authorization: 'no' },
    { expiresAt: '2000-01-01T00:00:00Z' },
    { maxRequests: 1 },
    { maxRequests: 1001 },
    { timeoutMs: 50 },
    { allowedOrigins: ['http://127.0.0.1:3000/path'] },
    { excludedPathPrefixes: ['/../'] },
  ])
    assert.throws(() => validateScope({ ...s, ...change }));
});
test('owner baseline plus another actor revealing the marker returns exposed, with no secrets or body', async () => {
  const calls = [];
  const fetchImpl = async (u, o) => {
    calls.push({ u, o });
    return response(200, JSON.stringify({ marker, private: 'NEVER_INCLUDE_BODY' }));
  };
  const r = await checkAuthorization(args(), { env, fetchImpl });
  assert.equal(r.outcome, 'exposed');
  assert.equal(calls.length, 2);
  assert.equal(calls[0].o.redirect, 'manual');
  assert.equal(calls[0].o.method, 'GET');
  assert.equal(calls[0].o.headers.authorization, 'Bearer synthetic-owner');
  assert.equal(calls[1].o.headers.authorization, 'Bearer synthetic-other');
  assert.match(r.other.sha256, /^[a-f0-9]{64}$/);
  const record = JSON.stringify(r);
  for (const secret of ['synthetic-owner', 'synthetic-other', 'NEVER_INCLUDE_BODY', marker])
    assert.ok(!record.includes(secret));
});
for (const status of [401, 403, 404])
  test('expected denial ' + status + ' requires a valid owner baseline', async () => {
    let count = 0;
    const r = await checkAuthorization(args(), {
      env,
      fetchImpl: async () => (++count === 1 ? response(200, marker) : response(status, '{}')),
    });
    assert.equal(r.outcome, 'denied');
    assert.equal(count, 2);
  });
test('generic 200 without a marker is inconclusive and stops after the owner request', async () => {
  let calls = 0;
  const r = await checkAuthorization(args(), {
    env,
    fetchImpl: async () => {
      calls++;
      return response(200, 'fallback page');
    },
  });
  assert.equal(r.outcome, 'inconclusive');
  assert.equal(calls, 1);
});
test('an error status leaking the marker cannot be classified denied', async () => {
  let calls = 0;
  const r = await checkAuthorization(args(), {
    env,
    fetchImpl: async () => (++calls === 1 ? response(200, marker) : response(403, marker)),
  });
  assert.equal(r.outcome, 'inconclusive');
});
test('unexplained alternate 200 or server error remains inconclusive', async () => {
  for (const status of [200, 500]) {
    let calls = 0;
    const r = await checkAuthorization(args(), {
      env,
      fetchImpl: async () => (++calls === 1 ? response(200, marker) : response(status, '{}')),
    });
    assert.equal(r.outcome, 'inconclusive');
  }
});
test('redirects are rejected without following them', async () => {
  let calls = 0;
  await assert.rejects(
    checkAuthorization(args(), {
      env,
      fetchImpl: async () => {
        calls++;
        return new Response(null, {
          status: 302,
          headers: { location: 'https://example.invalid/' },
        });
      },
    }),
    /Redirect refused/,
  );
  assert.equal(calls, 1);
});
test('same tokens, missing tokens, unsafe variable names and query strings fail before network access', async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls++;
    return response(200, marker);
  };
  for (const [changes, vars] of [
    [{}, {}],
    [{ otherEnv: 'S2P_OWNER' }, env],
    [{ ownerEnv: 'not a variable' }, env],
    [{ url: url + '?token=sensitive' }, env],
    [{ marker: 'not-synthetic' }, env],
  ])
    await assert.rejects(checkAuthorization({ ...args(), ...changes }, { env: vars, fetchImpl }));
  assert.equal(calls, 0);
});
test('oversized responses and network errors fail without recording bodies or credentials', async () => {
  await assert.rejects(
    checkAuthorization(args(), { env, fetchImpl: async () => response(200, 'x'.repeat(262145)) }),
    /evidence limits/,
  );
  await assert.rejects(
    checkAuthorization(args(), {
      env,
      fetchImpl: async () => {
        throw new Error('synthetic-owner');
      },
    }),
    (error) => !error.message.includes('synthetic-owner'),
  );
});
