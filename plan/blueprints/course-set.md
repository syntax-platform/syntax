# Change the course card and level size

Follow [the second course edit](../design/mcp-data-layer.md). In packages/course/src/ops.ts add course.set alongside course.describe. Accept only colour, picture, subject, author and levelSize. Reuse Course's field rules. Omitted fields stay as they are. Null clears an optional field, so an empty author is different from no author. The checker supplies a level size of four for older documents. The edit must never supply that default when changing another field.

Copy the course and return one course.set with only the old values for the requested fields. The existing ordering pass restores the original field order. No new export, stored format or dependency.

In test/undo.test.ts compare the saved JSON after each edit and undo, with and without previous card details. In test/core.test.ts check combined edits, unchanged fields, clearing details, the allowed colours on refusal and the published argument schema.
