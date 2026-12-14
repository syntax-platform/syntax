// Builds the AI window alone into one HTML file, the page the Syntax MCP serves as its MCP App
// (plan/blueprints/ai-window.md). `npm run build:ai-window` writes dist-ai-window/app.html.
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

const here = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  root: path.join(here, 'src/site/create/aiWindow'),
  base: './',
  plugins: [react(), viteSingleFile()],
  build: { outDir: path.join(here, 'dist-ai-window'), emptyOutDir: true, rollupOptions: { input: path.join(here, 'src/site/create/aiWindow/app.html') } },
})
