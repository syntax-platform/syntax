/** What keeps Enter for itself. Anywhere else in a lesson, Enter is the big button. A choice, a slider, a keypad key and
 *  a row just moved with the arrows are left out on purpose: after those, Enter checks. */
const OWN_ENTER = [
  'a[href]', '.sx-key-tool', '.sx-passage-link', '.sx-lesson-link', '.sx-lesson-quiet', '.sx-answer-open', '.sx-tile', '.sx-space', '.sx-tiles-clear', '.sx-see-try', '[role="switch"]',
  '.sx-code-cases button', 'button[class*="sx-code-"]', '.sx-part button:not([data-moved] > button, .sx-see-step, [role="radio"])',
  'input:not([type="range"])', 'textarea', '[contenteditable="true"]',
].join(', ')

/** A control that is used up, such as a row of an order that is right, leaves Enter to the big button too. */
export function ownsEnter(target: Element | null): boolean {
  const own = target?.closest(OWN_ENTER)
  return !!own && own.getAttribute('aria-disabled') !== 'true'
}
