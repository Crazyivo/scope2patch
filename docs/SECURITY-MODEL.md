# Security model and limitations

Scope2Patch is a skill plus local utilities. The host agent is responsible for interpreting the user's authorization, assessing policy, writing application-specific patches and executing the project's real tests. The project does not claim full penetration-test coverage or a meaningful aggregate “security score”.

## Runtime helper boundaries

- Only explicit HTTP(S) origins are allowed; schemes, hostnames and ports must match the scope.
- Scopes record an authorization assertion and an expiry. They cannot prove legal ownership or permission.
- The helper supports GET with bearer authentication only. It sends one baseline request and, only if that baseline contains the expected synthetic marker with 2xx status, one other-account request.
- Redirects and query strings are refused. Excluded decoded path prefixes are checked. Ambiguous repeated percent-encoding is refused.
- Responses are bounded to 256 KiB; timeout is 5 seconds by default and configurable up to 30 seconds. These are application limits, not a network sandbox.
- Token values and response bodies are omitted from results. Status, marker presence, origin/path and SHA-256 hashes may still reveal metadata; review before sharing.
- Request budgets apply per invocation, not across calls/processes. The host must keep a total run budget when conducting broader work.
- An exposed marker establishes visibility, not the intended access policy. Shared/public resources are not authorization bugs simply because another actor can see them.
- A denied response covers only the supplied account/resource relation. Other routes, operations, roles, tenants and session states remain untested.

No DNS/IP isolation is enforced. An authorized hostname can resolve to a local/private address; select targets deliberately. Avoid paths that trigger state changes on GET. Use synthetic accounts and data in a local/staging environment; the helpers do not support destructive exploitation, credential guessing or third-party discovery.

## Repository inspection

The inspector skips dependency/build folders, symlinks, hidden files except .github, and filenames suggesting environment files, keys, credentials or secrets. It reads source files under 256 KiB within a 2,000-entry and 25-level traversal bound and returns at most 100 source signals. The inventory may be truncated; the result reports that limit. Filename-based exclusion is not secret detection. A skipped env file is not proof that secrets are absent elsewhere.

Four patterns flag dynamic evaluation, process execution, raw HTML and permissive CORS signals. A match stays suspected, can be a false positive and requires data-flow review. No advisory service is queried and no dependency version is classified automatically. A file inventory is not a comprehensive static analysis.

## Files and evidence

MCP file paths are confined to the configured workspace with lexical containment and symlink checks. This does not isolate the process from its operating-system privileges or prevent a malicious local filesystem race. The native CLI operates on paths the user supplies. Use a dedicated working copy when appropriate.

Native installation preflights every selected destination, copies the entire portable skill, refuses conflicting existing content and leaves identical copies unchanged. It does not merge personal edits or change user-wide configs. An interrupted install can leave a staging directory next to a target; it never deletes an existing skill.

Report validation checks fields, evidence categories, IDs and relative artifact-reference syntax. It does not authenticate artifact contents, enforce a historical state machine or run a verification job. The operator must supply truthful reproduction, patch, retest and regression records. Renderers escape supplied text; HTML uses no scripts, external resources, forms or clickable evidence URLs. Escaping markup does not redact secrets in manual text.

Keep local artifacts in an ignored directory. Publish only reviewed synthetic examples. The local teaching demo has an intentional object-authorization weakness and an explicit predefined patch; it binds only 127.0.0.1 and must not be deployed as a service.
