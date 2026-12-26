import { availableParallelism } from 'node:os'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { coursePackageAlias } from './vite.config'

/** No React DOM: skip jsdom boot and the split-page warm-up on every file. */
const NODE_UNIT_TESTS = [
  'src/site/__tests__/u2e-rings-planets.test.ts',
  'src/site/__tests__/sema-stretch-face.test.ts',
  'src/site/__tests__/sema-face-shapes.test.ts',
  'src/site/__tests__/sema-face-expressions.test.ts',
  'src/site/__tests__/sema-draw-bench.test.ts',
  'src/site/__tests__/orbit-pose.test.ts',
  'src/site/__tests__/notch-fit.test.ts',
  'src/site/__tests__/eyefit-lazy.test.ts',
  'src/site/__tests__/profile-orbit-notch.test.ts',
  'src/site/__tests__/sema-last-frames-42.test.ts',
  'src/site/__tests__/sema-last-frames-88.test.ts',
  'src/site/__tests__/sema-last-frames-168.test.ts',
  'src/site/__tests__/sema-renderer.test.ts',
  'src/site/pixelCards/scenes.pixels.test.ts',
  'address.test.ts',
  'scripts/clearing.test.ts',
  'scripts/dev-home.test.ts',
  'scripts/feature-clip.test.ts',
  'scripts/release.test.ts',
  'scripts/whats-new.test.ts',
  'scripts/speed-report.test.ts',
]

export default defineConfig(({ mode }) => {
  // As in a Dev build: a test that wants Dev's home opens it (__tests__/devHome.ts); without that nothing differs.
  const env = { SEMA_SWEEP: mode === 'full' ? 'full' : 'quick', VITE_SYNTAX_DEV_HOME: '1' }
  return {
    // A developer's local sign-in settings must not change account tests.
    envDir: false,
    plugins: [react()],
    // Without this the scan also reads packages/mcp/card.html, a built page, and gives up.
    optimizeDeps: { entries: ['index.html'] },
    resolve: { alias: coursePackageAlias() },
    test: {
      env: { ...env, VITE_DEV_LABS: 'stable' },
      globals: true,
      clearMocks: true,
      // A CI runner does nothing else, so it uses every core but one (3 on a 4-core runner). A laptop also runs dev
      // servers, other suites and the person's own work, so it uses half its cores (6 on 12 threads): more than that
      // pushed a heavy whole-site test past its time limit while the machine was busy. Never fewer than 2: with one
      // worker the vmForks pool runs every file in one shared context (setup-jsdom.ts stops if that ever happens).
      maxWorkers: Math.max(2, process.env.CI ? availableParallelism() - 1 : Math.floor(availableParallelism() / 2)),
      // Keeps transformed files on disk between runs (node_modules/.experimental-vitest-cache). The key covers each file's
      // content, this config and vite.config.ts, the mode and the Vitest version, so an edit is never served stale.
      // Files that use import.meta.glob are never cached.
      experimental: { fsModuleCache: true },
      projects: [
        {
          extends: true,
          test: {
            name: 'unit',
            environment: 'node',
            include: NODE_UNIT_TESTS,
            setupFiles: ['src/site/__tests__/setup-node.ts'],
          },
        },
        {
          extends: true,
          test: {
            name: 'dom',
            // One process per worker, a fresh VM context per file: module state stays per file, but jsdom is loaded
            // once per worker instead of once per file. That load is about 2.5 s on Windows, mostly file reads.
            pool: 'vmForks',
            environment: 'jsdom',
            include: ['src/site/**/*.test.{ts,tsx}', 'src/showcase/**/*.test.{ts,tsx}'],
            exclude: NODE_UNIT_TESTS,
            setupFiles: ['src/site/__tests__/setup-jsdom.ts'],
          },
        },
      ],
    },
  }
})
