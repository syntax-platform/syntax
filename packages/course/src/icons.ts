// The icons a course can have. An AI picks one by its name in "picture"; a name that is not here, and a course from
// before there were icons, gets the one that fits its words best, so every course has one and nothing is refused for it.
// How each looks is in src/site/pixelIcons, which has to draw exactly these.
import { COURSE_COLOURS, type CourseDoc } from './doc.js'
import { shelfOf, type SubjectShelf } from './subjects.js'

/** Each with what it is for. After the bar, words that say little by themselves, so they count only when nothing better does. */
const ICONS = {
  Math: {
    'crossing-lines': 'linear system, system of equations, systems, simultaneous equations, two lines, crossing lines, intersecting lines, intersection, substitution, elimination, where lines meet, break even',
    'rising-line': 'slope, slopes, equation of a line, linear equation, linear relation, linear function, straight line, line graph, rate of change, gradient, y mx b, first degree, lines, graphing lines | line, graph, linear',
    midpoint: 'midpoint, median, bisector, perpendicular bisector, right bisector, line segment, centroid, halfway',
    coordinates: 'graph, graphs, coordinates, coordinate, coordinate plane, analytic geometry, distance between points, distance formula, plotting points, quadrant, cartesian, grid | point',
    parabola: 'parabola, quadratic, quadratics, quadratic relation, quadratic function, vertex, vertex form, zeros, axis of symmetry, projectile, second degree',
    'x-squared': 'exponent, exponents, squared, powers, power rule, exponent laws, polynomial, polynomials, factoring, factorising, factor, trinomial, binomial, expanding, completing the square, quadratic formula, quadratic equation, index laws',
    'square-root': 'square root, root, roots, radical, radicals, surd, irrational',
    'letter-x': 'variable x, algebra, unknown, solving for x, expression, expressions, like terms, simplifying, rearranging, formulas',
    equals: 'equals, equality, solving equations, two step equation, one step equation, equation, equations',
    balance: 'balance, scale, both sides, weighing, balance method',
    'greater-than': 'inequality, inequalities, greater than, less than, comparing numbers',
    triangles: 'similar triangle, similar triangles, similarity, congruent, congruence, scale factor, similar figure, shadow, triangles, triangle',
    'right-triangle': 'right triangle, set square, pythagoras, pythagorean, hypotenuse, trigonometry, trig, trig ratio, sohcahtoa, sine cosine and tangent, tangent ratio, cosine law, sine law, solving triangles',
    'acute-angle': 'angles, angle, acute, obtuse, parallel lines, transversal, protractor, degrees, bearing',
    'sine-wave': 'trigonometry, trig, sine, cosine, sine wave, periodic, sinusoidal, trig functions, trig graph, amplitude, unit circle, fourier',
    'circle-radius': 'circle, circles, radius, diameter, circumference, equation of a circle, chord, arc length, sector',
    pi: 'pi, 3 14',
    parallelogram: 'parallelogram, quadrilateral, quadrilaterals, trapezoid, rhombus, area, perimeter',
    cylinder: 'cylinder, volume, surface area, cone, capacity',
    cube: 'cube, prism volume, 3d shape, three dimensions, solid, solids, rectangular prism',
    shapes: 'shapes, shape, polygon, polygons, geometry, symmetry, tessellation, transformations',
    'compass-tool': 'construction, constructions, drawing compass, compass and straightedge, geometric construction, euclid',
    ruler: 'measurement, measuring, ruler, units, unit conversion, metric, length, converting units',
    fraction: 'fraction, fractions, numerator, denominator, half, mixed numbers, rational numbers, ratio, ratios, proportion, proportions, division, dividing',
    percent: 'percent, percents, percentage, percentages, discount, discounts, markup, tax, percent change',
    'plus-minus': 'integer, integers, negative numbers, positive and negative, addition, subtraction, adding, subtracting, signed numbers, order of operations, bedmas, arithmetic',
    'number-line': 'number line, absolute value, counting, skip counting, rounding, number sense, decimals, decimal',
    calculator: 'calculator, mental math, multiplication, multiplying, times table, times tables, long division, calculations',
    'bar-chart': 'bar chart, chart, charts, histogram, graphs of data, data, reading graphs, statistics, comparing data',
    pie: 'pie chart, circle graph, parts of a whole, budget shares',
    'scatter-plot': 'scatter plot, correlation, line of best fit, regression, trend line, trends in data',
    'bell-curve': 'bell curve, normal distribution, standard deviation, distribution, mean, average, averages, mean median mode, z score, sampling, hypothesis',
    dice: 'dice, probability, chance, odds, random, randomness, outcomes, counting arrangements, arrangements, permutation, permutations, combinations, combinatorics, games of chance',
    'overlapping-circles': 'venn diagram, set, sets, set theory, overlap, union, intersection of sets, classification',
    staircase: 'sequence, sequences, arithmetic sequence, series, pattern, patterns, step function, recursive sequence, growing by steps',
    'growing-curve': 'exponential, exponential growth, exponential function, growth, decay, half life, logarithm, logarithms, compounding',
    infinity: 'infinity, infinite, limit, limits, endless',
    'tangent-line': 'tangent line, derivative, derivatives, calculus, differentiation, instantaneous rate, optimization',
    integral: 'integral, integrals, integration, area under a curve, antiderivative, differential equation, differential equations',
    matrix: 'matrix, matrices, linear algebra, determinant, eigenvalue, row reduction',
    'vector-arrow': 'vector, vectors, displacement, resultant, direction and size',
  },
  Science: {
    flask: 'chemical reaction, chemical reactions, reaction, reactions, chemical equation, chemical equations, balancing chemical equations, balancing equations, acid, acids, acids and bases, ph, reaction rate, reactants, concentration, solution chemistry | chemistry, chemical',
    'test-tube': 'test tube, lab, experiment, titration, indicator, solutions, mixture, mixtures, solubility, lab safety, scientific method',
    molecule: 'molecule, molecules, compound, compounds, naming compounds, covalent, chemical bond, bonding, chemical formula, organic chemistry, polymer, water molecule',
    'element-tile': 'element, elements, periodic table, metals, nonmetals, groups and periods, ions, ionic',
    atom: 'atom, atoms, atomic, electron, electrons, proton, neutron, bohr, isotopes, nuclear, quantum, radioactivity, moles, mole',
    flame: 'combustion, burning, fire, heat, flame, exothermic, heat transfer, thermodynamics',
    cell: 'cell, cells, plant and animal cells, organelle, organelles, cell division, mitosis, meiosis, membrane, nucleus, tissues, stem cells, bacteria',
    dna: 'dna, gene, genes, genetics, heredity, inheritance, chromosome, mutation, punnett, evolution, natural selection',
    microscope: 'microscope, microbe, microbes, microbiology, microorganism, virus, viruses, disease, infection, immune system, vaccines | biology',
    heart: 'heart, blood, circulatory, circulation, circulatory system, organs, organ systems, human body, anatomy',
    pulse: 'pulse, heartbeat, heart rate, health, fitness, medicine, first aid, exercise science',
    brain: 'brain, nervous system, neuron, neurons, psychology, memory, mind, mental health, learning science, senses, behaviour',
    bone: 'bone, bones, skeleton, skeletal, joints, muscles, fossil, fossils, dinosaur, dinosaurs',
    eye: 'eye, eyes, vision, sight, seeing, colour blindness',
    pill: 'pill, drug, drugs, medication, pharmacy, antibiotics, dose',
    stethoscope: 'doctor, nursing, diagnosis, patient, respiratory, breathing, lungs, respiration',
    apple: 'nutrition, food, digestion, digestive, diet, healthy eating, vitamins, calories',
    leaf: 'leaf, leaves, photosynthesis, chlorophyll, plant tissue, botany',
    plant: 'plant, plants, gardening, garden, soil, seeds',
    sprout: 'germination, seedling, farming, agriculture, sustainability, sustainable',
    flower: 'flower, flowers, pollination, bees, plant reproduction, spring season',
    'leafy-tree': 'forest, forests, trees, deforestation, ecosystem, ecosystems, ecology, biodiversity, habitat, environment',
    recycle: 'recycling, waste, cycle of matter, carbon cycle, water cycle, nitrogen cycle, circular economy, reuse',
    fish: 'fish, ocean life, marine, aquatic, overfishing',
    bird: 'bird, birds, flight of birds, migration of birds, wildlife',
    paw: 'animal, animals, mammal, mammals, predator, prey, food chain, food web, species',
    dog: 'dog, dogs, pets, pet, training a dog, puppy',
    cat: 'cat, cats, kitten',
    shell: 'spiral, shell, golden ratio, fibonacci, snail',
    thermometer: 'climate, climate change, global warming, greenhouse, greenhouse effect, temperature, fever, celsius',
    sun: 'sun, solar, solar energy, star life, seasons, daylight, summer',
    moon: 'moon, tides, tide, phases of the moon, eclipse, lunar, night sky',
    planets: 'orbit, orbits, solar system, planets, gravity, orbits and gravity, kepler, satellites',
    planet: 'earth, planet earth, plate tectonics, earthquakes, atmosphere, earth science, geology',
    star: 'stars, constellation, constellations, supernova',
    telescope: 'telescope, astronomy, galaxy, galaxies, universe, big bang, black hole, black holes, space',
    rocket: 'rocket, rockets, spaceflight, space travel, launch, thrust, moon landing, mars',
    volcano: 'volcano, volcanoes, eruption, magma, lava',
    mountain: 'mountain, mountains, rocks, rock cycle, erosion, glacier, landforms',
    'rain-cloud': 'rain, weather, clouds, precipitation, forecast, humidity',
    'storm-cloud': 'storm, storms, thunder, lightning, hurricane, tornado, severe weather',
    snowflake: 'snow, ice, winter, freezing, states of matter, phase change',
    wind: 'wind, air pressure, air resistance, aerodynamics, air, wind power',
    droplet: 'water, liquid, liquids, density, fluid, fluids, buoyancy, pressure, why boats float, floating',
    waves: 'waves, wave, ocean, oceans, sea, currents, surface waves, river, rivers',
    'sound-wave': 'sound, sound waves, sounds, patterns in sound, hearing, frequency, pitch, acoustics, radio waves',
    lens: 'lens, lenses, converging lens, diverging lens, optics, refraction, bending light, snell, focal point, ray diagram, ray diagrams, glasses, lens equation',
    mirror: 'mirror, mirrors, reflection, plane mirror, concave, convex, law of reflection, image in a mirror, virtual image',
    prism: 'prism, rainbow, spectrum, dispersion, colours of light, colour of light, electromagnetic, light waves, screens make colour, total internal reflection | light, colour, color',
    pendulum: 'pendulum, pendulums, oscillation, swing, simple harmonic',
    spring: 'spring force, springs, spring, springs and pendulums, hooke, elastic, stretching, tension, spring constant',
    magnet: 'magnet, magnets, magnetism, magnetic field, electromagnet, motors',
    circuit: 'circuit, circuits, electricity, electric circuit, current, voltage, resistance, ohm, series and parallel, resistor',
    battery: 'battery, batteries, electrochemistry, charge, energy storage, static electricity, potential energy',
    bolt: 'energy, power, work and energy, kinetic energy, electric power, conservation of energy',
    hammer: 'force, forces, newton, laws of motion, simple machines, lever, levers, building things, carpentry, tools | physics, motion',
  },
  Computing: {
    loop: 'loop, loops, for loop, while loop, repeating, repeat, repeating code, iteration, iterate, range',
    'if-else': 'if, if else, conditional, conditionals, condition, conditions, decision, decisions, branching, boolean, booleans, true or false',
    function: 'function, functions, f x, domain, domain and range, parameters, return value, methods, method, inverse function, composing functions',
    package: 'variable, variables, storing values, values, box, assignment statement, packages, shipping, inventory, modules',
    'letter-case': 'string, strings, text in code, text formatting, typography, fonts, font, alphabet, letters, capital letters, capitals, spelling',
    list: 'list, lists, array, arrays, arraylist, to do list, checklist, planning a list',
    'numbered-list': 'algorithm, algorithms, steps, instructions, step by step, index, ordering steps, pseudocode, procedure',
    braces: 'dictionary, dictionaries, object, objects, class, classes, object oriented, json, hash map, struct | javascript, typescript, c, code, programming, coding',
    snake: 'snake, turtle graphics | python',
    coffee: 'coffee, cafe, tea | java',
    terminal: 'terminal, command line, shell, bash, linux, print, printing, output, console, input, user input, first program, hello world, hacker, hacking',
    'web-tag': 'html, tag, tags, html tags, markup, xml, web page, webpage, web pages | html and css, css, web',
    window: 'website, websites, browser, app, apps, interface, portfolio page, landing page, form, forms, layout, responsive, react',
    cursor: 'click, clicks, button, buttons, events, event, mouse, javascript events, interactive',
    padlock: 'login, log in, logging in, sign in, signing in, password, passwords, authentication, security, encryption, cryptography, cipher, privacy, secret code, lock, hashing, cybersecurity',
    key: 'key, keys, public key, api key, access, permissions',
    shield: 'safety, online safety, protection, defence, firewall, staying safe, scam, scams, phishing',
    database: 'database, databases, sql, query, queries, storage, storing data, relational',
    table: 'spreadsheet, spreadsheets, table, tables, excel, sheets, rows and columns, pivot table, csv, data frame, pandas',
    'binary-tree': 'binary tree, tree, trees in code, recursion, recursive, data structure, data structures, heap, depth first, decision tree, game tree',
    'tree-graph': 'hierarchy, family tree, organisation, file system, folders, structure, flowchart',
    web: 'graph theory, network, networks, internet, how the internet works, shortest path, routing, nodes, connections, social network, breadth first',
    'sorting-bars': 'sort, sorting, bubble sort, merge sort, quicksort, sorting and order, order, big o',
    magnifier: 'search, searching, binary search, finding, research, detective, investigation, evidence, mystery',
    binary: 'binary, bits, bytes, binary numbers, number systems, hexadecimal, how computers remember, computer memory',
    'logic-gate': 'logic gate, logic gates, and or not, boolean logic, circuits that decide, truth table, digital logic | logic',
    chip: 'computer, computers, processor, cpu, hardware, how computers work, electronics, arduino, microcontroller',
    bug: 'bug, bugs, debugging, debug, errors, error, exceptions, testing code, insects, insect, beetle',
    branch: 'git, version control, github, commit, branch, branches, merge',
    layers: 'stack, stacks, layer, layers, queue, queues, full stack, soil layers, architecture of software',
    server: 'server, servers, backend, api, apis, http, hosting, requests',
    cloud: 'cloud, cloud computing, deployment, devops',
    wifi: 'wifi, wireless, signal, signals, bluetooth, radio signals, connection',
    robot: 'robot, robots, robotics, chatbot, artificial intelligence, ai, automation, prompt, prompts, chatgpt, agents',
    'neural-network': 'neural network, neural networks, machine learning, deep learning, training a model, classifier, transformer, language model',
    gamepad: 'game, games, video game, game development, game design, pygame, unity, roblox, platformer',
    'question-mark': 'guessing game, guess, quiz, trivia, riddle, riddles, questions, asking questions, critical thinking, philosophy, ethics',
    phone: 'phone, phones, mobile app, smartphone, social media, ios, android, swift, screen time',
    keyboard: 'keyboard, typing, touch typing, shortcuts',
    gear: 'machine, machines, settings, engineering, mechanical, gears, engine, engines, how things work, systems thinking, optimisation',
    puzzle: 'puzzle, puzzles, logic puzzles, problem solving, sudoku, thinking ahead, brain teaser',
    loading: 'refresh, state, state machine, state machines, async, asynchronous, promises, threads, concurrency',
    image: 'image, images, pictures, graphics, image processing, pixel, pixels, compression, pixel art, design',
  },
  English: {
    pencil: 'writing, paragraph, paragraphs, writing a paragraph, sentence, sentences, drafting, editing, handwriting, journal, topic sentence, thesis, short answer',
    document: 'essay, essays, writing an essay, essay writing, report, reports, resume, cv, cover letter, five paragraph, argument essay, article writing, lab report',
    quill: 'poetry, poem, poems, poet, sonnet, creative writing, story writing, author, authors, prose, narrative',
    'open-book': 'novel, novels, reading, story, stories, literature, book, books, chapter book, short story, comprehension, theme, themes, character, characters, library, english',
    masks: 'shakespeare, romeo and juliet, romeo, macbeth, hamlet, drama, theatre, theater, play script, acting, tragedy, comedy, plays',
    quote: 'quotation, quotations, quotes, quoting, citing, citation, dialogue, punctuation, comma, commas, semicolon, semicolons, apostrophe',
    'spell-check': 'grammar, parts of speech, verb, verbs, noun, nouns, adjectives, proofreading, subject verb agreement, tenses, vocabulary',
    'speech-bubble': 'speaking, speech, public speaking, presentation, conversation, small talk, metaphor, figurative language',
    'speech-bubbles': 'discussion, debate, debating, interview, job interview, interviews, arguing, argument, persuasion, persuasive, rhetoric, communication',
    newspaper: 'news, newspaper, journalism, media literacy, bias, fake news, headline, headlines, media',
    envelope: 'email, emails, letter writing, mail, formal letter, newsletter',
  },
  History: {
    landmark: 'government, democracy, rome, roman, romans, ancient rome, greece, ancient greece, greek, parliament, law, constitution, civics, museum, politics, ancient history, civilisation, civilization, courts | history',
    swords: 'war, wars, battle, battles, knights, vikings, world war, world war i, world war ii, wwi, ww1, wwii, ww2, civil war, samurai, conflict, military',
    flag: 'revolution, revolutions, french revolution, country, countries, independence, nationalism, confederation, canada, canadian, colony, patriot',
    crown: 'king, kings, queen, queens, monarchy, empire, empires, royal, emperor, dynasty',
    castle: 'castle, castles, medieval, middle ages, feudalism, feudal, fortress',
    pyramid: 'pyramid, pyramids, egypt, ancient egypt, pharaoh, pharaohs, maya, aztec, mummies',
    scroll: 'treaty, treaties, declaration, primary source, primary sources, manuscript, historical document, magna carta, scripture, mythology, myths, myth',
    ship: 'explorer, explorers, exploration, columbus, age of sail, colonisation, colonization, titanic, shipping routes, slave trade, trade routes',
    hourglass: 'timeline, time periods, chronology, ancient times, prehistory, waiting, deadline',
    gavel: 'judge, trial, court, legal, rights, human rights, justice, crime, criminal law',
    vote: 'vote, voting, election, elections, suffrage, ballot, citizenship',
    factory: 'industrial revolution, factory, factories, industry, manufacturing, pollution, labour, emissions, industrialisation',
    church: 'church, religion, reformation, christianity, faith, world religions, bible',
    handshake: 'agreement, peace, negotiation, diplomacy, teamwork, cold war, treaty talks, friendship, trust',
    people: 'people, society, sociology, population, community, family, families, immigration, migration, civil rights, culture, cultures, identity, residential schools, groups of people',
    shirt: 'fashion, clothes, clothing, sewing, textiles, fast fashion',
  },
  Geography: {
    globe: 'globe, continent, continents, world, hemisphere, latitude, longitude, globalisation, globalization, international, time zones | geography',
    map: 'map, maps, map reading, mapping, cartography, regions, territory, city planning, urban',
    compass: 'compass, navigation, directions, north, orienteering, finding your way',
    signpost: 'travel, trip, route, choices, tourism, hiking, camping, road, roads',
    sailboat: 'sailing, boat, boats, sail, lake, wind and sail',
    anchor: 'harbour, port, navy, naval, island, islands',
    plane: 'plane, planes, airplane, airport, flying, aviation, lift, how planes fly, flight',
    car: 'car, cars, driving, driver, traffic, speed, velocity, acceleration, distance time graph, distance graph, kinematics, road safety, traffic lights',
    house: 'house, housing, home, architecture, rent, mortgage, real estate, interior design',
  },
  Languages: {
    translate: 'translation, translating, bilingual, french, spanish, german, italian, mandarin, chinese, japanese, korean, latin, arabic, hindi, portuguese, russian, second language, esl, conjugation | language, languages',
  },
  Arts: {
    'music-note': 'music, note, notes, reading music, music theory, melody, chords, scale in music, song, songs, composing, harmony',
    guitar: 'guitar, ukulele, bass guitar, strings',
    piano: 'piano, keys of a piano, keyboard music',
    drum: 'drum, drums, rhythm, beat, beats, percussion, tempo',
    microphone: 'singing, sing, voice, podcast, podcasts, rap, hip hop, recording, stand up',
    headphones: 'listening, music production, audio, mixing',
    palette: 'painting, paint, colour theory, color theory, colour mixing, color mixing, colours, colors, art history, impressionism | art, arts',
    brush: 'drawing, draw, sketching, brush, watercolour, calligraphy, illustration',
    camera: 'photo, photos, photography, camera, composition in photos, photo editing',
    film: 'film, films, movie, movies, cinema, video editing, animation, filmmaking, screenwriting',
    scissors: 'craft, crafts, paper craft, origami, haircut, cutting, collage',
  },
  Business: {
    coins: 'money, coin, coins, interest, simple interest, compound interest, currency, making change, economics, inflation, price, prices, wages',
    banknote: 'salary, pay, paycheque, cash, income, minimum wage, exchange rate',
    'piggy-bank': 'saving, savings, save money, saving money, budget, budgeting, personal finance, allowance',
    'rising-chart': 'stock, stocks, investing, investment, profit, stock market, economic growth, finance, shares',
    'falling-chart': 'recession, debt, loss, losses, crash, great depression, depression, depreciation',
    receipt: 'receipt, receipts, taxes, bills, invoice, tip, accounting, bookkeeping, balance sheet',
    cart: 'shopping, supply and demand, supply, demand, market, markets, retail, store, unit price, consumer',
    briefcase: 'business, job, jobs, career, careers, entrepreneur, entrepreneurship, management, startup, company, leadership',
    megaphone: 'marketing, advertising, advert, adverts, propaganda, branding, campaign, protest',
    target: 'goal, goals, goal setting, strategy, aim, accuracy, significant figures, archery, focus',
    calendar: 'schedule, calendar, planning, study plan, dates, days, organisation skills, time management, habits, habit',
  },
  Other: {
    clock: 'telling time, clock, clocks, clocks and leftovers, modular, modular arithmetic, remainder, remainders, elapsed time, time',
    'alarm-clock': 'sleep, waking up, morning, procrastination, alarm',
    'cooking-pot': 'cooking, cook, recipe, recipes, soup, boiling, kitchen, baking, bake, bread, cake',
    egg: 'egg, eggs, breakfast, protein',
    pizza: 'pizza, pizzas, italian food, fast food',
    salad: 'salad, vegetables, vegetarian, vegan, meal prep',
    dumbbell: 'workout, strength, gym, lifting, muscle building, exercise, training',
    football: 'football, soccer, sport, sports, team sport',
    volleyball: 'volleyball, basketball, tennis, ball sports',
    bike: 'bike, bicycle, cycling, triathlon',
    trophy: 'competition, contest, winning, champion, olympics',
    medal: 'award, medal, achievement, running, marathon',
    chess: 'chess, chess openings, checkmate, board game, board games, tactics',
    wrench: 'repair, repairs, fixing, mechanic, plumbing, maintenance, car repair',
    plug: 'plug, household electricity, appliances, charging, wiring, electrician',
    lamp: 'idea, ideas, invention, inventions, inventor, creativity, brainstorming, light bulb, innovation',
    'life-ring': 'swimming, lifeguard, water safety, rescue, emergency, cpr, help, survival',
    fork: 'decision making, two choices, trade offs, game theory, path, paths',
  },
} as const satisfies Record<SubjectShelf, Record<string, string>>

