// A course's picture is one thing, sculpted by Syntax out of an openly licensed drawing. An AI says in plain words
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
  'artillery-shell': 'shell casing', 'asteroid': 'meteor, meteorite', 'atom': 'electron, proton', 'bandage-roll': 'gauze, gauze roll', 'banknote': 'money, bill, dollar, paper money', 'barracks-tent': 'army tent',
  'basketball-ball': 'basketball', 'basketball-basket': 'basketball hoop, backboard, basketball net', 'battery-pack': 'battery, batteries', 'battle-tank': 'tank, army tank, military tank', 'bear-head': 'bear',
  'beehive': 'hive', 'big-egg': 'egg', 'big-wave': 'wave, tsunami', 'bow-arrow': 'bow, archery bow, longbow', 'bread': 'baguette, loaf, bread loaf, sourdough loaf, loaf of bread, sourdough',
  'breaking-chain': 'broken chain, broken shackle, chain, chain link, linked chain', 'broad-dagger': 'dagger', 'brodie-helmet': 'soldier helmet, army helmet, steel helmet', 'bubbles': 'bubble', 'bull-horns': 'bull',
  'camping-tent': 'tent', 'candle-light': 'candle', 'canned-fish': 'sardine tin', 'car-wheel': 'wheel, tire, tyre', 'caravel': 'ship, sailing ship', 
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
  'easel': 'canvas, painting, blank canvas', 'empty-chessboard': 'chessboard, checkerboard, chess board', 'empty-metal-bucket': 'bucket, pail', 'envelope': 'sealed letter, love letter',
  'erlenmeyer': 'flask, beaker, conical flask, chemistry flask, glass flask', 'eyeball': 'eye', 'f-clef': 'bass clef', 'family-house': 'house, home', 'files': 'cabinet, filing cabinet, file folder, folder, filing tray',
  'film-spool': 'film reel, reel, movie reel, tape reel', 'finger-print': 'fingerprint', 'flame': 'fire, candle flame', 'flat-hammer': 'hammer, claw hammer, mallet', 'flour': 'flour bag, flour sack, flour cloud, flour pile',
  'flying-flag': 'flag, tricolor flag, tricolour flag', 'fountain-pen': 'calligraphy pen', 'full-pizza': 'pizza', 'g-clef': 'treble clef, clef', 'galaxy': 'nebula, spiral', 'gamepad': 'controller, game controller',
  'gas-stove': 'stove, oven, cooker', 'gavel': 'judge gavel', 'gloves': 'glove', 'gold-bar': 'gold ingot, ingot', 'gold-stack': 'gold bars', 'goose': 'canada goose', 'grain-bundle': 'wheat sheaf, wheat bundle, sheaf',
  'grand-piano': 'piano', 'grapes': 'grape, grape cluster, bunch of grapes', 'great-pyramid': 'pyramid, limestone pyramid', 'greek-temple': 'temple, parthenon', 'guitar': 'ukulele, lute, guitar body',
  'h2o': 'carbon chain, benzene ring, hydrocarbon, polymer strand, molecule, ball and stick model, water molecule', 'hand-saw': 'saw', 'handheld-fan': 'folding fan', 'hanging-sign': 'shop sign, open sign, storefront sign',
  'heart-organ': 'heart, heart organ, human heart, heart muscle', 'histogram': 'bar chart, bar graph, graph', 'honey-jar': 'honey', 'horse-head': 'horse', 'ice-cubes': 'ice', 'iceberg': 'glacier',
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
  'compass': 'compass rose', 'cricket-bat': 'cricket', 'sewing-needle': 'needle, embroidery needle, hand needle, needle eye', 'clockwise-rotation': 'looping arrow, loop arrow, circular arrow', 'chat-bubble': 'speech bubble, conversation bubble',
  // The signs a subject is written with, and the plain things that came with them.
  'application-outline': 'browser window, browser frame, web page, webpage, app window, code window', 'arrow-top-right-thick': 'arrow, vector arrow, diagonal arrow, straight arrow, force arrow', 'axis-arrow': 'coordinate axes, axes, x y axes, three axes', 'chart-line': 'graph axes, graph paper, coordinate grid, coordinate plane',
  'finance': 'candlestick chart, stock candlestick, share price chart', 'currency-usd': 'dollar sign', 'currency-eur': 'euro, euro sign', 'currency-gbp': 'pound sign', 'currency-jpy': 'yen, yen sign, yuan', 'currency-inr': 'rupee, rupee sign', 'currency-btc': 'bitcoin, bitcoin coin',
  'gate-not': 'not gate, inverter', 'gate-or': 'or gate', 'gate-xor': 'xor gate', 'map-marker': 'map pin, location pin, map marker', 'power': 'power button, on off button', 'robot': 'robot head, chatbot, bot', 'server': 'server stack', 'slash-forward': 'forward slash, slash', 'swim': 'swimmer', 'wifi': 'wi fi, wifi wave, wireless',
  'periodic-table': 'element table, periodic tile, element tile', 'donut': 'torus, doughnut', 'viking-helmet': 'horned helmet', 'trojan-horse': 'wooden horse', 'river': 'winding river, stream', 'earth-africa-europe': 'africa globe',
  'percent': 'percentage', 'division': 'divide', 'plus-thick': 'plus, addition', 'cross-mark': 'multiply, times, multiplication, multiplication cross, x mark', 'plus-minus-variant': 'plus minus', 'equal': 'equals', 'function-variant': 'fx', 'variable': 'x, algebra x, variable x, x variable',
  'square-root': 'root, radical', 'math-integral': 'integral, integral curve', 'math-sin': 'sin, sine', 'math-cos': 'cos, cosine', 'math-tan': 'tan, tangent', 'math-log': 'log, logarithm', 'pi': 'pi letter, greek pi', 'sigma': 'sum, summation, capital sigma', 'delta': 'greek delta',
  'exponent': 'power, superscript, x squared, squared, x squared symbol, small two, raised number', 'decimal': 'decimal point, decimal number', 'matrix': 'matrix grid, matrix bracket, number matrix', 'set-center': 'venn diagram, overlapping circle, overlapping ring', 'set-none': 'ring pair, linked ring, interlocking ring', 'math-compass': 'drawing compass, drafting compass, pair of compass, geometry compass, compass and pencil, compass tool',
  'angle-right': 'right angle', 'angle-acute': 'angle, acute angle', 'chart-bell-curve': 'bell curve, normal curve, normal distribution, distribution curve', 'chart-scatter-plot': 'scatter plot, scatter chart, scatter graph', 'chart-timeline-variant': 'trend line', 'set-square': 'triangle ruler, right triangle, set square, triangle square',
  'sphere': 'ball shape', 'code-tags': 'angle bracket, code bracket, html tag, code tag, markup bracket, markup tag, tag bracket, closing tag, opening tag', 'code-braces': 'curly brace, curly bracket, brace, curly brace pair', 'code-brackets': 'square bracket, bracket', 'code-parentheses': 'parenthesis, parentheses, round bracket', 'code-json': 'json',
  'console': 'terminal, terminal window, command prompt, command line, terminal prompt, code terminal, terminal cursor', 'source-branch': 'branch line, git branch, branching line, forked branch, branch diagram, branching path', 'source-merge': 'merge line', 'source-fork': 'forked path, fork line', 'regex': 'asterisk, dot asterisk, wildcard, dot star', 'graph': 'binary tree, decision tree, factor tree, syntax tree, component tree, probability tree, linked list, linked node, neural network, neural, neuron, node graph, tree diagram, node, node diagram, network graph, node network, layered node, connected node',
  'sitemap': 'family tree, phylogenetic tree, food web, flowchart, hierarchy, org chart, flow chart, organisation chart', 'table-large': 'grid table, pivot table, data table, spreadsheet, cell grid, spreadsheet grid, table grid, database table', 'grid': 'number grid, logic grid, sudoku grid, puzzle grid, empty grid, sudoku, square grid', 'at': 'at sign', 'pound': 'hashtag, hash, hash sign, number sign', 'bug': 'software bug, computer bug',
  'cursor-default': 'mouse cursor, mouse pointer, arrow cursor, cursor arrow, cursor, pointer', 'link-variant': 'hyperlink, web link', 'desktop-tower': 'server tower, pc tower, computer tower', 'web': 'wireframe globe, web globe, internet globe', 'toggle-switch': 'slider switch',
  'comma': 'comma mark', 'exclamation-thick': 'exclamation mark, exclamation point, exclamation', 'format-quote-close': 'quotation mark, speech mark, quote mark, quote', 'format-pilcrow': 'paragraph mark, pilcrow', 'format-section': 'section sign, section mark, paragraph sign', 'format-letter-case': 'letter, letter pair, serif letter, font letter, type letter',
  'format-bold': 'bold letter', 'format-list-numbered': 'numbered list, ordered list', 'syllabary-hiragana': 'hiragana, hiragana character, hiragana letter, japanese character, japanese letter', 'syllabary-katakana': 'katakana, katakana character', 'syllabary-hangul': 'hangul, hangul character, hangul letter, korean letter, korean character, hangul block, hangul syllable',
  'abjad-arabic': 'arabic letter, arabic script, arabic calligraphy, arabic character', 'abjad-hebrew': 'hebrew letter, aleph', 'alphabet-greek': 'greek letter, alpha, alpha letter, greek alpha, alpha beta', 'alphabet-cyrillic': 'cyrillic letter, russian letter, cyrillic character', 'alphabet-latin': 'latin letter, alphabet letter',
  'abugida-devanagari': 'devanagari letter, devanagari, hindi letter, devanagari character, devanagari script, sanskrit letter', 'abugida-thai': 'thai letter, thai character, thai script', 'ideogram-cjk': 'chinese character, kanji, kanji character, hanzi, hanzi character', 'translate': 'translation',
  'music-accidental-sharp': 'sharp, sharp sign, music sharp', 'music-accidental-flat': 'flat, flat sign, music flat', 'music-accidental-natural': 'natural sign', 'music-clef-alto': 'alto clef', 'music-note-eighth': 'eighth note, quaver', 'music-note-quarter': 'quarter note, crotchet', 'music-note-half': 'half note, minim', 'music-rest-quarter': 'quarter rest, music rest, rest',
  'guitar-pick': 'plectrum, pick', 'record-player': 'turntable, record turntable, dj turntable', 'amplifier': 'guitar amp, amp, amplifier speaker', 'instrument-triangle': 'musical triangle', 'cassette': 'cassette tape, mixtape', 'badminton': 'shuttlecock, badminton birdie, birdie', 'billiards': 'eight ball, pool ball, billiard ball', 'bowling': 'bowling ball',
  'curling': 'curling stone, curling rock', 'diving-snorkel': 'snorkel, snorkel mask, diving mask, dive mask, swim mask', 'dumbbell': 'weight, barbell', 'fencing': 'fencing sword, fencing foil, epee', 'flag-checkered': 'checkered flag, chequered flag, racing flag, finish flag', 'golf': 'golf flag, golf hole, golf pin', 'hockey-puck': 'puck', 'hockey-sticks': 'hockey stick',
  'jump-rope': 'skipping rope', 'rugby': 'rugby ball', 'shoe-ballet': 'pointe shoe, ballet slipper, ballet shoe', 'skate': 'ice skate', 'ski': 'skier, skiing', 'surfing': 'surfboard, surfer, surf board', 'soccer-field': 'football pitch, soccer pitch, football field, pitch', 'table-tennis': 'ping pong paddle, table tennis bat, ping pong bat, table tennis paddle, ping pong racket',
  'yoga': 'yoga pose, yoga mat', 'karate': 'karate kick, karate belt', 'weight-lifter': 'weightlifter', 'lifebuoy': 'life ring, life preserver, life buoy, lifesaver', 'bowl-mix': 'mixing bowl, mixing bowl and spoon, bowl, wooden bowl, porcelain bowl, singing bowl', 'candy': 'sweet, wrapped candy', 'chili-mild': 'chili pepper, chilli, chili, chilli pepper, hot pepper',
  'coffee-maker': 'espresso machine, coffee machine, espresso maker', 'egg-fried': 'fried egg', 'food-croissant': 'croissant', 'food-drumstick': 'chicken leg, chicken drumstick, chicken', 'food-steak': 'steak, meat', 'food-turkey': 'roast turkey, turkey, roast chicken', 'fruit-citrus': 'lemon slice, orange slice, citrus, lime, lemon wedge', 'fruit-pear': 'pear',
  'fruit-cherries': 'cherry, cherries', 'fruit-watermelon': 'watermelon, watermelon slice', 'glass-cocktail': 'cocktail glass, martini glass, cocktail, coupe glass', 'glass-flute': 'champagne flute, champagne glass', 'grill': 'barbecue, bbq, charcoal grill, kettle grill, barbecue grill, bbq grill, barbeque', 'ice-cream': 'ice cream cone', 'kettle-steam': 'boiling kettle, steaming kettle',
  'muffin': 'cupcake', 'pasta': 'pasta plate, spaghetti, plate of pasta, pasta fork', 'pot-steam': 'boiling pot, steaming pot, soup pot, hot pot', 'rice': 'rice bowl, bowl of rice, ramen bowl, noodle bowl, ramen', 'shaker': 'salt shaker, pepper shaker, salt, salt cellar', 'silverware': 'fork and spoon, cutlery, spoon and fork', 'tea': 'tea cup, tea bag, cup of tea',
  'hard-hat': 'safety helmet, construction helmet, builder helmet, hardhat, construction hat', 'nut': 'hex nut, steel nut', 'screw-lag': 'screw, wood screw, metal screw', 'spirit-level': 'bubble level, carpenter level, carpenter s level, level', 'wheel-barrow': 'wheelbarrow', 'pipe-valve': 'valve wheel, shut off valve, valve handle', 'pipe': 'drain pipe, water pipe, pipe elbow',
  'ruler-square': 'carpenter square, carpenter s square, try square, framing square, l square', 'paper-roll': 'toilet roll, toilet paper, receipt roll', 'format-paint': 'paint roller', 'palette-swatch': 'colour swatch, color swatch, paint swatch, colour chip, color chip, fabric swatch', 'spray': 'spray can, spray paint, spray paint can, aerosol can', 'content-cut': 'scissors, scissor, pair of scissors, barber scissors, sewing scissors',
  'scissors-cutting': 'fabric scissors, cutting scissors', 'fountain-pen-tip': 'pen nib, nib, fountain pen nib, nib pen, ink pen, fountain pen', 'blood-bag': 'blood donation', 'ear-hearing': 'ear, human ear', 'face-mask': 'surgical mask, medical mask', 'hand-wash': 'hand washing, soap', 'iv-bag': 'iv drip, drip bag', 'medical-bag': 'first aid cross, medical cross, first aid box, medical kit, first aid kit, doctor bag, doctor s bag',
  'needle': 'syringe, vaccine, insulin syringe, insulin needle, insulin pen, vaccine syringe', 'bottle-tonic-plus': 'medicine bottle, pill bottle, vitamin bottle', 'heart-pulse': 'heart monitor, heart rate monitor, heartbeat, heartbeat line, heart rate, pulse line', 'scale-bathroom': 'bathroom scale', 'wheelchair-accessibility': 'wheelchair, access sign, wheelchair symbol, accessibility', 'bandage': 'plaster, band aid, crossed bandage, sticking plaster, adhesive bandage',
  'baby-carriage': 'pram, stroller, buggy, baby pram, baby buggy', 'eye': 'human eye', 'ear-hearing-loop': 'hearing aid', 'cross': 'christian cross, latin cross, wooden cross', 'dharmachakra': 'dharma wheel, prayer wheel', 'khanda': 'sikh khanda', 'mosque': 'minaret, mosque dome', 'om': 'aum', 'temple-buddhist': 'pagoda, buddhist temple, torii gate, torii', 'temple-hindu': 'hindu temple',
  'star-crescent': 'crescent, crescent and star, crescent moon and star, star and crescent, crescent symbol', 'star-david': 'star of david, jewish star', 'flower-tulip': 'tulip', 'flower-poppy': 'blossom, cherry blossom, poppy', 'tsunami': 'tidal wave, tsunami wave', 'weather-tornado': 'tornado, twister', 'weather-hurricane': 'hurricane, cyclone, hurricane swirl',
  'weather-lightning': 'storm cloud, thunder cloud, thundercloud', 'chef-hat': 'chef s hat, chef hat, toque', 'glasses': 'spectacles, eyeglasses, reading glasses', 'hat-fedora': 'fedora', 'iron': 'clothes iron, steam iron', 'iron-board': 'ironing board', 'shoe-heel': 'high heel, stiletto', 'tshirt-crew': 't shirt, tshirt, shirt',
  'cash-register': 'till, shop till', 'credit-card': 'bank card, debit card, plastic card, payment card', 'hand-coin': 'coin in hand', 'receipt-text': 'receipt, bill, shop receipt, till receipt, paper receipt, invoice', 'cards-playing-spade': 'playing card, ace of spade, ace card, card', 'poker-chip': 'casino chip, chip stack', 'cart': 'shopping cart, shopping trolley, trolley',
  'shopping': 'shopping bag', 'gift': 'gift box, present, wrapped gift', 'package-variant-closed': 'cardboard box, parcel, package, shipping box, delivery box, crate, wooden crate', 'dolly': 'hand truck, sack truck', 'truck-trailer': 'trailer', 'truck-cargo-container': 'delivery truck, lorry, cargo truck, freight truck, freight container', 'ferry': 'ferry boat, passenger ship',
  'moped': 'vespa, motor scooter', 'motorbike': 'motorcycle', 'bicycle': 'bike, road bike', 'engine': 'car engine, motor', 'piston': 'engine piston', 'car-shift-pattern': 'gear stick, gear shift, shift knob', 'steering': 'steering wheel', 'traffic-light': 'stoplight', 'parking': 'parking sign',
  'sign-yield': 'yield sign, give way sign', 'road-variant': 'road, highway, asphalt road', 'gas-station': 'petrol pump, gas pump, fuel pump', 'seatbelt': 'seat belt', 'eiffel-tower': 'eiffel, paris tower', 'city': 'skyscraper, office building, city skyline', 'pier-crane': 'harbour crane, port crane, dock crane, cargo crane', 'town-hall': 'school building, city hall',
  'silo': 'grain silo', 'hydro-power': 'turbine, water turbine', 'transmission-tower': 'pylon, power line, electricity pylon, power tower', 'solar-panel': 'solar cell', 'power-plug': 'plug, electric plug, electrical plug, wall plug', 'power-socket-us': 'plug socket, power socket, wall outlet, power outlet, electrical outlet, wall socket, socket, outlet',
  'light-switch': 'switch, wall switch', 'fuse': 'electrical fuse', 'fan': 'propeller, ship propeller, electric fan', 'faucet': 'tap, porcelain faucet, water tap, kitchen faucet, dripping tap', 'shower-head': 'shower', 'sofa-single': 'sofa, couch, leather couch', 'curtains': 'window curtain', 'lamp': 'floor lamp, table lamp, bedside lamp', 'egg-easter': 'easter egg, painted egg',
  'balloon': 'party balloon', 'tent': 'camping tent, felt tent', 'map': 'folded map, paper map, road map', 'globe-model': 'globe, earth globe, desk globe, world globe', 'latitude': 'latitude line', 'longitude': 'longitude line', 'moon-waning-crescent': 'crescent moon, new moon', 'white-balance-sunny': 'shining sun', 'satellite-variant': 'satellite',
  'fishbowl': 'goldfish bowl, fish bowl', 'shark': 'great white shark', 'beehive-outline': 'beehive, bee hive, hive', 'bone': 'dog bone, femur', 'filmstrip': 'film strip, film roll, roll of film', 'projector': 'film projector', 'projector-screen': 'presentation screen', 'camera-iris': 'aperture, camera aperture, lens aperture, aperture ring', 'antenna': 'radio antenna, wifi antenna, radio tower',
  'email': 'mail, email envelope', 'newspaper-variant': 'newspaper, folded newspaper, news page', 'text-box': 'text page, printed page', 'file-document': 'paper document, printed form, tax form, form, document', 'card-account-details': 'id card, name badge, business card, press badge, identity card, name tag, name card, press card', 'calendar-month': 'calendar, wall calendar',
  'clipboard-text': 'clipboard', 'sign-direction': 'signpost, road sign, street sign, wooden signpost', 'scale-balance': 'scale of justice, justice scale, balance scale, balance, scale, pan balance, weighing scale', 'handshake': 'shaking hand', 'bullhorn': 'loudhailer', 'bullseye-arrow': 'target, archery target, bullseye, dartboard, dart board, arrow target', 'typewriter': 'type writer',
  'chart': 'line graph, stock chart, line chart, stock market chart, stock graph, rising chart',
  'theater-curtains': 'curtain, stage curtain, velvet drape, stage, velvet curtain', 'thermometer-hot': 'hot thermometer', 'toggles': 'switch, toggle switch, light switch', 'top-hat': 'hat',
  'traffic-lights-red': 'traffic light, stoplight', 'treasure-map': 'map, topographic map, contour map', 'tree-branch': 'branch', 'tree-roots': 'root', 'trench-spade': 'shovel, spade', 'tribal-mask': 'african mask',
  'triceratops-head': 'triceratops', 'tropical-fish': 'fish', 'two-coins': 'coin', 'usb-key': 'usb drive', 'vintage-robot': 'robot', 'virus': 'bacteriophage, virion', 'vortex': 'whirlpool, black hole, wormhole, hole',
  'vote': 'ballot box, ballot, voting booth', 'water-bottle': 'bottle', 'water-mill': 'water wheel, waterwheel', 'wheat': 'wheat stalk, wheat ear', 'wifi-router': 'router, modem',
  'wire-coil': 'wire, copper wire, copper coil, coil', 'wolf-head': 'wolf', 'wool': 'yarn ball, ball of yarn, wool skein, knitting needle, wool ball, skein', 'tooth': 'teeth, molar', 'aztec-calendar-sun': 'sun stone, aztec calendar', 'fishing-pole': 'fishing rod', 'onigori': 'rice ball', 'fleur-de-lys': 'fleur de lis', 'fetus': 'baby, unborn baby', 'skateboard': 'skateboard deck, skateboard truck', 'cake-slice': 'cake, layer cake', 'juggling-clubs': 'juggling, juggling club, juggling pin, juggling ball', 'compact-disc': 'vinyl record, vinyl, record, vinyl disc', 'coins-pile': 'coin stack, stack of coins, pile of coins', 'sun': 'sunlight, sun disc', 'flashlight': 'torch, pocket torch', 'torch': 'olympic torch, flaming torch, burning torch', 'shop': 'storefront, market stall, shop front',
}
/** Things an AI adds when it has run out of ideas. The first idea may be one, and a later one only when nothing else is there. */
const FILLS_IN = new Set('cog two-coins key padlock envelope email arrow-top-right-thick calculator scroll-unfurled calendar alarm-clock hourglass circle sphere jigsaw-piece shield linden-leaf brick-wall rope-coil flying-flag check-mark'.split(' '))
const single = (word: string) => word === 'axes' ? word : word.replace(/(?<=[a-z]{2}[^s])s$/, '')
/** They stand for learning itself, so for every course and for none. */
const ANY_COURSE = new Set('book notebook textbook pencil pen brain bulb rocket star certificate diploma trophy checkmark teacher student school magnifier magnifying-glass'.split(' '))
/** Another word before one of these makes another thing of it: a logic gate is no gate, and a cooling tower no tower. */
const VAGUE = new Set('arch arrow ball bar bag block board boat bottle bow box branch button cloud coil column cable car card cell chain chart compass cord cover cup dial disc drop egg envelope field form frame function gate glass graph grid hand hat head hole house key king knot lamp lens letter light line machine map mask mirror needle note pack pad pan paper pen piece pin pot plane plate pole pyramid queen ring road rock root scale screen seal shell sign slice spool spring stack stage stamp stone strip switch table tablet tank tape tower tray tree truck tube wave wheel wire cylinder container shape stick bridge torch pipe watch web canvas petal triangle circle sphere square cube oval rectangle monitor hoop bracket flag cross asterisk diamond ribbon jug robe curve pointer clip belt net bubble file rose shaker oven number numeral hook screw grain'.split(' ').map(word => single(word)))
/** These before a thing leave it what it is, and so do the last ones after it. */
const PLAIN = new Set('old ancient antique vintage big small tall large little round open closed leather iron steel metal glass stone clay paper plastic roman greek egyptian viking medieval ocean sea human children child toy broken cracked fallen tangled bright shiny ceramic giant heavy a an the of with'.split(' '))
const AFTER = new Set('figurine model statue sculpture symbol sign character toy icon coiled field plant outline shape silhouette diagram drawing logo emblem petal cap string body neck wing cone crater slice lens handle face crack cell head'.split(' '))

