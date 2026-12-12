import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { courseListPlugin, coursePackageAlias } from './vite.config'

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
]

export default defineConfig(({ mode }) => {
  const env = { SEMA_SWEEP: mode === 'full' ? 'full' : 'quick' }
  return {
    plugins: [react(), courseListPlugin()],
    resolve: { alias: coursePackageAlias() },
    test: {
      env,
      globals: true,
      clearMocks: true,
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
            environment: 'jsdom',
            include: ['src/site/**/*.test.{ts,tsx}', 'src/landing/**/*.test.{ts,tsx}'],
            exclude: NODE_UNIT_TESTS,
            setupFiles: ['src/site/__tests__/setup-jsdom.ts'],
          },
        },
      ],
    },
  }
})
