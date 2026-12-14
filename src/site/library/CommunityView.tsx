import { useMemo, useState, type CSSProperties } from 'react'
import { ArrowUpRight, Check, Globe2, Layers, Plus, Upload } from 'lucide-react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import type { SiteCourse } from '../courses'
import { useColorMode } from '../core/theme/colorMode'
import { logInfo } from '../core/log'
import { Key } from '../ui/key'
import { DEMO_BUNDLES, getDemoTeacher } from '../v3/demoData'
import { installOfficialCourseById } from '../v3/installCourse'
import { PixelSceneCanvas } from '../v3/pixelCards/PixelSceneCanvas'
import { sceneIdForCourse } from '../v3/pixelCards/courseSceneMap'
import type { SyntaxHue } from '../v3/pixelCards/palette'
import { TeacherAvatar } from '../v3/TeacherAvatar'

/** Where the community site will open (EXPERIENCE.md section 10). Empty until the site has its address. */
export const COMMUNITY_SITE_URL = ''

const SUBJECT_ORDER = ['Math', 'Science', 'Computing', 'Data']

export interface CommunityViewProps {
  allKnown: readonly SiteCourse[]
  installedIds: ReadonlySet<string>
  onOpenLesson: (courseId: string) => void
  onAddFromFile: () => void
  onNotice?: (message: string) => void
}

/**
 * Calm Community Page ("All Lessons"):
 * Same Syntax visual language and 3D keys, offering a clear way out to the
 * community site, featured teacher/student Study Kits, and one-press installs
 * for Syntax's official interactive lessons.
 */
