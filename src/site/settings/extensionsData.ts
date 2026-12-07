import type { SyntaxPackageManifest } from '../../core/packages'
import {
  computeCourseDependencyStatus,
  useRegistryStore,
  type InstalledPackageRecord,
} from '../../core/registry'
import { OFFICIAL_BY_ID } from '../../packages/catalog'
import {
  hexToCoverHue,
  resolveSharedCourseCoverStyle,
} from '../components/courseColors'
import type {
  CourseArtKind,
  CourseCoverCourse,
  CourseCoverHue,
} from '../components/CourseCover'

export interface ExtensionItemView {
  record: InstalledPackageRecord
  id: string
  name: string
  kind: 'course' | 'tool'
  kindLabel: string
  authorLabel: string
  coverCourse: CourseCoverCourse | null
  brokenReason: string | null
  missingDepIds: string[]
  disabledDepIds: string[]
}

export function cleanExtensionName(manifest: SyntaxPackageManifest): string {
  if (manifest.id === 'mpm2d-analytic-geometry' && manifest.name === 'Analytic Geometry (MPM2D)') {
    return 'Analytic Geometry'
  }
  return manifest.name.trim()
}

export function formatExtensionAuthor(manifest: SyntaxPackageManifest): string {
  if (manifest.author.official) return 'by Syntax'
  const display = manifest.author.displayName.trim()
  return display ? `by ${display}` : 'by Syntax'
}

export function formatExtensionKindLabel(kind: SyntaxPackageManifest['kind']): string {
  if (kind === 'course') return 'Course'
  if (kind === 'embedded-plugin') return 'Course tool'
  return 'Tool'
}

export function buildCoverCourseForManifest(
  manifest: SyntaxPackageManifest,
  disabled = false,
): CourseCoverCourse {
  const id = manifest.id
  const hue: CourseCoverHue =
    id === 'mpm2d-analytic-geometry'
      ? 'blue'
      : id === 'thinking-in-code'
        ? 'violet'
        : hexToCoverHue(manifest.accentColor)
  const art: CourseArtKind = resolveSharedCourseCoverStyle(
    id,
    manifest.accentColor,
    Boolean(manifest.iconSvg) || id === 'mpm2d-analytic-geometry' || id === 'thinking-in-code',
  ).art

  return {
    id,
    name: cleanExtensionName(manifest),
    completedLessons: 0,
    totalLessons: 0,
    hasOpenedLesson: false,
    hue,
    art,
    disabled,
  }
}

function joinNames(names: string[]): string {
  if (names.length === 0) return ''
  if (names.length === 1) return names[0]!
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`
}

export function buildExtensionItems(
  records: readonly InstalledPackageRecord[],
  brokenOverrides?: Record<string, string>,
): ExtensionItemView[] {
  return records.map(record => {
    const { manifest } = record
    const depStatus = computeCourseDependencyStatus([...records], manifest.id)
    const missingNames = depStatus.missing.map(d => d.name)
    const disabledNames = depStatus.disabled.map(d => cleanExtensionName(d))

    let brokenReason: string | null = brokenOverrides?.[manifest.id] ?? null
    if (!brokenReason && missingNames.length > 0) {
      brokenReason = `Needs ${joinNames(missingNames)} to open.`
    } else if (!brokenReason && disabledNames.length > 0) {
      brokenReason =
        disabledNames.length === 1
          ? `${disabledNames[0]} is turned off.`
          : `${joinNames(disabledNames)} are turned off.`
    }

    const isCourse = manifest.kind === 'course'
    return {
      record,
      id: manifest.id,
      name: cleanExtensionName(manifest),
      kind: isCourse ? 'course' : 'tool',
      kindLabel: formatExtensionKindLabel(manifest.kind),
      authorLabel: formatExtensionAuthor(manifest),
      coverCourse: isCourse ? buildCoverCourseForManifest(manifest, !record.enabled) : null,
      brokenReason,
      missingDepIds: depStatus.missing.map(d => d.id),
      disabledDepIds: depStatus.disabled.map(d => d.id),
    }
  })
}

export function repairExtensionInRegistry(
  item: ExtensionItemView,
  catalogPool: readonly SyntaxPackageManifest[] = [],
): boolean {
  const store = useRegistryStore.getState()
  let repaired = false

  for (const depId of item.disabledDepIds) {
    store.setPackageEnabled(depId, true)
    repaired = true
  }

  for (const depId of item.missingDepIds) {
    const candidate =
      OFFICIAL_BY_ID.get(depId) ?? catalogPool.find(entry => entry.id === depId)
    if (candidate) {
      const res = store.installPackage(candidate, {
        catalogPool: [...catalogPool],
        skipSignInCheck: true,
      })
      if (res.ok) repaired = true
    }
  }

  if (!item.record.enabled) {
    store.setPackageEnabled(item.id, true)
    repaired = true
  }

  const official = OFFICIAL_BY_ID.get(item.id)
  if (!repaired && official) {
    const res = store.installPackage(official, {
      catalogPool: [...catalogPool],
      skipSignInCheck: true,
    })
    if (res.ok) repaired = true
  }

  return repaired
}

export function readExtensionsPreviewMode(): 'empty' | 'broken' | null {
  if (typeof window === 'undefined') return null
  try {
    const mode = sessionStorage.getItem('syntax.settings.preview-mode')
    if (mode === 'ext-empty') return 'empty'
    if (mode === 'ext-broken') return 'broken'
  } catch {
    // ignore storage errors
  }
  return null
}
