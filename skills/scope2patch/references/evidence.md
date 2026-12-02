# Evidence records

Report JSON has version: 1, title, findings[] and coverage[]. See the repository's examples/report.json for a complete example. This format records operator claims. Required fields prevent missing evidence categories; they do not authenticate a claim or execute a retest.

Each finding has id, title, severity (critical/high/medium/low/info), status, summary and evidence[]. Evidence has kind, detail and an optional relative ref to a redacted artifact.

| Status         | Meaning                                                                 | Required evidence kinds                 |
| -------------- | ----------------------------------------------------------------------- | --------------------------------------- |
| suspected      | A hypothesis awaits runtime/code-path confirmation                      | None                                    |
| confirmed      | The unwanted behavior was reproduced                                    | reproduction                            |
| patched        | Source was changed; verification is pending                             | reproduction, patch                     |
| verified-fixed | Original failure and legitimate access were retested, with a regression | reproduction, patch, retest, regression |
| dismissed      | Evidence or intended behavior rejects the hypothesis                    | note                                    |
| untested       | The check could not run                                                 | None; explain why in summary            |

Coverage entries have area, status (tested/partial/untested) and detail. State the actual accounts, objects, routes and test commands. Mark partial when only code was reviewed or only some roles were available. Never sum unlike checks into an overall protection percentage.

A reproduction should identify the expected access policy, actor roles, inert resource marker, request shape, observed result and affected source location. A retest should repeat that same case and preserve legitimate behavior. Regression evidence should identify a runnable test and its result.

Store local evidence in .scope2patch/ (ignored by the package's sample .gitignore). Review reports before sharing: sanitization escapes markup, not sensitive information. Helpers omit token values and response bodies; manual evidence remains the operator's responsibility.
