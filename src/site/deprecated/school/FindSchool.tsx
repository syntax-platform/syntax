import { useMemo, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { TextInput } from '../../ui/action'
import { Row, RowList } from '../../ui/page'
import { DEMO_SCHOOLS, findDemoClassByCode, type DemoSchool } from '../../student/demoData'
import { SchoolCrest } from '../../student/SchoolCrest'
import { gradesWords } from './classFacts'

/** Finds a school by its name, or by a class code from one of its teachers. */
export function FindSchool({ onPick }: { onPick: (school: DemoSchool, code: string) => void }) {
  const [query, setQuery] = useState('')
  const words = query.trim().toLowerCase()
  const byCode = useMemo(() => findDemoClassByCode(query), [query])
  const schools = DEMO_SCHOOLS.filter(school => school.name.toLowerCase().includes(words) || school.id === byCode?.schoolId)

  return (
    <>
      <TextInput
        type="search"
        placeholder="School Name or Class Code"
        aria-label="School Name or Class Code"
        data-testid="add-class-school-search"
        value={query}
        onChange={event => setQuery(event.target.value)}
      />
      {schools.length > 0 ? (
        <RowList>
          {schools.map(school => (
            <Row
              key={school.id}
              icon={<SchoolCrest school={school} size={40} />}
              title={school.name}
              meta={gradesWords(school.grades)}
              onPress={() => onPick(school, school.id === byCode?.schoolId ? query : '')}
              end={<ChevronRight size={18} strokeWidth={2} aria-hidden="true" />}
              testId={`add-class-school-${school.id}`}
            />
          ))}
        </RowList>
      ) : (
        <p className="sx-class-help" role="status">
          No school or class matches "{query.trim()}". Check the spelling, or ask your teacher for a class code.
        </p>
      )}
    </>
  )
}
