#!/usr/bin/env bash
# Installs or updates the review service on this machine. Safe to run again.
set -euo pipefail

REPOSITORY="https://github.com/syntax-platform/syntax.git"
HOME_DIR="$HOME/syntax-review"
CHECKOUT="$HOME_DIR/checkout"
UNITS="$HOME/.config/systemd/user"

for tool in git gh claude node systemctl; do
  command -v "$tool" >/dev/null || { echo "Missing: $tool. Install it and run this again."; exit 1; }
done
gh auth status >/dev/null 2>&1 || { echo "GitHub is not signed in here. Run: gh auth login"; exit 1; }

mkdir -p "$HOME_DIR" "$UNITS"
if [ -d "$CHECKOUT/.git" ]; then
  git -C "$CHECKOUT" fetch --quiet origin next
  git -C "$CHECKOUT" checkout --quiet --detach origin/next
else
  git clone --quiet --branch next "$REPOSITORY" "$CHECKOUT"
fi

# The newest Node on this machine. The script needs a current one.
NODE_BIN="$(ls -d "$HOME"/.nvm/versions/node/*/bin 2>/dev/null | sort -V | tail -1 || true)"
[ -n "$NODE_BIN" ] || NODE_BIN="$(dirname "$(command -v node)")"

# Claude Code's address on this machine. Its inference service listens on the network address,
# not on 127.0.0.1, so the machine-wide default does not work for a service. Set it here only.
ENDPOINT="${SYNTAX_REVIEW_ENDPOINT:-}"
if [ -z "$ENDPOINT" ]; then
  ADDRESS="$(ss -ltn 2>/dev/null | awk '/:8787 / {print $4; exit}')"
  [ -n "$ADDRESS" ] && ENDPOINT="http://$ADDRESS/anthropic"
fi

cat > "$UNITS/syntax-review.service" <<UNIT
[Unit]
Description=Review open pull requests into next (Syntax)
After=network-online.target

[Service]
Type=oneshot
WorkingDirectory=$CHECKOUT
Environment=PATH=$NODE_BIN:$(dirname "$(command -v claude)"):/usr/local/bin:/usr/bin:/bin
${ENDPOINT:+Environment=ANTHROPIC_BASE_URL=$ENDPOINT}
ExecStartPre=/usr/bin/git fetch --quiet origin next
ExecStartPre=/usr/bin/git checkout --quiet --detach origin/next
ExecStart=$NODE_BIN/node .review/review-open-pull-requests.mjs
TimeoutStartSec=3h
Nice=10
UNIT

cat > "$UNITS/syntax-review.timer" <<UNIT
[Unit]
Description=Review open pull requests into next every three minutes (Syntax)

[Timer]
OnBootSec=2min
OnUnitInactiveSec=3min
Persistent=true

[Install]
WantedBy=timers.target
UNIT

systemctl --user daemon-reload
systemctl --user enable --now syntax-review.timer
echo "Installed. Next run:"
systemctl --user list-timers syntax-review.timer --no-pager | sed -n 1,3p
