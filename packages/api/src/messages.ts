// The one message catalogue (DECISIONS 6 and 13, spec 08 section 5.1). Every code Syntax, the
// CLI and the docs show comes from here, so in-app copy, terminal hints and docs never drift.
//
// title and body are what a person reads. hint is for whoever fixes it: shown in the log, the
// CLI and the docs. {name} style placeholders are filled from the diagnostic's values.
// Codes are never reused or renamed; a retired code stays here with retired: true.

export type MessageLevel = 'info' | 'warn' | 'error' | 'fatal'

/** Where the message appears. "cli" codes come from author tooling and never reach learners. */
export type MessageSurface = 'toast' | 'toast-persistent' | 'inline' | 'dialog' | 'screen' | 'log' | 'cli'

/** Buttons with fixed labels, so the same action reads the same everywhere. */
export const ACTION_LABELS = {
  inspect: 'Inspect',
  turnOnAgain: 'Turn on again',
  reload: 'Reload',
  openLibrary: 'Open Library',
  openExtensions: 'Open Extensions',
  chooseAnotherFile: 'Choose another file',
  leaveSafeMode: 'Leave Safe Mode',
  copyReport: 'Copy report',
  retry: 'Try again',
} as const

export type MessageAction = keyof typeof ACTION_LABELS

export interface MessageSpec {
  level: MessageLevel
  title: string
  body: string
  hint: string
  actions: readonly MessageAction[]
  surface: MessageSurface
  retired?: true
}

const spec = <T extends Record<string, MessageSpec>>(table: T) => table

