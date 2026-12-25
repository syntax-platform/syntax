// The learner's page, drawn as they write it. It stands in a frame that runs nothing, sends nothing and leads nowhere.
import { useEffect, useMemo, useState } from 'react'
import { readPage } from '@syntax-platform/course/parts/code/web'

const RULES = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src https: data:"><base target="_blank"><style>body{font-family:system-ui,sans-serif;line-height:1.5}img{max-width:100%}</style>`
const SETTLE_MS = 200

/** A picture whose file is not here is shown as one, with its name, instead of as something broken. */
const stand = (name: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="150"><rect width="240" height="150" fill="#dfe7f5"/><circle cx="188" cy="38" r="16" fill="#f6c95c"/><path d="M0 126 72 62l52 46 34-28 82 58v12H0z" fill="#8fa6cc"/><text x="12" y="142" font-family="system-ui,sans-serif" font-size="13" fill="#16233f">${name.replace(/[&<>"]/g, '')}</text></svg>`)}`
const withPictures = (source: string) => source.replace(/(<img\b[^<>]*?\ssrc\s*=\s*)(["']?)([^"'<>\s]+)\2/gi, (all, before: string, _, src: string) =>
  /^(?:https:|data:)/i.test(src) ? all : `${before}"${stand(src)}"`)

export function useTitle(source: string): string {
  return useMemo(() => readPage(source).title, [source])
}

export function WebView({ source }: { source: string }) {
  const [shown, show] = useState(source)
  useEffect(() => {
    const clock = window.setTimeout(() => show(source), SETTLE_MS)
    return () => window.clearTimeout(clock)
  }, [source])
  const page = useMemo(() => RULES + withPictures(shown), [shown])
  return <iframe className="sx-code-web" title="Your Page" sandbox="" srcDoc={page} data-testid="code-web" />
}
