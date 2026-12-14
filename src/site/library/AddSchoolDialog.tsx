import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { Check } from 'lucide-react'
import { Dialog } from '../ui/dialog'
import { Key } from '../ui/key'
import { logInfo } from '../core/log'
import { courseColorVars } from '../home/HomeDecor'
import { findSchoolFromCodeOrLink, schoolById, setSchoolClasses, type JoinedSchool, type School } from './schools'

/*
 * Add a Class. A person adds a school, never a lone class: they paste the link or type the code
 * their school gave them, then tick the classes they take. A school already added opens straight
 * on its classes.
 */

interface AddSchoolDialogProps {
  open: boolean
  initialSchool: School | null
  joined: JoinedSchool[]
  onClose: () => void
  onSaved: () => void
}

export function AddSchoolDialog({ open, initialSchool, joined, onClose, onSaved }: AddSchoolDialogProps) {
  const [school, setSchool] = useState<School | null>(initialSchool)
  const [code, setCode] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const [ticked, setTicked] = useState<string[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  const choose = (next: School | null) => {
    setSchool(next)
    setProblem(null)
    setTicked(next ? (joined.find(j => j.schoolId === next.id)?.classIds ?? []) : [])
  }

  useEffect(() => {
    if (!open) return
    setCode('')
    choose(initialSchool)
    // Reset only when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialSchool])

  const submitCode = (event: FormEvent) => {
    event.preventDefault()
    const found = findSchoolFromCodeOrLink(code)
    logInfo('library', 'library.school_code_tried', 'Tried a school code or link.', { found: Boolean(found) })
    if (!found) {
      setProblem(code.trim() ? 'No school has that code. Check the link or code your school gave you.' : 'Paste the link or type the code your school gave you.')
      return
    }
    choose(found)
  }

  const save = () => {
    if (!school) return
    if (!wasJoined && ticked.length === 0) return
    setSchoolClasses(school.id, ticked)
    onSaved()
  }

  const joinedSchools = joined.map(j => schoolById(j.schoolId)).filter((s): s is School => Boolean(s))
  const wasJoined = school ? joined.some(j => j.schoolId === school.id) : false
  const current = school?.classes.filter(c => !c.past) ?? []
  const past = school?.classes.filter(c => c.past) ?? []

  const tick = (id: string) => setTicked(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))

  const classButton = (c: School['classes'][number]) => {
    const on = ticked.includes(c.id)
    return (
      <li key={c.id}>
        <button
          type="button"
          role="checkbox"
          aria-checked={on}
          className={`sx-lib-tick${on ? ' is-on' : ''}`}
          style={courseColorVars(c.hue) as CSSProperties}
          onClick={() => tick(c.id)}
          data-testid="add-class-tick"
        >
          <span className="sx-lib-tick-face">
            <span className="sx-lib-tick-box" aria-hidden="true">{on && <Check size={16} strokeWidth={3} />}</span>
            <span className="sx-lib-tick-words">
              <span className="sx-lib-tick-name">{c.name}</span>
              <span className="sx-lib-tick-meta">{c.teacher}</span>
            </span>
          </span>
        </button>
      </li>
    )
  }

  return (
    <Dialog open={open} title={school ? school.name : 'Add a Class'} onClose={onClose} initialFocusRef={school ? undefined : inputRef} testId="add-class-dialog">
      {!school ? (
        <div className="sx-lib-add">
          <p className="sx-lib-add-line">Your classes come from your school. Paste the link or type the code your school gave you.</p>
          <form className="sx-lib-add-form" onSubmit={submitCode}>
            <input
              ref={inputRef}
              className="sx-lib-add-input"
              value={code}
              onChange={event => {
                setCode(event.target.value)
                setProblem(null)
              }}
              placeholder="School Link or Code"
              aria-label="School Link or Code"
              aria-invalid={problem ? true : undefined}
              aria-describedby={problem ? 'sx-lib-add-problem' : undefined}
              autoComplete="off"
              spellCheck={false}
              data-testid="add-class-code"
            />
            <Key type="submit" tone="ink" size="small" width="words" data-testid="add-class-find">
              Find School
            </Key>
          </form>
          {problem && (
            <p id="sx-lib-add-problem" className="sx-lib-add-problem" role="alert">
              {problem}
            </p>
          )}
          <p className="sx-lib-add-hint">To try it, use the code ACADEMY or TUTORING.</p>
          {joinedSchools.length > 0 && (
            <>
              <h3 className="sx-lib-add-heading">Your Schools</h3>
              <div className="sx-lib-add-schools">
                {joinedSchools.map(s => (
                  <Key key={s.id} tone="quiet" size="small" width="words" onClick={() => choose(s)}>
                    {s.name}
                  </Key>
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="sx-lib-add">
          <p className="sx-lib-add-line">Tick the classes you take.</p>
          <ul className="sx-lib-tick-list" role="list">{current.map(classButton)}</ul>
          {past.length > 0 && (
            <>
              <h3 className="sx-lib-add-heading">Past Classes</h3>
              <ul className="sx-lib-tick-list" role="list">{past.map(classButton)}</ul>
            </>
          )}
          <div className="sx-lib-add-actions">
            <Key tone="quiet" size="small" width="words" onClick={() => choose(null)}>
              Other School
            </Key>
            <Key tone="ink" size="small" width="words" onClick={save} waiting={!wasJoined && ticked.length === 0} data-testid="add-class-save">
              {wasJoined && ticked.length === 0 ? 'Leave School' : wasJoined ? 'Save Classes' : 'Add Classes'}
            </Key>
          </div>
        </div>
      )}
    </Dialog>
  )
}
