# @syntax-platform/mcp

Standalone MCP server for Syntax supporting both Streamable HTTP (for hosted deployments like `mcp.syntax1.one`) and `stdio` (for local CLI, Claude Code, and Cursor).

This package contains zero database drivers, zero Drizzle queries, and zero duplicated course logic. Every tool call delegates to `@syntax-platform/course/actions` and forwards to a running Syntax core server (`SYNTAX_API_URL`) using the caller's OAuth bearer token.

## Environment variables

- `SYNTAX_API_URL`: Core Syntax API server base URL (default `https://api.syntax1.one`).
- `SYNTAX_SITE_URL`: Syntax web app URL for card links (default `https://app.syntax1.one`).
- `SYNTAX_MCP_TRANSPORT`: `stdio` (default) or `http`.
- `SYNTAX_TOKEN`: Bearer token for `stdio` mode.
- `SYNTAX_MCP_URL`: Public URL of the HTTP MCP server for OAuth protected resource metadata.
- `SYNTAX_MCP_APP_PATH` / `SYNTAX_MCP_APP_DIR` / `SYNTAX_MCP_APP_URL`: Location of `course-window-1.html` for `ui://syntax/course-window-1.html`.
