import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { RETIRING, changingSoon, cutOffTime, type RetiringId } from '@syntax-platform/course/retiring'
import { OLDER_CHANNEL_KEY_CUT_OFF } from '../channelSky/channelSky'
import { HomeAnnouncement, useHomeAnnouncement } from '../home/HomeAnnouncement'
import { SAVED } from '../core/storage/saved'

const entries = Object.entries(RETIRING) as [RetiringId, (typeof RETIRING)[RetiringId]][]
const MONTH = 31 * 86_400_000

describe('retiring old things', () => {
  it('fails once a cut-off has passed: delete the code that reads it and its entry', () => {
    // The date already switched it off. Now remove what is left (skill retire-old-format).
    const overdue = entries.filter(([, item]) => Date.now() >= cutOffTime(item)).map(([id, item]) => `${id} (cut off ${item.cutOff})`)
    expect(overdue, 'Past their cut-off and still in packages/course/src/retiring.ts').toEqual([])
  })

  it('announces each one first and cuts it off within six months', () => {
    for (const [id, item] of entries) {
      const announced = Date.parse(`${item.announced}T00:00:00Z`)
      expect(cutOffTime(item), id).toBeGreaterThan(announced)
      expect(cutOffTime(item) - announced, id).toBeLessThanOrEqual(6 * MONTH)
    }
  })

  it('never retires a learning key, and names only real entries', () => {
    for (const item of SAVED) {
      if (!('retiring' in item) || !item.retiring) continue
      expect(item.group).not.toBe('learning')
      expect(RETIRING[item.retiring], item.key).toBeDefined()
    }
  })

  it('cuts off the Beta key in the first script on the same day as the list', () => {
    expect(OLDER_CHANNEL_KEY_CUT_OFF).toBe(cutOffTime(RETIRING['older-channel-key']))
  })

  it('lists only what is announced and not yet cut off', () => {
    const item = RETIRING['older-channel-key']
    expect(changingSoon(Date.parse('2026-12-20T12:00:00Z'))).toEqual([])
    expect(changingSoon(cutOffTime(item) - 1).map(entry => entry.id)).toContain('older-channel-key')
    expect(changingSoon(cutOffTime(item))).toEqual([])
  })
})

function Card() {
  const announcement = useHomeAnnouncement()
  return announcement ? <HomeAnnouncement announcement={announcement} /> : <p>No card</p>
}

describe('the card on Home', () => {
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    localStorage.clear()
  })

  it('says what changes and when, and stays closed for the same set once closed', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.parse('2026-12-22T09:00:00Z'))
    const { unmount } = render(<Card />)
    expect(screen.getByTestId('home-announcement').textContent).toContain('Changing on 21 January 2027')
    act(() => screen.getByRole('button', { name: /Dismiss/ }).click())
    expect(screen.getByText('No card')).toBeTruthy()
    unmount()
    render(<Card />)
    expect(screen.getByText('No card')).toBeTruthy()
  })
})
