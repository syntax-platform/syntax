import { BookOpen, GraduationCap } from 'lucide-react'
import { logInfo } from '../core/log'
import { Dialog } from '../ui/dialog/ConfirmDialog'
import { Key } from '../ui/key'

/**
 * A new account with nothing in it (owner, 2026-12-13): Home is not an empty page but one required
 * first step. Adding a course or a class is the only way on; it closes by itself once Home has one.
 */
export function HomeFirstStep({ onNavigate }: { onNavigate: (path: string) => void }) {
  const go = (path: string, choice: string) => {
    logInfo('home', 'home.first_step', 'Picked the first step.', { choice })
    onNavigate(path)
  }
  return (
    <Dialog open={true} title="Your First Step" onClose={() => {}} required={true} motion="crt" testId="home-first-step">
      <p className="sx-home-first-step-line">Your Library is empty. Pick how you want to start.</p>
      <div className="sx-home-first-step-keys">
        <Key width="full" data-testid="home-first-step-course" onClick={() => go('/add', 'course')}>
          <BookOpen size={18} strokeWidth={2.2} aria-hidden="true" />
          <span>Add a Course</span>
        </Key>
        <Key tone="quiet" width="full" data-testid="home-first-step-class" onClick={() => go('/create', 'class')}>
          <GraduationCap size={18} strokeWidth={2.2} aria-hidden="true" />
          <span>Add a Class</span>
        </Key>
      </div>
      <p className="sx-home-first-step-note">A class becomes a course made just for it.</p>
    </Dialog>
  )
}
