import '../components/courseCover.css'
import { CourseObject, hasCourseObject } from '../course/pictures'
import { ClassBannerPattern } from '../student/Glyphs'
import type { DemoClass } from '../student/demoData'

/**
 * A class's picture: the object of the first lesson it set. It stays the same all year, so it is how you
 * find the class at a glance. A class with no pictured lesson gets a drawn pattern in its colour.
 */
export function ClassArt({ cls, className }: { cls: DemoClass; className?: string }) {
  const courseId = cls.topics.flatMap(topic => topic.courseIds).find(hasCourseObject)
  return (
    <span className={className ? `sx-class-art ${className}` : 'sx-class-art'} aria-hidden="true">
      {courseId ? <CourseObject courseId={courseId} /> : <ClassBannerPattern colour={cls.colour} />}
    </span>
  )
}
