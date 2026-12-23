// The chat card as one HTML file. It goes to the MCP's repository with the course rules (scripts/mcp/send-rules.mjs).
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

const rootDir = path.dirname(fileURLToPath(import.meta.url))
const appRoot = path.resolve(rootDir, 'src/site/create/aiWindow')

/** Every browser that shows the card reads woff2, so the same fonts are not carried twice more as woff and ttf. */
const oneFontFormat = {
  name: 'one-font-format',
  enforce: 'pre' as const,
  transform: (code: string, id: string) => (/katex.*\.css/.test(id) ? code.replace(/,\s*url\([^)]+\.(?:woff|ttf)\)\s*format\([^)]+\)/g, '') : undefined),
}

export default defineConfig({
  root: appRoot,
  plugins: [oneFontFormat, react(), viteSingleFile()],
  build: {
    outDir: path.resolve(rootDir, 'dist/mcp-app'),
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    rollupOptions: {
      input: path.resolve(appRoot, 'app.html'),
    },
  },
})
