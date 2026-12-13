// Trial. The address's settings, read once at load: moving between pages drops them.
export const SETTINGS = new URLSearchParams(location.search)

/** The trial course page shows unless the address asks for today's (`?today`). */
export const TRIAL_PAGE = !SETTINGS.has('today')
