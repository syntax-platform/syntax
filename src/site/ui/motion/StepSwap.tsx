import { Component, createRef, type ReactNode } from 'react'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'
import { startSynced } from './clock'
import './stepSwap.css'

export interface StepSwapProps {
  /** Changing this key cross-transitions from the previous rendered step to the new one. */
  stepKey: string
  /** +1 moves forward (from right to left), -1 moves back (from left to right), 0 stays centered. */
  direction: 1 | -1 | 0
  /** 'slide' for horizontal steps and tabs; 'lift' for vertical screen reveals (a page changing). */
  variant?: 'slide' | 'lift'
  /** Skip the transition for this change (for example when a carried hero element animates in). */
  skip?: boolean
  className?: string
  children: ReactNode
}

const ENTER_MS = 215
const ENTER_DELAY_MS = 50
const EXIT_MS = 95
const LIFT_ENTER_DELAY_MS = 45
const LIFT_EXIT_MS = 90
const ENTER_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
const EXIT_EASE = 'cubic-bezier(0.3, 0, 1, 1)'

const STRIP_ATTRS = ['id', 'data-testid', 'name', 'for', 'autofocus', 'tabindex'] as const

function copyCanvases(live: HTMLElement, clone: HTMLElement) {
  const srcList = live.querySelectorAll('canvas')
  if (srcList.length === 0) return
  const dstList = clone.querySelectorAll('canvas')
  srcList.forEach((src, index) => {
    const dst = dstList[index]
    if (!dst || src.width === 0 || src.height === 0) return
    dst.width = src.width
    dst.height = src.height
    dst.getContext('2d')?.drawImage(src, 0, 0)
  })
}

function freezeCssAnimations(live: HTMLElement, clone: HTMLElement) {
  if (typeof live.getAnimations !== 'function') return
  const active = live.getAnimations({ subtree: true })
  if (active.length === 0) return

  const liveAll = [live, ...live.querySelectorAll('*')]
  const cloneAll = [clone, ...clone.querySelectorAll('*')]
  const indexByEl = new Map<Element, number>()
  liveAll.forEach((el, index) => indexByEl.set(el, index))

  const seen = new Set<number>()
  for (const animation of active) {
    const target = (animation.effect as KeyframeEffect | null)?.target
    if (!target) continue
    const idx = indexByEl.get(target)
    if (idx === undefined || seen.has(idx)) continue
    seen.add(idx)
    const liveEl = liveAll[idx]
    const cloneEl = cloneAll[idx]
    if (!(liveEl instanceof HTMLElement) || !(cloneEl instanceof HTMLElement)) continue
    // Snapshot the rendered transform/opacity and disable CSS animations so the clone never restarts or drops frames.
    const computed = getComputedStyle(liveEl)
    cloneEl.style.animation = 'none'
    cloneEl.style.transition = 'none'
    cloneEl.style.opacity = computed.opacity
    cloneEl.style.transform = computed.transform
    cloneEl.style.color = computed.color
  }
}

function cloneForExit(live: HTMLElement): HTMLElement {
  const clone = live.cloneNode(true) as HTMLElement
  copyCanvases(live, clone)
  freezeCssAnimations(live, clone)
  clone.className = 'sx-step-leaving'
  clone.setAttribute('aria-hidden', 'true')
  clone.setAttribute('inert', '')
  for (const node of [clone, ...clone.querySelectorAll('*')]) {
    if (!(node instanceof HTMLElement || node instanceof SVGElement)) continue
    for (const attr of STRIP_ATTRS) node.removeAttribute(attr)
    if (node instanceof HTMLElement && node.hasAttribute('role')) {
      const role = node.getAttribute('role')
      if (role === 'status' || role === 'alert' || role === 'dialog') node.removeAttribute('role')
    }
  }
  return clone
}

function canAnimate(el: HTMLElement | null): el is HTMLElement {
  return Boolean(el && !prefersReducedMotion() && !document.hidden && typeof el.animate === 'function')
}

