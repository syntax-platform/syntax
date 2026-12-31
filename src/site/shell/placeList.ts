/** The places Home opens onto, in their order on screen and on the keys 1 and 2. */
export const PLACES = [
  { id: 'library', label: 'Library', path: '/library', within: /^\/library$/ },
  { id: 'create', label: 'Create', path: '/create', within: /^\/create(\/|$)/ },
] as const
