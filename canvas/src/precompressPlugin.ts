import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { brotliCompress, constants, gzip } from 'node:zlib'
import type { Plugin } from 'vite'
import { COMPRESSIBLE } from '../shared/compressible.ts'

const brotli = promisify(brotliCompress)
const gz = promisify(gzip)

/* Below this a compressed copy saves less than one round of headers. */
const MIN_BYTES = 1024

/* Writes a .br and a .gz copy beside every built script and style sheet once
   the bundle is on disk; server/precompressed.ts serves them. Done once at
   build time so no request pays for compression. Source maps are left alone:
   only devtools fetch them. */
export function precompress(): Plugin {
  let outDir = 'dist'
  return {
    name: 'syntax-precompress',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    async writeBundle(_options, bundle) {
      const names = Object.keys(bundle).filter((name) => COMPRESSIBLE.test(name))
      let before = 0
      let after = 0
      await Promise.all(
        names.map(async (name) => {
          const file = path.join(outDir, name)
          const source = await readFile(file)
          if (source.length < MIN_BYTES) return
          const [br, gzipped] = await Promise.all([
            brotli(source, {
              params: {
                [constants.BROTLI_PARAM_QUALITY]: 11,
                [constants.BROTLI_PARAM_SIZE_HINT]: source.length,
              },
            }),
            gz(source, { level: 9 }),
          ])
          await Promise.all([writeFile(file + '.br', br), writeFile(file + '.gz', gzipped)])
          before += source.length
          after += br.length
        }),
      )
      const mb = (n: number) => (n / 1024 / 1024).toFixed(2)
      this.info(`precompressed ${names.length} files: ${mb(before)} MB to ${mb(after)} MB with brotli`)
    },
  }
}
