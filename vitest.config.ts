import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { coursePackageAlias } from './vite.config'

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  resolve: { alias: coursePackageAlias() },
  test: {
    // `npm run test:full` (mode full) draws every Sema combination; see keep() in sema-face-check.ts.
    env: { SEMA_SWEEP: mode === 'full' ? 'full' : 'quick' },
    environment: 'jsdom',
    include: ['src/site/**/*.test.{ts,tsx}'],
    setupFiles: ['src/site/__tests__/setup.ts'],
    globals: true,
    clearMocks: true,
  },
}))
