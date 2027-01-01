/** In a lesson Enter is the big button. A control that does something when pressed keeps it for itself; an answer picked
 *  or slid does not, and neither does one that says `data-leaves-enter`: after those, Enter checks. */
const KEEPS = 'a[href], button, [role="switch"], input:not([type="range"]), textarea, [contenteditable="true"], .sx-maths-line'
const LEAVES = '[role="radio"], [role="checkbox"], [aria-disabled="true"], [data-leaves-enter], :is(.sx-lesson-shelf, .sx-foot-bar-keys) > .sx-key'

export function ownsEnter(target: Element | null): boolean {
  const own = target?.closest(KEEPS)
  return !!own && !own.matches(LEAVES)
}

/** Space is the big button too, on a page whose words come one after another: there is nothing to scroll or to pick. */
export function spaceGoesOn(target: Element | null): boolean {
  const own = target?.closest(KEEPS)
  return !own || own.matches('[data-leaves-enter]')
}
