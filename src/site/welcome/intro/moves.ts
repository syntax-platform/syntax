import { startSynced } from '../../ui/motion/clock'

/**
 * Every movement of the welcome, made once before it begins and then left to the browser's compositor, so that nothing the
 * page does meanwhile can be seen in it. The halves and the letters share one course: how far the S is open, from 0 to 1.
 * Sizes are `--word-apart`, `--word-fit` and em, so a window that changes meanwhile changes them too.
 */
export interface Course {
  /** When the word is spoken, after the build-up: the S opens. */
  opens: number
  /** When its voice has faded far enough: the S closes. */
  closes: number
}

const GATHER_MS = 420
const OPEN_MS = 900
const CLOSE_MS = 720
/** How far the S has crept open by the time the word comes, and how much further it drifts while the word is held. */
const CREPT = 0.085
const DRIFT = 1.02
/** How much of a half's way a letter goes with it. */
const FOLLOW = 0.2
const CREEP = 'cubic-bezier(0.5, 0, 0.9, 0.62)'
const GLIDE = 'cubic-bezier(0.16, 1, 0.3, 1)'
const SHUT = 'cubic-bezier(0.7, 0, 0.16, 1)'
const SKIP_MS = 360

export interface Parts {
  mark: HTMLElement
  dim: HTMLElement
  words: readonly HTMLElement[]
}

export interface Moves {
  /** Resolves when the S is whole again. */
  done: Promise<void>
  /** From wherever everything is, straight to the end. */
  skip(): Promise<void>
}

export function play({ mark, dim, words }: Parts, { opens, closes }: Course): Moves {
  const all = closes + CLOSE_MS
  const at = (ms: number) => Math.min(1, ms / all)
  const gathered = Math.min(GATHER_MS, opens * 0.6)
  const crept = opens > GATHER_MS ? CREPT : 0
  /** The course as keyframes of one part, which says what it looks like when the S is `open` that far. */
  const course = (look: (open: number) => string, first = look(0)): Keyframe[] => [
    { offset: 0, transform: first, easing: GLIDE },
    { offset: at(gathered), transform: look(0), easing: CREEP },
    { offset: at(opens), transform: look(crept), easing: GLIDE },
    { offset: at(opens + OPEN_MS), transform: look(1), easing: 'linear' },
    { offset: at(closes), transform: look(DRIFT), easing: SHUT },
    { offset: 1, transform: look(0) },
  ]
  const timing: KeyframeAnimationOptions = { duration: all, fill: 'both' }
  const halves = [...mark.querySelectorAll<HTMLElement>('[data-half]')]
  // Read before anything is written: where their breath has the halves, and where each letter stands in the word.
  const breaths = halves.map(half => getComputedStyle(half).transform)
  const letters = words.flatMap(word => [...word.children].map(el => {
    const letter = el as HTMLElement
    return { letter, x: (letter.offsetLeft + letter.offsetWidth / 2 - word.offsetWidth / 2) / parseFloat(getComputedStyle(word).fontSize) }
  }))

  mark.dataset.says = ''
  const moves: Animation[] = halves.map((half, i) => {
    const side = half.dataset.half === 'left' ? -1 : 1
    return half.animate(course(open => `translateX(calc(var(--word-apart) * ${side * open})) scale(calc(1 + (var(--word-fit) - 1) * ${Math.min(1, open)}))`, breaths[i] === 'none' ? undefined : breaths[i]), timing)
  })
  const widest = Math.max(...letters.map(({ x }) => Math.abs(x)))
  for (const { letter, x } of letters) {
    // Each one is there once its half has gone past it, moving a little way with it, and gone before that half is back.
    const out = Math.abs(x) / widest
    const comes = opens + 28 + 192 * out ** 1.6
    const goes = closes + CLOSE_MS * (0.515 - 0.255 * out)
    moves.push(letter.animate(course(open => `translateX(${x * FOLLOW * (open - 1)}em)`), timing))
    moves.push(letter.animate([
      { offset: 0, opacity: 0 },
      { offset: at(comes), opacity: 0 },
      { offset: at(comes + 110), opacity: 1 },
      { offset: at(goes - 80), opacity: 1 },
      { offset: at(goes), opacity: 0 },
      { offset: 1, opacity: 0 },
    ], timing))
  }
  // The S gives under the press, and comes nearer as the light goes down.
  moves.push(mark.animate(crept
    ? [
        { offset: 0, transform: 'scale(1)', easing: 'ease-out' },
        { offset: at(110), transform: 'scale(0.96)', easing: GLIDE },
        { offset: at(700), transform: 'scale(1)', easing: CREEP },
        { offset: at(opens), transform: 'scale(1.05)', easing: GLIDE },
        { offset: at(opens + OPEN_MS), transform: 'scale(1)' },
        { offset: 1, transform: 'scale(1)' },
      ]
    : [{ transform: 'scale(1)' }, { transform: 'scale(1)' }], timing))
  moves.push(dim.animate(crept
    ? [
        { offset: 0, opacity: 0, easing: 'ease-in' },
        { offset: at(opens), opacity: 0.58, easing: 'cubic-bezier(0.2, 0.6, 0.3, 1)' },
        { offset: at(opens + 1100), opacity: 0 },
        { offset: 1, opacity: 0 },
      ]
    : [{ opacity: 0 }, { opacity: 0 }], timing))

  startSynced(moves, () => mark.isConnected)
  // Everything ends where it stands without them.
  const over = (these: Animation[]) => Promise.allSettled(these.map(move => move.finished)).then(() => {
    for (const move of these) move.cancel()
  })
  return {
    done: over(moves),
    async skip() {
      const rest = new Map<HTMLElement, Keyframe[]>()
      for (const el of [mark, ...halves]) rest.set(el, [{ transform: getComputedStyle(el).transform }, { transform: 'none' }])
      for (const { letter } of letters) {
        const now = getComputedStyle(letter)
        rest.set(letter, [{ transform: now.transform, opacity: now.opacity }, { transform: now.transform, opacity: 0, offset: 0.4 }, { transform: now.transform, opacity: 0 }])
      }
      rest.set(dim, [{ opacity: getComputedStyle(dim).opacity }, { opacity: 0 }])
      for (const move of moves) move.cancel()
      await over([...rest].map(([el, frames]) => el.animate(frames, { duration: SKIP_MS, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'both' })))
    },
  }
}
