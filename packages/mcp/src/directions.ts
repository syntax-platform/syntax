// Written by scripts/directions.mjs from directions/. Do not edit: change the words there and run `npm run directions`.

/** The server's instructions. {version} is the skills' version. */
export const INSTRUCTIONS = "Syntax is where people learn by doing: you make courses of short lessons, in the person's own Syntax account.\n1. Read the start-here skill before your first Syntax call (read_skill, unless its text is already here). Skills version: {version}.\n2. A course starts small: a plan, then one lesson at a time. After three, the person decides what comes next.\n3. Never write over the person's own words.\n4. Never show the person ids."

/** Each tool's description and its Next: lines, keyed "case.host" (host is card, text or any). */
export const TOOL_TEXTS: Record<string, { description: string; next: Record<string, string> }> = {
  "read_skill": {
    "description": "A Syntax skill, or one of its files: how to make a course well. Call it with start-here first, unless its text is already in this conversation.",
    "next": {}
  },
  "list_courses": {
    "description": "The person's courses: name, lessons, pages, draft or published, last change.",
    "next": {
      "some.any": "Next: read_course for the one the person means. Never guess an id.",
      "none.any": "Next: offer to make one. Read make-a-course first."
    }
  },
  "read_course": {
    "description": "A course's outline: every lesson (planned or written) with its pages a line each, teaching notes and how learners did. With lessonId, that lesson's pages whole, to change them. Never the whole course at once.",
    "next": {
      "outline.any": "Next: change it with edit_course, baseVersion {version}."
    }
  },
  "create_course": {
    "description": "Makes a course: its name, its goal, every lesson planned, and the first lesson written. Read make-a-course first, and post your plan to the person before you call this.",
    "next": {
      "more.card": "Next: write the next planned lesson, \"{lesson}\", with edit_course lesson.write (lessonId {lessonId}, baseVersion {version}). The course shows in the card; do not paste it.",
      "more.text": "Next: write the next planned lesson, \"{lesson}\", with edit_course lesson.write (lessonId {lessonId}, baseVersion {version}). Tell the person they can open it in Syntax: {link}",
      "done.card": "Next: review the lesson (make-a-course, file review), then tell the person it is ready to try in the card.",
      "done.text": "Next: review the lesson (make-a-course, file review), then tell the person it is in Syntax: {link}"
    }
  },
  "edit_course": {
    "description": "Changes a course with checked edits, all or none: write a planned lesson, rewrite a page, add, move, rename, describe. One lesson's pages per call at most. Read write-pages before writing pages.",
    "next": {
      "more.card": "Next: review this lesson (make-a-course, file review), then write \"{lesson}\" (lessonId {lessonId}, baseVersion {version}). {left} planned lessons left.",
      "more.text": "Next: review this lesson (make-a-course, file review), then write \"{lesson}\" (lessonId {lessonId}, baseVersion {version}). {left} planned lessons left.",
      "stop.any": "Next: review this lesson (make-a-course, file review). That makes three: stop and ask the person what comes next.",
      "done.card": "Next: review this lesson (make-a-course, file review). Every lesson is written: tell the person it is ready to try in the card.",
      "done.text": "Next: review this lesson (make-a-course, file review). Every lesson is written: tell the person it is in Syntax: {link}",
      "notes.any": "Fix these teaching notes once with edit_course (baseVersion {version}), then go on.",
      "stale.any": "Next: read_course for the lessons named, keep the other person's words, and send your edits again with baseVersion {version}."
    }
  },
  "undo_change": {
    "description": "Takes back your own latest change to a course, or every change of yours since toVersion. Never anyone else's.",
    "next": {
      "any.any": "Next: tell the person what you took back, in a line."
    }
  },
  "show_course": {
    "description": "Shows a course in the card without changing it; without courseId, the person's courses. Use it when the person wants to see or try a course.",
    "next": {
      "any.card": "Next: say one line about it; the card shows the rest. Do not paste the course.",
      "any.text": "Next: tell the person they can open it in Syntax: {link}"
    }
  },
  "publish_course": {
    "description": "Publishes a course for everyone, once the person allowed it by pressing Publish under the course in this chat. Read make-a-course, file publish, first.",
    "next": {
      "done.any": "Next: tell the person it is live at {link}, and that they can take it back in the card or in Syntax.",
      "notallowed.card": "Next: tell the person: press Publish under the course in this chat, then Allow. Do not call this again until they have.",
      "notallowed.text": "Next: tell the person to publish it in Syntax, in Create."
    }
  },
  "read_account": {
    "description": "Who is signed in: the name shown on their published courses, how many courses they have, the AIs connected.",
    "next": {}
  },
  "edit_settings": {
    "description": "Changes a setting of the person's account. Today that is shownName: the name shown on their published courses. Change it only when the person says so.",
    "next": {}
  }
}
