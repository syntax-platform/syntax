// Which planet a course's subject is drawn as, for Syntax's own course subjects. Used by the Courses
// page and by onboarding to match a picked subject to a course. A subject not listed keeps its own
// name, which the category registry gives a colour of its own.
const PLANET_FOR: Readonly<Record<string, string>> = {
  maths: 'math',
  math: 'math',
  counting: 'math',
  data: 'data',
  computing: 'computing',
  sorting: 'computing',
  physics: 'physics',
  logic: 'logic',
}

export function planetForSubject(subject: string): string {
  return PLANET_FOR[subject.trim().toLowerCase()] ?? subject
}
