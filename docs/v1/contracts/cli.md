# CLI result

**Version** `syntax.cli/1`. **Source** `packages/api/src/cli.ts`. **Decisions** 13, 51; spec 05 section 6.13. **Test** the envelope tests in S0.5 pull request 6.

- With `--json`, stdout holds exactly one `CliEnvelope`: `schema`, `command`, `ok`, `durationMs`, `data` and `diagnostics`. Logs go to stderr. Long-running commands print newline-delimited events, with the envelope last.
- `ok` is false when any diagnostic is an error.
- Exit codes:
  - `0` success;
  - `1` the command ran and found problems;
  - `2` usage error;
  - `3` environment problem;
  - `130` interrupted.
- The MCP server and tests call the same functions and get the same object.
