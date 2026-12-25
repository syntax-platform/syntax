/** What keeps Enter for itself. Anywhere else in a lesson, Enter is the big button. A choice, a slider, a keypad key and
 *  a row just moved with the arrows are left out on purpose: after those, Enter checks. */
export const OWN_ENTER = [
  'a[href]', '.sx-key-tool', '.sx-lesson-link', '.sx-lesson-quiet', '.sx-tile', '.sx-space', '.sx-tiles-clear', '.sx-see-try', '[role="switch"]',
  '.sx-code-cases button', 'button[class*="sx-code-"]', '.sx-part button:not([data-moved] > button)',
  'input:not([type="range"])', 'textarea', '[contenteditable="true"]',
].join(', ')
