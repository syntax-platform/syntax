// The whole site with saved work, for tests. What is saved is in savedCourses.ts.
import { useState, type ComponentProps } from 'react'
import { getSiteAccount, syncClerkUser } from '../account'
import { SITE_EXTENSIONS_STORAGE_KEY } from '../courses'
import { siteCourseToHomeItem, type HomeCourseItem } from '../home/homeData'
import { placedCourses, saveCourses, THREE_COURSES } from './savedCourses'
import { SiteApp } from './site-app-warm'

export * from './savedCourses'

/** The three courses as Home and the progress ring read them. */
export const threeItems = (): HomeCourseItem[] => placedCourses(THREE_COURSES).map(course => siteCourseToHomeItem(course, true))

export function signInTestPerson(name = 'Ada'): void {
  if (!getSiteAccount()) syncClerkUser({ uid: 'test-person', handle: 'test-person', displayName: name, firstName: name, provider: 'clerk' })
}

/** The whole site for someone signed in, with the full Library unless something is already saved. */
export function SiteWithCourses(props: ComponentProps<typeof SiteApp>) {
  useState(() => {
    signInTestPerson()
    if (localStorage.getItem(SITE_EXTENSIONS_STORAGE_KEY) === null) saveCourses()
  })
  return <SiteApp {...props} />
}
