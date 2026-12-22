import { LETTERS, SyntaxWord, type Letters } from '../components/SyntaxWord'
import './devWord.css'

/** The name in different letters. The first is the one in use. */
const WORDS: readonly { name: string; letters: Letters }[] = [
  { name: 'The y and the x Are Mirror Images, in Use', letters: LETTERS },
  { name: 'Steeper and Shorter', letters: {
      ...LETTERS,
      y: { shape: 'M16 17.5L26 17.5L5.36 60.4L-4.64 60.4ZM0 17.5L10 17.5L11.25 20.1L6.25 30.49Z', left: -0.04, right: 26, room: 2.4 },
      n: { shape: 'M0 17.5H14a11 11 0 0 1 11 11V50.75H16.5V28.2a3 3 0 0 0-3-3H8.5V50.75H0Z', left: 0, right: 25, room: 2.8 },
      x: { shape: 'M0 17.5L10 17.5L26 50.75L16 50.75ZM26 17.5L16 17.5L14.75 20.1L19.75 30.49ZM0 50.75L10 50.75L11.25 48.15L6.25 37.76Z', left: 0, right: 26, room: 2.4 },
    } },
  { name: 'The Short Arm in Front', letters: {
      ...LETTERS,
      y: { shape: 'M29 17.5L18.6 17.5L16.3 21.61L21.5 30.91ZM0 17.5L10.4 17.5L19.7 34.13L14.5 43.42ZM12.7 46.64L7.5 37.34L-4.89 59.5L5.51 59.5Z', left: 0, right: 29, room: 2 },
    } },
  { name: 'Slanted Cuts on the Tail and the t', letters: {
      ...LETTERS,
      y: { shape: 'M18.6 17.5L29 17.5L4.11 62L-3.81 57.57ZM0 17.5L10.4 17.5L12.7 21.61L7.5 30.91Z', left: 0, right: 29, room: 2 },
      t: { shape: 'M0 14.6L8.5 9.87V17.5H15V25.2H8.5V40.05a3 3 0 0 0 3 3H15V50.75H11a11 11 0 0 1-11-11V25.2H-6V17.5H0Z', left: -6, right: 15, room: 4.2 },
    } },
  { name: 'Number 3 as It Was', letters: {
      ...LETTERS,
      y: { shape: 'M0 17.5H8.5V33.3a3 3 0 0 0 3 3H16.5V17.5H25V46.6a11 11 0 0 1-11 11H3V49.9H13.5a3 3 0 0 0 3-3V44H11a11 11 0 0 1-11-11Z', left: 0, right: 25, room: 4.8 },
      n: { shape: 'M0 17.5H14a11 11 0 0 1 11 11V50.75H16.5V28.2a3 3 0 0 0-3-3H8.5V50.75H0Z', left: 0, right: 25, room: 5.4 },
      x: { shape: 'M0 17.5H11L29.5 50.75H18.5ZM29.5 17.5H18.5L16.5 21.09L22 30.98ZM0 50.75H11L13 47.16L7.5 37.27Z', left: 0, right: 29.5, room: 3.6 },
    } },
]

/** The start of the bar as it is on an open Home, in one theme whatever the page is in. */
function Bar({ letters, night = false }: { letters: Letters; night?: boolean }) {
  return (
    <div className="sx-dev-word-bar" data-night={night || undefined}>
      <SyntaxWord letters={letters} />
      <span>Library</span>
      <span>Community</span>
      <span>Create</span>
    </div>
  )
}

/** Every version of the drawn name at the size of the bar and large, by day, by night, small and out of focus. */
export function DevWordPage() {
  return (
    <div className="sx-dev-word">
      <h1>The Name</h1>
      {WORDS.map(({ name, letters }, i) => (
        <section key={name} aria-label={`${i + 1}. ${name}`}>
          <h2>{`${i + 1}. ${name}`}</h2>
          <div className="sx-dev-word-large">
            <SyntaxWord letters={letters} />
          </div>
          <div className="sx-dev-word-row">
            <Bar letters={letters} />
            <Bar letters={letters} night />
            <span className="sx-dev-word-small"><SyntaxWord letters={letters} /></span>
            <span className="sx-dev-word-blurred"><SyntaxWord letters={letters} /></span>
          </div>
        </section>
      ))}
    </div>
  )
}
