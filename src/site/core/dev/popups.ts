/** Every pop-up of Syntax, and whether it joins the stack (`stacks` on its Sheet). Shown at /dev/popups; popups-swipe.test.ts holds it. */
export const POPUPS: readonly { name: string; from: string; stacks: boolean; files: readonly string[] }[] = [
  { name: 'Your Account', from: 'Profile', stacks: true, files: ['profile/AccountWindow.tsx'] },
  { name: 'Report a Problem', from: 'The profile menu, an error', stacks: true, files: ['core/logReportSheet.tsx'] },
  { name: 'A Tool\'s Details', from: 'Add, in Settings', stacks: true, files: ['settings/AddToolSheet.tsx'] },
  { name: 'Syntax Create, on a phone', from: 'Create, once an AI is connected', stacks: true, files: ['create/space/CreateSpace.tsx'] },
  { name: 'Create, the first time', from: 'Create, with no AI yet', stacks: false, files: ['create/CreateSheet.tsx'] },
  { name: 'What\'s New', from: 'Itself, after an update', stacks: false, files: ['whatsNew/WhatsNew.tsx'] },
  { name: 'Accolades', from: 'Profile', stacks: false, files: ['accolades/AccoladesSheet.tsx'] },
  { name: 'Edit Profile', from: 'Profile', stacks: false, files: ['profile/EditProfile.tsx'] },
  { name: 'Add from a File or a Link', from: 'Add, in Settings', stacks: false, files: ['settings/AddImportPanel.tsx'] },
  { name: 'Publish, and Rename', from: 'A course in Create', stacks: false, files: ['create/space/CourseDetailView.tsx'] },
  { name: 'The workspace\'s side lists, on a phone', from: 'The workspace', stacks: false, files: ['create/workspace/Workspace.tsx'] },
  { name: 'Keyboard Shortcuts', from: 'A lesson\'s menu', stacks: false, files: ['lesson/screen/LessonMenu.tsx'] },
  { name: 'The card you earned, on a phone', from: 'The end of a course, the Library', stacks: false, files: ['library/medal/MedalOverlay.tsx'] },
  { name: 'Menus and filters, on a phone', from: 'Their buttons', stacks: false, files: ['ui/menu/Menu.tsx', 'shell/ShellMenu.tsx', 'create/flow/FlowPanel.tsx'] },
  { name: 'Questions, like Delete This?', from: 'Anywhere', stacks: false, files: ['ui/dialog/ConfirmDialog.tsx'] },
]
