// Its own config, so vitest does not climb to the website's config at the repo root.
import { defineConfig } from 'vitest/config'

// The command-line tests start real programs, which take many times longer on a busy computer.
export default defineConfig({ test: { testTimeout: 30_000 } })
