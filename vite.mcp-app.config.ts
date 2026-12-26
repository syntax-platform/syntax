// The chat card as one HTML file. `npm run build:mcp-app` puts it in packages/mcp/card.html, where the MCP reads it.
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

/** One file cannot fetch a part only when it is needed, so the card goes without what draws in three dimensions. A page
 *  that hears no from it shows its flat picture. */
const flatPictures = {
  name: 'flat-pictures',
  enforce: 'pre' as const,
  load: (id: string) => (/\/lesson\/parts\/(?:rover\/stage\/(?:stage|life)|stage3d\/(?:sky|room))\.ts$/.test(id)
    ? `const none = async () => { throw new Error('The card has flat pictures only.') }
       export { none as stageOf, none as lifeOf, none as skyArt, none as roomArt }`
    : undefined),
}

export default defineConfig({
  root: appRoot,
  plugins: [oneFontFormat, flatPictures, react(), viteSingleFile()],
  build: {
    outDir: path.resolve(rootDir, 'dist/mcp-app'),
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    rollupOptions: {
      input: path.resolve(appRoot, 'app.html'),
    },
  },
})
