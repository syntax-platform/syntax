import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/site/**/*.test.{ts,tsx}'],
    globals: true,
    clearMocks: true,
  },
})
