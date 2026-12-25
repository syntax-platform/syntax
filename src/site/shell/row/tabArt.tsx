import { memo } from 'react'

/** The pictures on the tabs, drawn for Syntax on 16 by 16 pixels. A letter is a colour, a dot is nothing. */
const ART = {
  library: ['................', '..rrr...........', '..rrr.bbb.......', '..ywy.bbb..yyy..', '..rrr.wbw..yyyo.', '..rrr.bbb..ywwo.', '..rRr.bbb.yyyo..', '..rRr.bBb.yyYo..', '..rRr.bBb.yYyo..', '..rRr.bBb.yyyo..', '..rRr.bBbyyYo...', '..ywy.wbwyyYo...', '..rRr.bBbywwo...', '..RRR.BBBYYYo...', '................', '................'],
  community: ['................', '................', '.....rrrrr......', '....rrwwrrr..yy.', '...rrwwrrrryyyy.', '...rrwrrrrRryy..', '...rrrrrrryRy...', '...rrrrryyyR....', '..yrrryyyRRR....', '.yyryyyrRRRR....', '.y.yyrrrRRR.....', '.yyyrRRRRR......', '..y..RRRR.......', '................', '................', '................'],
  create: ['................', '...........rr...', '..........rrrr..', '.........wwrrrr.', '........yywwrrr.', '.......yyyywwr..', '......yyyyYYw...', '.....yyyyYYo....', '....yyyyYYo.....', '...yyyyYYo......', '...cyyYYo.......', '..cccYYo........', '..cccco.........', '..bcc...........', '..b.............', '................'],
  profile: ['................', '.....wwwwww.....', '....wwwwwwww....', '...wwBBBBBBww...', '...wBbbbbbbBw...', '...wBbcbbbbBw...', '...wBbbbbbbBw...', '...wwBBBBBBww...', '....wwwwwwww....', '.....yyyyyy.....', '...wwwwwwwwww...', '..wwwwrrwwwwww..', '..wwwwrrwwbwww..', '..wwwwwwwwwwww..', '................', '................'],
} as const

export type TabArtName = keyof typeof ART

/** Each colour of a picture as one shape: neighbours of one colour are one rectangle, so there are no seams. tabs.css colours them. */
export function tabInks(name: TabArtName): { ink: string; d: string }[] {
  const inks = new Map<string, string>()
  ART[name].forEach((row, y) => {
    for (const { 0: run, 1: ink, index: x } of row.matchAll(/([a-zA-Z])\1*/g)) inks.set(ink!, `${inks.get(ink!) ?? ''}M${x} ${y}h${run.length}v1h-${run.length}z`)
  })
  return [...inks].map(([ink, d]) => ({ ink, d }))
}

/** The first frame (index.html) has the same pictures, drawn before any of this is there. */
export const TabArt = memo(function TabArt({ name }: { name: TabArtName }) {
  return (
    <svg className="sx-tab-art" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      {tabInks(name).map(({ ink, d }) => <path key={ink} data-ink={ink} d={d} />)}
    </svg>
  )
})
