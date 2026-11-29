import type { ReactNode } from 'react'
import { RootProvider } from 'fumadocs-ui/provider/next'
import { DocsLayout } from 'fumadocs-ui/layouts/docs'
import { source } from '@/lib/source'
import { DOCS_BUILD_META } from '@/lib/buildMeta'
import './global.css'

export const metadata = {
  title: 'Syntax Developer Docs',
  description: 'Build courses and mods for Syntax.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="flex flex-col min-h-screen">
        <RootProvider search={{ preload: false, options: { type: 'static', api: DOCS_BUILD_META.basePath + '/search.json' } }}>
          <DocsLayout
            tree={source.getPageTree()}
            nav={{
              title: 'Syntax Docs',
            }}
            links={[
              { text: 'Syntax Dev', url: 'https://syntax-platform.github.io/syntax-dev/' },
              { text: 'Storybook', url: DOCS_BUILD_META.storybookUrl },
              { text: 'Source', url: `${DOCS_BUILD_META.sourceBase}/docs/extensions` },
            ]}
          >
            {children}
          </DocsLayout>
        </RootProvider>
      </body>
    </html>
  )
}
