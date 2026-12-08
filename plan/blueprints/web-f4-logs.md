# Blueprint: Structured Logging and Dev/Beta Log Viewer (F4)

## 1. Purpose

Give Syntax one consistent structured logging module, a bounded ring buffer included in error reports, and a small Dev/Beta-only log viewer panel so issues can be diagnosed without noisy console spam or hot-loop overhead.

Not for: remote telemetry shipping, analytics, or user-visible notifications on Stable.

## 2. Files

- `src/site/log.ts` (updated): Canonical `LogEntry` shape, session id, route resolution, ring buffer (`MAX_BUFFER = 250`), subscription API for the live log viewer, formatter for error reports and clipboard copy, and `log` / `logDebug` / `logInfo` / `logWarn` / `logError`.
- `src/site/dev/LogViewer.tsx` (new): Small Dev/Beta/local-only floating toggle button and slide-up panel with level filter, area filter, text filter, entry list with expandable data, Clear, and Copy.
- `src/site/dev/logViewer.css` (new): Calm neutral styles for the Dev/Beta log viewer using `--sx-*` tokens in light and dark themes.
- `src/site/dev/AgentationHost.tsx` (updated): Renders `LogViewer` alongside `AgentationOverlay` when `shouldLoadDevTools(channel)` is true (Dev, Beta, local), and renders nothing on Stable. Also renders `LogViewer` at phone widths on Dev/Beta/local so mobile testing can inspect logs too.
- `src/site/components/ErrorScreen.tsx` (updated): Includes recent ring-buffer log entries in `formatErrorReport` when Copy Error is pressed.
- Call sites updated across `SiteApp.tsx`, `SiteFrame.tsx`, `SiteRootErrorBoundary.tsx`, `SearchField.tsx`, `LibraryPage.tsx`, `HomePage.tsx`, `CourseRemakePage.tsx`, `Placeholders.tsx`, `SettingsPage.tsx`, `ExtensionsPage.tsx`, `AddPage.tsx`, `AddImportPanel.tsx`, `WelcomePage.tsx`, `colorMode.ts`, `channel.ts`, `profile/ProfilePage.tsx`.

## 3. Exports and Types

`src/site/log.ts`:
- `export type LogLevel = 'debug' | 'info' | 'warn' | 'error'`
- `export interface LogExtensionContext { id: string; version?: string }`
- `export interface LogEntry { time: string; level: LogLevel; area: string; event: string; message: string; data?: Record<string, unknown>; route: string; sessionId: string; extension?: LogExtensionContext }`
- `export type LogSender = (entry: LogEntry) => void`
- `export type LogListener = () => void`
- `export function getLogSessionId(): string`
- `export function setLogRoute(route: string | null): void`
- `export function setLogChannel(channel: 'stable' | 'beta' | 'dev' | 'local' | null): void`
- `export function setLogSender(sender: LogSender | null): void`
- `export function subscribeLogEntries(listener: LogListener): () => void`
- `export function getLogEntries(): readonly LogEntry[]`
- `export function getRecentLogEntries(limit?: number): readonly LogEntry[]`
- `export function clearLogEntries(): void`
- `export function formatLogEntriesForReport(entries?: readonly LogEntry[]): string`
- `export function log(level: LogLevel, area: string, event: string, message: string, data?: Record<string, unknown>, extension?: LogExtensionContext): LogEntry`
- `export function logDebug(area: string, event: string, message: string, data?: Record<string, unknown>, extension?: LogExtensionContext): LogEntry`
- `export function logInfo(area: string, event: string, message: string, data?: Record<string, unknown>, extension?: LogExtensionContext): LogEntry`
- `export function logWarn(area: string, event: string, message: string, data?: Record<string, unknown>, extension?: LogExtensionContext): LogEntry`
- `export function logError(area: string, event: string, message: string, data?: Record<string, unknown>, extension?: LogExtensionContext): LogEntry`

`src/site/dev/LogViewer.tsx`:
- `export function shouldShowLogViewer(channel: SyntaxChannel): boolean`
- `export function LogViewer({ channel }: { channel: SyntaxChannel }): JSX.Element | null`

## 4. Event Naming and Levels

