// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE):
//   vendor/osu/osu/osu.Game/Screens/Select/BeatmapMetadataWedge.cs
//   vendor/osu/osu/osu.Game/Screens/Select/BeatmapMetadataWedge.MetadataDisplay.cs
// Mirrored onto the right of the screen. Keeps osu!'s two slanted wedges with zero duplication of the left
// carousel: the top box shows About + What You'll Learn (SCENE_SKILLS), and the bottom box shows the Course Card
// & Mastery preview (progress toward earning the collectible card, or a one-click Inspect Card button when earned).

import { Award } from 'lucide-react'
import type { CSSProperties } from 'react'
import { useShownTheme } from '../../core/theme/colorMode'
import { courseColorVars } from '../../home/HomeDecor'
import { PixelSceneCanvas } from '../../pixelCards/PixelSceneCanvas'
import { hasOwnScene, sceneForLesson } from '../../pixelCards/courseSceneMap'
import { SCENE_SKILLS } from '../../pixelCards/scenes'
import { getCourseState } from '../libraryModel'
import type { YourLesson } from '../yours'
import { WedgeBackground } from './WedgeBackground'

export function BeatmapMetadataWedge({
  lesson,
  onSeeCard,
}: {
  lesson: YourLesson
  onSeeCard?: () => void
}) {
  const dark = useShownTheme() === 'dark'
  const { course, site } = lesson
  const scene = sceneForLesson(course.id, course.art)
  // Only show SCENE_SKILLS when this course owns that scene; never show unrelated fallback skills on AI/custom courses.
  const ownSkills = hasOwnScene(course.id) ? SCENE_SKILLS[scene] : undefined
  const skills = (
    ownSkills ?? (site.doc.facts ?? []).slice(0, 2).map(fact => ({ name: fact, detail: '' }))
  ).slice(0, 2)

  const total = Math.max(1, course.totalLessons)
  const done = Math.min(total, course.completedLessons)
  const remaining = Math.max(0, total - done)
  const finished = getCourseState(course) === 'finished'
  const pct = Math.round((done / total) * 100)

  return (
    <div className="osu-metadata-wedge">
      <div className="osu-metadata-wedge-box">
        <WedgeBackground />
        <div className="osu-metadata-wedge-content osu-unshear">
          {site.quietLine && (
            <div className="osu-metadata-display" data-wrap>
              <span className="osu-metadata-label">About</span>
              <span className="osu-metadata-value">{site.quietLine}</span>
            </div>
          )}
          {skills.length > 0 && (
            <div className="osu-skills-block">
              <span className="osu-metadata-label">What You&apos;ll Learn</span>
              <ul className="osu-skills-list">
                {skills.map(skill => (
                  <li key={skill.name} className="osu-skill-item">
                    <span className="osu-skill-bar" aria-hidden="true" />
                    <div className="osu-skill-copy">
                      <span className="osu-skill-name">{skill.name}</span>
                      {skill.detail && <span className="osu-skill-detail">{skill.detail}</span>}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="osu-metadata-wedge-box" data-second>
        <WedgeBackground />
        <div className="osu-metadata-wedge-content osu-unshear osu-mastery-box" data-testid="carousel-mastery-card">
          <div
            className="osu-mastery-tile"
            data-unlocked={finished || undefined}
            style={courseColorVars(course.hue)}
            aria-hidden="true"
          >
            <PixelSceneCanvas scene={scene} hue={course.hue} dark={dark} still />
          </div>
          <div className="osu-mastery-copy">
            <span className="osu-mastery-kicker">{finished ? 'Earned Card' : 'Collectible Card'}</span>
            <p className="osu-mastery-title">
              {finished
                ? 'Course Complete'
                : `${remaining} more ${remaining === 1 ? 'lesson' : 'lessons'} to earn this card`}
            </p>
            <div className="osu-mastery-progress">
              <span className="osu-mastery-bar" aria-hidden="true">
                <span className="osu-mastery-bar-fill" style={{ '--fill': done / total } as CSSProperties} />
              </span>
              <span className="osu-mastery-pct">{pct}%</span>
            </div>
            {finished && onSeeCard && (
              <button
                type="button"
                className="osu-mastery-btn"
                onClick={onSeeCard}
                data-testid="carousel-inspect-card"
              >
                <Award aria-hidden="true" />
                Inspect Card
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
