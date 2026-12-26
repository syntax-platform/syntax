import { statSync } from 'node:fs'
import { expect, it } from 'vitest'
import { JAVA_SIZES } from './java'

it('knows how large Java is, so that its progress ends when it is there', () => {
  const size = (file: string) => statSync(`packages/course/java/${file}`).size
  expect(JAVA_SIZES).toEqual({ compiler: size('compiler.wasm'), classes: size('classes.bin'), library: size('library.bin'), traces: size('traces.wasm') })
})
