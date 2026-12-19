import { useState } from 'react'
import { Check, LayoutGrid, Plus } from 'lucide-react'
import { Sheet } from '../../ui/sheet'
import { pastClassesForSchool, type DemoClass, type DemoSchool } from '../../student/demoData'
import { getOrderedSchoolClasses, useStudentState } from '../../student/studentStore'
import { ClassArt } from './ClassArt'
import { classPath } from './classFacts'

/**
 * Every class of the school, from a clear button at the top right of the class you are in. It opens a large
 * panel of class cards: yours, the ones students run, last year's, and Add a Class. Choosing one goes into it.
 */
export function ClassSwitcher({ cls, school, onNavigate, onAddClass }: {
  cls: DemoClass
  school: DemoSchool
  onNavigate: (path: string) => void
  onAddClass: () => void
}) {
  const [open, setOpen] = useState(false)
  const classes = getOrderedSchoolClasses(useStudentState(), school.id)
  const groups: Array<[string, DemoClass[]]> = [
    ['Your Classes', classes.filter(item => item.standing === 'official')],
    ['Community Classes', classes.filter(item => item.standing !== 'official')],
    ['Past Classes', pastClassesForSchool(school.id)],
  ]

  return (
    <>
      <button
        type="button"
        className="sx-switcher-anchor"
        aria-haspopup="dialog"
        aria-expanded={open}
        data-testid="class-switcher"
        onClick={() => setOpen(true)}
      >
        <LayoutGrid size={18} strokeWidth={2.25} aria-hidden="true" />
        Your Classes
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={school.name} width="wide" testId="class-switcher-menu">
        {groups.filter(([, list]) => list.length > 0).map(([label, list]) => (
          <section key={label} className="sx-switcher-group" aria-label={label}>
            <h3 className="sx-switcher-label">{label}</h3>
            <div className="sx-switcher-grid">
              {list.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className="sx-switcher-card"
                  aria-current={item.id === cls.id ? 'page' : undefined}
                  data-testid={`switch-to-${item.id}`}
                  onClick={() => {
                    setOpen(false)
                    onNavigate(classPath(item))
                  }}
                >
                  <ClassArt cls={item} className={`sx-switcher-art sx-lib-hue-${item.colour}`} />
                  <span className="sx-switcher-name">{item.name}</span>
                  {item.id === cls.id && <Check className="sx-switcher-here" size={20} strokeWidth={2.5} aria-label="Open Now" />}
                </button>
              ))}
              {label === 'Your Classes' && (
                <button
                  type="button"
                  className="sx-switcher-card sx-switcher-add"
                  data-testid="switch-add-class"
                  onClick={() => {
                    setOpen(false)
                    onAddClass()
                  }}
                >
                  <span className="sx-switcher-art"><Plus size={28} strokeWidth={2.25} aria-hidden="true" /></span>
                  <span className="sx-switcher-name">Add a Class</span>
                </button>
              )}
            </div>
          </section>
        ))}
      </Sheet>
    </>
  )
}
