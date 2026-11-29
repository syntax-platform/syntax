import { useEffect, useState } from 'react'
import type { CourseProgress } from '@syntax/sdk'
import { modScreenPath, type ActiveMod } from '../extensions/mods/activation'
import './ModsPanel.css'
import { useMods } from '../extensions/mods/host'

export function ModLibrary({ onNavigate }: { onNavigate: (path: string) => void }) {
  const mods = useMods(state => state.active)
  const screens = [...mods.values()].flatMap(mod => [...mod.screens.values()].map(screen => ({ mod, screen })))
  if (!screens.length) return null
  return (
    <section className="sx-plugins-section" aria-label="Installed mods and courses">
      <div className="sx-plugins-section-title"><h2>Installed mods and courses</h2><span>{screens.length}</span></div>
      <div className="sx-mod-cards">
        {screens.map(({ mod, screen }) => (
          <button key={mod.manifest.id + ':' + screen.id} className="sx-mod-card sx-mod-library-card"
            type="button" onClick={() => onNavigate(modScreenPath(mod.manifest.id, screen.id))}>
            {mod.manifest.icon && <img src={mod.context.assetUrl(mod.manifest.icon)} width="32" height="32" alt="" />}
            <strong>{screen.title}</strong>
            {screen.summary && <span>{screen.summary}</span>}
            {(screen.kind ?? mod.manifest.kind) === 'course' && <CourseProgressView mod={mod} />}
          </button>
        ))}
      </div>
    </section>
  )
}

function CourseProgressView({ mod }: { mod: ActiveMod }) {
  const change = useMods(state => state.active)
  const [progress, setProgress] = useState<CourseProgress>()
  useEffect(() => {
    let mounted = true
    void mod.context.progress.get().then(value => { if (mounted) setProgress(value) }, () => undefined)
    return () => { mounted = false }
  }, [mod, change])
  return progress && progress.total > 0 ? (
    <span className="sx-mod-course-progress">
      <progress aria-label="Course progress" value={progress.completed} max={progress.total} />
      <small>{progress.label ?? `${progress.completed} of ${progress.total} complete`}</small>
    </span>
  ) : null
}
