// The summary of Syntax's own course files that vite.config.ts (courseListPlugin) builds.
declare module 'virtual:syntax-course-list' {
  const list: ReadonlyArray<{
    id: string
    name: string
    description: string
    subject: string
    facts: string[]
    lessons: { name: string; pages: number }[]
  }>
  export default list
}
