import { LETTERS, SyntaxWord, type Letter } from '../components/SyntaxWord'
import './devWord.css'

/** Different x's for the name, each in the whole word. The first is the one in use (LETTERS). */
const WORDS: readonly { name: string; x: Letter }[] = [
  { name: 'Straight Cuts, in Use', x: LETTERS.x },
  { name: 'Two Heavy Strokes', x: ['M0 17.5H11L29 50.75H18ZM18 17.5H29L11 50.75H0Z', 0, 29] },
  { name: 'One Stroke in Front', x: ['M0 17.5H11L29.5 50.75H18.5ZM29.5 17.5H18.5L16.5 21.09L22 30.98ZM0 50.75H11L13 47.16L7.5 37.27Z', 0, 29.5] },
  { name: 'Two Round Shoulders', x: ['M0 17.5H8.5V25.1L13.5 29.23L18.5 25.1V17.5H19a8 8 0 0 1 8 8V28.1L19.4 34.13L27 40.15V50.75H18.5V43.15L13.5 39.02L8.5 43.15V50.75H8a8 8 0 0 1-8-8V40.15L7.6 34.13L0 28.1Z', 0, 27] },
  { name: 'Cut Through the Middle', x: ['M0 17.5H11L14.5 23.97L18 17.5H29L20.81 32.63H8.19ZM0 50.75H11L14.5 44.28L18 50.75H29L20.81 35.63H8.19Z', 0, 29] },]

/** The start of the bar as it is on an open Home, in one theme whatever the page is in. */
function Bar({ x, night = false }: { x: Letter; night?: boolean }) {
  return (
    <div className="sx-dev-word-bar" data-night={night || undefined}>
      <SyntaxWord letters={{ ...LETTERS, x }} />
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
      {WORDS.map(({ name, x }, i) => (
        <section key={name} aria-label={`${i + 1}. ${name}`}>
          <h2>{`${i + 1}. ${name}`}</h2>
          <div className="sx-dev-word-large">
            <SyntaxWord letters={{ ...LETTERS, x }} />
          </div>
          <div className="sx-dev-word-row">
            <Bar x={x} />
            <Bar x={x} night />
            <span className="sx-dev-word-small"><SyntaxWord letters={{ ...LETTERS, x }} /></span>
            <span className="sx-dev-word-blurred"><SyntaxWord letters={{ ...LETTERS, x }} /></span>
          </div>
        </section>
      ))}
    </div>
  )
}
