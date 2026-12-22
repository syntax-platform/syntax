/** Says what a throw taught: the word, and the reason under it. */
export function answer(verdict: HTMLElement, title: string, why: string) {
  const word = document.createElement('strong')
  const reason = document.createElement('span')
  word.textContent = title
  reason.textContent = why
  verdict.replaceChildren(word, ' ', reason)
}
