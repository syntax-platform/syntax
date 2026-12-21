# Closing report and publishing

Read this file at step 7 before writing your reply to the user, and whenever the person asks to publish a course.

## Closing report (after `create_course` or `edit_course`)

Apply `course-voice` to every sentence. Keep the whole reply under about 120 words for a 3-lesson creation, or under 80 words for a targeted edit. Do not narrate the tools you called.

Write it to this exact shape:

```
Saved **{Course name}** ({N} lessons, {M} pages): {one-clause learner outcome}.

**Lessons**

1. **{Lesson 1 name}.** {One short sentence on what the learner does.}
2. **{Lesson 2 name}.** {One short sentence on what the learner does.}
3. **{Lesson 3 name}.** {One short sentence on what the learner does.}

What next?

- **Add lessons 4 to 6:** {concrete topics for Batch 2}.
- **Adjust a lesson:** tell me which lesson or page to change.
- **Publish:** press Publish in the course card (or in Syntax Create) when you are ready to share it.
```

For an edit or learner-data improvement pass, swap **Lessons** for **Changes** (1 bullet per changed page, naming the lesson, page, data signal if any, and what changed), then keep the `What next?` menu.

For an offline CLI run, open with `Wrote **{Course name}** to <path> ({N} lessons, {M} pages). Open it in Syntax with Add from a file.` instead of `Saved`, and drop the Publish bullet.

## Publishing (person-only gate)

Only the person decides to publish. Never call `publish_course` until the person has pressed Publish in the course card (or in Syntax Create) and allowed publishing for this course.

When the person asks to publish before allowing it:
- Tell them in one line to press **Publish** in the course card under your reply (or in Syntax Create if there is no card).

Once they allow it (valid for 30 minutes, once):
1. **Description and facts:** ensure `description` is 1 or 2 crisp sentences on what the learner can do at the end (under 280 characters), with up to 3 plain `facts` (each 20 to 140 characters ending in `.`, `!`, or `?`). Set with `edit_course`, op `course.describe`.
2. **Subject and cover:** set `subject` (e.g., `Computing`, `Math`, `Science`, `English`, `History`, `Geography`, `Languages`, `Arts`, `Business`) and `colour` (one of `blue`, `violet`, `amber`, `rose`, `green`, `teal`, `indigo`, `emerald`, `sky`, `orange`, `coral`, `plum`, `neutral`, never a hex code; or an HTTPS `picture` you are sure may be used) with `edit_course`, op `course.set`.
3. **Shown name:** pass `shownName` to `publish_course`. Ask the person if you do not know the name they want shown, or use the name they gave in this chat. If their account already has a maker name, Syntax keeps theirs.
4. **Call `publish_course`** with `courseId` and `shownName`.
5. **If refused by `publicCheck`:** each problem names the lesson, page, and surrounding words (email, phone-like number, or restricted badge word like "Official"/"Verified"). Fix every flagged string with `edit_course` and call `publish_course` again.
6. **When live:** give the course URL in one line and tell the person they can take it back anytime in the card or in Syntax Create.
