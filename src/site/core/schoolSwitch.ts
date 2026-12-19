/*
 * School and classes are put away for now (DECISIONS N87). The code and every saved school and class stay as they
 * are; with the switch off, nobody sees them and everyone learns On My Own. A build or dev server started with
 * VITE_SYNTAX_SCHOOL=1 brings all of it back, saved classes included.
 */
export function schoolIsOn(): boolean {
  return import.meta.env.VITE_SYNTAX_SCHOOL === '1'
}
