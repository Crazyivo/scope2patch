# Targeted review playbooks

Choose the relevant area. An area is untested until a concrete check runs; reading this list creates no coverage.

| Area                        | Hypothesis to test                                                                      | Useful evidence                                                             | Legitimate flow to preserve                      |
| --------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------ |
| Object/tenant authorization | A different account can read or mutate an object it does not own                        | Two synthetic actors, same resource, expected policy, before/after response | Owner and permitted team member retain access    |
| Role changes                | A low-privilege caller can perform an administrator action                              | Role matrix, server handler, bounded test action                            | Real administrator action still works            |
| Authentication              | A session survives an expected revocation or a recovery flow changes the wrong identity | Synthetic account lifecycle and session state                               | Normal login/recovery without real notifications |
| Input handling              | Untrusted data reaches a dangerous sink without an effective boundary                   | Data flow plus inert local reproduction                                     | Valid input and error behavior remain intact     |
| Uploads/files               | An inert fixture escapes storage or type boundaries                                     | Tiny test file, canonical path, storage and response metadata               | Valid upload/download still works                |
| Business logic              | A state transition skips authorization, quota or payment validation                     | Explicit transition table, sandbox state before/after                       | Normal checkout/limit transitions                |
| Secrets/dependencies        | A reachable deployed path exposes credentials or a vulnerable component                 | Redacted location, advisory ID, affected range and reachability             | Required integration works after rotation/update |
| Deployment                  | Effective cookie/CORS/debug/storage policy exceeds intended access                      | Runtime setting and an exact-origin test                                    | Intended browser/API client still works          |
| AI boundaries               | Retrieved text grants a tool permission or crosses tenant data                          | Inert canary fixture, tool args, policy boundary                            | Authorized retrieval/tool use remains available  |

Do not convert every sink match or dependency advisory into a confirmed finding. Trace the actual path and the effective defenses. Build a chain only from individually evidenced, in-scope steps. Stop once the impact is established; do not explore persistence, lateral movement or real-data extraction.

For dependency review, run the project's ecosystem advisory tool when available and record its database/time and limitations. An offline inventory is not an advisory scan. For secret findings, record the path and secret type without its value; advise rotation if exposure is confirmed.
