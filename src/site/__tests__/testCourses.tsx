// The whole site with saved work, for tests. What is saved is in savedCourses.ts.
import { useState, type ComponentProps } from 'react'
import { SITE_EXTENSIONS_STORAGE_KEY } from '../courses'
import { saveCourses, signInTestPerson } from './savedCourses'
import { SiteApp } from './site-app-warm'

export * from './savedCourses'

/** The whole site for someone signed in, with the full Library unless something is already saved. */
export function SiteWithCourses(props: ComponentProps<typeof SiteApp>) {
  useState(() => {
    signInTestPerson()
    if (localStorage.getItem(SITE_EXTENSIONS_STORAGE_KEY) === null) saveCourses()
  })
  return <SiteApp {...props} />
}
