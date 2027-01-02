import type { ReactNode } from 'react'
import type { SyntaxChannel } from '../core/channel'
import { logInfo } from '../core/log'
import type { useSitePreferences } from '../core/useSitePreferences'
import type { Arrival } from '../core/sync/syncState'
import { askForCoursesAgain, type SiteCourse } from '../courses'
import { CREATE_ADDRESS } from '../create/createPlace'
import { lessonToFinishFirst } from '../course/courseReading'
import { useCodeOfOpen } from '../lesson/parts/code/useCodeAhead'
import { filesOfPages, pageFiles, type PageFile } from '../frame/routePreload'
import type { RouteState } from '../frame/routeState'
import type { NavigateOptions } from '../shell/place'
import { lazyPage } from '../lazyPage'
import { DevSemaSizes, SEMA_ON } from '../semaSwitch'
import { Arrive, PageWait } from '../ui/loading'
import { NotHerePage } from './Placeholders'

// Every page but Home is a file of its own, so opening Syntax loads only the first screen.
const LibraryPage = lazyPage('Library', () => import('../library/LibraryPage').then(mod => mod.LibraryPage))
const ProfilePage = lazyPage('Profile', () => import('../profile/ProfilePage').then(mod => mod.ProfilePage))
const MakerProfilePage = lazyPage('Profile', () => import('../profile/MakerProfilePage').then(mod => mod.MakerProfilePage))
const SettingsPage = lazyPage('Settings', () => import('../settings/tabs/SettingsPage').then(mod => mod.SettingsPage))
const WhatsNewPage = lazyPage("What's New", () => import('../whatsNew/WhatsNewPage').then(mod => mod.WhatsNewPage))
const GetPage = lazyPage('Adding', () => import('../library/GetPage').then(mod => mod.GetPage))
export const AddCourseSheet = lazyPage('Add a Course', () => import('../settings/AddCourseSheet').then(mod => mod.AddCourseSheet))
const CourseRemakePage = lazyPage('Course', () => import('./CourseRemakePage').then(mod => mod.CourseRemakePage))
const CreateApp = lazyPage('Create', () => import('../create/CreateApp').then(mod => mod.CreateApp))
// Syntax Create's workspace is under the AGPL-3.0 and is mounted only here, through its index (DECISIONS N169).
const CreateWorkspace = lazyPage('Edit Course', () => import('../create/workspace').then(mod => mod.CreateWorkspace))
const AssignmentsPage = lazyPage('Assignments', () => import('../assignments/AssignmentsPage').then(mod => mod.AssignmentsPage))
const AssignmentPage = lazyPage('Assignment', () => import('../assignments/AssignmentPage').then(mod => mod.AssignmentPage))
export const AdminPage = lazyPage('Admin', () => import('../admin/AdminPage').then(mod => mod.AdminPage))
export const ConnectPage = lazyPage('Connect', () => import('../connect/ConnectPage').then(mod => mod.ConnectPage))
const LogsPage = lazyPage('Logs', () => import('../logs/LogsPage').then(mod => mod.LogsPage))
const UiKitPage = lazyPage('Controls', () => import('../core/dev/UiKitPage').then(mod => mod.UiKitPage))
const PopupsPage = lazyPage('Pop-ups', () => import('../core/dev/PopupsPage').then(mod => mod.PopupsPage))
const FlowDevPage = lazyPage('Every page', () => import('../create/flow/FlowDevPage').then(mod => mod.FlowDevPage))
export const AiWindowDevPage = lazyPage('AI Window', () => import('../create/aiWindow/AiWindowDevPage').then(mod => mod.AiWindowDevPage))
const CataloguePage = lazyPage('Catalogue', () => import('./catalogue/CataloguePage').then(mod => mod.CataloguePage))
const DevPartsPage = lazyPage('Questions', () => import('./DevPartsPage').then(mod => mod.DevPartsPage))

