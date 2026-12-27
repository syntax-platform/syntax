# text

The learner reads an explanation. On the first lesson of a course, a full page may say what the subject is, or what this course will teach. Later, use it after the first questions, to answer what they wonder.

```json
{
  "kind": "text",
  "body": "`range(30)` hands out 30 numbers, one at a time. The line under `for` runs once for each number, so one `print` makes 30 lines.\n\nThis is called a **`for` loop**."
}
```

- About 35 words on a later lesson, not counting sums. The opening pages of a course may be a full page, up to 120 words. Leave an empty line between paragraphs.
- Markdown is drawn. A short program may sit in a fenced block, with its language after the opening marks. A program they should study line by line is a `read-code` page.
- Never last in a lesson.
- Explain one thing. A second thing gets a page of its own, with a question in between.

`writing-explanations` shows how to write it.
