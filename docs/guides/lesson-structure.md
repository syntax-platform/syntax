---
title: Lesson Structure
description: How a Syntax lesson is built, and how its words are written.
---

A lesson gives the learner a chance to use one idea. Choose what they should be able to do at the end, then decide how much of the method to show.

## The opening lesson

A worked example and one exercise can be enough. Explain the idea in plain language, show how it produces a result and let the learner change one detail. Skip the course overview.

If the learner already knows enough to predict the result, let them predict it first. Give them the evidence to check their prediction. Show the unfamiliar step before asking them to use it.

## Later lessons

Reduce the help as the learner gains experience. In a programming course, they might first edit a condition in working code, then supply a missing part, then write a program for inputs they have never seen. When choosing the method is the skill, leave that choice to them.

Keep an explanation beside the example it refers to. Explain one thing in about 40 words: what it is, how it works, and one small example. Put each step of a sum on a line of its own. End with a task that shows what the learner can do. Explain the reason behind a correct answer and help a learner who misses it see which step to reconsider.

A guided `write-code` exercise can be the entire lesson. Put the explanation in `teach`, working starter code in `code`, and the change to make in `prompt`. The explanation stays visible while the learner edits.

For a sequence of pages, the first lesson takes 2 to 6 pages and later lessons take 3 to 12. A workspace is a whole lesson on its own. Its starter files hold the setup and its `teach` field explains the new idea.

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

Use a fence labelled `output` for printed results. Syntax shows the output without line numbers.

A program they should follow line by line belongs on a `run-code` page, which asks what it prints and then runs it with each value beside its line. A fence on a text page is for the smallest example beside the sentence that names it.

Do not write a list of what the course will teach. Do not send the learner out of the lesson to work somewhere else. Do not paste raw HTML.

## What to read next

- [Making a Course](./making-a-course.md): the file, the lesson types, and the checker.
- The [guidance](https://github.com/syntax-platform/syntax/tree/main/packages/mcp/guidance) every AI is sent: how to plan a course, open a lesson, write a question, and explain a wrong answer.
