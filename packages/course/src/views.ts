// The view registry. A view turns a course (and its progress) into something on screen: the course
// path, the lesson player, an outline, a table, a card. The registry does not know the UI library; each
// host registers views that return its own elements (React in Syntax and Canvas, text in the CLI).
// Page kinds register their renderer here too, beside their schema in the kind registry.
import type { CourseDoc, PageDoc } from './doc.js'
import type { LessonProgress } from './store.js'

export interface CourseViewInput {
  course: CourseDoc
  progress: Record<string, LessonProgress>
}

export interface ViewDeclaration<Output, Input = CourseViewInput> {
  id: string
  /** Title Case name shown where views are chosen: "Course Path", "Outline". */
  title: string
  render(input: Input): Output
}

export class ViewRegistry<Output> {
  private readonly views = new Map<string, ViewDeclaration<Output>>()
  private readonly pageRenderers = new Map<string, (page: PageDoc) => Output>()

  register(view: ViewDeclaration<Output>): this {
    if (this.views.has(view.id)) throw new Error(`A view "${view.id}" is already registered. Give the new view its own id.`)
    this.views.set(view.id, view)
    return this
  }

  get(id: string): ViewDeclaration<Output> | undefined {
    return this.views.get(id)
  }

  list(): ViewDeclaration<Output>[] {
    return [...this.views.values()]
  }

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