export function CommunityView({
  allKnown,
  installedIds,
  onOpenLesson,
  onAddFromFile,
  onNotice,
}: CommunityViewProps) {
  const { resolved } = useColorMode()
  const dark = resolved === 'dark'
  const [subjectFilter, setSubjectFilter] = useState<string>('all')

  const subjects = useMemo(() => {
    const found = new Set<string>()
    for (const c of allKnown) {
      if (c.subject?.trim()) found.add(c.subject.trim())
    }
    return [...found].sort((a, b) => {
      const ia = SUBJECT_ORDER.indexOf(a)
      const ib = SUBJECT_ORDER.indexOf(b)
      return (ia >= 0 ? ia : 99) - (ib >= 0 ? ib : 99) || a.localeCompare(b)
    })
  }, [allKnown])

  const filteredLessons = useMemo(() => {
    if (subjectFilter === 'all') return allKnown
    return allKnown.filter(c => c.subject?.trim() === subjectFilter)
  }, [allKnown, subjectFilter])

  const handleInstallLesson = (course: SiteCourse) => {
    if (installedIds.has(course.id)) {
      onOpenLesson(course.id)
      return
    }
    if (installOfficialCourseById(course.id)) {
      logInfo('library', 'library.community_lesson_added', `Added "${course.name}" to Installed.`, {
        courseId: course.id,
      })
      onNotice?.(`Added ${course.name} to Installed`)
    } else {
      onOpenLesson(course.id)
    }
  }

  const handleInstallBundle = (bundle: (typeof DEMO_BUNDLES)[number]) => {
    let added = 0
    for (const id of bundle.courseIds) {
      if (!installedIds.has(id) && installOfficialCourseById(id)) {
        added += 1
      }
    }
    if (added > 0) {
      onNotice?.(`Added ${added} ${added === 1 ? 'lesson' : 'lessons'} from ${bundle.name}`)
    } else {
      onNotice?.(`Every lesson in ${bundle.name} is already installed`)
    }
  }

  return (
    <div className="sx-comm-page" data-testid="library-community">
      {/* Calm editorial banner */}
      <section className="sx-comm-hero">
        <div className="sx-comm-hero-copy">
          <span className="sx-comm-kicker">
            <Globe2 size={15} strokeWidth={2.2} aria-hidden="true" />
            Community
          </span>
          <h2 className="sx-comm-hero-title">Lessons Made to Do, Not Read</h2>
          <p className="sx-comm-hero-sub">
            Explore interactive lessons and study kits shared by teachers, students, and Syntax. Anything you add appears right in Installed.
          </p>
        </div>
        <div className="sx-comm-hero-actions">
          <Key
            size="small"
            width="words"
            data-testid="library-open-community"
            onClick={() => {
              if (COMMUNITY_SITE_URL) {
                window.open(COMMUNITY_SITE_URL, '_blank', 'noopener')
                return
              }
              logInfo('library', 'library.community_not_ready', 'The community site has no address yet.')
              onNotice?.("The community site opens soon. Add any lesson below for now.")
            }}
          >
            <Globe2 size={16} strokeWidth={2.2} aria-hidden="true" />
            Open the Community Site
          </Key>
          <Key size="small" width="words" tone="quiet" data-testid="library-add-course" onClick={onAddFromFile}>
            <Upload size={16} strokeWidth={2.2} aria-hidden="true" />
            Add a Lesson
          </Key>
        </div>
      </section>

      {/* Featured Study Kits / Bundles */}
      <section className="sx-comm-section" aria-label="Featured Bundles">
        <div className="sx-comm-section-head">
          <h3 className="sx-comm-section-title">Featured Bundles</h3>
          <p className="sx-comm-section-sub">Curated sets of lessons you can add in one press.</p>
        </div>

        <div className="sx-comm-bundle-grid">
          {DEMO_BUNDLES.map(bundle => {
            const maker = getDemoTeacher(bundle.makerId)
            const pair = COURSE_HUE_LINE_COLORS[bundle.colour]
            const allIn = bundle.courseIds.every(id => installedIds.has(id))
            return (
              <div
                key={bundle.id}
                className="sx-comm-bundle-card"
                data-testid={`community-bundle-${bundle.id}`}
                style={{ '--bnd-l': pair.light, '--bnd-d': pair.dark } as CSSProperties}
              >
                <div className="sx-comm-bundle-accent" aria-hidden="true" />
                <div className="sx-comm-bundle-body">
                  <div className="sx-comm-bundle-top">
                    <span className="sx-comm-bundle-tag">
                      <Layers size={13} strokeWidth={2.3} aria-hidden="true" />
                      {bundle.courseIds.length} Lessons
                    </span>
                    <span className="sx-comm-bundle-maker">
                      <TeacherAvatar avatar={maker.avatar} name={maker.name} size={20} />
                      {maker.name}
                    </span>
                  </div>
                  <h4 className="sx-comm-bundle-name">{bundle.name}</h4>
                  <p className="sx-comm-bundle-desc">{bundle.description}</p>
                  <div className="sx-comm-bundle-foot">
                    <Key
                      size="small"
                      width="words"
                      tone={allIn ? 'quiet' : 'ink'}
                      onClick={() => handleInstallBundle(bundle)}
                    >
                      {allIn ? (
                        <>
                          <Check size={15} strokeWidth={2.5} aria-hidden="true" />
                          Installed
                        </>
                      ) : (
                        <>
                          <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
                          Add Bundle
                        </>
                      )}
                    </Key>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Browse Lessons by Subject */}
      <section className="sx-comm-section" aria-label="All Lessons">
        <div className="sx-comm-section-head sx-comm-browse-head">
          <div>
            <h3 className="sx-comm-section-title">Official Lessons</h3>
            <p className="sx-comm-section-sub">Ready-made interactive lessons from Syntax.</p>
          </div>
          {subjects.length > 1 && (
            <div className="sx-comm-subject-bar" role="group" aria-label="Filter Community Lessons by Subject">
              <button
                type="button"
                className="sx-key-choice"
                data-size="compact"
                aria-pressed={subjectFilter === 'all'}
                onClick={() => setSubjectFilter('all')}
              >
                All
              </button>
              {subjects.map(subj => (
                <button
                  key={subj}
                  type="button"
                  className="sx-key-choice"
                  data-size="compact"
                  aria-pressed={subjectFilter === subj}
                  onClick={() => setSubjectFilter(subj)}
                >
                  {subj}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="sx-comm-lesson-grid">
          {filteredLessons.map(course => {
            const isAdded = installedIds.has(course.id)
            return (
              <article key={course.id} className="sx-comm-lesson-card" data-testid={`community-lesson-${course.id}`}>
                <div className="sx-comm-lesson-art" aria-hidden="true">
                  <PixelSceneCanvas
                    scene={sceneIdForCourse(course.id)}
                    hue={course.cover.hue as SyntaxHue}
                    dark={dark}
                    staticOnly={true}
                    className="sx-course-tile-canvas"
                  />
                </div>
                <div className="sx-comm-lesson-copy">
                  <span className="sx-comm-lesson-subject">
                    {course.subject ?? 'General'} · By {course.author || 'Syntax'}
                  </span>
                  <h4 className="sx-comm-lesson-name">{course.name}</h4>
                  <span className="sx-comm-lesson-steps">{course.lessons.length} Interactive Steps</span>
                </div>
                <div className="sx-comm-lesson-actions">
                  <Key
                    size="small"
                    width="words"
                    tone={isAdded ? 'quiet' : 'ink'}
                    onClick={() => handleInstallLesson(course)}
                  >
                    {isAdded ? (
                      <>
                        Open
                        <ArrowUpRight size={15} strokeWidth={2.3} aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        <Plus size={15} strokeWidth={2.4} aria-hidden="true" />
                        Add
                      </>
                    )}
                  </Key>
                </div>
              </article>
            )
          })}
        </div>
      </section>
    </div>
  )
}