export const SPLIT_PAGES = [LibraryPage, ProfilePage, SettingsPage, AddCourseSheet, CourseRemakePage, CreateApp] as const
/** Fetched once the first page is there, so pressing what leads to them never waits: the Library, a lesson, then the bar's and the menu's. */
export const NEXT_PAGES = [LibraryPage, CourseRemakePage, CreateApp, ProfilePage, SettingsPage, AddCourseSheet, WhatsNewPage, MakerProfilePage]

export interface PageProps {
  /** The address, already put right: what is in it is in `route`. A page that asks the router itself is drawn again whenever another page opens. */
  route: RouteState
  search: string
  signedIn: boolean
  channel: SyntaxChannel
  isOffline: boolean
  settings: ReturnType<typeof useSitePreferences>
  /** The course this address names, and whether it is in this person's Library. */
  course: SiteCourse | null
  inLibrary: boolean
  /** The address names a course that is not known here: whether the account was asked for it. */
  missing: Arrival | null
  onNavigate: (path: string, options?: NavigateOptions) => void
  onBack: () => void
  onNotice: (message: string, onUndo?: () => void, actionLabel?: string) => void
  onActionNotice: (message: string, action?: { label: string; onPress: () => void }) => void
}

type Page = readonly [at: RegExp, files: readonly PageFile[], page: (props: PageProps, words: string[]) => ReactNode]

/** Every page of Syntax but Home: its address, the files it is made of, and the page. The words in brackets are handed to it, decoded. */
const PAGES: readonly Page[] = [
  [/^\/library$/, [LibraryPage], p => <LibraryPage search={p.search} onNavigate={p.onNavigate} onNotice={p.onNotice} />],
  [CREATE_ADDRESS, [CreateApp], p => <CreateApp onNavigate={p.onNavigate} location={p.route.cleanPath} search={p.search} />],
  [/^\/create\/edit\/([^/]+)$/, [CreateWorkspace], (p, [id]) => <CreateWorkspace key={id} courseId={id!} onNavigate={p.onNavigate} />],
  [/^\/profile(\/(statistics|admin|account))?$/, [ProfilePage], p => <ProfilePage path={p.route.cleanPath} onNavigate={p.onNavigate} onNotice={message => p.onNotice(message)} />],
  [/^\/maker\/([^/]+)$/, [MakerProfilePage], (p, [id]) => <MakerProfilePage key={id} makerId={id!} onNavigate={p.onNavigate} />],
  [/^\/(settings(\/(general|labs|about|courses|extensions))?|add)$/, [SettingsPage], p => <Settings {...p} />],
  [/^\/course\/./, [CourseRemakePage], p => <Course {...p} />],
  [/^\/get\/(course|bundle)\/([^/]+)$/, [GetPage], (p, [kind, id]) => <GetPage kind={kind as 'course' | 'bundle'} id={id!} onNavigate={p.onNavigate} />],
  [/^\/assignments$/, [AssignmentsPage], p => <AssignmentsPage onNavigate={p.onNavigate} />],
  [/^\/assignments\/([^/]+)(?:\/([^/]+))?$/, [AssignmentPage], (p, [id, question]) => <AssignmentPage key={id} id={id!} question={question || null} onNavigate={p.onNavigate} onBack={p.onBack} />],
  [/^\/logs$/, [LogsPage], () => <LogsPage />],
  [/^\/whats-new$/, [WhatsNewPage], p => <WhatsNewPage channel={p.channel} />],
  // Admins never get here: theirs is a place of its own, outside this frame (SiteApp).
  [/^\/admin(\/.*)?$/, [AdminPage], p => <NotHerePage path={p.route.cleanPath} onNavigate={p.onNavigate} />],
  [/^\/connect$/, [ConnectPage], () => <ConnectPage />],
]

