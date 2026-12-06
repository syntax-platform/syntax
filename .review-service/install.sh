#!/usr/bin/env bash
# Installs or updates the review service's timer on the review machine.
#
#   bash .review-service/install.sh <address>
#
# <address> is the full address Claude Code must use for the inference service, starting with http.
# Run it from a clone of this repository, as the user the service will run as. It reads no environment
# variables. Read HOW-IT-RUNS.md in this folder first. The plan is plan/blueprints/review-service.md.
set -euo pipefail

REPOSITORY_URL='https://github.com/syntax-platform/syntax.git'
BASE_BRANCH='next'
CHECKOUT="$HOME/syntax-review/checkout"
UNIT_FOLDER="$HOME/.config/systemd/user"

address="${1:-}"
# Exactly one argument, with no space and no %, so an address pasted with a space cannot install its first half,
# and systemd cannot read a % in it as one of its own codes.
if [[ $# -ne 1 || "$address" != http* || "$address" == *[[:space:]%]* ]]; then
  echo 'usage: bash .review-service/install.sh <address>' >&2
  echo '<address> is the full address of the inference service, starting with http, with no space or %.' >&2
  exit 2
fi

# 1. Everything the service needs is here before anything is changed.
for program in git gh claude node systemctl loginctl timeout; do
  if ! command -v "$program" > /dev/null; then
    echo "$program is not on the path. Install it, or put its folder on the path, and run this again." >&2
    exit 1
  fi
done
# Names only. The value is never read.
unit_variable_names="$(systemctl --user show-environment | cut -d= -f1)"
if ! grep -qx 'ANTHROPIC_AUTH_TOKEN' <<< "$unit_variable_names"; then
  echo "ANTHROPIC_AUTH_TOKEN is not in the environment of the user's service manager, so Claude Code could not sign in to the inference service from a unit." >&2
  echo 'See HOW-IT-RUNS.md, "Install or update it".' >&2
  exit 1
fi

# 2. The checkout the service runs from, at the base branch.
if [[ -d "$CHECKOUT/.git" ]]; then
  git -C "$CHECKOUT" fetch --quiet origin "$BASE_BRANCH"
else
  mkdir -p "$(dirname "$CHECKOUT")"
  git clone --quiet "$REPOSITORY_URL" "$CHECKOUT"
fi
git -C "$CHECKOUT" checkout --quiet --force --detach "origin/$BASE_BRANCH"

# 3. A dry run with the node the service will use, before anything but the checkout is changed. A missing sign-in for
#    the review account is found here.
if ! (cd "$CHECKOUT" && node .review-service/review.mjs --dry-run); then
  echo 'The dry run failed, so nothing but the checkout was changed. What it printed is above.' >&2
  echo 'See HOW-IT-RUNS.md, "If every run stops".' >&2
  exit 1
fi

# 4. The service. The programs are named by the folders they are in now. The machine sets ANTHROPIC_BASE_URL
#    for every program to an address nothing listens on, so the service is given its own. The fetch before
#    each run has the five minutes every git call in the script has: the unit has no time limit, so a fetch
#    that stalls would stop every later run.
node_folder="$(dirname "$(command -v node)")"
claude_folder="$(dirname "$(command -v claude)")"
gh_folder="$(dirname "$(command -v gh)")"
git_folder="$(dirname "$(command -v git)")"
timeout_program="$(command -v timeout)"
mkdir -p "$UNIT_FOLDER"
cat > "$UNIT_FOLDER/syntax-review.service" <<UNIT
[Unit]
Description=Review open pull requests into $BASE_BRANCH of Syntax with Claude Code

[Service]
Type=oneshot
WorkingDirectory=$CHECKOUT
Environment=PATH=$node_folder:$claude_folder:$gh_folder:$git_folder:/usr/local/bin:/usr/bin:/bin
Environment=ANTHROPIC_BASE_URL=$address
# The service always runs the version of itself that is on the base branch. --force discards any local edit.
ExecStartPre=$timeout_program 5m $git_folder/git fetch --quiet origin $BASE_BRANCH
ExecStartPre=$git_folder/git checkout --quiet --force --detach origin/$BASE_BRANCH
ExecStart=$node_folder/node .review-service/review.mjs
# No time limit on the unit: every call inside the script has its own, and a long queue must not be cut
# off in the middle of a review.
UNIT

# 5. The timer: two minutes after boot, then three minutes after each run ends.
cat > "$UNIT_FOLDER/syntax-review.timer" <<UNIT
[Unit]
Description=Run the Syntax review service three minutes after each run ends

[Timer]
OnBootSec=2min
OnUnitInactiveSec=3min

[Install]
WantedBy=timers.target
UNIT

# 6. So the timer runs when nobody is signed in.
loginctl enable-linger "$(id -un)"

# 7. Start the timer. It is restarted, so that a changed unit file takes effect on an update.
#    A timer started long after boot fires at once, so the first run begins now.
systemctl --user daemon-reload
systemctl --user enable --quiet syntax-review.timer
systemctl --user restart syntax-review.timer
echo
echo 'Installed, with the address that was given. Is it running?'
echo '  systemctl --user list-timers syntax-review.timer'
echo '  journalctl --user -u syntax-review.service -n 30 -o cat'
systemctl --user list-timers syntax-review.timer --no-pager
