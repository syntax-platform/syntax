// Adapted from T3 Code's copy-docs script (MIT, see THIRD-PARTY-NOTICES.md). The docs (website/docs) build on their
// own; this puts them in dist/docs/, beside the website.
import * as NodeFS from 'node:fs'
import * as NodePath from 'node:path'
import * as NodeURL from 'node:url'

const root = NodePath.resolve(NodePath.dirname(NodeURL.fileURLToPath(import.meta.url)), '../..')
const docsDist = NodePath.join(root, 'website', 'docs', 'dist')
const target = NodePath.join(root, 'dist', 'docs')

if (!NodeFS.existsSync(NodePath.join(docsDist, 'index.html'))) {
  throw new Error(`Expected the built docs in ${docsDist}. Run npm run build:docs first.`)
}
NodeFS.rmSync(target, { recursive: true, force: true })
NodeFS.cpSync(docsDist, target, { recursive: true })