const DEV_PAGES: readonly Page[] = [
  ...(SEMA_ON ? [[/^\/dev\/sema$/, [], p => <DevSemaSizes colorMode={p.settings.colorMode} onChangeColorMode={p.settings.setColorMode} />] as Page] : []),
  [/^\/dev\/ui$/, [], p => <UiKitPage colorMode={p.settings.colorMode} onChangeColorMode={p.settings.setColorMode} />],
  [/^\/dev\/popups$/, [], () => <PopupsPage />],
  [/^\/dev\/catalogue$/, [], p => <CataloguePage onNavigate={p.onNavigate} />],
  [/^\/dev\/parts$/, [], () => <DevPartsPage />],
  [/^\/dev\/flow$/, [], () => <FlowDevPage />],
]

filesOfPages(path => PAGES.find(([at]) => at.test(path))?.[1] ?? [])
// The page this address asks for is on its way before anything is drawn.
if (import.meta.env.MODE !== 'test') void pageFiles(window.location.pathname.slice(import.meta.env.BASE_URL.length - 1))

export function SitePage({ dev, ...props }: PageProps & { dev: boolean }) {
  const { cleanPath } = props.route
  if (!props.route.isNotHere) {
    for (const [at, , page] of dev ? [...PAGES, ...DEV_PAGES] : PAGES) {
      const found = at.exec(cleanPath)
      const drawn = found && page(props, found.slice(1).map(word => (word ? decodeURIComponent(word) : '')))
      if (drawn) return drawn
    }
  }
  return <NotHerePage path={cleanPath} onNavigate={props.onNavigate} />
}

function Settings({ route, channel, settings, onNavigate, onNotice }: PageProps) {
  return (
    <SettingsPage
      section={route.settingsTab ?? 'general'}
      channel={channel}
      colorMode={settings.colorMode}
      onChangeColorMode={settings.setColorMode}
      soundOn={settings.soundOn}
      onChangeSound={settings.updateSound}
      prefs={settings.prefs}
      onPatchPrefs={settings.patchPrefs}
      onResetAllSettings={settings.resetAllSettings}
      onNotice={onNotice}
      onNavigate={onNavigate}
    />
  )
}

function Course({ route, course, inLibrary, missing, settings, onNavigate, onBack, onNotice, onActionNotice }: PageProps) {
  const { lessonId } = route
  const plays = inLibrary && course?.enabled && lessonId && !lessonToFinishFirst(course, lessonId)
  useCodeOfOpen(plays ? course : null, lessonId)
  // Until the account says what is in its Library, a course neither opens nor is called missing.
  if (missing === 'coming') return <PageWait />
  if (missing === 'failed') return <Arrive state="failed" onTryAgain={askForCoursesAgain} problem={{ title: 'This Course Could Not Be Opened', description: 'Your account did not answer. Try again in a moment.' }}>{null}</Arrive>
  // An unknown lesson inside a known course opens the course page's own way back, not the page that says nothing is here.
  if (!route.courseId || !course) return <NotHerePage path={route.cleanPath} onNavigate={onNavigate} />
  const { soundOn, updateSound, showSema, prefs, patchPrefs } = settings
  return (
    <CourseRemakePage
      courseId={route.courseId}
      lessonId={route.lessonId}
      course={course}
      onNavigate={onNavigate}
      onBack={onBack}
      onNotice={onActionNotice}
      inLibrary={inLibrary}
      showSema={showSema}
      soundOn={soundOn}
      onSoundChange={next => {
        updateSound(next)
        logInfo('settings', 'settings.sound_changed', `Sounds turned ${next ? 'on' : 'off'}.`, { soundOn: next, source: 'lesson' })
        onNotice(next ? 'Sounds are on' : 'Sounds are off', () => updateSound(soundOn))
      }}
      fullPrefs={prefs}
      onFullPrefsChange={patch => {
        patchPrefs(patch)
        logInfo('settings', 'settings.full_lesson_changed', 'What a lesson has beside its question was changed.', { ...patch, source: 'lesson' })
      }}
      questionSide={prefs.questionSide}
      onQuestionSideChange={next => {
        patchPrefs({ questionSide: next })
        logInfo('settings', 'settings.question_side_changed', `The question now stands ${next === 'top' ? 'on top' : `on the ${next}`}.`, { questionSide: next, source: 'lesson' })
      }}
    />
  )
}
