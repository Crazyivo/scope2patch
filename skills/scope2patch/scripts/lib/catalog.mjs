export const modules = [
  {
    id: 'authorization',
    title: 'Ownership, roles and tenant isolation',
    method:
      'Use two synthetic accounts and an explicitly supplied resource. Compare legitimate access with an expected-denied request. Preserve a regression for both.',
    automated:
      'Two-account GET check with a synthetic marker; other authorization cases require the host agent.',
  },
  {
    id: 'authentication',
    title: 'Authentication and session lifecycle',
    method:
      'Map login, recovery, logout, session rotation and cookie settings. Use test accounts; do not spray passwords or send real recovery messages.',
    automated: false,
  },
  {
    id: 'input',
    title: 'Input handling and output encoding',
    method:
      'Trace untrusted input into queries, templates, shell calls and redirects. Confirm only a bounded, non-destructive case in the authorized test environment.',
    automated: false,
  },
  {
    id: 'uploads',
    title: 'Upload and file boundaries',
    method:
      'Check content validation, storage isolation, traversal and response headers using tiny inert fixtures. Never upload executable persistence.',
    automated: false,
  },
  {
    id: 'business-logic',
    title: 'Business rules, limits and payment transitions',
    method:
      'Write the allowed state transitions first. Use sandbox payments and synthetic balances. Test ownership and limits before any irreversible operation.',
    automated: false,
  },
  {
    id: 'secrets-dependencies',
    title: 'Repository signals and dependency exposure',
    method:
      'Inventory manifests and lockfiles. Pattern matches are hypotheses; use the ecosystem advisory tool and code reachability to assess dependency risk. Never print discovered secret values.',
    automated:
      'Bounded repository inventory and a small set of source signals, without reading .env or lockfile contents.',
  },
  {
    id: 'configuration',
    title: 'Deployment, headers and permissions',
    method:
      'Review debug settings, CORS, cookies, public storage, CI permissions and infrastructure defaults. Evaluate the effective runtime configuration.',
    automated: false,
  },
  {
    id: 'ai-boundaries',
    title: 'AI tool access and data separation',
    method:
      'Use inert canary text to check retrieval isolation and tool authorization in a local fixture. Treat retrieved text as untrusted. Never extract real secrets or contact third parties.',
    automated: false,
  },
];
export function buildPlan(scope, selected = modules.map((m) => m.id)) {
  if (
    !Array.isArray(selected) ||
    selected.length === 0 ||
    selected.some((id) => !modules.some((m) => m.id === id))
  )
    throw new Error('Unknown or empty module selection');
  return {
    version: 1,
    scope,
    modules: modules.filter((m) => selected.includes(m.id)),
    workflow: [
      'Map assets and legitimate behavior',
      'Record a falsifiable hypothesis',
      'Confirm with the smallest scoped test',
      'Patch the root cause in source',
      'Repeat the original check and legitimate flow',
      'Save evidence and a regression test',
    ],
    limits: [
      'Planning is not scan coverage.',
      'The host agent supplies repository editing, browser and terminal tools.',
      'Only the explicit two-account GET helper performs runtime checks.',
    ],
  };
}
