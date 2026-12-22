/** A plain house for the way to Home: roof, walls and a door, in the weight of the words beside it. Our own drawing. */
export function House() {
  return (
    <span className="sx-house" data-piece="house" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" focusable="false">
        <path d="M2.9 11.7L12 3.6l9.1 8.1" strokeLinecap="round" />
        <path d="M5.5 9.7v10.8h13V9.7" />
        <path d="M12 21v-6.2" strokeWidth="3.6" />
      </svg>
    </span>
  )
}
