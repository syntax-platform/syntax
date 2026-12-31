---
name: testing-a-lesson
description: Play a lesson in your head to find where learners get stuck. Use after writing each lesson.
metadata:
  given: look-back
---

# Testing a lesson

Play the lesson page by page, knowing only what the pages before taught, as one learner who gets everything right, one who makes the lesson's mistake, and one in a hurry. Fix the first place somebody would stop.

## Bad and good

**Bad.** From a Java course Gemini made in Syntax: a page asks them to fix a division, and a comment in the code says "use a double cast or 7.0 / 2". Somebody in a hurry types what the comment says and learns nothing.

**Good.** The same page without the comment. They run it, see 3.0, and have to work out why.

## Write down where they get stuck

Take a lesson that opens with this program and asks "How many lines does it print?"

```python
for i in range(3):
    print("Hi")
```

| Page | What the learner knows | Where they get stuck |
| --- | --- | --- |
| 1 | `print` | They have never seen `for`, `i` or `range`. They might guess 1, 2 or 3. |

Guessing is fine here if the next page lets them run it. If the next page asks about `range(5)` instead, they are stuck again for the same reason. Let them run the program first, and ask afterwards.

## Three learners

- **One who gets everything right.** Do they ever have to think, or could they tap the obvious answer eight times?
- **One who makes the lesson's mistake every time.** Does a reply tell them what they did? After the text page, would they still make it?
- **One in a hurry**, who reads only the question and the answers. Can they still tell what to do?

## Questions for the whole lesson

If the answer to any of these is yes, change the lesson:

- Could somebody finish it by tapping through?
- Is there a page where they only read, apart from the text page?
- Is any reply to a wrong answer one that would fit any question?
- Is a picture there only to look at?
- Does the answer appear in the question, a label, or a step shown earlier?
- Do the last questions all use the same method in a row?

## On every page

- What do I have to do? It should be clear in a few seconds.
- What is new? There should be one new thing or nothing.
- What do I know after this page that I didn't before? If nothing, take the page out.

## Afterwards

Fix the place where somebody would stop first. Then play from there again, because a new page changes what they know on the pages after it.

If you are checking a course for somebody, tell them the page and what happens there: "On page 4 you need to know what `range` counts from, and that comes on page 6."
