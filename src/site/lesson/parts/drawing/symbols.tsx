// The small ready things of a drawing, all by one hand: an even line, round corners, flat, no more lines than it takes to
// know it. Each is drawn 64 tall, about its middle, or standing on its place when it is a thing that stands.
import type { ReactNode } from 'react'
import type { Placed } from '@syntax-platform/course'

export type What = Extract<Placed, { type: 'thing' }>['what'] | 'dot' | 'block' | 'ticket'

const line = (d: string) => <path className="d-frame" d={d} />
const body = (d: string) => <path className="d-frame d-body" d={d} />
const full = (d: string) => <path className="d-full" d={d} />

export const SYMBOLS: Record<Exclude<What, 'dot' | 'block' | 'ticket' | 'part' | 'pane'>, (on: boolean, says?: string) => ReactNode> = {
  lamp: on => <g className={on ? 'is-on' : undefined}>
    {on ? <path className="d-frame d-rays" d="M0 -30v-7M21 -21l5 -5M-21 -21l-5 -5M30 0h7M-30 0h-7" /> : null}
    <path className="d-frame d-glass" d="M0 -22A21 21 0 0 0 -11 17V20H11V17A21 21 0 0 0 0 -22Z" />
    {body('M-9 20H9V28Q9 31 6 31H-6Q-9 31 -9 28Z')}
  </g>,
  eye: () => <>{body('M-32 0Q0 -32 32 0Q0 32 -32 0Z')}<circle className="d-full" r={11} /><circle style={{ fill: 'var(--sx-bg)' }} cx={4} cy={-4} r={3.4} /></>,
  person: () => <><circle className="d-frame d-body" cy={-52} r={10} />{body('M-14 -19V-26A14 12 0 0 1 14 -26V-19Q14 -16 11 -16H9V-3Q9 0 6 0H-6Q-9 0 -9 -3V-16H-11Q-14 -16 -14 -19Z')}</>,
  ball: () => <circle className="d-solid" r={22} />,
  weight: (_, says) => <>{line('M-9 -44V-47A9 9 0 0 1 9 -47V-44')}<path className="d-side" d="M-19 -44H19L27 -5Q28 0 23 0H-23Q-28 0 -27 -5Z" /><path className="d-solid" d="M-19 -44H19L27 -10Q28 -5 23 -5H-23Q-28 -5 -27 -10Z" />{says ? <text className="d-on" y={-22} textLength={says.length > 3 ? 42 : undefined} lengthAdjust="spacingAndGlyphs">{says}</text> : null}</>,
  car: () => <>{body('M-32 -12V-20Q-32 -25 -27 -26L-20 -27L-12 -39Q-10 -42 -6 -42H8Q12 -42 14 -39L22 -27L28 -25Q32 -24 32 -19V-12Q32 -9 29 -9H-29Q-32 -9 -32 -12Z')}{line('M-20 -27H22M1 -42V-27')}{[-17, 17].map(x => <circle key={x} className="d-frame d-paper" cx={x} cy={-8} r={7.5} />)}</>,
  cup: () => <>{line('M20 -33H25A8 8 0 0 1 25 -16H18')}{body('M-20 -40H20L16 -4Q15.5 0 11 0H-11Q-15.5 0 -16 -4Z')}</>,
  coin: (_, says) => <><circle className="d-side" cy={3} r={24} /><circle className="d-solid" cy={-2} r={24} /><circle className="d-ring" cy={-2} r={18.5} />{says ? <text className="d-on" y={-2}>{says}</text> : null}</>,
  switch: on => <>{line('M-32 0H-17M17 0H32')}<path className="d-line" d={on ? 'M-15 0H15' : 'M-15 0L11 -17'} /><circle className="d-full" cx={-15} r={5} /><circle className="d-full" cx={15} r={5} /></>,
  sun: () => <><circle className="d-frame d-body" r={15} />{line(Array.from({ length: 8 }, (_, i) => { const [c, s] = [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]; return `M${c * 23} ${s * 23}L${c * 31} ${s * 31}` }).join(''))}</>,
  house: () => <>{body('M-24 -36V-3Q-24 0 -21 0H21Q24 0 24 -3V-36L0 -58Z')}{line('M-31 -30L0 -58L31 -30M-7 0V-17Q-7 -20 -4 -20H4Q7 -20 7 -17V0')}</>,
  tree: () => <>{line('M0 0V-24')}<path className="d-frame d-body" d="M0 -62A17 17 0 0 1 17 -45A13 13 0 0 1 11 -21H-11A13 13 0 0 1 -17 -45A17 17 0 0 1 0 -62Z" />{line('M0 -14V-34')}</>,
  magnet: () => <>{body('M-24 24V-2A24 24 0 0 1 24 -2V24H10V-2A10 10 0 0 0 -10 -2V24Z')}{full('M-24 24V13H-10V24ZM10 24V13H24V24Z')}</>,
  drop: () => body('M0 -28C8 -15 18 -5 18 9A18 18 0 0 1 -18 9C-18 -5 -8 -15 0 -28Z'),
  battery: () => <>{body('M-29 -14H24Q27 -14 27 -11V11Q27 14 24 14H-29Q-32 14 -32 11V-11Q-32 -14 -29 -14Z')}{full('M27 -6H31Q33 -6 33 -4V4Q33 6 31 6H27Z')}{line('M10 0h9M14.500 -4.500v9M-23 0h9')}</>,
  // It looks to the right.
  robot: () => <><path className="d-solid" d="M-19 19H19Q24 19 24 24V26Q24 31 19 31H-19Q-24 31 -24 26V24Q-24 19 -19 19Z" />
    {line('M0 -19V-26')}<circle className="d-solid" cy={-27} r={5} />
    <path className="d-solid" d="M-19 -20H19Q28 -20 28 -11V6Q28 15 19 15H-19Q-28 15 -28 6V-11Q-28 -20 -19 -20Z" />
    <circle className="d-paper" cx={-6} cy={-3} r={6.5} /><circle className="d-paper" cx={14} cy={-3} r={6.5} />
  </>,
  heart: () => body('M0 25C-12 15 -27 5 -27 -8A13.500 13.500 0 0 1 0 -13A13.500 13.500 0 0 1 27 -8C27 5 12 15 0 25Z'),
}
