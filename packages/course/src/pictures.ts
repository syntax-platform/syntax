// A course's picture is one thing, sculpted by Syntax out of a drawing from game-icons.net. An AI says in plain words
// what it shows, "red guillotine", and here those words find a shape. Nothing is asked of another site while a course is
// made, and no AI draws, so a picture is never missing and never ugly.
import { COURSE_COLOURS, type CourseDoc } from './doc.js'
import { SHAPE_NAMES } from './shape-names.js'

type Colour = (typeof COURSE_COLOURS)[number]
/** What a sculpture is made of, the words that mean it, and the course colours it stands out on. */
const STUFF: Record<string, { words: string; on: Colour[] }> = {
  white: { words: 'white silver grey gray black marble', on: ['blue', 'violet', 'rose', 'green', 'teal', 'indigo', 'orange', 'coral', 'plum', 'sky', 'emerald', 'amber'] },
  gold: { words: 'gold golden yellow brass bronze', on: ['violet', 'blue', 'teal', 'indigo', 'plum', 'emerald', 'sky', 'rose'] },
  red: { words: 'red pink crimson scarlet', on: ['blue', 'teal', 'indigo', 'sky', 'amber', 'emerald', 'violet'] },
  green: { words: 'green', on: ['violet', 'indigo', 'coral', 'plum', 'amber', 'rose', 'blue'] },
  blue: { words: 'blue purple', on: ['orange', 'coral', 'amber', 'rose', 'plum', 'emerald'] },
  brown: { words: 'brown orange copper wooden', on: ['sky', 'teal', 'blue', 'indigo', 'violet', 'emerald'] },
}
const stuffByWord = new Map(Object.entries(STUFF).flatMap(([stuff, { words }]) => words.split(' ').map(word => [word, stuff] as const)))

