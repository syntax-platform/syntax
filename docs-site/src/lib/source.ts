import { createElement } from 'react'
import { BookOpen, Code, FlaskConical, Layers, Pencil, Puzzle, SquareFunction } from 'lucide-react'
import { loader } from 'fumadocs-core/source'
import { docs } from 'fumadocs-mdx:collections/server'

const icons = { BookOpen, Code, FlaskConical, Layers, Pencil, Puzzle, SquareFunction }

export const source = loader({
  baseUrl: '/',
  source: docs.toFumadocsSource(),
  icon: name => {
    const Icon = name && icons[name as keyof typeof icons]
    return Icon ? createElement(Icon, { size: 16 }) : undefined
  },
})
