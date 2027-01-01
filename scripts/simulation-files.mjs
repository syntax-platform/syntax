// What packages/course says of every simulation, for the scripts that put them in place and try them.
import { readdirSync } from 'node:fs'
import { basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const OURS = fileURLToPath(new URL('../packages/course/src/lesson-types/', import.meta.url))

/** One piece of our TypeScript as a script. */
export async function bundled(contents, minify = false) {
  const { outputFiles } = await build({ stdin: { contents, resolveDir: OURS, loader: 'ts' }, bundle: true, write: false, format: 'esm', minify, charset: 'utf8', target: 'es2022' })
  return outputFiles[0].text
}
const list = await bundled(`export { ALL_SIMULATIONS } from './simulations'`)
/** By name, each as its file says. */
export const { ALL_SIMULATIONS: simulations } = await import(`data:text/javascript;base64,${Buffer.from(list).toString('base64')}`)

const files = new Map(readdirSync(OURS, { recursive: true }).filter(file => /^\w+\/simulation\/\w+\/.*\.ts$/.test(file)).map(file => [basename(file, '.ts'), file.slice(0, -3)]))
/** Where its own file is, as <subject>/simulation/<part of it>/<name>. */
export const fileOf = name => files.get(name)
