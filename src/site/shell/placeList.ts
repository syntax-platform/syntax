/** The places Home opens onto, in their order on screen and on the keys 1 to 3. */
export const PLACES = [
  { id: 'library', label: 'Library', path: '/library', within: /^\/library$/ },
  { id: 'community', label: 'Community', path: '/settings/community', within: /^\/settings\/community(\/|$)|^\/maker\// },
  { id: 'create', label: 'Create', path: '/create', within: /^\/create(\/|$)/ },
] as const
