import { fileURLToPath } from 'node:url'
import { defineConfig } from 'astro/config'
import { buildAddresses } from '../address'

const { website, websiteBase } = buildAddresses(process.env)

// The website: the landing page and the changelog, plain pages with almost no script. It builds into dist/; the docs
// (website/docs) go in dist/docs/ and the app in dist/app/ after it. Shaped on T3 Code's marketing config.
export default defineConfig({
  site: website.startsWith('http') ? website : undefined,
  base: websiteBase,
  outDir: fileURLToPath(new URL('../dist', import.meta.url)),
  trailingSlash: 'ignore',
  devToolbar: { enabled: false },
  server: { port: Number(process.env.PORT ?? 5194) },
  vite: { server: { fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] } } },
})
