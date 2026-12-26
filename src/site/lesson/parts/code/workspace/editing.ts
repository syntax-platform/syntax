// What the editor of a workspace has to know of a language: its grammar, the names it offers, and what a thumb presses.
import type { CompletionContext, CompletionResult } from '@codemirror/autocomplete'
import type { Extension } from '@codemirror/state'
import type { WorkLanguage } from '@syntax-platform/course/languages'

export interface Editing {
  extension: Extension
  complete(context: CompletionContext, others: () => Record<string, string>): CompletionResult | null
}

const EDITING: Record<WorkLanguage, () => Promise<Editing>> = {
  python: async () => {
    const [{ pythonLanguage }, { complete }] = await Promise.all([import('@codemirror/lang-python'), import('./completion')])
    return { extension: pythonLanguage, complete }
  },
  java: async () => {
    const [{ parser }, { indentNodeProp, LRLanguage, continuedIndent, delimitedIndent, flatIndent }, { completeJava }] = await Promise.all([import('@lezer/java'), import('@codemirror/language'), import('./completionJava')])
    const extension = LRLanguage.define({
      name: 'java',
      parser: parser.configure({ props: [
        indentNodeProp.add({
          IfStatement: continuedIndent({ except: /^\s*(?:\{|else\b)/ }),
          'ClassBody Block ArrayInitializer InterfaceBody EnumBody SwitchBlock ConstructorBody': delimitedIndent({ closing: '}' }),
          'BlockComment TextBlock': () => null,
          SwitchLabel: flatIndent,
          Statement: continuedIndent({ except: /^\s*\{/ }),
        }),
      ] }),
      languageData: { commentTokens: { line: '//', block: { open: '/*', close: '*/' } }, indentOnInput: /^\s*(?:case |default:|\{|\})$/, closeBrackets: { brackets: ['(', '[', '{', '"', "'"] } },
    })
    return { extension, complete: completeJava }
  },
}
export const editingOf = (language: WorkLanguage): Promise<Editing> => EDITING[language]()
