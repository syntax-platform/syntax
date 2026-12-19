import { useState } from 'react'
import { RowList } from '../../ui/page'
import { StateBlock } from '../../ui/state'
import { getDemoTeacher, type ClassStreamItem, type DemoClass } from '../../student/demoData'
import { TeacherAvatar } from '../../student/TeacherAvatar'
import { workState, type CoursesById } from './classWork'
import { LessonRow } from './LessonRow'

/** Longer than this and a post shows its first lines, so one long message never hides the rest. */
const LONG_POST = 220

const attachmentsOf = (post: ClassStreamItem) =>
  post.attachments?.length ? post.attachments : [{ courseId: post.courseId, lessonId: post.lessonId, label: undefined }]

export interface StreamProps {
  cls: DemoClass
  coursesById: CoursesById
  /** The newest post glows once, after a teacher's link brought you here. */
  highlightLatest: boolean
  onNavigate: (path: string) => void
  onOpenClasswork: () => void
}

export function Stream({ cls, coursesById, highlightLatest, onNavigate, onOpenClasswork }: StreamProps) {
  if (cls.stream.length === 0) {
    return (
      <div data-testid="class-stream">
        <StateBlock
          compact
          title="No Posts Yet"
          description="What your teacher writes shows up here."
          primaryAction={{ label: 'Open Classwork', variant: 'outline', onClick: onOpenClasswork }}
          testId="class-stream-empty"
        />
      </div>
    )
  }

  // One lesson on the screen is the one to do next, and only it is raised.
  const unfinished = cls.stream.flatMap(post => attachmentsOf(post).map((item, index) => ({ key: `${post.id}-${index}`, item })))
    .find(({ item }) => workState(coursesById.get(item.courseId)) !== 'done')

  return (
    <section className="sx-stream" aria-label="Stream" data-testid="class-stream">
      {cls.stream.map((post, postIndex) => {
        const author = getDemoTeacher(post.authorId ?? cls.teacherId)
        const items = attachmentsOf(post)
        const allDone = items.every(item => workState(coursesById.get(item.courseId)) === 'done')
        return (
          <article
            key={post.id}
            className="sx-post"
            data-highlighted={(highlightLatest && postIndex === 0) || undefined}
            data-testid={`stream-post-${post.id}`}
          >
            <header className="sx-post-head">
              <TeacherAvatar avatar={author.avatar} name="" size={40} />
              <div>
                <h2 className="sx-post-author">{author.name}</h2>
                <p className="sx-post-when">
                  {post.when}
                  {post.due && !allDone && <strong className="sx-due">{post.due}</strong>}
                </p>
              </div>
            </header>
            <>
              <PostWords text={post.text} />
              <RowList>
                {items.map((item, index) => (
                  <LessonRow
                    key={`${item.courseId}-${index}`}
                    courseId={item.courseId}
                    lessonId={item.lessonId}
                    course={coursesById.get(item.courseId)}
                    name={item.label}
                    hue={cls.colour}
                    next={unfinished?.key === `${post.id}-${index}`}
                    testId={index === 0 ? `stream-item-${post.id}` : `stream-item-${post.id}-${index}`}
                    onNavigate={onNavigate}
                  />
                ))}
              </RowList>
            </>
          </article>
        )
      })}
    </section>
  )
}

function PostWords({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  const long = text.length > LONG_POST
  return (
    <>
      <p className="sx-post-words" data-clamped={(long && !open) || undefined}>{text}</p>
      {long && (
        <button type="button" className="sx-class-link" aria-expanded={open} onClick={() => setOpen(on => !on)}>
          {open ? 'Show Less' : 'Show More'}
        </button>
      )}
    </>
  )
}
