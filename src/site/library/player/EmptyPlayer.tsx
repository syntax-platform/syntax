import { Compass, PenLine, RotateCcw } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { CommunityCourse } from '../../community/community'
import { useShownTheme } from '../../core/theme/colorMode'
import { Key } from '../../ui/key'
import { courseColorVars } from '../../home/HomeDecor'
import { LessonObject } from '../../pixelCards/LessonTile'
import { layOutStage } from './stageLayout'
import { ART_PX, groundWidth, paintGround, paintSky } from './worldArt'
import './worlds.css'

/** A world with no course on it yet: the Library's own sky, bare ground and card. */
function BareWorld({ children, words, testId, label }: { children?: ReactNode; words: ReactNode; testId: string; label?: string }) {
  const dark = useShownTheme() === 'dark'
  const [size, setSize] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }))
  useEffect(() => {
    const onResize = () => setSize({ width: window.innerWidth, height: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  const at = layOutStage(size.width, size.height)
  const sky = useRef<HTMLCanvasElement>(null)
  const ground = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const at = layOutStage(size.width, size.height)
    if (sky.current) paintSky(sky.current, at, 'blue', dark, 7)
    if (ground.current) paintGround(ground.current, at, 'blue', dark, 0)
  }, [size, dark])
  const land = groundWidth(at)
  return (
    <div className="sx-library-stage" data-testid="page-library">
      <h1 className="sx-sr-only">Library</h1>
      <div className="sx-player sx-worlds" role="status" aria-label={label} data-short={at.short || undefined} data-testid={testId}>
        <div className="sx-world" style={{ '--rim': `${at.rim}px` } as CSSProperties} aria-hidden="true">
          <canvas ref={sky} className="sx-world-sky sx-pixels" style={{ width: Math.ceil(at.width / ART_PX) * ART_PX, height: Math.ceil(at.height / ART_PX) * ART_PX }} />
          <div className="sx-world-body">
            <div className="sx-world-ground">
              <canvas ref={ground} className="sx-world-land sx-pixels" style={{ width: land, marginLeft: -land / 2 }} />
            </div>
          </div>
        </div>
        <div className="sx-player-fan" style={{ top: at.rim + 14, '--tile': `${Math.round(at.object.width * 0.34)}px` } as CSSProperties} aria-hidden="true">
          {children}
        </div>
        <div className="sx-worlds-panel" style={courseColorVars('blue')}>{words}</div>
      </div>
    </div>
  )
}

/** Three real courses stand where yours will, so the first thing a new Library shows is what goes in it. */
export function EmptyPlayer({ covers, onBrowse, onMake }: { covers: readonly CommunityCourse['course'][]; onBrowse: () => void; onMake: () => void }) {
  return (
    <BareWorld
      testId="library-empty"
      words={
        <Words title="No Courses Yet" line="Every course you add becomes a world here.">
          <Key width="full" onClick={onBrowse} data-testid="library-browse-community">
            <Compass strokeWidth={2.2} aria-hidden="true" />
            Find a Course
          </Key>
          <Key tone="quiet" width="words" onClick={onMake} aria-label="Make a Course" data-testid="library-make-course">
            <PenLine strokeWidth={2.2} aria-hidden="true" />
          </Key>
        </Words>
      }
    >
      {covers.slice(0, 3).map((course, index, shown) => (
        <span key={course.id} className="sx-course-tile" style={{ ...courseColorVars(course.hue), '--at': index - (shown.length - 1) / 2 } as CSSProperties}>
          <LessonObject lesson={course} />
        </span>
      ))}
    </BareWorld>
  )
}

export function UnreadablePlayer({ onTryAgain }: { onTryAgain: () => void }) {
  return (
    <BareWorld
      testId="library-failed"
      words={
        <Words title="Your Courses Could Not Be Read" line="They are still saved. Check that this browser allows saved data for this website.">
          <Key width="full" onClick={onTryAgain}>
            <RotateCcw strokeWidth={2.2} aria-hidden="true" />
            Try Again
          </Key>
        </Words>
      }
    />
  )
}

export function LoadingPlayer() {
  return (
    <BareWorld
      testId="page-loading"
      label="Loading your Library"
      words={
        <div className="sx-worlds-ghost" aria-hidden="true">
          <i /><i />
        </div>
      }
    />
  )
}

function Words({ title, line, children }: { title: string; line: string; children: ReactNode }) {
  return (
    <>
      <div className="sx-worlds-words">
        <h2>{title}</h2>
        <p className="sx-worlds-line">{line}</p>
      </div>
      <div className="sx-worlds-actions">{children}</div>
    </>
  )
}
