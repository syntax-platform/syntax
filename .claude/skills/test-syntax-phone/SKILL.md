---
name: test-syntax-phone
description: Test Syntax in a phone's own browser, on an iOS Simulator or Android emulator, through the Device panel. Use for anything a resized desktop window cannot show, such as Safari's bars, swipes, the on-screen keyboard and the home indicator.
---

# Test Syntax on a phone

## Open the device

Call `device_list`, then `device_open` with the selected host and device IDs. T3 Code boots the device and shows
its live stream in the Device panel. Follow its returned `quickStart`, using the exact `agentDevice.command` and
all `targetArgs` on every operation. Use `device_screenshot` to inspect the screen.

If the device tools or the selected device are unavailable, report the blocker and stop verification. Do not
install or switch to another automation system. A 390x844 window in
[test-syntax](../test-syntax/SKILL.md) still checks layout; say that is all it checked.

## Use isolated state

Reuse this task's healthy dev server. Otherwise run `npm run dev` from the repository root, retain its terminal
session, and read the actual port from its output. Dev has an account and saved data of its own, so nothing here
touches a real one.

## Open Syntax

There is no app to install: open Syntax in the phone's browser with the returned command, `open <url>` and all
returned target arguments. An iOS Simulator on this computer can use `http://localhost:<port>/`; an Android
emulator reaches it at `http://10.0.2.2:<port>/`; a real phone uses the Network address Dev printed.

Reach the screen you need with States: your picture at the top right, then States at the foot of the menu.

## Verify

Exercise the affected flow and capture evidence. Actually inspect the screenshots (`device_screenshot`) as a
learner using the feature: check layout, visual hierarchy, touch ergonomics, and flow, and iterate on anything
that feels off until you are satisfied before handing back. Look at what only a phone has: every pop-up closes
with a swipe down, nothing hides under Safari's bars or the home indicator, the keyboard does not cover the
field being typed in, and a finger's press answers at once.

Retain the device and server while iterating. At teardown, close the AgentDevice session, call `device_close`,
and stop only your own dev server.
