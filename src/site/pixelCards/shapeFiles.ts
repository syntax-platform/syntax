/** Where every shape is. By itself, so nobody downloads the list before a course needs it. */
export const files = import.meta.glob<string>('./shapes/*.txt', { query: '?raw', import: 'default' })