/** What people call a shape whose own name is longer, odder or another. */
export const ALSO: Record<string, string> = {
  'alarm-clock': 'clock', 'amphora': 'urn, vase, jar, greek vase, clay pot, clay jar', 'amplitude': 'sine wave, waveform, seismograph, audio wave', 'arch-bridge': 'arch, arched bridge, stone bridge',
  'artillery-shell': 'shell casing', 'asteroid': 'meteor, meteorite', 'atom': 'nucleus, electron, proton', 'bandage-roll': 'gauze, gauze roll', 'banknote': 'money, bill, dollar, paper money', 'barracks-tent': 'army tent',
  'basketball-ball': 'basketball', 'basketball-basket': 'hoop, basketball hoop, backboard, basketball net', 'battery-pack': 'battery, batteries', 'battle-tank': 'tank, army tank, military tank', 'bear-head': 'bear',
  'beehive': 'hive', 'big-egg': 'egg', 'big-wave': 'wave, tsunami', 'bow-arrow': 'bow, archery bow, longbow', 'bread': 'baguette, loaf, bread loaf, sourdough loaf, loaf of bread, sourdough',
  'breaking-chain': 'broken chain, broken shackle, chain, chain link, linked chain', 'broad-dagger': 'dagger', 'brodie-helmet': 'soldier helmet, army helmet, steel helmet', 'bubbles': 'bubble', 'bull-horns': 'bull',
  'camping-tent': 'tent', 'candle-light': 'candle', 'canned-fish': 'sardine tin', 'car-wheel': 'wheel, tire, tyre', 'caravel': 'ship, sailing ship', 'chart': 'line graph, stock chart, line chart, stock market chart',
  'cheese-wedge': 'cheese, cheese wheel', 'chess-bishop': 'bishop, bishop piece', 'chess-king': 'king, king piece', 'chess-knight': 'knight, knight piece, chess piece, chess', 'chess-pawn': 'pawn',
  'chess-queen': 'queen, queen piece', 'chess-rook': 'rook, rook piece', 'chocolate-bar': 'chocolate, chocolate block', 'circuitry': 'circuit board, motherboard, breadboard, circuit, resistor, transistor', 'city-car': 'car',
  'clockwork': 'clock gear, pocket watch gear', 'coffee-beans': 'coffee bean, coffee', 'coffee-mug': 'mug, cup, teacup', 'coffee-pot': 'french press, coffee press', 'cog': 'gear, cog, cogwheel, gear assembly, gears, gear wheel',
  'coliseum': 'colosseum, amphitheatre', 'comet-spark': 'comet, shooting star', 'commercial-airplane': 'plane, aeroplane, jet, aircraft, airplane', 'cooking-pot': 'pot, stockpot, dutch oven, casserole',
  'cotton-flower': 'cotton, cotton boll', 'cpu': 'chip, computer chip, silicon chip, processor chip, silicon wafer', 'crossed-bones': 'bone', 'crossed-swords': 'fencing sword',
  'crystal-growth': 'crystal, quartz, quartz crystal, salt crystal', 'cut-diamond': 'gem, jewel, ruby, diamond, sapphire', 'dart': 'dartboard', 'database': 'cylinder, hard drive, database cylinder', 'desk-lamp': 'lamp',
  'dial-padlock': 'cipher wheel, enigma rotor, combination lock', 'dinosaur-bones': 'dinosaur skull, dinosaur bone, dinosaur skeleton', 'dinosaur-rex': 'dinosaur, t rex, tyrannosaurus',
  'direction-sign': 'signpost, road sign, street sign', 'dna1': 'dna, helix, double helix, dna helix, dna strand, chromosome', 'domino-tiles': 'domino', 'dough-roller': 'rolling pin',
  'drakkar': 'longship, viking ship, viking longship', 'drama-masks': 'theatre mask, theater mask, comedy mask, tragedy mask', 'drop': 'droplet, water drop, water droplet, raindrop, water, oil drop',
  'drum-kit': 'drumstick, cymbal, hi hat, snare drum, bass drum, drum set', 'dutch-bike': 'bicycle, bike, bicycle wheel', 'earth-america': 'earth, planet earth', 'earth-crack': 'fault line, fault crack, fault',
  'easel': 'canvas, painting, blank canvas', 'empty-chessboard': 'chessboard, checkerboard, chess board', 'empty-metal-bucket': 'bucket, pail', 'envelope': 'letter, sealed letter',
  'erlenmeyer': 'flask, beaker, conical flask, chemistry flask, glass flask', 'eyeball': 'eye', 'f-clef': 'bass clef', 'family-house': 'house, home', 'files': 'cabinet, filing cabinet, file folder, folder, filing tray',
  'film-spool': 'film reel, reel, movie reel, tape reel', 'finger-print': 'fingerprint', 'flame': 'fire, candle flame', 'flat-hammer': 'hammer, claw hammer, mallet', 'flour': 'flour bag, flour sack, flour cloud, flour pile',
  'flying-flag': 'flag, national flag, tricolor flag, tricolour flag', 'fountain-pen': 'calligraphy pen', 'full-pizza': 'pizza', 'g-clef': 'treble clef, clef', 'galaxy': 'nebula, spiral', 'gamepad': 'controller, game controller',
  'gas-stove': 'stove, oven, cooker', 'gavel': 'judge gavel', 'gloves': 'glove', 'gold-bar': 'gold ingot, ingot', 'gold-stack': 'gold bars', 'goose': 'canada goose', 'grain-bundle': 'wheat sheaf, wheat bundle, sheaf',
  'grand-piano': 'piano', 'grapes': 'grape, grape cluster, bunch of grapes', 'great-pyramid': 'pyramid, limestone pyramid', 'greek-temple': 'temple, parthenon', 'guitar': 'ukulele, lute, guitar body',
  'h2o': 'carbon chain, benzene ring, hydrocarbon, polymer strand, molecule, ball and stick model, water molecule', 'hand-saw': 'saw', 'handheld-fan': 'folding fan', 'hanging-sign': 'shop sign, open sign, storefront sign',
  'heart-organ': 'heart, human heart, heart muscle', 'histogram': 'bar chart, bar graph, graph', 'honey-jar': 'honey', 'horse-head': 'horse', 'ice-cubes': 'ice', 'iceberg': 'glacier',
  'ionic-column': 'column, pillar, greek column, roman column', 'jack-plug': 'network cable, ethernet cable, audio cable, cable', 'jigsaw-piece': 'puzzle, puzzle piece', 'joystick': 'arcade cabinet, arcade stick',
  'kitchen-tap': 'tap, faucet', 'laurels': 'laurel wreath, wreath', 'light-projector': 'spotlight, stage light', 'lightning-storm': 'lightning, lightning bolt, storm cloud, thundercloud', 'linden-leaf': 'leaf',
  'logic-gate-and': 'logic gate, and gate', 'mason-jar': 'glass jar, spice jar', 'measure-tape': 'tape measure, measuring tape', 'meat-cleaver': 'knife, chef s knife, knife block, chef knife, cleaver, kitchen knife',
  'mechanical-arm': 'robot arm, robotic arm', 'minerals': 'mineral, obsidian', 'mirror-mirror': 'mirror', 'moka-pot': 'espresso machine, coffee machine, espresso maker', 'mountains': 'mountain',
  'musical-notes': 'music note, note, musical note', 'musical-score': 'sheet music, music stand, sheet music stand', 'musket': 'rifle', 'nautilus-shell': 'shell, seashell, mollusk shell',
  'nuclear-plant': 'cooling tower, reactor, reactor core, nuclear reactor', 'oak': 'tree', 'open-palm': 'palm', 'paddles': 'oar, paddle', 'paint-brush': 'brush, paintbrush, watercolour brush, ink brush',
  'palette': 'paint palette, colour wheel, color wheel, paint pan, paint swatch, color swatch', 'papers': 'paper, sheet of paper, paper sheet, litmus paper', 'parmecia': 'cell, amoeba, bacteria, microbe',
  'pc': 'computer, monitor, computer screen, terminal screen, monitor screen', 'pencil-ruler': 'ruler, set square, protractor, triangle ruler, right triangle', 'pendulum-swing': 'pendulum, collision pendulum',
  'pestle-mortar': 'mortar, mortar and pestle', 'philosopher-bust': 'bust, marble bust, statue', 'photo-camera': 'camera, camera lens, shutter button', 'piano-keys': 'piano key, piano keyboard', 'pie-chart': 'pie graph',
  'pie-slice': 'pie, slice of pie', 'pipes': 'pipe', 'plant-seed': 'seed', 'pocket-radio': 'radio', 'portrait': 'picture frame, painted portrait', 'post-stamp': 'stamp', 'pulley-hook': 'pulley', 'pumpkin': 'squash',
  'queen-crown': 'crown', 'quill-ink': 'quill, quill pen, inkwell, ink bottle, ink pot', 'race-car': 'racing car', 'radar-dish': 'radar, satellite dish, antenna', 'raining': 'rain, rain cloud', 'ringed-planet': 'planet, saturn',
  'ringing-bell': 'bell', 'rock': 'stone, boulder, pumice', 'rolled-cloth': 'silk cloth, silk, cloth, silk roll, fabric', 'rolling-dices': 'dice, die', 'rope-coil': 'rope, lasso rope, knotted rope', 'rotary-phone': 'telephone',
  'running-shoe': 'shoe, sneaker, cleat', 'sailboat': 'boat, sailing boat, sail, boat sail', 'saucepan': 'pan, frying pan, skillet', 'scales': 'scale, balance, balance scale, scale of justice, weighing scale',
  'scroll-unfurled': 'scroll, parchment, parchment scroll, papyrus scroll, form, tax form, treaty, certificate, constitution, stock certificate, document, receipt, contract, treaty scroll', 'server-rack': 'server',
  'sewing-string': 'thread, spool, thread spool, needle and thread, sewing thread', 'shiny-apple': 'apple', 'sitting-dog': 'dog, dog collar, leash, dog leash', 'smartphone': 'phone, mobile phone',
  'smoking-volcano': 'volcano, erupting volcano, lava, volcanic rock', 'snake': 'python, snake skin, cobra', 'snowflake-1': 'snowflake', 'soccer-ball': 'football', 'solar-power': 'solar panel', 'sound-waves': 'sound wave',
  'space-suit': 'spacesuit', 'speedometer': 'gauge, dial gauge, pressure gauge', 'sperm-whale': 'whale', 'spider-web': 'cobweb', 'steam-locomotive': 'train, locomotive, steam engine, steam train',
  'sticking-plaster': 'bandage, cross bandage, plaster, band aid', 'stone-pile': 'rubble', 'stone-tablet': 'clay tablet, rune stone, runestone', 'stone-throne': 'throne', 'stone-tower': 'castle tower, bastille tower, bastille',
  'strongbox': 'safe, vault', 'sun-cloud': 'cloud', 'sunflower': 'flower, petal, flowers', 'swimfins': 'swim fin, flipper', 'tennis-racket': 'racket, racquet', 'test-tubes': 'test tube',
  'theater-curtains': 'curtain, stage curtain, velvet drape, stage, velvet curtain', 'thermometer-hot': 'thermometer', 'toggles': 'switch, toggle switch, light switch', 'top-hat': 'hat',
  'traffic-lights-red': 'traffic light, stoplight', 'treasure-map': 'map, topographic map, contour map', 'tree-branch': 'branch', 'tree-roots': 'root', 'trench-spade': 'shovel, spade', 'tribal-mask': 'african mask',
  'triceratops-head': 'triceratops', 'tropical-fish': 'fish', 'two-coins': 'coin', 'usb-key': 'usb drive', 'vintage-robot': 'robot', 'virus': 'bacteriophage, virion', 'vortex': 'whirlpool, black hole, wormhole, hole',
  'vote': 'ballot box, ballot, voting booth', 'water-bottle': 'bottle', 'water-mill': 'water wheel, waterwheel', 'wheat': 'wheat stalk, wheat ear', 'wifi-router': 'router, modem',
  'wire-coil': 'wire, copper wire, copper coil, coil', 'wolf-head': 'wolf', 'wool': 'yarn ball, ball of yarn, wool skein, knitting needle, wool ball, skein', 'tooth': 'teeth, molar', 'aztec-calendar-sun': 'sun stone, aztec calendar', 'fishing-pole': 'fishing rod', 'onigori': 'rice ball', 'fleur-de-lys': 'fleur de lis', 'fetus': 'baby, unborn baby', 'skateboard': 'skateboard deck, skateboard truck', 'cake-slice': 'cake, layer cake', 'juggling-clubs': 'juggling, juggling club, juggling pin, juggling ball', 'compact-disc': 'vinyl record, vinyl, record, vinyl disc', 'coins-pile': 'coin stack, stack of coins, pile of coins', 'sun': 'sunlight, sun disc', 'flashlight': 'torch, pocket torch', 'torch': 'olympic torch, flaming torch, burning torch', 'shop': 'storefront, market stall, shop front',
}
/** They stand for learning itself, so for every course and for none. */
const ANY_COURSE = new Set('book notebook textbook pencil pen brain bulb rocket star certificate diploma trophy checkmark teacher student school magnifier'.split(' '))
/** Another word before one of these makes another thing of it: a logic gate is no gate, and a cooling tower no tower. */
const VAGUE = new Set('arch ball bar block board bottle bow box branch button cable card cell chain chart cup dial drop egg field form frame gate glass graph grid hand head hole house key king knot lens letter light line machine map mask mirror needle note pack pan paper piece pin plane plate pole queen ring road rock root scale screen seal shell sign spring stack stage stamp stone strip switch table tablet tank tape tower tree tube wave wheel wire cylinder container shape stick bridge torch pipe watch'.split(' '))
/** These before a thing leave it what it is, and so do the last ones after it. */
const PLAIN = new Set('old ancient antique vintage big small tall large little round open closed leather iron steel metal glass stone clay paper plastic roman greek egyptian viking medieval ocean sea human children child toy broken cracked fallen tangled bright shiny ceramic giant heavy a an the of with'.split(' '))
const AFTER = new Set('figurine model statue sculpture symbol toy icon coiled field plant'.split(' '))