/**
 * Overlapping, compositor-only step transition with zero blank gap between steps.
 * Right before React swaps `stepKey`, `getSnapshotBeforeUpdate` clones the outgoing step
 * into an inert overlay so both steps animate smoothly in parallel without duplicating
 * React state, effects, IDs, or focus targets.
 */
export class StepSwap extends Component<StepSwapProps> {
  private hostRef = createRef<HTMLDivElement>()
  private currentRef = createRef<HTMLDivElement>()
  private leaving: HTMLElement | null = null
  private stop: (() => void) | null = null
  private runId = 0

  override getSnapshotBeforeUpdate(prevProps: StepSwapProps): HTMLElement | null {
    if (prevProps.stepKey === this.props.stepKey || this.props.skip) return null
    const current = this.currentRef.current
    if (!canAnimate(current) || current.childElementCount === 0) return null
    return cloneForExit(current)
  }

  override componentDidUpdate(prevProps: StepSwapProps, _prevState: object, ghost: HTMLElement | null) {
    if (prevProps.stepKey === this.props.stepKey) return
    this.clear()
    const host = this.hostRef.current
    const current = this.currentRef.current
    if (!host || !current || !ghost || !canAnimate(current)) return

    this.leaving = ghost
    host.appendChild(ghost)

    const { direction, variant = 'slide' } = this.props
    const phone = window.innerWidth < 640
    const enterFrames: Keyframe[] =
      variant === 'lift'
        ? [{ opacity: 0, transform: 'translate3d(0, 10px, 0)' }, { opacity: 1, transform: 'translate3d(0, 0, 0)' }]
        : direction === 0
          ? [{ opacity: 0, transform: 'translate3d(0, 6px, 0)' }, { opacity: 1, transform: 'translate3d(0, 0, 0)' }]
          : [
              { opacity: 0, transform: `translate3d(${direction * (phone ? 16 : 20)}px, 0, 0)` },
              { opacity: 1, transform: 'translate3d(0, 0, 0)' },
            ]

    const exitFrames: Keyframe[] =
      variant === 'lift'
        ? [{ opacity: 1, transform: 'translate3d(0, 0, 0)' }, { opacity: 0, transform: 'translate3d(0, -5px, 0)' }]
        : direction === 0
          ? [{ opacity: 1, transform: 'translate3d(0, 0, 0)' }, { opacity: 0, transform: 'translate3d(0, -4px, 0)' }]
          : [
              { opacity: 1, transform: 'translate3d(0, 0, 0)' },
              { opacity: 0, transform: `translate3d(${-direction * (phone ? 10 : 12)}px, 0, 0)` },
            ]

    const enterAnim = current.animate(enterFrames, {
      duration: ENTER_MS,
      delay: variant === 'lift' ? LIFT_ENTER_DELAY_MS : ENTER_DELAY_MS,
      easing: ENTER_EASE,
      fill: 'both',
    })
    const exitAnim = ghost.animate(exitFrames, {
      duration: variant === 'lift' ? LIFT_EXIT_MS : EXIT_MS,
      easing: EXIT_EASE,
      fill: 'both',
    })
    const id = ++this.runId
    const cancel = startSynced([enterAnim, exitAnim], () => id === this.runId)
    this.stop = cancel

    void exitAnim.finished.then(
      () => {
        if (id === this.runId) this.removeGhost()
      },
      () => {},
    )
    void enterAnim.finished.then(
      () => {
        if (id !== this.runId) return
        this.clear()
      },
      () => {},
    )
  }

  override componentWillUnmount() {
    this.clear()
  }

  private removeGhost() {
    if (this.leaving) {
      this.leaving.remove()
      this.leaving = null
    }
  }

  private clear() {
    this.runId += 1
    if (this.stop) {
      const stop = this.stop
      this.stop = null
      stop()
    }
    this.removeGhost()
  }

  override render() {
    const { stepKey, className, children } = this.props
    const classes = className ? `sx-step-swap ${className}` : 'sx-step-swap'
    return (
      <div ref={this.hostRef} className={classes}>
        <div ref={this.currentRef} key={stepKey} className="sx-step-current">
          {children}
        </div>
      </div>
    )
  }
}
