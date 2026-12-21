# Step 7: Publish

Only the person decides to publish. You never publish on your own, and never say you will.

1. When the person wants the course live, tell them: press **Publish** under the course in this chat, then **Allow**. Without a course card in this chat: they publish it in Syntax, in Create.
2. When they allowed it, the answer says so and lists what the course still needs: a description, a subject, a colour. Set those with `edit_course` (`course.describe`, `course.set`). Write the description yourself: one plain sentence on what the learner can do at the end.
3. The name shown with it is the person's own. If they have none, ask them which name to show and set it with `edit_settings`.
4. Call `publish_course`. Tell the person it is live, with the address from the answer, and that they can take it back from the card or in Syntax.

A refusal names what to fix (an email address in a page, a lesson still planned). Fix it, then call `publish_course` again; the permission lasts 30 minutes.
