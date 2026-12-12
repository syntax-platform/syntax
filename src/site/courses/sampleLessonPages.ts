// Four lessons with real pages, so a course is something to do.
// Curves in Motion continues at Turning points. Fair Games starts at the beginning.
import type { SiteCoursePage } from './types'
import { sampleWorked } from './sampleWorked'

function choose(
  id: string,
  prompt: string,
  choices: readonly (readonly [string, string])[],
  answer: string,
  why: string,
  hint?: string,
): SiteCoursePage {
  return {
    id,
    kind: 'choose-one',
    task: 'Pick one',
    input: {
      prompt,
      choices: choices.map(([choiceId, label]) => ({ id: choiceId, label })),
      answer,
      why,
      ...(hint ? { hint } : {}),
    },
  }
}

function read(id: string, body: string): SiteCoursePage {
  return { id, kind: 'text', task: 'Read this', input: { body } }
}

function explore(id: string, graph: string): SiteCoursePage {
  return { id, kind: 'graph', task: 'Drag this', input: { graph } }
}

function worked(id: string, key: keyof typeof sampleWorked, prompt?: string): SiteCoursePage {
  const item = sampleWorked[key]
  return {
    id,
    kind: item.kind,
    task: item.kind === 'keypad' ? 'Type this' : 'Build this',
    input: prompt ? { ...item.input, prompt } : item.input,
  }
}

export const SAMPLE_LESSON_PAGES: Record<string, readonly SiteCoursePage[]> = {
  'cm-4': [
    choose(
      'cm-4-where',
      'A ball goes up and comes back down. Where does it turn?',
      [
        ['top', 'At the top'],
        ['fast', 'Where it is fastest'],
        ['land', 'When it lands'],
      ],
      'top',
      'It turns when it stops going up.',
      'Picture the ball at its highest.',
    ),
    choose(
      'cm-4-shape',
      'On a graph, a turn looks like which of these?',
      [
        ['peak', 'A peak or a valley'],
        ['line', 'A straight climb'],
        ['gap', 'A gap in the line'],
      ],
      'peak',
      'The line bends back, so you see a peak or a valley.',
    ),
    explore('cm-4-graph', 'cm-4'),
    read('cm-4-read', 'A turning point is the top or the bottom. The direction changes there, and nowhere else on a smooth path.'),
    choose(
      'cm-4-drag',
      'You drag the peak higher. What happens to the turning point?',
      [
        ['up', 'It moves up'],
        ['gone', 'It vanishes'],
        ['start', 'It becomes the start'],
      ],
      'up',
      'The peak is the turn, so moving the peak moves the turn.',
    ),
    worked('cm-4-height', 'peak'),
    choose(
      'cm-4-after',
      'Just after the turning point, the path is',
      [
        ['down', 'Coming down'],
        ['up', 'Still climbing'],
        ['flat', 'Flat from then on'],
      ],
      'down',
      'Past the top, the path comes back down.',
    ),
  ],
  'cm-5': [
    choose(
      'cm-5-means',
      'The area under a path tells you',
      [
        ['total', 'How much has piled up'],
        ['steep', 'How steep the path is'],
        ['name', 'How long the name is'],
      ],
      'total',
      'The space under the line is the total so far.',
    ),
    choose(
      'cm-5-rect',
      'A path stays at height 2 for 3 seconds. What is the area under it?',
      [
        ['six', '6'],
        ['five', '5'],
        ['two', '2'],
      ],
      'six',
      '2 high and 3 wide is 6.',
      'A rectangle is height times time.',
    ),
    explore('cm-5-graph', 'cm-5'),
    read('cm-5-read', 'A short tall spike can hold less than a long low path. Steep is not the same as more area.'),
    worked('cm-5-type', 'area'),
    choose(
      'cm-5-higher',
      'Two paths last the same time. Which has more area under it?',
      [
        ['higher', 'The higher path'],
        ['steep', 'The one that starts steeper'],
        ['low', 'The one that ends lower'],
      ],
      'higher',
      'For the same time, the higher path covers more underneath.',
    ),
    choose(
      'cm-5-zero',
      'A path that stays at height 0 has area',
      [
        ['zero', '0'],
        ['length', 'The same as its length'],
        ['one', '1'],
      ],
      'zero',
      'There is no space under a path that stays on the ground.',
    ),
  ],
  'fg-1': [
    choose(
      'fg-1-die',
      'A fair die lands. How many outcomes are there?',
      [
        ['six', '6'],
        ['five', '5'],
        ['two', '2'],
      ],
      'six',
      'Six faces can land up, so there are six outcomes.',
      'Count the faces, not pairs of opposite faces.',
    ),
    choose(
      'fg-1-coins',
      'You flip two coins. How many outcomes are there?',
      [
        ['four', '4'],
        ['two', '2'],
        ['three', '3'],
      ],
      'four',
      'Heads then tails is not the same as tails then heads, so there are four.',
      'Write both coins down. Order counts.',
    ),
    read('fg-1-read', 'Listing every outcome is the whole trick. If you skip one, every chance you build from the list is off.'),
    choose(
      'fg-1-six',
      'You roll a die hoping for a 6. The chance is',
      [
        ['one-six', '1 in 6'],
        ['half', '1 in 2'],
        ['six', '6 in 1'],
      ],
      'one-six',
      'One face out of six.',
    ),
    worked('fg-1-type', 'coins'),
    choose(
      'fg-1-three',
      'You flip three coins. How many outcomes are there?',
      [
        ['eight', '8'],
        ['six', '6'],
        ['three', '3'],
      ],
      'eight',
      'Two coins make 4, and a third coin doubles that to 8.',
      'Each new coin doubles the list.',
    ),
    choose(
      'fg-1-spin',
      'A spinner has 4 equal colours. The chance of red is',
      [
        ['quarter', '1 in 4'],
        ['half', '1 in 2'],
        ['four', '4 in 1'],
      ],
      'quarter',
      'One colour out of four.',
    ),
  ],
  'fg-2': [
    choose(
      'fg-2-price',
      'A game pays 10 coins half the time and nothing the other half. A fair price is',
      [
        ['five', '5 coins'],
        ['ten', '10 coins'],
        ['zero', '0 coins'],
      ],
      'five',
      'Half of 10 is 5.',
      'You win half the time.',
    ),
    worked('fg-2-type', 'fair'),
    read('fg-2-read', 'The fair price is the average of the prizes. Pay more than that and you lose over time.'),
    choose(
      'fg-2-sure',
      'A game always pays 4 coins. A fair price is',
      [
        ['four', '4 coins'],
        ['two', '2 coins'],
        ['zero', '0 coins'],
      ],
      'four',
      'You always get 4, so 4 is fair.',
    ),
    choose(
      'fg-2-mid',
      'A game pays 9 coins or 3 coins, equally often. A fair price is',
      [
        ['six', '6 coins'],
        ['nine', '9 coins'],
        ['three', '3 coins'],
      ],
      'six',
      'Halfway between 9 and 3 is 6.',
      'Stand halfway between the two prizes.',
    ),
    worked('fg-2-split', 'sum7', 'A prize of 7 coins can be two piles. Build one way to make 7.'),
    choose(
      'fg-2-even',
      'You pay 5 to play a game whose fair price is 5. Over many plays you',
      [
        ['even', 'Come out about even'],
        ['win', 'Win steadily'],
        ['lose', 'Lose steadily'],
      ],
      'even',
      'Paying the fair price leaves you even over time.',
    ),
  ],
}
