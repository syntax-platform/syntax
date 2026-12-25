// The drawings written as data: the six that were drawn by hand first, and others from other subjects.
import type { TakeHoldInput } from '@syntax-platform/course'

type Written = Record<string, Omit<TakeHoldInput, 'picture'> & { picture: { says: string; values?: object; draw: object[] } }>

export const WRITTEN: Written = {
  'w-angles': {
    prompt: 'Make the two angles equal.',
    picture: {
      says: 'A ray stands on a straight line and makes an angle on each side.',
      values: { a: { from: 30, to: 150, step: 5, start: 50, name: 'Right angle', unit: '°' } },
      draw: [
        { type: 'angle', at: [0, 0], from: 0, to: 'a', color: 'blue' },
        { type: 'angle', at: [0, 0], from: 'a', to: 180, color: 'pink' },
        { type: 'line', from: [-5, 0], to: [5, 0] },
        { type: 'line', from: [0, 0], to: { angle: 'a', far: 5 }, hold: 'a', color: 'ink' },
      ],
    },
    goal: 'a = 90',
    wrong: [{ say: 'One is {a}° and the other is {180 - a}°. What one gains, the other loses.' }],
    why: 'Together they always make a half turn, 180°. Two equal halves of it are 90° each.',
  },
  'w-mirror': {
    prompt: 'Where must the light hit the mirror to reach the eye?',
    picture: {
      says: 'A mirror lies on the floor. A lamp hangs 3 above it at 2, and an eye is 6 above it at 14.',
      values: { m: { from: 0, to: 16, start: 10, name: 'Where the light hits' } },
      draw: [
        { type: 'line', from: [0, 0], to: [16, 0], looks: 'mirror' },
        { type: 'ruler', from: [0, 0], to: [16, 0], low: 0, high: 16, unit: 'm' },
        { type: 'line', from: [2, 0], to: [2, 3], dashed: true, color: 'gray', name: '3 m' },
        { type: 'line', from: [14, 0], to: [14, 6], dashed: true, color: 'gray', name: '6 m' },
        { type: 'line', from: [2, 3], to: ['m', 0], hold: 'm', looks: 'light' },
        { type: 'line', from: ['m', 0], to: ['3 * m - 4', 6], when: 'checked', looks: 'light', color: 'blue' },
        { type: 'thing', what: 'lamp', at: [2, 3] },
        { type: 'thing', what: 'eye', at: [14, 6], left: true },
      ],
    },
    goal: 'm = 6',
    wrong: [{ if: 'm > 6', say: 'The light leaves at the angle it came in, so it passes under the eye.' }, { say: 'The light leaves at the angle it came in, so it passes over the eye.' }],
    why: 'Light leaves a mirror at the angle it came in. The eye is twice as high as the lamp, so it needs twice the way.',
  },
  'w-beam': {
    prompt: 'Slide the 2 kg weight until the beam is level.',
    picture: {
      says: 'A beam on a stand. 4 kg sits 3 to the left of the middle, and 2 kg on the right.',
      values: { x: { from: 1, to: 7, start: 2, name: 'The 2 kg weight' }, tilt: 'max(0 - 9, min(9, 12 - 2 * x))' },
      draw: [
        { type: 'shape', places: [[0, 0], [-1, -3], [1, -3]] },
        { type: 'turn', at: [0, 0], angle: 'tilt', draw: [
          { type: 'ruler', from: [0, 0], to: [-7, 0], low: 0, high: 7 },
          { type: 'ruler', from: [0, 0], to: [7, 0], low: 0, high: 7 },
          { type: 'thing', what: 'weight', at: [-3, 0], says: '4 kg', color: 'pink' },
          { type: 'thing', what: 'weight', at: ['x', 0], says: '2 kg', hold: 'x' },
        ] },
      ],
    },
    goal: '2 * x = 12',
    wrong: [{ say: 'Your side pulls with 2 × {x} = {2 * x}. The other side pulls with 4 × 3 = 12.' }],
    why: 'A weight pulls more the further out it sits. 2 × 6 and 4 × 3 are both 12.',
  },
  'w-arrows': {
    prompt: 'Walk along a, then along b. Where do you end?',
    picture: {
      says: 'Two arrows from one point: a goes 4 across and 1 up, b goes 1 across and 3 up.',
      values: { x: { from: 0, to: 6, start: 2, name: 'Across' }, y: { from: 0, to: 5, start: 2, name: 'Up' } },
      draw: [
        { type: 'grid', from: [0, 0], to: [6, 5] },
        { type: 'arrow', from: [0, 0], to: [4, 1], name: 'a' },
        { type: 'arrow', from: [0, 0], to: [1, 3], color: 'pink', name: 'b', when: 'not checked' },
        { type: 'arrow', from: [0, 0], to: [1, 3], color: 'gray', when: 'checked' },
        { type: 'arrow', from: [4, 1], to: [5, 4], color: 'pink', name: 'b', when: 'checked' },
        { type: 'line', from: [0, 0], to: ['x', 'y'], hold: ['x', 'y'] },
      ],
    },
    goal: 'x = 5 and y = 4',
    wrong: [{ say: 'Start b where a ends. Then count how far you are from the start.' }],
    why: 'a goes 4 across and b 1 more. a goes 1 up and b 3 more. That is 5 across and 4 up.',
  },
  'w-panes': {
    prompt: 'Colour $\\frac{3}{4}$ of the window.',
    picture: { says: 'A window of 8 equal panes.', draw: [{ type: 'row', of: 'pane', count: 8, across: 4, tap: 'n' }] },
    goal: 'n = 6',
    wrong: [{ say: 'You have coloured {n} of 8 panes. A quarter of the window is 2 panes.' }],
    why: 'A quarter of 8 panes is 2 panes. Three quarters are 6, and any 6 will do.',
  },
  'w-string': {
    prompt: 'Press the string where it sounds an octave higher: two waves for one.',
    picture: {
      says: 'A string 60 cm long. Above it, its wave when nothing is pressed, and its wave now.',
      values: { p: { from: 0, to: 48, step: 2, start: 12, name: 'Pressed at', unit: 'cm' }, waves: '60 / (60 - p)' },
      draw: [
        { type: 'curve', y: '32 + 7 * sin(6 * x)', from: 0, to: 60, color: 'pink', dashed: true, name: 'whole' },
        { type: 'curve', y: '32 + 7 * sin(6 * waves * x)', from: 0, to: 60, color: 'blue', name: 'yours' },
        { type: 'ruler', from: [0, 0], to: [60, 0], low: 0, high: 60, step: 5 },
        { type: 'curve', y: '8 * sin(180 * (x - p) / (60 - p))', from: 'p', to: 60, filled: true },
        { type: 'point', at: ['p', 0], hold: 'p' },
      ],
    },
    goal: 'p = 30',
    wrong: [{ say: '{60 - p} cm still swing. That makes {waves} waves where the whole string makes 1.' }],
    why: 'Half the string swings twice as fast. Twice as fast is what we hear as an octave higher.',
  },
  'b-thread': {
    prompt: 'Where must the thread hold the bar, so that it stays level?',
    picture: {
      says: 'A bar on a thread, with marks from 0 to 6. A weight of 2 hangs at its left end, and one of 4 at its right end.',
      values: { m: { from: 0, to: 6, start: 3, name: 'Where the thread holds it' } },
      draw: [{ type: 'beam', long: 6, hung: 'm', hold: 'm', weights: [{ at: 0, weighs: 2 }, { at: 6, weighs: 4 }] }],
    },
    goal: 'level',
    wrong: [{ if: 'm < 4', say: 'The right side pulls more. Bring the thread nearer to the 4.' }, { say: 'Now the left side pulls more. Its weight is too far out.' }],
    why: 'The 2 hangs twice as far out as the 4. So both sides pull the same: 8.',
  },
  'b-weight': {
    prompt: 'Hang the 2 where the bar stays level.',
    picture: {
      says: 'A bar held in its middle, with marks from 0 to 8. A weight of 3 hangs at mark 2, and one of 2 can be moved.',
      values: { x: { from: 0, to: 8, start: 6, name: 'The weight of 2' } },
      draw: [{ type: 'beam', long: 8, hung: 4, weights: [{ at: 2, weighs: 3 }, { at: 'x', weighs: 2, hold: 'x' }] }],
    },
    goal: 'level',
    wrong: [{ if: 'x < 4', say: 'Both weights hang on the same side, and nothing holds the other one.' }, { if: 'x < 7', say: 'The 3 still pulls more. The 2 has to hang further out.' }, { say: 'Now the 2 pulls more. It hangs too far out.' }],
    why: 'The 3 hangs 2 marks out and pulls 6. The 2 needs 3 marks to pull 6 as well.',
  },
  'b-three': {
    prompt: 'Now there are three weights. Where must the thread hold the bar?',
    picture: {
      says: 'A bar on a thread, with marks from 0 to 6. Weights of 1, 2 and 3 hang at its left end, its middle and its right end.',
      values: { m: { from: 0, to: 6, start: 3, name: 'Where the thread holds it' } },
      draw: [{ type: 'beam', long: 6, hung: 'm', hold: 'm', weights: [{ at: 0, weighs: 1 }, { at: 3, weighs: 2 }, { at: 6, weighs: 3 }] }],
    },
    goal: 'level',
    wrong: [{ if: 'm < 4', say: 'The right side pulls more. The thread has to come nearer to the 3.' }, { say: 'The left side pulls more. The thread is too close to the 3.' }],
    why: 'The 1 pulls 4 and the 2 pulls 2. Together that is 6, as much as the 3 pulls from 2 marks away.',
  },
  'm-rows': {
    prompt: 'Lay the 12 dots in rows that all come out full, more than 2 rows and more than 2 in each.',
    picture: {
      says: 'Twelve dots, laid out in rows. How many stand in a row can be changed.',
      values: { a: { from: 2, to: 7, start: 5, name: 'Dots in a row' }, over: '12 - a * floor(12 / a)' },
      draw: [{ type: 'row', of: 'dot', count: 12, across: 'a', hold: 'a' }],
    },
    goal: 'a = 3 or a = 4',
    wrong: [{ if: 'over > 0', say: 'The last row has only {over}. The others have {a}.' }, { say: 'These rows are full. Now look for more than 2 rows, with more than 2 in each.' }],
    why: 'Three rows of 4, or four rows of 3: both are 12. That is why 3 and 4 both divide 12.',
  },
  'm-stack': {
    prompt: 'Two calls return. How high is the stack now?',
    picture: {
      says: 'A pile of five blocks, each one a call that waits for the one above it.',
      values: { n: { from: 0, to: 7, start: 5, name: 'Calls on the stack' } },
      draw: [{ type: 'row', count: 'n', across: 1, hold: 'n' }],
    },
    goal: 'n = 3',
    wrong: [{ if: 'n > 5', say: 'A call that returns leaves the stack. You put more on.' }, { say: 'There are {n} now. Two returns take off the top two of 5.' }],
    why: 'The last call to start is the first to finish, so the top two go: 5 − 2 = 3.',
  },
  'x-binary': {
    prompt: 'Turn on lamps that make 5.',
    picture: {
      says: 'Three lamps in a row. They are worth 4, 2 and 1.',
      values: {},
      draw: [
        { type: 'thing', what: 'lamp', at: [0, 0], tap: 'a', name: '4' },
        { type: 'thing', what: 'lamp', at: [2, 0], tap: 'b', name: '2' },
        { type: 'thing', what: 'lamp', at: [4, 0], tap: 'c', name: '1' },
        { type: 'sum', says: '{4 * a + 2 * b + c}' },
      ],
    },
    goal: '4 * a + 2 * b + c = 5',
    wrong: [{ say: 'Your lamps make {4 * a + 2 * b + c}. Each lamp may only count once.' }],
    why: '4 and 1 make 5. A computer writes that as 101: on, off, on.',
  },
  'x-peas': {
    prompt: 'Both plants are Gg. Tap every child that is green.',
    picture: {
      says: 'A square with G and g across and G and g down.',
      draw: [
        { type: 'table', across: ['G', 'g'], down: ['G', 'g'], cells: [['', ''], ['', '']], tap: 'n' },
        { type: 'card', lines: ['G: green', 'g: yellow, only without a G'] },
      ],
    },
    goal: 'n_1 = 1 and n_2 = 1 and n_3 = 1 and n_4 = 0',
    wrong: [{ if: 'n_4 = 1', say: 'The last one has g from both plants, and no G to make it green.' }, { say: 'One G is enough to be green. Look for each square with a G over it or beside it.' }],
    why: 'Three of the four have at least one G. That is why three peas in four are green.',
  },
  'x-balance': {
    prompt: 'How heavy is one box? Pull the row of kilos until it is level.',
    picture: {
      says: 'A scale. On the left 2 boxes and 1 kilo, on the right as many kilos as you put.',
      values: { n: { from: 1, to: 10, start: 3, name: 'Kilos on the right' } },
      draw: [{ type: 'balance', left: [{ type: 'row', count: 2, says: 'x', worth: 4, color: 'pink' }, { type: 'row', of: 'dot', count: 1, says: '1' }], right: [{ type: 'row', of: 'dot', count: 'n', says: '1', hold: 'n' }] }],
    },
    goal: 'n = 9',
    wrong: [{ if: 'n < 9', say: '{n} kilos are too light. The left side is still down.' }, { say: '{n} kilos are too heavy. The right side is down.' }],
    why: 'It is level at 9. Take 1 kilo off both sides: two boxes are 8, so one is 4.',
  },
  'x-triangle': {
    prompt: 'Give the triangle half the area of the box.',
    picture: {
      says: 'A box 8 wide and 4 high, with a triangle in it. Its base is the floor of the box.',
      values: { h: { from: 1, to: 4, step: 1, start: 2, name: 'Height of the triangle' } },
      draw: [
        { type: 'box', at: [0, 0], wide: 8, high: 4, color: 'gray' },
        { type: 'shape', places: [[0, 0], [8, 0], [5, 'h']], name: '{4 * h}', color: 'blue' },
        { type: 'point', at: [5, 'h'], hold: 'h' },
      ],
    },
    goal: '4 * h = 16',
    wrong: [{ say: 'It covers {4 * h} squares. The box has 32, so half is 16.' }],
    why: 'As high as the box, the triangle is always half of it, wherever its tip is.',
  },
  'x-average': {
    prompt: 'Give Sam as many goals as makes the average 5.',
    picture: {
      says: 'Goals of three players: Ana 4, Ben 3, and Sam, whom you can change.',
      values: { s: { from: 0, to: 12, start: 2, name: 'Goals of Sam' } },
      draw: [{ type: 'bars', bars: [{ name: 'Ana', value: 4 }, { name: 'Ben', value: 3 }, { name: 'Sam', value: 's', hold: 's' }] }, { type: 'sum', says: '(4 + 3 + {s}) ÷ 3 = {(7 + s) / 3}' }],
    },
    goal: '(7 + s) / 3 = 5',
    wrong: [{ say: 'All three have {7 + s} goals. For an average of 5 they need 3 × 5.' }],
    why: 'Three times 5 is 15. Ana and Ben have 7 of them, so Sam needs 8.',
  },
  'x-verb': {
    prompt: 'Tap the word that says what happens.',
    picture: { says: 'A sentence: The old dog sleeps.', draw: [{ type: 'sum', says: '[The] [old] [dog] [sleeps]', tap: 'w' }] },
    goal: 'w_4 = 1',
    wrong: [{ if: 'w_3 = 1', say: '"Dog" says who it is about. What does the dog do?' }, { say: 'That word tells us about the dog. What does the dog do?' }],
    why: '"Sleeps" is what happens, so it is the verb.',
  },
  'x-tickets': {
    prompt: 'How many visits cost the same at both pools?',
    picture: {
      says: 'Two pools. The blue one is 4 a visit. The pink one is 12 once and 1 a visit.',
      values: { n: { from: 1, to: 8, start: 1, name: 'Visits' } },
      draw: [
        { type: 'row', of: 'ticket', count: 'n', name: 'Visits', hold: 'n' },
        { type: 'bars', bars: [{ name: 'Blue pool', value: '4 * n', color: 'blue' }, { name: 'Pink pool', value: '12 + n', color: 'pink' }], unit: '€' },
      ],
    },
    goal: '4 * n = 12 + n',
    wrong: [{ say: 'For {n} visits the blue pool costs {4 * n} € and the pink one {12 + n} €.' }],
    why: 'Each visit the blue pool gains 3 € on the pink one. It is 12 € behind, so they meet after 4.',
  },
  'x-circuit': {
    prompt: 'Make the lamp light up.',
    picture: {
      says: 'A battery, two switches one after the other, and a lamp, in one loop.',
      draw: [
        { type: 'shape', places: [[0, 0], [8, 0], [8, 4], [0, 4]], color: 'ink' },
        { type: 'thing', what: 'battery', at: [4, 0] },
        { type: 'thing', what: 'switch', at: [2.5, 4], tap: 'a', name: 'A' },
        { type: 'thing', what: 'switch', at: [5.5, 4], tap: 'b', name: 'B' },
        { type: 'thing', what: 'lamp', at: [8, 2], on: 'a = 1 and b = 1', color: 'blue' },
      ],
    },
    goal: 'a = 1 and b = 1',
    wrong: [{ say: 'One switch is still open, so the loop has a gap.' }],
    why: 'In one loop the current passes every switch. One open switch stops all of it.',
  },
  'm-fraction': {
    prompt: 'Colour the same part of the second circle.',
    picture: {
      says: 'Two circles of one size. The first is cut into 3 parts, and 2 are coloured. The second is cut into 6.',
      draw: [
        { type: 'circle', at: [0, 0], r: 2, parts: 3, filled: 2, color: 'pink', name: '2/3' },
        { type: 'circle', at: [5, 0], r: 2, parts: 6, tap: 'n', name: '{n}/6' },
      ],
    },
    goal: 'n = 4',
    wrong: [{ if: 'n < 4', say: '{n} of the 6 parts cover less than the pink.' }, { say: '{n} of the 6 parts cover more than the pink.' }],
    why: 'Each third is as large as 2 sixths, so 2/3 = 4/6.',
  },
  'm-bars': {
    prompt: 'Make the blue bar as full as the pink one.',
    picture: {
      says: 'Two bars of one length. The pink one is cut into 4 parts, and 3 are full. The blue one is cut into 8.',
      values: { n: { from: 0, to: 8, start: 2, name: 'Full parts of the blue bar' } },
      draw: [
        { type: 'row', of: 'part', count: 4, filled: 3, name: '3/4', color: 'pink' },
        { type: 'row', of: 'part', count: 8, filled: 'n', hold: 'n', name: '{n}/8' },
      ],
    },
    goal: 'n = 6',
    wrong: [{ if: 'n < 6', say: '{n} eighths end before the pink does.' }, { say: '{n} eighths go past the pink.' }],
    why: 'One quarter is as long as 2 eighths, so 3 quarters are 6 eighths.',
  },
  'm-search': {
    prompt: 'You look for 30. 14 was too small. Where do you look next?',
    picture: {
      says: 'Seven sorted boxes hold 2, 5, 9, 14, 21, 30 and 38. The last three are still possible.',
      values: { m: { from: 1, to: 7, start: 4, name: 'Box looked at' } },
      draw: [{ type: 'row', count: 7, says: ['2', '5', '9', '14', '21', '30', '38'], filled: [5, 7], arrow: 'm', hold: 'm', color: 'pink' }],
    },
    goal: 'm = 6',
    wrong: [{ if: 'm < 5', say: 'Everything up to 14 is too small, so this box cannot hold 30.' }, { say: 'Look here, and as many as two boxes may be left. The middle leaves one at most.' }],
    why: 'The middle of the three boxes left halves what is still possible, and here it holds 30.',
  },
  'm-slope': {
    prompt: 'Make the line climb 2 for every 1 across.',
    picture: {
      says: 'A grid with a line from the corner. Its end can be moved.',
      values: { x: { from: 1, to: 6, start: 4, name: 'Across' }, y: { from: 0, to: 6, start: 2, name: 'Up' } },
      draw: [
        { type: 'grid', from: [0, 0], to: [6, 6] },
        { type: 'line', from: [0, 0], to: ['x', 'y'], hold: ['x', 'y'] },
      ],
    },
    goal: 'y = 2 * x',
    wrong: [{ say: 'Yours climbs {y} on {x} across. That is {y / x} for every 1.' }],
    why: 'Up divided by across is the slope. Here {y} ÷ {x} = 2.',
  },
  'm-chance': {
    prompt: 'It rains on half of all days. Make rain and a late bus happen on 30 of 100 days.',
    picture: {
      says: 'A square of 100 days. The lower half are the days with rain. A blue box in it are those on which the bus is late too.',
      values: { a: { from: 0, to: 10, start: 2, name: 'Late in 10' } },
      draw: [
        { type: 'grid', from: [0, 0], to: [10, 10] },
        { type: 'box', at: [0, 0], wide: 10, high: 5, color: 'pink' },
        { type: 'box', at: [0, 0], wide: 'a', high: 5, hold: 'a', name: '{5 * a}' },
      ],
    },
    goal: '5 * a = 30',
    wrong: [{ say: 'The blue box covers {5 * a} of the 100 days.' }],
    why: 'It is 5 high, so it must be 6 wide: half of 60 in 100 is 30 in 100.',
  },
  'm-sort': {
    prompt: 'The four boxes are sorted. Put 4 where it belongs.',
    picture: {
      says: 'Four boxes in a row hold 2, 3, 5 and 9. A box with 4 is above them.',
      values: { p: { from: 0, to: 4, start: 4, name: 'Place of the 4' } },
      draw: [
        { type: 'box', at: ['0.0 + 1.2 * max(0, min(1, 1 - p))', 0], wide: 1, high: 1, name: '2', color: 'ink' },
        { type: 'box', at: ['1.2 + 1.2 * max(0, min(1, 2 - p))', 0], wide: 1, high: 1, name: '3', color: 'ink' },
        { type: 'box', at: ['2.4 + 1.2 * max(0, min(1, 3 - p))', 0], wide: 1, high: 1, name: '5', color: 'ink' },
        { type: 'box', at: ['3.6 + 1.2 * max(0, min(1, 4 - p))', 0], wide: 1, high: 1, name: '9', color: 'ink' },
        { type: 'box', at: ['1.2 * p', 1.3], wide: 1, high: 1, name: '4', hold: 'p' },
      ],
    },
    goal: 'p = 2',
    wrong: [{ if: 'p < 2', say: 'The box to its right holds {if(p = 0, 2, 3)}, which is less than 4.' }, { say: 'The box to its left holds {if(p = 3, 5, 9)}, which is more than 4.' }],
    why: 'On its left stands 3, which is less. On its right stands 5, which is more. Nothing else has to move past it.',
  },
  'm-loop': {
    prompt: 'Run the loop until total is 10.',
    picture: {
      says: 'A loop adds i to total. i can be moved from 0 to 6, and total follows.',
      values: { i: { from: 0, to: 6, start: 1, name: 'i' } },
      draw: [
        { type: 'card', looks: 'code', lines: ['total = 0', 'for i in range(1, 7):', '    total = total + i'] },
        { type: 'ruler', from: [0, 0], to: [6, 0], low: 0, high: 6 },
        { type: 'point', at: ['i', 0], hold: 'i' },
        { type: 'bars', bars: [{ name: 'i', value: 'i', color: 'blue' }, { name: 'total', value: 'i * (i + 1) / 2', color: 'pink' }] },
      ],
    },
    goal: 'i * (i + 1) / 2 = 10',
    wrong: [{ say: 'With i at {i}, total is {i * (i + 1) / 2}.' }],
    why: 'Each run adds the next i: 1 + 2 + 3 + 4 = 10.',
  },
  'd-clock': {
    prompt: 'It is 10. Turn the hand 5 hours on.',
    picture: { says: 'A clock. Its hand is at 10, and can be turned.', values: { h: { from: 1, to: 12, start: 10, name: 'Hour' } }, draw: [{ type: 'dial', numbers: 12, hand: 'h', was: 10, hold: 'h' }] },
    goal: 'h = 3',
    wrong: [{ if: 'h = 5', say: 'That is the 5 itself. Start at 10 and go on 5.' }, { say: 'From 10, count 11, 12, 1 and on until you have gone 5.' }],
    why: 'After 12 the clock starts again at 1.\n10 + 5 − 12 = 3',
  },
  'd-fives': {
    prompt: 'Count on 7 from 0. Where do you stop?',
    picture: { says: 'A ring with the numbers 0 to 4, and a hand at 0 that can be turned.', values: { n: { from: 0, to: 4, name: 'Place' } }, draw: [{ type: 'dial', numbers: 5, first: 0, hand: 'n', hold: 'n' }] },
    goal: 'n = 2',
    wrong: [{ say: 'Five steps bring you back to 0. There are 2 more.' }],
    why: 'Once round is 5, and 2 are left.',
  },
  'd-robot': {
    prompt: 'Bring the robot to the ball.',
    picture: {
      says: 'A grid of 6 by 4 squares. A robot stands in the lower left square, a ball in the fifth square of the third line.',
      values: { x: { from: 1, to: 6, start: 1, name: 'Across' }, y: { from: 1, to: 4, start: 1, name: 'Up' } },
      draw: [{ type: 'grid', from: [0, 0], to: [6, 4] }, { type: 'thing', what: 'ball', at: [4.5, 2.5], size: 0.8, color: 'pink' }, { type: 'thing', what: 'robot', at: ['x - 0.5', 'y - 0.5'], size: 0.8, hold: ['x', 'y'] }],
    },
    goal: 'x = 5 and y = 3',
    wrong: [{ if: 'x != 5', say: 'Count the squares across. The ball is in the fifth.' }, { say: 'Count the squares up. The ball is in the third.' }],
    why: 'From its square it goes 4 to the right and 2 up.',
  },
}
