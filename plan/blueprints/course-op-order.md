# One name per edit and exact undo

An author or AI should see each edit once. Undo should restore the saved course byte for byte, including any content above a question.

In packages/course/src/ops.ts, keep the first page.move definition. The second repeats the same missing-page message inline where the first uses noPage. Remove the second. Keep the existing lookup and public list. Put before after id in PAGE_KEYS to match the page schema. No new API or stored format.

In test/core.test.ts check that all edit names are unique and page.move remains available. In test/undo.test.ts clear the content above a question with page.set and undo it through the existing round trip. Compare the full JSON text with the checked original.
