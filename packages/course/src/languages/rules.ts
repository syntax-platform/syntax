// What a language says of itself. The schema, the checker, the editor, the engines, the guide for an AI and the words on
// screen all read it from here. A new language is a file beside python.ts, a line in index.ts, and its engine
// where a page runs it and where a solution is proved. If
// anything else has to know a language by name, a field is missing here.
import type { Stopped, Tongue } from '../parts/code/run.js'
import type { WrittenWorkspace } from '../parts/workspace/declaration.js'

export interface FileNow { name: string; code: string }
export interface Library { /** As it is brought in. */ name: string; /** What it gives, in one line. */ gives: string; /** Megabytes of its own, and it needs the full language. */ large?: true }
export interface Import { name: string; line: number }
export interface Step { /** As the warning names it. */ name: string; /** Where it stands in code. */ find: RegExp; tier: 'basic' | 'later'; /** false when its name is an everyday word: then only code that uses it explains it. */ says?: false }

export interface LanguageRules {
  /** As it is called on screen, and exactly what runs, for the author. */
  name: string
  version: string
  ending: string
  /** The file that runs. It stands first. */
  main: string
  /** Where its programs run: on the learner's own device, or on a server of ours. */
  runs: 'browser' | 'runner'
  /** Megabytes to fetch. It is fetched for a lesson that is open, and never ahead of one. */
  large?: true
  /** All there is to bring in. Anything else is refused by name before it runs. */
  libraries: readonly Library[]
  /** The same language, with everything in it, for a lesson that brings in a large library. */
  full?: { version: string; limits: { page: number; proof: number } }
  /** What a program brings in, and where. Its own files are among them. */
  imports(code: string): Import[]
  /** What a file may be called, without its ending, and the same in words. */
  fileName: RegExp
  fileNameSays: string
  /** File names that would hide a part of the language, or take one of ours. */
  taken: readonly string[]
  /** What a test's "run" may be, and how a value of the language is written as "gives". */
  testForm: string
  /** What a beginner meets in it, a piece at a time: the words and signs a question may use only once a page before it
   *  has explained them (teaching/warnings.ts). "basic" is what a course past the very beginning may take as known. */
  firstSteps: readonly Step[]
  /** The lines every program has, which a first lesson shows and names for later: they are left out of that check. */
  boilerplate?: RegExp
  /** What an author must know that is not true of another language. */
  advice: readonly string[]
  /** How long a run and all its tests may take: on a learner's device, and where a solution is proved. */
  limits: { page: number; proof: number }
  /** How it prints and writes a value, for the words about a test. */
  tongue: Tongue
  /** What went wrong, in words a beginner can use. The first file is the one that runs. */
  explain(stopped: Stopped, at: FileNow, files: readonly FileNow[]): string
  /** The message as the language itself gives it. */
  says(stopped: Stopped, file: string): string
  /** The part of its line a mistake is about, as two places in it. Null for the whole line. */
  about(stopped: Stopped, line: string): [from: number, to: number] | null
  /** One lesson of it, which the tests prove on the real engine. A language without one that passes is not offered. */
  example: WrittenWorkspace
  /** The shortest whole one, for the guide an AI reads. It is proved as well. */
  sample: WrittenWorkspace
}
