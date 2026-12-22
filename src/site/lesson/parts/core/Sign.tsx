// The round sign on the corner of anything that has been judged, so colour is never the only way to know.
const TICK = 'M3 8.5l3.2 3.2L13 5'
const CROSS = 'M4 4l8 8M12 4l-8 8'

export function Sign({ of }: { of: 'tick' | 'cross' }) {
  return <span className="sx-key-mark" aria-hidden="true"><svg viewBox="0 0 16 16"><path d={of === 'tick' ? TICK : CROSS} pathLength={1} /></svg></span>
}
