// The second tab is one place with four faces, each at its own address (data-today-and-needed.md, 3.5), so Back,
// links, the lit tab and scroll work as everywhere else on the site.

export type Face =
  | { kind: 'classes' }
  | { kind: 'library' }
  | { kind: 'school'; school: string }
  | { kind: 'class'; class: string }

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** The face an address shows, or null when the address is not the second tab. */
export function faceOf(path: string): Face | null {
  const clean = (path.split('?')[0] ?? '').replace(/\/$/, '')
  const [, first, second, ...rest] = clean.split('/')
  if (rest.length > 0) return null
  if (first === 'classes') {
    if (second === undefined) return { kind: 'classes' }
    return ID.test(second) ? { kind: 'class', class: second } : null
  }
  if (first === 'library') {
    if (second === undefined) return { kind: 'library' }
    return ID.test(second) ? { kind: 'school', school: second } : null
  }
  return null
}

export function facePath(face: Face): string {
  switch (face.kind) {
    case 'classes':
      return '/classes'
    case 'library':
      return '/library'
    case 'school':
      return `/library/${face.school}`
    case 'class':
      return `/classes/${face.class}`
  }
}

export function isSecondTabPath(path: string): boolean {
  return faceOf(path) !== null
}

/** The tab's word and where pressing it goes (piece-1-library.md, 3): Classes once there is any class. */
export function secondTab(hasClasses: boolean): { label: 'Classes' | 'Library'; path: '/classes' | '/library' } {
  return hasClasses ? { label: 'Classes', path: '/classes' } : { label: 'Library', path: '/library' }
}

export function sameFace(a: Face, b: Face): boolean {
  return facePath(a) === facePath(b)
}