const wordsOf = (text: string) => text.toLowerCase().replace(/['\u2019]s\b/g, '').normalize('NFKD').replace(/\p{M}/gu, '').split(/[^a-z0-9]+/).filter(Boolean).map(single)
let read: Map<string, string> | undefined
/** Every way to say a shape: "guitar-electric" as an electric guitar too. What people mean by a word goes before a
 *  shape that happens to have it as its name. */
const shapes = () => (read ??= new Map([
  ...SHAPE_NAMES.trim().split('\n').filter(name => name.split('-').length === 2).map(name => [wordsOf(name).reverse().join(' '), name] as const),
  ...SHAPE_NAMES.trim().split('\n').filter(name => !ANY_COURSE.has(name) && !ANY_COURSE.has(wordsOf(name).at(-1)!)).map(name => [wordsOf(name).join(' '), name] as const),
  ...Object.entries(ALSO).flatMap(([shape, also]) => also.split(', ').map(one => [wordsOf(one).join(' '), shape] as const)),
]))

/** The shape these words say: all of them, or without what may be left out. */
function shapeFor(words: string[], loosely: boolean): string | undefined {
  // A lotus figurine and a lotus petal show a lotus, but a scale model is no scale.
  while (words.length > 1 && AFTER.has(words.at(-1)!) && !shapes().has(words.join(' ')) && !(words.length === 2 && VAGUE.has(words[0]!))) words = words.slice(0, -1)
  for (let from = 0; from < words.length; from++) {
    const thing = words.slice(from), left = words.slice(0, from)
    if (left.some(word => !PLAIN.has(word)) && (!loosely || (thing.length === 1 && VAGUE.has(thing[0]!)))) continue
    const shape = shapes().get(thing.join(' '))
    if (shape) return shape
  }
}

export const PICTURE_ASK = 'five things for its picture, best first, as a list. Somebody who sees only the picture should guess the subject, so begin with the sign it is written with, or what its learners use, hold or make. Each is one whole object or one sign, named as in a shop, its colour and then one or two words: "gold treble clef", "white angle brackets", "red boxing glove". No diagram, cut-through, scene or person, and nothing that first says something else: a padlock is security, not logic. Colours: white, gold, red, green, blue, brown. No book, brain, light bulb, pencil, rocket or star.'

/** A letter that is itself in the words, "gold letter \u03c1". One of our own, "letter C" for carbon, says nothing. */
const LETTERS: [RegExp, string][] = [[/\p{Script=Greek}/u, 'alphabet-greek'], [/\p{Script=Cyrillic}/u, 'alphabet-cyrillic'], [/\p{Script=Arabic}/u, 'abjad-arabic'], [/\p{Script=Hebrew}/u, 'abjad-hebrew'], [/\p{Script=Devanagari}/u, 'abugida-devanagari'], [/\p{Script=Thai}/u, 'abugida-thai'], [/\p{Script=Hangul}/u, 'syllabary-hangul'], [/\p{Script=Hiragana}/u, 'syllabary-hiragana'], [/\p{Script=Katakana}/u, 'syllabary-katakana'], [/\p{Script=Han}/u, 'ideogram-cjk'], [/letter (?![a-z]\b)\p{L}(?!\p{L})/iu, 'format-letter-case']]

/** The first thing said that Syntax can sculpt, as a course keeps it: "guillotine-in-red". They come best first, so one it
 *  has nearly goes before a later one it has exactly. A subject that is a thing itself, "the kidneys", shows that. */
export function pictureFor(said: readonly string[], topic = ''): string | undefined {
  const itself = shapes().get(wordsOf(topic.replace(/^(?:the|an?) /i, '')).join(' '))
  if (itself) return `${itself}-in-${stuffByWord.get(wordsOf(said[0] ?? '').find(word => stuffByWord.has(word)) ?? '') ?? 'white'}`
  let last: string | undefined
  for (const [at, one] of said.entries()) for (const loosely of [false, true]) {
    // "red ball in mid-air" shows a ball.
    const words = wordsOf(one.split(/ (?:in|on|with|mid|over|against|from)\b/)[0]!)
    const stuff = stuffByWord.get(words.find(word => stuffByWord.has(word)) ?? '') ?? 'white'
    const thing = words.filter(word => !stuffByWord.has(word))
    // A whole sentence shows a scene, and its last word is not what it is about.
    if (loosely && thing.length > 3) continue
    const shape = LETTERS.find(([letter]) => letter.test(one))?.[1] ?? shapeFor(thing, loosely)
    if (!shape) continue
    if (!at || !FILLS_IN.has(shape)) return `${shape}-in-${stuff}`
    last ??= `${shape}-in-${stuff}`
  }
  return last
}

/** A picture and a colour it stands out on. Two courses with one picture still differ, by their names. */
export function lookFor(said: readonly string[], name: string, topic = ''): Pick<CourseDoc, 'picture' | 'colour'> {
  const picture = pictureFor(said, topic)
  if (!picture) return {}
  const { on } = STUFF[picture.slice(picture.lastIndexOf('-') + 1)]!
  let sum = 7
  for (const char of name) sum = (sum * 31 + char.codePointAt(0)!) >>> 0
  return { picture, colour: on[sum % on.length]! }
}
