import '../../components/courseCover.css'
import { hasOwnScene } from '../../pixelCards/courseSceneMap'
import { LessonObject } from '../../pixelCards/LessonTile'
import { ClassBannerPattern } from '../../student/Glyphs'
import type { DemoClass } from '../../student/demoData'

/**
 * A class's picture: the pixel object of the first lesson it set that has one drawn, in the class's colour. It stays
 * the same all year, so it is how you find the class at a glance. A class with none gets a drawn pattern in its colour.
 */
export function ClassArt({ cls, className }: { cls: DemoClass; className?: string }) {
  const courseId = cls.topics.flatMap(topic => topic.courseIds).find(hasOwnScene)
  return (
    <span className={className ? `sx-class-art ${className}` : 'sx-class-art'} aria-hidden="true">
      {courseId ? <LessonObject lesson={{ id: courseId, hue: cls.colour, art: 'letter' }} /> : <ClassBannerPattern colour={cls.colour} />}
    </span>
  )
}
