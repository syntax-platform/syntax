// Which renderer draws which page kind. The registry does not know the UI library: each host registers
// renderers that return its own elements.
import type { PageDoc } from './doc.js'

export class ViewRegistry<Output> {
  private readonly pageRenderers = new Map<string, (page: PageDoc) => Output>()

  /** Register how one page kind is drawn. One renderer per kind. */
  registerPage(kind: string, render: (page: PageDoc) => Output): this {
    if (this.pageRenderers.has(kind)) throw new Error(`The kind "${kind}" already has a renderer.`)
    this.pageRenderers.set(kind, render)
    return this
  }

  hasPage(kind: string): boolean {
    return this.pageRenderers.has(kind)
  }

  /** Draw one page, or the fallback when no renderer is registered for its kind. */
  renderPage(page: PageDoc, fallback: (page: PageDoc) => Output): Output {
    const render = this.pageRenderers.get(page.kind)
    return render ? render(page) : fallback(page)
  }
}
