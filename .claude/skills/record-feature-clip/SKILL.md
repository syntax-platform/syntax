---
name: record-feature-clip
description: Record a short, small clip of a Syntax feature in the real app for a pull request or What's New. Use when asked for a feature clip, pull request video or GIF, or a quick demo recording; use launch-video for a polished announcement video.
---

# Record a feature clip

A clip is one feature in under 12 seconds and 1.5 MB: the real app, Dev's own account, the cursor gliding to each
target and ringing each click.

1. Open Dev and reach the starting screen with States, as in [test-syntax](../test-syntax/SKILL.md). Never
   record a real account, real names, tokens, or anything from the user's own account.
2. Open a background tab with `preview_open` (`open: false`, `reuseExistingTab: false`) and pass its `tabId` on
   every call. Size it with `preview_resize` to 1280x800, navigate, and wait until the screen is settled.
3. Plan the steps before recording: each `preview_act` should advance the story. Call `preview_recording_start`,
   perform the steps, then `preview_recording_stop`. Clicks, hovers, and drags glide the cursor while a recording
   runs; thinking time between steps becomes dead air the script cuts.
4. Run `npm run clip -- <recording> --gif` (`--help` lists the flags). It keeps 400 ms of each pause, writes a
   30 fps H.264 MP4, a WebP poster (PNG where ffmpeg has no WebP encoder), and a GIF for pull request bodies, and fails with the measured size and
   duration when the clip is over budget. Over budget: record fewer steps rather than raising the limits.
5. Watch the clip and look at the poster at full size before sharing. Check that each step is visible, nothing
   private shows, and no frame is blank or stale. Re-record instead of shipping a rough take.
6. Upload the files to the pull request; never commit them. Close the preview tab you opened.

The script needs `ffmpeg` and `ffprobe` (on PATH, or named in `FFMPEG` and `FFPROBE`).
