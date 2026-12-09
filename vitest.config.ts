import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => ({
  plugins: [react()],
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
