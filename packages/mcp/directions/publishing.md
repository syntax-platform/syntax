The person pressed Publish in the card and allowed you to publish this course, once, within 30 minutes. Before you publish:
1. Description: one or two sentences on what the learner can do at the end, under 280 characters. Set it with edit_course, op course.describe (add up to three short facts if they help).
2. Subject: the field it belongs to, such as Programming, Maths or Physics. Set it with course.set.
3. Cover: the picture and colour were chosen when the course was planned. To change them, set "picture" with course.set to one thing people think of for this subject, with its colour in front, like "red guillotine" or "gold anchor". No link, book, brain or light bulb.
4. Shown name: the name the person is shown under on the course. Ask them if you do not know it, or use the name they gave in this chat. If they already have one, Syntax keeps theirs.
Then call publish_course with courseId and shownName. If it is refused, each problem names the lesson, the page and the words: fix them with edit_course and call publish_course again. When it is live, tell the person they can take it back in the card or in Create.
