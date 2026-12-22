export const words = 'a after again animation at back bar bottom button buttons can cannot change click close content course cuts did down error flickers freezes from get go hidden home in is it jumps keeps left lesson library load loading menu missing move moves next off on open overlaps page phone profile right screen scroll see settings skips slow stuck switch tab tabs text the to top when window work wrong'.split(' ')
export const pages = ['home','welcome','library','profile','settings','settings/extensions','add','course','lesson','create','create/course','create/courses','create/waiting','dev/sema','dev/sema-3d','dev/ui','dev/parts','dev/planets','dev/flow','other'] as const
export const kinds = ['manual','page','click','scroll','tab','slow-frame','layout-jump','animation-skip','overflow','overlap','under-header','console-error','request-failed','react-error','window-error','rejection','slow-input','debug','info','warn','error'] as const
export const events = [
  'app.unhandled_error', 'app.window_error', 'app.unhandled_rejection', 'navigation.route_changed',
  'course.lesson_opened', 'course.opened', 'settings.color_mode_changed', 'settings.sound_changed',
  'sync.failed', 'sync.start', 'sync.done', 'add.item_added', 'add.install_failed', 'create.storage_full',
  'create.copy_refused', 'lesson.place_unreadable', 'courses.file_refused', 'flow.undone',
] as const

type View = { at: number, width: number, height: number }
export type Line = View & {
  kind: typeof kinds[number], event?: typeof events[number], session: string, page: typeof pages[number],
  course: number, lesson: number, browser: 'Firefox' | 'Chromium' | 'Safari' | 'Other',
  theme: 'light' | 'dark', target?: string, other?: string, value?: number,
}
export type Box = [string, number, number, number, number]
export type Report = {
  id: string, kind: Line['kind'], note: string, lines: Line[], frames: (View & { boxes: Box[] })[]
}

// Shared by the offline reader and the server. Reject extra fields at every level.
function only(value: unknown, keys: string) {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).every(key => keys.split(' ').includes(key))
}
function number(value: number) {
  return Number.isSafeInteger(value) && Math.abs(value) <= 1_000_000
}
function element(id: string) {
  return typeof id === 'string' && /^(button|a|input|textarea|select|h[1-6]|p|span|div|label|li|section|main|header|svg|canvas|img|other):[0-9]{1,6}$/.test(id)
}
function view(v: View) {
  return Number.isSafeInteger(v.at) && v.at > 0 && v.at < 8640000000000000 && number(v.width) && number(v.height)
}
function line(l: Line) {
  return only(l, 'at width height kind event session page course lesson browser theme target other value') &&
    view(l) && kinds.includes(l.kind) && (l.event === undefined || events.includes(l.event)) &&
    typeof l.session === 'string' && /^sx-[a-z0-9]{6,12}-[a-z0-9]{1,6}$/.test(l.session) &&
    pages.includes(l.page) && number(l.course) && number(l.lesson) &&
    ['Firefox','Chromium','Safari','Other'].includes(l.browser) && ['light','dark'].includes(l.theme) &&
    (l.target === undefined || element(l.target)) && (l.other === undefined || element(l.other)) &&
    (l.value === undefined || number(l.value))
}
export function isReport(input: unknown): input is Report {
  const r = input as Report
  return only(r, 'id kind note lines frames') && typeof r.id === 'string' &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(r.id) &&
    kinds.includes(r.kind) && typeof r.note === 'string' && r.note.length <= 160 &&
    (!r.note || r.note.split(' ').every(word => word === '*' || words.includes(word))) &&
    Array.isArray(r.lines) && r.lines.length > 0 && r.lines.length <= 180 && r.lines.every(line) &&
    Array.isArray(r.frames) && r.frames.length <= 240 && r.frames.every(f =>
      only(f, 'at width height boxes') && view(f) && Array.isArray(f.boxes) && f.boxes.length <= 80 &&
      f.boxes.every(b => Array.isArray(b) && b.length === 5 && element(b[0]) &&
        number(b[1]) && number(b[2]) && number(b[3]) && number(b[4])))
}
