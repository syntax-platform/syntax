// HTML with the CSS inside it, for the editor. Fetched only when a page is about the web.
import { LRLanguage } from '@codemirror/language'
import { parser as css } from '@lezer/css'
import { configureNesting, parser as html } from '@lezer/html'

export const htmlLanguage = LRLanguage.define({
  name: 'html',
  parser: html.configure({ wrap: configureNesting([{ tag: 'style', parser: css }]) }),
  // An apostrophe is mostly in a sentence here, so it does not bring a second one.
  languageData: { closeBrackets: { brackets: ['"', '{', '('] } },
})
