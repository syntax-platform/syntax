/* The stylesheets the renderer carries. vitePlugin.ts turns every imported .css file (Syntax's own
   site styles included) into a call to addCss with its text, so the renderer stays one classic
   script and the styles can live in the page's shadow root. */
const sheets: string[] = []

export function addCss(text: string): void {
  sheets.push(text)
}

/** Every sheet in import order, with the renderer's own rules last. */
export function allCss(): string {
  return sheets.join('\n')
}

/**
 * Split the CSS into what the shadow root takes and what the document must hold. An @font-face rule
 * has no effect inside a shadow root, so fonts go to the document's adopted sheets, which the frame
 * runtime's morph never touches.
 */
export function splitFonts(css: string): { page: string; fonts: string } {
  const fonts: string[] = []
  const page = css.replace(/@font-face\s*\{[^}]*\}/g, (rule) => {
    fonts.push(rule)
    return ''
  })
  return { page, fonts: fonts.join('\n') }
}
