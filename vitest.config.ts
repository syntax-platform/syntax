import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/site/**/*.test.{ts,tsx}'],
    globals: true,
    setupFiles: ['src/site/__tests__/setup.ts'],
    clearMocks: true,
  },
})
