import { memo } from 'react'

/** The pictures on the tabs, drawn for Syntax on 16 by 16 pixels. A letter is a colour, a dot is nothing. */
const ART = {
  library: ['................', '..rrr...........', '..rrr.bbb.......', '..ywy.bbb..yyy..', '..rrr.wbw..yyyo.', '..rrr.bbb..ywwo.', '..rRr.bbb.yyyo..', '..rRr.bBb.yyYo..', '..rRr.bBb.yYyo..', '..rRr.bBb.yyyo..', '..rRr.bBbyyYo...', '..ywy.wbwyyYo...', '..rRr.bBbywwo...', '..RRR.BBBYYYo...', '................', '................'],
  community: ['................', '................', '.....rrrrr......', '....rrwwrrr..yy.', '...rrwwrrrryyyy.', '...rrwrrrrRryy..', '...rrrrrrryRy...', '...rrrrryyyR....', '..yrrryyyRRR....', '.yyryyyrRRRR....', '.y.yyrrrRRR.....', '.yyyrRRRRR......', '..y..RRRR.......', '................', '................', '................'],
  create: ['................', '...........rr...', '..........rrrr..', '.........wwrrrr.', '........yywwrrr.', '.......yyyywwr..', '......yyyyYYw...', '.....yyyyYYo....', '....yyyyYYo.....', '...yyyyYYo......', '...cyyYYo.......', '..cccYYo........', '..cccco.........', '..bcc...........', '..b.............', '................'],
  profile: ['................', '.....wwwwww.....', '....wwwwwwww....', '...wwBBBBBBww...', '...wBbbbbbbBw...', '...wBbcbbbbBw...', '...wBbbbbbbBw...', '...wwBBBBBBww...', '....wwwwwwww....', '.....yyyyyy.....', '...wwwwwwwwww...', '..wwwwrrwwwwww..', '..wwwwrrwwbwww..', '..wwwwwwwwwwww..', '................', '................'],
} as const

export type TabArtName = keyof typeof ART

const COLOURS: Record<string, string> = { r: '#ff5d62', R: '#c4304f', y: '#ffc93c', Y: '#eda427', o: '#c97a16', b: '#4c93ff', B: '#2a5fd6', c: '#ffdcb0', w: '#fff4dc' }
/** The same picture at rest: how strongly each colour shows in the one colour of the bar. */
const STRENGTH: Record<string, number> = { w: 0.42, c: 0.6, y: 1, r: 1, b: 1, Y: 0.72, R: 0.62, B: 0.62, o: 0.5 }

/** Neighbours of one colour are one rectangle, so there are few of them and no seams. */
const drawn = (name: TabArtName, lit: boolean) =>
  ART[name].flatMap((row, y) =>
    [...row.matchAll(/([a-zA-Z])\1*/g)].map(({ 0: run, 1: letter, index: x }) => (
      <rect key={`${x} ${y}`} x={x} y={y} width={run.length} height={1} {...(lit ? { fill: COLOURS[letter!] } : { fill: 'currentColor', fillOpacity: STRENGTH[letter!] })} />
    )),
  )

export const TabArt = memo(function TabArt({ name, lit }: { name: TabArtName; lit: boolean }) {
  return (
    <svg className={lit ? 'sx-tab-art is-lit' : 'sx-tab-art'} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      {drawn(name, lit)}
    </svg>
  )
})
