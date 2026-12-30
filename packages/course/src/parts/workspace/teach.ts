// The words of a workspace: headings, paragraphs, lists and code samples, written as the Markdown every author knows.
// It is a small part of Markdown on purpose. What is not one of these is refused before a learner sees it.

export type TeachBlock =
  | { type: 'heading'; text: string }
  | { type: 'words'; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  /** tag: the word after the opening ```, as "java" or "text", when the author gave one. */
  | { type: 'code'; code: string; tag?: string }

const FENCE = /^```\s*([\w-]*)\s*$/
const ITEM = /^\s*(?:[-*]|(\d+)[.)])\s+(.*)$/

export function readTeach(text: string): TeachBlock[] {
  const blocks: TeachBlock[] = []
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  /** The paragraph or the list a line may still belong to. An empty line ends it. */
  let open: TeachBlock | null = null
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    const fence = FENCE.exec(line)
    if (fence) {
      const code: string[] = []
      for (i++; i < lines.length && !FENCE.test(lines[i]!); i++) code.push(lines[i]!)
      const tag = fence[1]?.toLowerCase()
      blocks.push({ type: 'code', code: code.join('\n').replace(/^\n+|\s+$/g, ''), ...(tag ? { tag } : {}) })
      open = null
      continue
    }
    const heading = /^#{1,6}\s+(.*)$/.exec(line)
    const item = ITEM.exec(line)
    if (!line.trim()) open = null
    else if (heading) {
      blocks.push({ type: 'heading', text: heading[1]!.trim() })
      open = null
    } else if (item) {
      const ordered = item[1] !== undefined
      if (open?.type === 'list' && open.ordered === ordered) open.items.push(item[2]!.trim())
      else blocks.push(open = { type: 'list', ordered, items: [item[2]!.trim()] })
    } else if (open?.type === 'words') open.text += ` ${line.trim()}`
    else if (open?.type === 'list') open.items[open.items.length - 1] += ` ${line.trim()}`
    else blocks.push(open = { type: 'words', text: line.trim() })
  }
  return blocks
}

/** What is wrong with the way it is written, or null. */
export function teachTrouble(text: string): string | null {
  if ((text.match(/^```/gm) ?? []).length % 2) return 'opens a code sample with ``` and never closes it'
  if (/^\s*\|.*\|\s*$/m.test(text)) return 'has a table, which is not drawn here. Use a list'
  if (/!\[[^\]]*\]\(|<\/?[a-z][^>`]*>/i.test(text.replace(/```[^]*?```|`[^`]*`/g, ''))) return 'has a picture or HTML in it, which is not drawn here'
  return null
}
