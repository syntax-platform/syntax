// Single-file MCP App build for ui://syntax/course-window-1.html (served by server/src/mcp.ts).
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

const rootDir = path.dirname(fileURLToPath(import.meta.url))
const appRoot = path.resolve(rootDir, 'src/site/create/aiWindow')

export default defineConfig({
  root: appRoot,
  plugins: [react(), viteSingleFile()],
  build: {
    outDir: path.resolve(rootDir, 'dist/mcp-app-sky'),
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    rollupOptions: {
      input: path.resolve(appRoot, 'sky.html'),
    },
  },
})
