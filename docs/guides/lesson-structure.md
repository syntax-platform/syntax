---
title: Lesson Structure
description: How a Syntax lesson is built, and how its words are written.
---

A lesson is a short run of pages about one new thing. Most pages ask the learner to do something. A text page explains what they just tried.

## The opening lesson

The first lesson of a new course opens in this order:

1. A text page: what this subject is, beside the smallest example.
2. A text page: what this course will teach, in sentences.
3. One small try.

Write those pages for this subject, in your own words. Page 2 is sentences, not a list of topics. Later lessons do not open by talking about the course.

## Later lessons

A later lesson has one new idea. A usual shape is:

1. Meet it, or try it first if they already know enough to try.
2. Two quick questions, one thing changed each time.
3. One text page that says why it came out that way.
4. Harder questions that use the same idea.
5. A last question where the usual mistake looks right.

A second text page is fine when questions sit between the two. A lesson that is mostly reading teaches little. At most half the questions pick from a list.

The first lesson of a course may tell a whole page, up to 120 words. A later text page is shorter: about 35 words, and never more than 120. A longer text is a `passage`.

## Words on a page

A text page, and the words above a question, may use markdown:

- An empty line, or a new line, starts a new paragraph.
- `**bold**`, `*stress*`, `` `code` ``, `$maths$`, and `[[term|what it means]]`.
- A fenced program, with its language after the opening marks:

````
```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Hello");
    }
}
```
````

- Headings, lists, quotes and tables, when they help the learner see the idea.

A program they should study line by line belongs on a `read-code` page, with a note on each line. A fence on a text page is for the smallest example beside the sentence that names it.

Do not write a list of what the course will teach. Do not send the learner out of the lesson to work somewhere else. Do not paste raw HTML.

## What to read next

- [Making a Course](./making-a-course.md): the file, the lesson types, and the checker.
- The skills in [packages/mcp/skills](https://github.com/syntax-platform/syntax/tree/main/packages/mcp/skills): how an AI is taught to plan a course, open a lesson, write a question, and explain a wrong answer.
