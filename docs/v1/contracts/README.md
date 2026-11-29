# Contracts

The exact interfaces between the parts of Syntax Extensions V1. They were written first in stage S0.5, before any layer widened.

The contracts live in TypeScript types and Zod schemas. Each page lists the contract's version, source, decisions, and tests. See [Decision 22](../DECISIONS.md) and the [S0.5 plan](../plans/S0.5.md).

| Contract | Version | Source |
|---|---|---|
| [syntax.json](manifest.md) | 1 | `packages/api/src/manifest.ts` |
| [Extension entry and context](extension.md) | API 0.1.0 | `packages/api/src/extension.ts` |
| [Course model and player phases](course-model.md) | 1 | `packages/lesson/src/model.ts`, `packages/lesson/src/builders.ts` |
| [Block contract](block.md) | 1 | `packages/lesson/src/block.ts` |
| [Message catalogue and diagnostics](messages.md) | 1 | `packages/api/src/messages.ts`, `packages/api/src/diagnostics.ts` |
| [SyntaxEvent and the logger](events.md) | 1 | `packages/api/src/events.ts`, `ExtensionLogger` in `packages/api/src/extension.ts` |
| [CLI result](cli.md) | `syntax.cli/1` | `packages/api/src/cli.ts` |

Changing a contract means changing its source, its test and the file here in the same pull request. A change that breaks existing extensions also bumps its version and gets a DECISIONS entry.