Every event follows `area.thing_happened` (lowercase snake_case after the area prefix):
- `channel`: `channel.resolved` (info), `channel.unknown_env` (warn)
- `navigation`: `navigation.route_changed` (info), `navigation.not_found` (warn), `navigation.back_pressed` (info)
- `course`: `course.opened` (info), `course.lesson_opened` (info), `course.lesson_open_failed` (error), `course.progress_cleared` (info)
- `search`: `search.query_submitted` (info, debounced 350ms, never on every keystroke), `search.result_selected` (info), `search.setting_triggered` (info), `search.catalog_failed` (warn), `search.backup_downloaded` (info)
- `settings`: `settings.color_mode_changed` (info), `settings.sound_changed` (info), `settings.sema_changed` (info), `settings.mark_target_changed` (info), `settings.mark_target_reset` (info), `settings.reset_all` (info)
- `extensions`: `extensions.turned_on` (info), `extensions.turned_off` (info), `extensions.repaired` (info), `extensions.removed` (info)
- `add`: `add.item_added` (info), `add.install_failed` (warn), `add.offline` (warn), `add.catalog_failed` (warn), `add.file_invalid` (warn), `add.link_invalid_url` (warn), `add.link_invalid_manifest` (warn), `add.link_fetch_failed` (warn)
- `network`: `network.offline` (warn), `network.online` (info)
- `frame`: `frame.screen_error` (error)
- `app`: `app.unhandled_error` (error), `app.window_error` (error), `app.unhandled_rejection` (error)
- `home`: `home.load_timeout` (warn)
- `library`: `library.load_timeout` (warn), `library.course_added_revealed` (info), `library.filter_changed` (debug)
- `welcome`: `welcome.first_course_failed` (error), `welcome.catalog_failed` (error), `welcome.offline_first_visit` (warn), `welcome.first_lesson_started` (info)
- `theme`: `theme.storage_read_failed` (warn), `theme.storage_write_failed` (warn)
- `slots`: `slots.entry_error` (error), `slots.duplicate_id` (warn)

Levels:
- `debug`: low-level state transitions (hidden on Stable console, shown in Dev/Beta viewer when enabled).
- `info`: meaningful learner or app actions (navigation, opening a course, debounced search, settings changes).
- `warn`: recoverable problems (offline, invalid import, timeouts, storage fallback, missing route).
- `error`: broken renders, unhandled exceptions, failed lesson opens, slot crashes.

## 5. Key Algorithms and Edge Cases

- **Session id**: Generated once per page load (`sx-<base36-time>-<random>`), persisted in memory for the session.
- **Route**: Tracked via `setLogRoute(route.cleanPath)` from `SiteApp` and falls back to `window.location.hash` / `window.location.pathname` when called before router mount.
- **Ring buffer**: Fixed cap of 250 entries. Oldest entries are dropped when full. `getRecentLogEntries(30)` returns the last 30 entries for `ErrorScreen`'s `formatErrorReport`.
- **No hot-loop logging**: `SearchField` debounces `search.query_submitted` by 350ms and cancels pending timers on unmount, clear, or item selection. No logging inside render, scroll, resize, or animation frames.
- **Global error capture**: `SiteApp` attaches `window` `error` and `unhandledrejection` listeners once and logs `app.window_error` / `app.unhandled_rejection`.
- **Console output**: On Stable, only `warn` and `error` write to console as compact JSON. On Dev/Beta/local, `info`, `warn`, and `error` write cleanly formatted collapsed groups (and `debug` stays in buffer/viewer unless explicitly inspected).
- **Log viewer**: Mounted only on `dev`, `beta`, and `local` channels; returns `null` on `stable`. Uses `useSyncExternalStore` over `subscribeLogEntries` and a cached snapshot array so opening it never re-renders the rest of the app.

## 6. Alternatives Considered

1. **Keep `ts`/`scope`/`details`/`data` aliases on every entry**: Rejected because duplicate keys bloat every JSON line and make the viewer and error reports harder to scan. One canonical shape is simpler to hold and maintain.
2. **External logging library (pino / loglevel)**: Rejected to avoid extra bundle weight and browser shims; a 180-line zero-dependency module gives exact control over the ring buffer, session id, route, and viewer subscription.

## 7. Tests

- Unit tests for `LogEntry` shape (time, level, area, event, message, data, route, sessionId, extension), ring buffer eviction at 250 entries, `formatLogEntriesForReport`, and debounced search logging (typing 10 characters logs once after debounce, not 10 times).
- ErrorScreen Copy Error includes recent log entries from the ring buffer.
- LogViewer does not mount on Stable, mounts on Dev and Beta, filters by level and area, copies formatted logs, and clears entries.
