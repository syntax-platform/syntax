# Message catalogue and diagnostics

**Version** 1. **Source** `packages/api/src/messages.ts` and `packages/api/src/diagnostics.ts`. **Decisions** 6, 13; spec 08 section 5, spec 03 section 9. **Test** `packages/api/test/contracts.test.mjs` ("every catalogued message has copy, a hint, known actions and no em or en dashes").

- Every code the app, the CLI and the docs show is one entry in `messages`: `level`, `title`, `body`, `hint`, `actions` and `surface`.
  - `title` and `body` are learner copy.
  - `hint` is for whoever fixes the problem.
  - Action ids map to fixed labels (`ACTION_LABELS`).
- Codes are readable `UPPER_SNAKE` with an area word (`EXT_START_THREW`, `MANIFEST_ID_INVALID`). They are never reused or renamed; a retired code keeps its entry with `retired: true`.
- `diagnostic(code, values, { location, fix })` builds the one diagnostic shape from the catalogue. A missing placeholder stays visible as `{name}`, so it is easy to spot.
- The lint test enforces:
  - every entry has non-empty copy;
  - no em or en dashes;
  - only known actions;
  - no developer words in learner-facing copy.
