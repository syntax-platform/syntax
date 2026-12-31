/** Every pop-up of Syntax, and whether it joins the stack (`stacks` on its Sheet). Shown at /dev/popups; popups-swipe.test.ts holds it. */
export const POPUPS: readonly { name: string; from: string; stacks: boolean; files: readonly string[] }[] = [
  { name: 'Your Account', from: 'Profile', stacks: true, files: ['profile/AccountWindow.tsx'] },
  { name: 'Report a Problem', from: 'The profile menu, an error', stacks: true, files: ['core/logReportSheet.tsx'] },
  { name: 'What\'s New', from: 'Itself, after an update', stacks: false, files: ['whatsNew/WhatsNew.tsx'] },
  { name: 'Accolades', from: 'Profile', stacks: false, files: ['accolades/AccoladesSheet.tsx'] },
  { name: 'Edit Profile', from: 'Profile', stacks: false, files: ['profile/EditProfile.tsx'] },
  { name: 'Add a Course', from: 'The menu, search, Your Courses, the Library', stacks: false, files: ['settings/AddCourseSheet.tsx'] },
  { name: 'Publish, and Rename', from: 'A course in Create', stacks: false, files: ['create/space/CourseDetailView.tsx'] },
  { name: 'The workspace\'s side lists, on a phone', from: 'The workspace', stacks: false, files: ['create/workspace/Workspace.tsx'] },
  { name: 'The Passage', from: 'A question about it, in a lesson', stacks: false, files: ['lesson/parts/passage/LookBack.tsx'] },
  { name: 'Formulas', from: 'A lesson with problems, or F', stacks: false, files: ['lesson/screen/formulas/FormulaSheet.tsx'] },
  { name: 'Keyboard Shortcuts', from: 'A lesson\'s menu', stacks: false, files: ['lesson/screen/LessonMenu.tsx'] },
  { name: 'Answer', from: 'A long answer in a lesson', stacks: false, files: ['lesson/parts/core/LongAnswers.tsx'] },
  { name: 'The card you earned, on a phone', from: 'The end of a course, the Library', stacks: false, files: ['library/medal/MedalOverlay.tsx'] },
  { name: 'Add an Assignment, and Add or Edit a Question', from: 'Assignments', stacks: false, files: ['assignments/QuestionSheet.tsx'] },
  { name: 'Menus and filters, on a phone', from: 'Their buttons', stacks: false, files: ['ui/menu/Menu.tsx', 'shell/ShellBar.tsx', 'create/flow/FlowPanel.tsx'] },
  { name: 'Questions, like Delete This?', from: 'Anywhere', stacks: false, files: ['ui/dialog/ConfirmDialog.tsx'] },
]
