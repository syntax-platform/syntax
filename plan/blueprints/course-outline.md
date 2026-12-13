# An Outline, and One Lesson, to Read

Follow [step 11](../design/create-build-order.md) and [mcp-data-layer PR 8](../design/mcp-data-layer.md). An AI reads a long course in pieces instead of all at once.

- `GET /api/courses/:id/outline` (viewer): the version and the course's fields, then each lesson's id and name and each page's id, kind and task line, then the checker's warnings by lesson id, page id and field. No page inputs.
- `GET /api/courses/:id/lessons/:lessonId` (viewer): that lesson whole. An unknown lesson answers 404 and lists the lesson ids there are.
- Both refuse a stranger and a course in Removed, as reading the course does.
- Test: the physics sample reads as 4 lessons and 36 pages, every page with exactly an id, a kind and a task; a stranger gets 404; one lesson comes back whole; an unknown lesson names every lesson id.
