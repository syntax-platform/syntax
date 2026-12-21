The person pressed Publish in the card and allowed you to publish this course, once, within 30 minutes. Before you publish:
1. Description: one or two sentences on what the learner can do at the end, under 280 characters. Set it with edit_course, op course.describe (add up to three short facts if they help).
2. Subject: the field it belongs to, such as Programming, Maths or Physics. Set it with course.set.
3. Cover: a colour that suits the subject, or an HTTPS picture you are sure may be used. Set it with course.set.
4. Shown name: the name the person is shown under on the course. Ask them if you do not know it, or use the name they gave in this chat. If they already have one, Syntax keeps theirs.
Then call publish_course with courseId and shownName. If it is refused, each problem names the lesson, the page and the words: fix them with edit_course and call publish_course again. When it is live, tell the person they can take it back in the card or in Create.
