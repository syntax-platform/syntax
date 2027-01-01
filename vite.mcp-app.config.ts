// The chat's two cards, one HTML file each, which `npm run build:mcp-app` puts in packages/mcp, where the MCP reads them:
// the course (card.html), and with `--mode questions` the first questions, without the lessons' weight (questions.html).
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

/** Full Python and its libraries are 31 MB. A lesson that needs them says so in the card, and is played in Syntax. */
const noLargeLibraries = {
  name: 'no-large-libraries',
  enforce: 'pre' as const,
  load: (id: string) => (/\/lesson\/parts\/code\/engine\/pythonFull\.ts$/.test(id)
    ? `import { NotInCard } from './language'
       export const pythonFull = () => { throw new NotInCard() }`
    : undefined),
}

const packagesMcp = path.resolve(rootDir, 'packages/mcp')

export default defineConfig(({ mode }) => (mode === 'questions' ? {
  root: path.join(appRoot, 'questions'),
  plugins: [react(), viteSingleFile()],
  build: { outDir: packagesMcp, emptyOutDir: false, rollupOptions: { input: path.join(appRoot, 'questions/questions.html') } },
} : {
  root: appRoot,
  plugins: [oneFontFormat, flatPictures, noLargeLibraries, react(), viteSingleFile()],
  build: {
    outDir: path.resolve(rootDir, 'dist/mcp-app'),
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    rollupOptions: {
      input: path.resolve(appRoot, 'app.html'),
    },
  },
}))
