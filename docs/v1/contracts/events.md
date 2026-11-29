# SyntaxEvent and the logger

**Version** 1. **Source** `packages/api/src/events.ts` and `ExtensionLogger` in `packages/api/src/extension.ts`. **Decisions** 12, 46; spec 08 section 6. **Test** `packages/api/test/contracts.test.mjs` ("host event names follow the naming rule"), plus the diagnostics spine tests in S0.5 pull request 2.

- Every log line is one `SyntaxEvent`. It always carries `syntaxVersion` and `session`, so one copied line is self-contained.
- `warn`, `error` and `fatal` carry a catalogued `code`; `error` and `fatal` also carry a `hint`.
- `data` holds scalars and short arrays only, so lines stay greppable and cannot carry lesson content or answers.
- Host event names are a fixed list (`HOST_EVENTS`) in the form `<subject>.<object>.<outcome>` with a past-tense outcome. The logger accepts only those names.
- Extensions log through `ctx.log`. Those lines are always `extension.log` with `source: "extension"`, so they never collide with host events.
- Repeats within 60 seconds fold into one event with `count` and `lastTime`.
- Each event gets an `id` that survives folding, so one learner-facing message can point at one incident (DECISIONS 46).
