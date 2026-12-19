import { useState } from 'react'
import { TextInput } from '../../ui/action'
import { Key } from '../../ui/key'
import { RowList, Section } from '../../ui/page'
import { classesForSchoolAndGrade, findDemoClassByCode, type DemoClass, type DemoSchool } from '../../student/demoData'
import { SchoolCrest } from '../../student/SchoolCrest'
import { useStudentState } from '../../student/studentStore'
import { ClassArt } from './ClassArt'
import { classMaker } from './classFacts'
import { PickRow } from './PickRow'

/** A code this short is still being typed. */
const SHORTEST_CODE = 4

/** Ticks classes from the school's list, or takes the one a teacher's code names. */
export function PickClasses({ school, grade, initialCode, onAnotherSchool, onAdd }: {
  school: DemoSchool
  grade: string
  initialCode: string
  onAnotherSchool: () => void
  onAdd: (classes: DemoClass[]) => void
}) {
  const joined = useStudentState().joinedClassIds
  const [code, setCode] = useState(initialCode)
  const [checkCode, setCheckCode] = useState(false)
  const [picked, setPicked] = useState<string[]>([])

  const typed = code.replace(/[^a-z0-9]/gi, '').length
  const byCode = findDemoClassByCode(code)
  const offered = classesForSchoolAndGrade(school.id, grade)
  const chosen = offered.filter(cls => picked.includes(cls.id))
  const alreadyIn = byCode !== null && joined.includes(byCode.id)

  const pickRow = (cls: DemoClass) => {
    const isIn = joined.includes(cls.id)
    return (
      <PickRow
        key={cls.id}
        kind="checkbox"
        icon={<ClassArt cls={cls} className={`sx-class-thumb sx-lib-hue-${cls.colour}`} />}
        title={cls.name}
        meta={isIn ? 'Already in Your Classes' : classMaker(cls)}
        checked={isIn || picked.includes(cls.id)}
        disabled={isIn}
        testId={`add-class-pick-${cls.id}`}
        onPick={() => setPicked(now => (now.includes(cls.id) ? now.filter(id => id !== cls.id) : [...now, cls.id]))}
      />
    )
  }

  return (
    <form
      className="sx-class-form"
      onSubmit={event => {
        event.preventDefault()
        if (byCode && !alreadyIn) onAdd([byCode])
        else if (typed > 0) setCheckCode(true)
      }}
    >
      <div className="sx-class-field">
        <label className="sx-class-label" htmlFor="add-class-code">Class Code</label>
        <TextInput
          id="add-class-code"
          className="sx-class-code"
          placeholder="From Your Teacher"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-describedby="add-class-code-help"
          aria-invalid={(checkCode && !byCode && typed > 0) || undefined}
          data-testid="add-class-code-input"
          value={code}
          onChange={event => {
            setCode(event.target.value)
            setCheckCode(false)
          }}
          onBlur={() => setCheckCode(typed >= SHORTEST_CODE)}
        />
        <p id="add-class-code-help" className="sx-class-help" role="status">
          {checkCode && !byCode && typed > 0 && (
            <span data-testid="add-class-code-not-found">No class has that code. Check each letter, or ask your teacher for it again.</span>
          )}
        </p>
      </div>

      {byCode ? (
        <>
          <div data-testid="add-class-code-preview">
            <RowList>
              <PickRow
                kind="checkbox"
                icon={<ClassArt cls={byCode} className={`sx-class-thumb sx-lib-hue-${byCode.colour}`} />}
                title={byCode.name}
                meta={alreadyIn ? 'Already in Your Classes' : classMaker(byCode)}
                checked
                disabled
                onPick={() => undefined}
              />
            </RowList>
          </div>
          <Key type="submit" width="full" waiting={alreadyIn} data-testid="add-class-code-join">
            {alreadyIn ? 'Already Added' : `Add ${byCode.name}`}
          </Key>
        </>
      ) : (
        <>
          <Section
            size="small"
            title="Or Pick From the List"
            control={<button type="button" className="sx-class-link" data-testid="add-class-another-school" onClick={onAnotherSchool}>Another School</button>}
          >
            <p className="sx-class-from"><SchoolCrest school={school} size={20} />{school.name}, {grade}</p>
            <RowList data-testid="add-class-list">{offered.map(pickRow)}</RowList>
          </Section>
          <Key
            width="full"
            waiting={chosen.length === 0}
            data-testid="add-class-done"
            onClick={() => chosen.length > 0 && onAdd(chosen)}
          >
            {chosen.length === 0 ? 'Pick a Class' : chosen.length === 1 ? `Add ${chosen[0]!.name}` : `Add ${chosen.length} Classes`}
          </Key>
        </>
      )}
    </form>
  )
}
