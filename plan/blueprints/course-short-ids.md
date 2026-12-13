# One Short Id per Owner

Follow [step 9](../design/create-build-order.md) and [mcp-data-layer PR 6](../design/mcp-data-layer.md). A course's short id names it in links and to an AI, so one owner never holds two courses with the same one.

- In `server/src/courses.ts`, creating a course takes a per-owner lock inside its transaction, so two creates at once take turns across servers too. If the owner already has a course with that short id, including one in Removed, the create is refused with 409 and a free id (`slopes-2`, then `slopes-3`). Another owner may use the same short id. A retry with the same `requestId` still returns the first course.
- `course.replace` keeps the id, as before. Older duplicates are left as they are.
- Not in this step: the website keys server courses by the document's id, so an older pair would show only one of the two. Keying by the server's id belongs with step 7, where a clash keeps your version as a copy.
- Test: a second "slopes" is refused naming "slopes-2", then "slopes-3"; another owner is not affected; two simultaneous creates give one 201 and one 409; a retry with a requestId is not refused. The sample course in the tests gets its own id per call.
