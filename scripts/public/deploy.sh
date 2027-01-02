#!/bin/zsh
# Puts this checkout's HEAD (the course server) and its built dist/ live at the public address.
# Everything it keeps lives in SYNTAX_PUBLIC_HOME (default ~/syntax-public), outside any checkout:
#   releases/<commit>/  the code and build that run, current -> the live one
#   server.env          the server's settings (written once by hand, see docs/running/public-build.md)
#   data/pg, backups/   the database and its daily copies; logs/syntax.log, the one log file
# Build dist/ first: docs/running/public-build.md has the command.
set -euo pipefail
HOME_DIR=${SYNTAX_PUBLIC_HOME:-$HOME/syntax-public}
REPO=$(git rev-parse --show-toplevel)
SHA=$(git -C "$REPO" rev-parse --short HEAD)
REL="$HOME_DIR/releases/$SHA"
NODE=$(command -v node)
[[ -f "$REPO/dist/app/index.html" ]] || { echo "Build dist/ first (docs/running/public-build.md)."; exit 1; }
[[ -f "$HOME_DIR/server.env" ]] || { echo "Write $HOME_DIR/server.env first (docs/running/public-build.md)."; exit 1; }
node "$REPO/scripts/check-build.mjs" --public >/dev/null || { echo "dist/ is not a public build."; exit 1; }

mkdir -p "$HOME_DIR/releases" "$HOME_DIR/logs" "$HOME_DIR/data" "$HOME_DIR/backups"
rm -rf "$REL" && mkdir -p "$REL"
git -C "$REPO" archive HEAD server packages/course packages/mcp scripts/serve-dist.mjs address.ts | tar -x -C "$REL"
cp -R "$REPO/dist" "$REL/dist"
(cd "$REL/packages/course" && npm ci --no-audit --no-fund --silent && npm run --silent build) </dev/null
(cd "$REL/packages/mcp" && npm ci --no-audit --no-fund --silent --omit=dev) </dev/null
(cd "$REL/server" && npm ci --no-audit --no-fund --silent --omit=dev) </dev/null

# One small runner per process; launchd starts them at login and again whenever they stop.
cat > "$HOME_DIR/run-server.sh" <<RUN
#!/bin/zsh
set -a; source "$HOME_DIR/server.env"; set +a
cd "$HOME_DIR/current/server" && exec "$NODE" src/main.ts
RUN
cat > "$HOME_DIR/run-site.sh" <<RUN
#!/bin/zsh
cd "$HOME_DIR/current" && PORT=\${SITE_PORT:-5310} VITE_BASE=/ exec "$NODE" scripts/serve-dist.mjs
RUN
chmod +x "$HOME_DIR/run-server.sh" "$HOME_DIR/run-site.sh"
for part in server site; do
  plist="$HOME/Library/LaunchAgents/net.syntax.public.$part.plist"
  cat > "$plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>net.syntax.public.$part</string>
  <key>ProgramArguments</key><array><string>$HOME_DIR/run-$part.sh</string></array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>5</integer>
  <key>StandardOutPath</key><string>$HOME_DIR/logs/syntax.log</string>
  <key>StandardErrorPath</key><string>$HOME_DIR/logs/syntax.log</string>
</dict></plist>
PLIST
done

# An open tab may still ask for the files of the build it started with, so the older app files stay beside the new.
[[ -d "$HOME_DIR/current/dist/app/assets" ]] && cp -Rn "$HOME_DIR/current/dist/app/assets/." "$REL/dist/app/assets/" || true
# A restart ends every open MCP session, so it waits until no AI has called for 10 minutes.
# A call that was refused does not count: old chats keep closing sessions that are long gone.
# SYNTAX_DEPLOY_NOW=1 skips the wait, for a fix that cannot wait.
LOG="$HOME_DIR/logs/syntax.log"
until [[ -n "${SYNTAX_DEPLOY_NOW:-}" ]] || ! node -e '
  const lines = require("fs").readFileSync(process.argv[1], "utf8").trim().split("\n").slice(-5000)
  const since = Date.now() - 10 * 60_000
  process.exit(lines.some(l => { try { const e = JSON.parse(l); return e.path === "/mcp" && e.status < 400 && Date.parse(e.time) > since } catch { return false } }) ? 0 : 1)
' "$LOG" 2>/dev/null; do
  echo "An AI used Syntax in the last 10 minutes. Waiting for a quiet minute before restarting."
  sleep 60
done
ln -sfn "$REL" "$HOME_DIR/current"
for part in server site; do
  label="gui/$(id -u)/net.syntax.public.$part"
  # bootout returns before the old process has gone; wait, or bootstrap fails with an I/O error.
  if launchctl print "$label" >/dev/null 2>&1; then
    launchctl bootout "$label" || true
    for i in {1..40}; do launchctl print "$label" >/dev/null 2>&1 || break; sleep 0.25; done
  fi
  launchctl bootstrap "gui/$(id -u)" "$HOME/Library/LaunchAgents/net.syntax.public.$part.plist"
done
# Keep the last five releases to go back to.
ls -1t "$HOME_DIR/releases" | tail -n +6 | while read -r old; do [[ "$HOME_DIR/releases/$old" != "$(readlink "$HOME_DIR/current")" ]] && rm -rf "$HOME_DIR/releases/$old"; done
echo "live: $SHA"
