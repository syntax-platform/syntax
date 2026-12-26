import { readFileSync } from 'node:fs'
import { JAVA_ENGINE } from '../languages/java/engine.js'
import type { JavaFile, Made, Ran } from '../languages/java/program.js'

const FILES = { compiler: 'compiler.wasm', library: 'library.bin', classes: 'classes.bin', traces: 'traces.wasm' }
interface JavaEngine {
  start(): Promise<void>
  make(job: { files: JavaFile[]; main: string }): Promise<Made>
  run(job: { program: Uint8Array<ArrayBuffer>; starts: string[][] }, tell: (one: { start: number; ran: Ran }) => void): Promise<unknown>
}
const read = (file: string) => {
  const bytes = readFileSync(new URL(`../../java/${file}`, import.meta.url))
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)
}
/** Java, with only the files a thread needs. */
export const javaHere = (names: readonly (keyof typeof FILES)[]): JavaEngine =>
  ((0, eval)(JAVA_ENGINE) as (parts: object) => JavaEngine)({ 'runtime.js': read('runtime.js'), ...Object.fromEntries(names.map(name => [`${name}.bin`, read(FILES[name])])) })
