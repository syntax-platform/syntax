export const words = 'a after again animation at back bar bottom button buttons can cannot change click close content course cuts did down error flickers freezes from get go hidden home in is it jumps keeps left lesson library load loading menu missing move moves next off on open overlaps page phone profile right screen scroll see settings skips slow stuck switch tab tabs text the to top when window work wrong'.split(' ')
export const pages = ['home','welcome','library','profile','settings','settings/extensions','add','course','lesson','create','create/course','create/courses','create/waiting','dev/sema','dev/sema-3d','dev/ui','dev/parts','dev/planets','dev/flow','other'] as const
export const kinds = ['manual','page','click','scroll','tab','slow-frame','layout-jump','animation-skip','overflow','overlap','under-header','console-error','request-failed','react-error','window-error','rejection','slow-input','debug','info','warn','error'] as const
export const events = [
  'app.unhandled_error', 'app.window_error', 'app.unhandled_rejection', 'navigation.route_changed',
  'course.lesson_opened', 'course.opened', 'settings.color_mode_changed', 'settings.sound_changed',
  'sync.failed', 'sync.start', 'sync.done', 'add.item_added', 'add.install_failed', 'create.storage_full',
  'create.copy_refused', 'lesson.place_unreadable', 'courses.file_refused', 'flow.undone',
] as const
