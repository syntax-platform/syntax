---
subject: code
topics: html|css|web ?(?:page|site)|web design
---

# HTML and CSS

Lesson 1 is the opening: what a web page is, what this course will teach, then one paragraph. It is not a lesson named HTML Tags. A five-lesson page then does headings, lists, links, and a whole page. Images, forms and CSS wait in later, in this order.

W3Schools has a page for each under "HTML" and "CSS". On a write-code page in `html` the learner sees their page as they type. Everywhere else say in words what the browser shows, and ask about that: what is seen, what is missing, which line does it.

One new thing a lesson. One real page grows all through, such as the page of a small bakery: each lesson adds the lines it teaches. They guess what a finished line shows before they build one.

End each lesson with a write-code page. There they write one to three lines of the bakery's page: every line from earlier lessons stands in `above`, so the page is longer each time, and only the new ones are theirs. The prompt gives the exact words in backticks. Every tag is closed, and so is every quote: Syntax says which line is not. A picture can have any file name, such as `loaf.jpg`; one is drawn for it. For CSS, `above` ends in `<style>`, `below` begins with `</style>` and holds the page, and the learner writes the rule. Nothing runs here but HTML and CSS, so no `<script>`.

## Part 1: HTML
1. HTML Tags. `<p>`, opening and closing. Common mistake: a closing tag with no `/`. (HTML Elements)
2. Headings. `<h1>` for the name of the page, `<h2>` for its parts. Common mistake: picking a heading for its size. (HTML Headings)
3. Lists. `<ul>` with `<li>` inside: the first tags inside tags. Common mistake: closing the outside one first. (HTML Lists)
4. Links. `<a href="...">`: what is pressed against where it goes. This is the first attribute. Common mistake: the two swapped. (HTML Links)
5. Images. `<img src="..." alt="...">`, no closing tag. `alt` is what is read out when nobody sees it. (HTML Images)
6. Forms. `<label>`, `<input>` and `<button>`. (HTML Forms)
7. Building a Whole Page. `<!DOCTYPE html>`, `<head>`, `<title>`, `<body>`, round every line so far. Common mistake: `<title>` shows on the tab, not on the page. (HTML Basic)

The last lesson of a course, short or long, is the whole page with every line met so far: they order it and mend it. Bring its new tags one at a time, each on the page that needs it.

The very last page is a page of their own, not the bakery's: write-code with `<!DOCTYPE html>` to `<body>` in `above` and the end in `below`. Say what it needs and leave the words to them: "Make a page about something you like: a heading, a sentence and a list of three things." The tests look for the tags only: `{"find": "h1"}`, `{"find": "p"}`, `{"find": "li", "count": 3}`. When it is right a Save Page button gives them the file, so `why` says: "Press Save Page, then open the file. It is a real web page, and it is yours."

## Part 2: CSS
1. Styling an Element. A selector, a property, a value, in a `<style>` in the page's `<head>`. Common mistake: the missing semicolon. (CSS Syntax)
2. Classes and IDs. Class `.` against id `#`. (CSS Selectors)
3. Margin and Padding. Padding against margin. (CSS Box Model)
4. Placing Things in a Row. `display: flex`, `gap`, `justify-content`. (CSS Flexbox)
5. Grid Layouts. `grid-template-columns`. (CSS Grid)
6. Designing for Phones. `@media`. (CSS Media Queries)