type Shelves = typeof ICONS
export type IconName = { [Shelf in keyof Shelves]: keyof Shelves[Shelf] }[keyof Shelves]
const wordsFor = Object.assign({}, ...Object.values(ICONS)) as Record<IconName, string>
export const ICON_NAMES = Object.keys(wordsFor) as IconName[]
export const isIcon = (name: unknown): name is IconName => typeof name === 'string' && Object.hasOwn(wordsFor, name)

const OF_SUBJECT: Record<SubjectShelf, IconName> = {
  Math: 'plus-minus', English: 'open-book', Science: 'flask', Computing: 'braces', History: 'landmark', Geography: 'globe',
  Languages: 'translate', Arts: 'palette', Business: 'briefcase', Other: 'open-book',
}

const ENDS: [RegExp, string][] = [[/(?<=[a-z]{2})ies$/, 'y'], [/(?<=[sxz]|ch|sh)es$/, ''], [/(?<=[a-z]{2}[^su])s$/, '']]
const single = (word: string) => {
  const end = ENDS.find(([ending]) => ending.test(word))
  return end ? word.replace(end[0], end[1]) : word
}
const plain = (text: string) => (text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/['\u2019]s?\b/g, '').match(/[a-z0-9]+/g) ?? []).map(single).join(' ')

type Said = Map<string, IconName[]>
let read: { said: Said; broad: Said } | undefined
function phrases() {
  if (read) return read
  const said: Said = new Map(), broad: Said = new Map()
  const add = (all: Said, phrase: string, name: IconName) => {
    const key = plain(phrase), icons = all.get(key)
    if (!icons) all.set(key, [name])
    else if (!icons.includes(name)) icons.push(name)
  }
  for (const name of ICON_NAMES) {
    const [strong = '', weak = ''] = wordsFor[name].split(' | ')
    for (const phrase of [name, ...strong.split(', ')]) add(said, phrase, name)
    for (const phrase of weak.split(', ')) if (phrase) add(broad, phrase, name)
  }
  return (read = { said, broad })
}

/** The icons whose words these are, the nearest first: the longest run of them that means one, and the first of two as long. A word counts once. */
function iconsIn(text: string, all: Said): IconName[] {
  const words = plain(text).split(' ')
  const found: IconName[] = [], later: IconName[] = []
  for (let long = Math.min(5, words.length); long > 0; long--)
    for (let at = 0; at + long <= words.length; at++) {
      const [icon, ...others] = all.get(words.slice(at, at + long).join(' ')) ?? []
      if (!icon) continue
      found.push(icon)
      later.push(...others)
      // Nothing is made of words on both sides of it.
      words.fill('|', at, at + long)
    }
  return [...found, ...later]
}

/** The icon that is meant by a name or by a few words, if Syntax has one. */
export const iconSaid = (words: string): IconName | undefined => (isIcon(words) ? words : iconsIn(words, phrases().said)[0] ?? iconsIn(words, phrases().broad)[0])

/** What is known of a course when its icon is chosen. */
export interface Pictured {
  /** An icon's name, or whatever an AI said instead. */
  picture?: string | null
  name: string
  topic?: string
  subject?: string | null
}

/** The icons that fit a course, the nearest first, so that two courses side by side need not wear the same. Never none. */
export function iconsFor({ picture, name, topic = '', subject = '' }: Pictured): IconName[] {
  const named = isIcon(picture) ? picture : null
  const thing = named ? '' : picture?.replace(/-in-[a-z]+$/, '') ?? ''
  // Two words or more were chosen for this course; one may be a kind from before icons, such as "gate". One with its colour
  // ("pencil-ruler-in-gold") is from before them too, and leads only when all of it means an icon.
  const chosen = /[ -]/.test(thing) && (thing === picture || phrases().said.has(plain(thing)))
  const texts = chosen ? [thing, name, topic, subject ?? ''] : [name, topic, thing, subject ?? '']
  const fits = [...(named ? [named] : []), ...texts.flatMap(text => iconsIn(text, phrases().said))]
  if (fits.length === 0) fits.push(...texts.flatMap(text => iconsIn(text, phrases().broad)))
  return fits.length > 0 ? [...new Set(fits)] : [OF_SUBJECT[shelfOf(subject)]]
}

/** The icon of a course: the one it names, else the nearest to what was said and to its name, and last its subject. */
export const iconOf = (course: Pictured): IconName => iconsFor(course)[0]!

/** An icon and a colour. Two courses with one icon still differ, by their names. */
export function lookFor(about: Pictured): Required<Pick<CourseDoc, 'picture' | 'colour'>> {
  let sum = 7
  for (const char of about.name) sum = (sum * 31 + char.codePointAt(0)!) >>> 0
  const colours = COURSE_COLOURS.filter(colour => colour !== 'neutral')
  return { picture: iconOf(about), colour: colours[sum % colours.length]! }
}

/** What an AI is told to send as "picture", with the icons of its subject to pick from. */
export function pictureAsk(subject: string): string {
  const shelf = shelfOf(subject)
  const shown = shelf === 'Other' ? ICON_NAMES : Object.keys(ICONS[shelf])
  const more = shelf === 'Other' ? '' : ` Another thing can be named in one or two words, like ${shelf === 'Arts' ? '"castle"' : '"guitar"'}, and Syntax takes the nearest it has.`
  return `one icon that shows what this course is about, so it can be told from others of the subject: ${shown.join(', ')}.${more}`
}