const single = (word: string) => word.replace(/(?<=[a-z]{2}[^s])s$/, '')
const wordsOf = (text: string) => text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(single)
let read: Map<string, string> | undefined
/** Every way to say a shape. What people mean by a word goes before a shape that happens to have it as its name. */
const shapes = () => (read ??= new Map([
  ...SHAPE_NAMES.trim().split('\n').filter(name => !ANY_COURSE.has(wordsOf(name).at(-1)!)).map(name => [wordsOf(name).join(' '), name] as const),
  ...Object.entries(ALSO).flatMap(([shape, also]) => also.split(', ').map(one => [wordsOf(one).join(' '), shape] as const)),
]))

/** The shape these words say: all of them, or without what may be left out. */
function shapeFor(words: string[], loosely: boolean): string | undefined {
  while (words.length > 1 && AFTER.has(words.at(-1)!) && !shapes().has(words.join(' '))) words = words.slice(0, -1)
  for (let from = 0; from < words.length; from++) {
    const thing = words.slice(from), left = words.slice(0, from)
    if (left.some(word => !PLAIN.has(word)) && (!loosely || (thing.length === 1 && VAGUE.has(thing[0]!)))) continue
    const shape = shapes().get(thing.join(' '))
    if (shape) return shape
  }
}

export const PICTURE_ASK = 'five things its picture could show, best first, as a list. Each is a thing you can touch or see, in one to three plain words with its colour in front: "gold anchor", "white lighthouse". Things people think of for this subject and for no other. An idea you cannot touch borrows a thing that shows it: an arch bridge for curves. Colours: white, gold, red, green, blue, brown. No book, brain, light bulb, pencil, rocket or star, no words, no people.'

/** The first thing said that Syntax can sculpt, as a course keeps it: "guillotine-in-red". One it has exactly comes before one it has nearly. */
export function pictureFor(said: readonly string[]): string | undefined {
  for (const loosely of [false, true]) for (const one of said) {
    // "red ball in mid-air" shows a ball.
    const words = wordsOf(one.split(/ (?:in|on|with|mid|over|against|from)\b/)[0]!)
    const stuff = stuffByWord.get(words.find(word => stuffByWord.has(word)) ?? '') ?? 'white'
    const shape = shapeFor(words.filter(word => !stuffByWord.has(word)), loosely)
    if (shape) return `${shape}-in-${stuff}`
  }
}

/** A picture and a colour it stands out on. Two courses with one picture still differ, by their names. */
export function lookFor(said: readonly string[], name: string): Pick<CourseDoc, 'picture' | 'colour'> {
  const picture = pictureFor(said)
  if (!picture) return {}
  const { on } = STUFF[picture.slice(picture.lastIndexOf('-') + 1)]!
  let sum = 7
  for (const char of name) sum = (sum * 31 + char.codePointAt(0)!) >>> 0
  return { picture, colour: on[sum % on.length]! }
}
