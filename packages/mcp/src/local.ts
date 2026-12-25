// What a program on the person's own computer needs to be an AI's way into Syntax: the tools, and a course server
// reached over HTTP. Syntax's command (syntax-platform/syntax-cli) is made from this.
export { remoteConnection, signInWith, type Remote } from './remote.ts'
export { newSession, type Session } from './session.ts'
/** Speaks both revisions on standard input and output: `serveStdio(() => toolServer(session, connection, options))`. */
export { serveStdio } from '@modelcontextprotocol/server/stdio'
export { settings } from './settings.ts'
export { toolServer } from './tools.ts'

/** The program that checks, plays and works out a course that is a file, from the same rules as the tools. */
export const FILE_COMMAND = new URL('./cli.js', import.meta.resolve('@syntax-platform/course'))