export const messages = spec({
  // ----- Reading a package (install) -----
  PKG_NOT_ZIP: {
    level: 'error', surface: 'dialog', actions: ['chooseAnotherFile'],
    title: 'This file is not a Syntax extension',
    body: 'Syntax extensions are .syntax files. This one could not be opened.',
    hint: 'The file is not a ZIP archive. Build the extension with syntax build and install the .syntax file it writes.',
  },
  PKG_LEGACY_FORMAT: {
    level: 'error', surface: 'dialog', actions: ['chooseAnotherFile'],
    title: 'This extension is too old to install',
    body: 'It was made for an earlier version of the Syntax extension system. Ask the author for a new version.',
    hint: 'The package has a root manifest.json and no syntax.json. Rebuild it with the current @syntax/cli.',
  },
  PKG_MANIFEST_MISSING: {
    level: 'error', surface: 'dialog', actions: ['chooseAnotherFile'],
    title: 'This extension is missing its description file',
    body: 'Syntax could not find syntax.json inside it.',
    hint: 'Every package needs syntax.json at its root. syntax build copies it from the project root.',
  },
  PKG_MAIN_MISSING: {
    level: 'error', surface: 'dialog', actions: ['chooseAnotherFile'],
    title: 'This extension has no code to run',
    body: 'Syntax could not find main.js inside it.',
    hint: 'Every package needs main.js at its root, the ES module whose default export comes from defineExtension().',
  },
  PKG_PATH_INVALID: {
    level: 'error', surface: 'dialog', actions: ['chooseAnotherFile'],
    title: 'This extension contains a file Syntax cannot store',
    body: 'One of its file names is not allowed.',
    hint: 'Package paths use letters, digits, ".", "_" and "-" separated by "/", with no "..", backslashes or leading "/". The diagnostic names the path.',
  },

  // ----- syntax.json -----
  MANIFEST_NOT_JSON: {
    level: 'error', surface: 'dialog', actions: ['chooseAnotherFile'],
    title: 'This extension has a broken description file',
    body: 'Its syntax.json could not be read.',
    hint: 'syntax.json is not valid JSON. The diagnostic gives the parser message and position.',
  },
  MANIFEST_VERSION_INVALID: {
    level: 'error', surface: 'dialog', actions: ['chooseAnotherFile'],
    title: 'This extension needs a newer Syntax',
    body: 'Its description file uses a format this version of Syntax does not know.',
    hint: 'manifestVersion must be 1.',
  },
  MANIFEST_ID_INVALID: {
    level: 'error', surface: 'dialog', actions: ['chooseAnotherFile'],
    title: 'This extension has an invalid id',
    body: 'Its id must look like publisher.name.',
    hint: 'id is two lowercase segments joined by a dot, each 2 to 40 characters of letters, digits and single hyphens, for example "example.intro-to-chemistry".',
  },
  MANIFEST_NAME_EMPTY: {
    level: 'error', surface: 'cli', actions: [],
    title: 'The extension has no name',
    body: 'syntax.json needs a name people will see.',
    hint: 'Set "name" to the display name, for example "Intro to Chemistry".',
  },
  MANIFEST_VERSION_NOT_SEMVER: {
    level: 'error', surface: 'cli', actions: [],
    title: 'The version is not a valid version number',
    body: 'Versions look like 1.0.0.',
    hint: 'Set "version" to a semver version such as "0.1.0".',
  },
  MANIFEST_KIND_INVALID: {
    level: 'error', surface: 'cli', actions: [],
    title: 'The extension kind is missing or unknown',
    body: 'An extension is either a course or a tool.',
    hint: 'Set "kind" to "course" or "tool".',
  },
  MANIFEST_SYNTAX_RANGE_INVALID: {
    level: 'error', surface: 'cli', actions: [],
    title: 'The Syntax version range is not valid',
    body: 'syntax.json says which Syntax versions this extension works with.',
    hint: 'Set "syntax" to an npm semver range such as "^0.1.0".',
  },
  MANIFEST_SYNTAX_INCOMPATIBLE: {
    level: 'error', surface: 'dialog', actions: ['chooseAnotherFile'],
    title: '{name} needs a different version of Syntax',
    body: 'It works with Syntax {range}, and this is Syntax {version}.',
    hint: 'The manifest "syntax" range does not include the host API version. Rebuild against the current @syntax/api or widen the range if it really works.',
  },
  MANIFEST_DESCRIPTION_EMPTY: {
    level: 'error', surface: 'cli', actions: [],
    title: 'The extension has no description',
    body: 'People see one sentence about it before they install it.',
    hint: 'Set "description" to one plain sentence about what it teaches or does.',
  },
  MANIFEST_KEY_UNKNOWN: {
    level: 'error', surface: 'cli', actions: [],
    title: 'syntax.json has a field Syntax does not know',
    body: 'Unknown fields are refused so a typo cannot silently drop a setting.',
    hint: 'Remove "{key}" or fix its spelling.{suggestion}',
  },
  MANIFEST_FIELD_INVALID: {
    level: 'error', surface: 'cli', actions: [],
    title: 'A field in syntax.json has the wrong type',
    body: 'Syntax could not read one of the values.',
    hint: '"{field}": {problem}',
  },
  MANIFEST_RELATION_INVALID: {
    level: 'error', surface: 'cli', actions: [],
    title: 'A dependency in syntax.json is not valid',
    body: 'requires, recommends and breaks map extension ids to version ranges.',
    hint: '"{field}" has "{key}": "{value}". Keys are ids like "publisher.name" and values are semver ranges like "^1.0.0".',
  },
  MANIFEST_RELATION_CONFLICT: {
    level: 'error', surface: 'cli', actions: [],
    title: 'syntax.json both requires and breaks the same extension',
    body: 'An extension cannot need something and refuse it at the same time.',
    hint: 'Remove "{key}" from either "requires" or "breaks".',
  },

  // ----- Storage -----
  STORAGE_UNAVAILABLE: {
    level: 'error', surface: 'inline', actions: ['reload'],
    title: 'Syntax cannot save extensions in this browser',
    body: 'Browser storage is turned off or unavailable, for example in some private windows.',
    hint: 'IndexedDB could not be opened. The cause carries the browser error.',
  },
  STORAGE_FULL: {
    level: 'error', surface: 'dialog', actions: ['openExtensions'],
    title: 'There is not enough space to add {name}',
    body: 'Your browser storage is full. Remove an extension you no longer use, then try again.',
    hint: 'IndexedDB rejected the write with a quota error.',
  },

  STORAGE_INSTALL_CHANGED: {
    level: 'error', surface: 'inline', actions: ['openExtensions'],
    title: '{name} changed in another tab',
    body: 'Review the installed extension and try again.',
    hint: 'The saved revision or enabled setting changed while this package was being installed.',
  },

  // ----- Starting extensions -----
  EXT_EVALUATE_THREW: {
    level: 'error', surface: 'toast-persistent', actions: ['inspect', 'turnOnAgain'],
    title: '{name} could not start',
    body: 'It ran into a problem, so Syntax started without it.',
    hint: 'Evaluating main.js threw before activate() ran. Open the extension log for the stack.',
  },
  EXT_NO_DEFAULT_EXPORT: {
    level: 'error', surface: 'toast-persistent', actions: ['inspect'],
    title: '{name} could not start',
    body: 'It ran into a problem, so Syntax started without it.',
    hint: 'main.js has no default export with an activate function. Write: export default defineExtension({ activate(ctx) { ... } }).',
  },
  EXT_START_THREW: {
    level: 'error', surface: 'toast-persistent', actions: ['inspect', 'turnOnAgain'],
    title: '{name} could not start',
    body: 'It ran into a problem, so Syntax started without it.',
    hint: 'activate() threw. Everything it registered was removed. Open the extension log for the stack.',
  },
  EXT_START_SLOW: {
    level: 'warn', surface: 'log', actions: ['inspect'],
    title: '{name} is taking a long time to start',
    body: 'Syntax kept going without waiting for it.',
    hint: 'activate() has not settled after {seconds} seconds. Move slow work out of activate() or into a lazy loader.',
  },
  EXT_UNKNOWN_IMPORT: {
    level: 'error', surface: 'toast-persistent', actions: ['inspect'],
    title: '{name} could not start',
    body: 'It ran into a problem, so Syntax started without it.',
    hint: 'Syntax does not provide "{specifier}". Bundle it into your extension, or ask for it to become a host module.',
  },
  EXT_MISSING_HOST_EXPORT: {
    level: 'error', surface: 'toast-persistent', actions: ['inspect'],
    title: '{name} needs a newer Syntax',
    body: 'It uses a feature this version of Syntax does not have.',
    hint: '"{specifier}" has no export named "{export}" in this Syntax. Check the "syntax" range in syntax.json.',
  },
  EXT_CHUNK_CYCLE: {
    level: 'error', surface: 'toast-persistent', actions: ['inspect'],
    title: '{name} could not start',
    body: 'It ran into a problem, so Syntax started without it.',
    hint: 'Code files import each other in a loop: {files}. Rebuild with syntax build, which never produces a loop.',
  },
  EXT_RENDER_THREW: {
    level: 'error', surface: 'inline', actions: ['inspect', 'reload'],
    title: 'Part of {name} stopped working',
    body: 'The rest of Syntax is fine. Reload to try again.',
    hint: 'A React component owned by the extension threw while rendering. Open the extension log for the component stack.',
  },
  COMMAND_THREW: {
    level: 'error', surface: 'toast-persistent', actions: ['inspect'],
    title: 'A command in {name} stopped working',
    body: 'Syntax could not finish the command.',
    hint: 'Open the extension log to see where the command failed.',
  },
  EXT_CONTEXT_STOPPED: {
    level: 'error', surface: 'log', actions: ['inspect'],
    title: 'The extension has stopped',
    body: 'A stopped extension cannot use its context.',
    hint: 'Cancel pending extension work when the context signal is aborted.',
  },
  EXT_CLEANUP_FAILED: {
    level: 'warn', surface: 'log', actions: ['inspect'],
    title: '{name} did not clean up fully',
    body: 'Syntax removed everything it could.',
    hint: 'A cleanup ({label}) failed or timed out while the extension stopped. The others still ran.',
  },
  EXT_LOG_RATE_LIMITED: {
    level: 'warn', surface: 'log', actions: ['inspect'],
    title: '{name} wrote too many log lines',
    body: 'Some of its log lines were not kept.',
    hint: 'ctx.log is limited to 100 lines per 10 seconds per extension. Log milestones and problems, not every frame or keystroke.',
  },
  APP_UNCAUGHT_ERROR: {
    level: 'error', surface: 'log', actions: ['copyReport'],
    title: 'Something went wrong in Syntax',
    body: 'Syntax kept running.',
    hint: 'An error reached the window without being caught. The cause has the stack; the owner is set when the stack points at an extension.',
  },
  REGISTRY_ID_INVALID: {
    level: 'error', surface: 'log', actions: ['inspect'],
    title: '{name} tried to add something with an invalid id',
    body: 'That one item was skipped.',
    hint: '"{path}" is not a valid id. Use lowercase letters, digits, "-", "_", "." or "/", for example "lesson-2".',
  },
  REGISTRY_DUPLICATE_ID: {
    level: 'error', surface: 'log', actions: ['inspect'],
    title: '{name} tried to add the same thing twice',
    body: 'The second one was skipped.',
    hint: '{id} is already registered by {owner} in {registry}. Ids must be unique; a repeat usually means a registration leaked across a reload.',
  },

  // ----- Startup and Safe Mode -----
  BOOT_PREVIOUS_START_DIED: {
    level: 'warn', surface: 'toast', actions: ['inspect', 'turnOnAgain'],
    title: '{name} was paused',
    body: 'Syntax stopped while {name} was starting last time, so it was turned off to keep Syntax working.',
    hint: 'The boot journal shows the previous page load ended during this extension\'s activation.',
  },
  SAFE_MODE_ENTERED: {
    level: 'fatal', surface: 'screen', actions: ['leaveSafeMode', 'openExtensions', 'copyReport'],
    title: 'Syntax started in Safe Mode',
    body: 'Syntax had trouble starting twice in a row, so every extension is paused. Your progress is safe.',
    hint: 'Two consecutive starts ended before settling and no single extension could be blamed.',
  },

  // ----- Lessons and blocks -----
  LESSON_LOAD_FAILED: {
    level: 'error', surface: 'inline', actions: ['retry', 'openLibrary'],
    title: 'This lesson could not open',
    body: 'Something went wrong loading it. Your progress is safe.',
    hint: 'The lesson loader for "{lesson}" threw or returned something that is not a lesson.',
  },
  BLOCK_UNKNOWN: {
    level: 'error', surface: 'inline', actions: ['inspect'],
    title: 'Part of this page is missing',
    body: 'The rest of the lesson still works.',
    hint: 'No block is registered as "{block}". Install the extension that provides it or fix the id.',
  },
  BLOCK_PROPS_INVALID: {
    level: 'error', surface: 'inline', actions: ['inspect'],
    title: 'Part of this page could not be shown',
    body: 'The rest of the lesson still works.',
    hint: '{block} props at {path}: {problem}',
  },
  BLOCK_STATE_INVALID: {
    level: 'warn', surface: 'log', actions: [],
    title: 'A saved answer could not be restored',
    body: 'This question starts fresh.',
    hint: 'Saved state for {block} did not match its state schema and was set aside: {problem}',
  },
  BLOCK_GRADE_THREW: {
    level: 'error', surface: 'inline', actions: ['inspect'],
    title: 'This answer could not be checked',
    body: 'It did not count as an attempt. Try again.',
    hint: 'grade() of {block} threw. It must be a pure function of props and state.',
  },

  // ----- Author tooling (CLI) -----
  CLI_INPUT_REQUIRED: {
    level: 'error', surface: 'cli', actions: [],
    title: 'More information is needed',
    body: 'This command cannot ask questions here because there is no interactive terminal.',
    hint: 'Pass {flags}.',
  },
  CLI_TARGET_NOT_EMPTY: {
    level: 'error', surface: 'cli', actions: [],
    title: 'That folder is not empty',
    body: 'Syntax will not write over existing files.',
    hint: 'Choose an empty folder, or pass --overwrite if you really want to write into {dir}.',
  },
  CLI_UNKNOWN_COMMAND: {
    level: 'error', surface: 'cli', actions: [],
    title: 'Unknown command',
    body: '"{command}" is not a syntax command.',
    hint: 'Run syntax --help to see the commands.{suggestion}',
  },
  CLI_UNKNOWN_FLAG: {
    level: 'error', surface: 'cli', actions: [],
    title: 'Unknown option',
    body: '"{flag}" is not an option of this command.',
    hint: 'Run syntax {command} --help to see its options.{suggestion}',
  },
  PROJECT_NOT_FOUND: {
    level: 'error', surface: 'cli', actions: [],
    title: 'This is not a Syntax project',
    body: 'There is no syntax.json here or in any folder above.',
    hint: 'Run the command inside a project, pass --cwd <folder>, or start one with npm create syntax@latest.',
  },
  FILE_LESSON_MISSING: {
    level: 'error', surface: 'cli', actions: [],
    title: 'A lesson in the course has no file',
    body: 'src/course.ts lists a lesson that does not exist.',
    hint: 'Lesson "{lesson}" has no file. Create src/lessons/{lesson}.ts or fix the id.{suggestion}',
  },
  FILE_LESSON_UNUSED: {
    level: 'warn', surface: 'cli', actions: [],
    title: 'A lesson file is not in the course',
    body: 'Learners will never see it.',
    hint: 'src/lessons/{file} is not listed in src/course.ts. Add lesson({ id: "{lesson}", ... }) to a unit or delete the file.',
  },
  CONTENT_TODO: {
    level: 'warn', surface: 'cli', actions: [],
    title: 'There is still placeholder text',
    body: 'Replace every TODO before publishing.',
    hint: 'Replace the TODO at this location with real content.',
  },
  CONTENT_PROPS_INVALID: {
    level: 'error', surface: 'cli', actions: [],
    title: 'A block in a lesson has invalid settings',
    body: 'The lesson will not show this block until it is fixed.',
    hint: '{block} at {path}: {problem}',
  },
  TEST_START_CORRECT: {
    level: 'error', surface: 'cli', actions: [],
    title: 'A problem is already solved before the learner starts',
    body: 'The starting answer counts as correct.',
    hint: 'grade(initial) of {problem} is correct. Change initial() or the problem so the learner has something to do.',
  },
  TEST_SOLUTION_WRONG: {
    level: 'error', surface: 'cli', actions: [],
    title: 'A problem\'s own solution is graded wrong',
    body: 'Reveal would show an answer that does not count.',
    hint: 'grade(solution) of {problem} is not correct. Fix solution(), grade() or the problem props.',
  },
  TEST_WRONG_FEEDBACK_MISMATCH: {
    level: 'error', surface: 'cli', actions: [],
    title: 'A wrong answer gives unexpected feedback',
    body: 'An example wrong answer did not produce the feedback written for it.',
    hint: '{problem}: expected "{expected}", got "{actual}".',
  },
  BUILD_FAILED: {
    level: 'error', surface: 'cli', actions: [],
    title: 'The build failed',
    body: 'No package was written.',
    hint: '{problem}',
  },
  CODE_IMPORT_UNKNOWN: {
    level: 'error', surface: 'cli', actions: [],
    title: 'The code imports something Syntax does not provide',
    body: 'The extension would fail to start.',
    hint: '"{specifier}" in {file} is not a host module and is not bundled. Install it as a dependency so it is bundled, or remove the import.',
  },
})

export type MessageCode = keyof typeof messages

export function isMessageCode(value: unknown): value is MessageCode {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(messages, value)
}

/** Fills {placeholders}. Unknown placeholders stay visible so a missing value is easy to spot. */
export function formatMessage(template: string, values: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match))
}
