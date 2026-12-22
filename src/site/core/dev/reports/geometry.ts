import type { Box, Line } from '@syntax-platform/course/reports'

const tags = /^(button|a|input|textarea|select|h[1-6]|p|span|div|label|li|section|main|header|svg|canvas|img)$/
const ids = new WeakMap<Element, number>()
let next = 0
export function identify(node: Element) {
  if (!ids.has(node)) ids.set(node, ++next)
  return (tags.test(node.localName) ? node.localName : 'other') + ':' + ids.get(node)
}

const controls = 'button,a,input,textarea,select,[role="button"],[role="tab"]'
const selector = controls + ',h1,h2,h3,h4,h5,h6,p,label,li,span,main,canvas,img'
type Emit = (kind: Line['kind'], target?: string, other?: string, value?: number) => void

export function geometry(report: Emit) {
  let last = new Map<string, Box>()
  let previousIssues = new Set<string>()
  let scrolled = false
  addEventListener('scroll', () => { scrolled = true }, true)
  return () => {
    const currentIssues = new Set<string>()
    const emit: Emit = (kind, target, other) => {
      const key = [kind, target, other].join()
      currentIssues.add(key)
      if (!previousIssues.has(key)) report(kind, target, other)
    }
    const boxes: Box[] = []
    const visible: { node: Element, rect: DOMRect, id: string }[] = []
    const bar = document.querySelector('.sx-desk-bar,.sx-phone-top-bar,body > header')
    const bottom = bar?.getBoundingClientRect().bottom ?? 0
    const nodes = document.querySelectorAll<HTMLElement>(selector)
    for (let i = 0; i < Math.min(nodes.length, 500) && boxes.length < 80; i++) {
      const node = nodes[i]
      const rect = node.getBoundingClientRect()
      if (rect.width < 3 || rect.height < 3 || rect.top >= innerHeight || rect.bottom <= 0 ||
          rect.right <= 0 || rect.left >= innerWidth || node.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) === false) continue
      const id = identify(node)
      const box: Box = [id, ...[rect.x,rect.y,rect.width,rect.height].map(Math.round)] as Box
      boxes.push(box)
      const prev = last.get(id)
      if (!scrolled && prev && Math.hypot(box[1] - prev[1], box[2] - prev[2]) > 24 &&
          !node.getAnimations().length) emit('layout-jump', id)
      if (!node.matches(controls) && !Array.from(node.childNodes).some(child => child.nodeType === 3 && child.textContent?.trim())) continue
      if (node.clientWidth && (node.scrollWidth > node.clientWidth + 3 || node.scrollHeight > node.clientHeight + 3) &&
          !['auto','scroll'].includes(getComputedStyle(node).overflowX)) emit('overflow', id)
      if (bar && !bar.contains(node) && rect.top < bottom - 3 && rect.top >= 0 &&
          bar.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.top + 2))) {
        let parent = node.parentElement
        while (parent && !parent.scrollTop) parent = parent.parentElement
        if (!parent) emit('under-header', id, identify(bar))
      }
      for (const other of visible) {
        const r = other.rect
        const area = (Math.min(r.right, rect.right) - Math.max(r.left, rect.left))
        const height = Math.min(r.bottom, rect.bottom) - Math.max(r.top, rect.top)
        if (area > 4 && height > 4 && !other.node.contains(node) &&
            area * height > 0.15 * Math.min(rect.width * rect.height, r.width * r.height)) {
          emit('overlap', id, other.id)
          break
        }
      }
      visible.push({ node, rect, id })
    }
    last = new Map(boxes.map(box => [box[0], box]))
    previousIssues = currentIssues
    scrolled = false
    return boxes
  }
}
