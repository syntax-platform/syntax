// What is changing soon, on Home for everyone: one card for every entry between its announcement and its cut-off
// (packages/course/src/retiring.ts). Closing it is remembered for that set of entries, so a new one shows again.
import { changingSoon, cutOffDay } from '@syntax-platform/course/retiring'
import { useState } from 'react'
import { logInfo } from '../core/log'
import { Announcement } from '../ui/announcement'

const CLOSED_KEY = 'syntax.home.announcement-closed.v1'

function readClosed(): string | null {
  try {
    return localStorage.getItem(CLOSED_KEY)
  } catch {
    return null
  }
}

/** The card to show, or null. The ids of what it names are what closing it remembers. */
export function useHomeAnnouncement() {
  const [closed, setClosed] = useState(readClosed)
  const soon = changingSoon()
  const names = soon.map(entry => entry.id).join(' ')
  if (soon.length === 0 || closed === names) return null
  const close = () => {
    try {
      localStorage.setItem(CLOSED_KEY, names)
    } catch {
      // Site data is blocked: it stays closed until the page loads again.
    }
    logInfo('home', 'home.announcement_closed', 'Closed the Changing Soon card on Home.', { names })
    setClosed(names)
  }
  return { soon, close }
}

export function HomeAnnouncement({ announcement }: { announcement: NonNullable<ReturnType<typeof useHomeAnnouncement>> }) {
  const { soon, close } = announcement
  const only = soon.length === 1 ? soon[0]!.item : null
  return (
    <Announcement title={only ? `Changing on ${cutOffDay(only)}` : 'Changing Soon'} onClose={close} testId="home-announcement">
      {only ? (
        <p>
          <strong>{only.title}.</strong> {only.change} {only.step}
        </p>
      ) : (
        <ul>
          {soon.map(({ id, item }) => (
            <li key={id}>
              <strong>
                {cutOffDay(item)}, {item.title}.
              </strong>{' '}
              {item.change} {item.step}
            </li>
          ))}
        </ul>
      )}
    </Announcement>
  )
}
