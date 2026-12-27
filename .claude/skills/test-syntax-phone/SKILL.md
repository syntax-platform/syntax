---
name: test-syntax-phone
description: Test Syntax in a real mobile browser on an iOS Simulator or Android emulator through the Device panel and returned AgentDevice command. Use for Safari bars, swipe-down pop-ups, on-screen keyboard, home indicator, and touch ergonomics.
---

# Test Syntax on a phone

## Open the device

Call `device_list`, then `device_open` with the selected host and device IDs. The host boots the device and shows its live stream in the Device panel. Follow its returned `quickStart`, using the exact `agentDevice.command` and all `targetArgs` on every operation. Use `device_screenshot` to inspect the screen.

If device tools or the selected device are unavailable, report the blocker and stop verification. Do not install or switch to another automation system. A `390x844` window in [test-syntax](../test-syntax/SKILL.md) still checks responsive layout; say clearly that only desktop-simulated phone width was checked.

## Use an isolated dev server

Reuse this task's healthy dev server. Otherwise run `npm run dev` from the repository root, retain its terminal session, and read the actual port from its output. Dev uses the worktree's isolated `.syntax-dev/` directory and its own local account (`dev@localhost`), so nothing touches a real account. The Browser panel is not required for this workflow.

Read [dev fixtures](../test-syntax/references/dev-fixtures.md) only when seeding custom course libraries or resetting `.syntax-dev/`. Stop the dev server before direct state edits.

## Open Syntax on the phone

There is no native app to build or install: Syntax runs directly in the phone's browser. Pick the reachable origin for the device:
- iOS Simulator on this host: `http://127.0.0.1:<port>/`
- Android emulator on this host: `http://10.0.2.2:<port>/`
- Physical phone on the same network or Tailscale: the Network URL printed by `npm run dev`

Use the helper from the repository root with the returned executable and target arguments stored in `agent_device_command` and the Bash array `agent_device_target_args`:

```bash
.claude/skills/test-syntax-phone/scripts/open-phone.sh \
  <device-reachable-url> \
  "$agent_device_command" "${agent_device_target_args[@]}"
```

Reach the screen you need at `/dev/states`: tap your profile picture at the top right, then **Dev** at the bottom of the menu. The small **Dev** tab at the left edge goes back.

## Verify and retain

Exercise the affected flow and capture screenshots (`device_screenshot`) as a learner using the phone: check layout, visual hierarchy, touch ergonomics, and end-to-end flow, and iterate on anything that feels off before handing back.

Verify phone-only details:
- Every pop-up (`Sheet`, `MenuPanel`, `Dialog`, `ConfirmDialog`) closes with a swipe down (DECISIONS N93).
- Nothing hides under Safari's top/bottom bars or the home indicator.
- The on-screen keyboard does not cover the active input or action button.
- Touch presses respond immediately without sluggish tap delay or clipped scroll.

Retain the device and dev server while iterating. At teardown, close the AgentDevice session, call `device_close`, and stop only your own dev server by its captured PID. Never kill processes by pattern.
