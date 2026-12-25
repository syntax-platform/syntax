#!/usr/bin/env node
// Collects the shapes a course's picture is sculpted from (src/site/pixelCards/sculpture.ts): the drawings of
// game-icons.net, made small, without what has no place on a lesson and without what cannot be read when small. Then
// what those lack, from Material Design Icons: the signs a subject is written with, and plain things of every day.
// Run by hand when a collection has grown, with each unpacked in a folder of its own:
//   npm pack @iconify-json/game-icons @iconify-json/mdi && node scripts/shapes.mjs game-icons/package mdi/package
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const [from, more] = process.argv.slice(2)
if (!from || !more) throw new Error('Say where the unpacked @iconify-json/game-icons and @iconify-json/mdi are.')
const iconsIn = folder => JSON.parse(readFileSync(path.join(folder, 'icons.json'), 'utf8')).icons
const icons = iconsIn(from), signs = iconsIn(more)

/** Violence, gore, drugs, magic, games' own signs, and people. */
const PARTS = /^abstract-|^card-|meeple|^d\d|dice-six|inverted-dice|zombie|vampire|blood|bleed|gore|skull|corpse|dead|death|kill|murder|demon|daemon|devil|evil|orc$|goblin|ogre|troll|minotaur|cthulhu|sperm|breast|bikini|bra$|underwear|loincloth|nude|stab|slash|slicing|decapit|sever|impal|wound|torture|gun|rifle|pistol|revolver|bullet|sniper|grenade|cannabis|cigar|smok|weed|syringe|drug|spell|rune|witch|wizard|sorcer|punch|kick|strike|attack|explo|blast|beam|ray$|rays$|aura|enlighten|android|imp-|spectre|ghost|tentacle|maw|fangs|claw|bite|jaw|monster|werewolf|mummy|necro|resurrect|sacrif|prayer|person|woman|girl|boy|face$|cowled|pentagram|hexes|cultist|assassin|bandit|thief|gang|muscle|abdominal|achieve|^plain-|perspective-|^dice-|minion|hazard|^on-|^at-|^back-|^self-|^anti|swirl|burst|splash|splat|bolt|trap|sinusoidal|shot|head-shot|knockout|fire-|burn|flam|^level-|^tarot-|^battery-\d|^skateboarding|-brick$|lightning-|crystal-(?!ball)|^lost-|hasty|suicide|stigmata|morgue|nailed|pierced|slap|whip|toilet|turd|vomit|slime|goo|gluttony|glutton|drip|fat$|female|^male|lovers|nurse|soldier|robber|crime|shiny-|^sharp-|^heavy-|infested|haunt|curse|holy|hell|heaven|heptagram|hexagram|eyed|-eye$|^eye-|sensu|lingerie|slave|manacle|handcuff|prisoner|imprison|gibbet|hang(?!er|-glider)|bomb|mine(?!r|-wagon|-truck)|missile|warhead|torpedo|panzer|mp-?\d|^mac-10|^c96|colt|glock|luger|walther|steyr|thompson|tec-9|famas|fn-fal|p90|skorpion|desert-eagle|lee-enfield|flint|james-bond|samus|sheikah|klingon|saiyan|snitch|triorb|twitter|ubisoft|frankenstein|hobbit|bat-leth|koholint|deku|dragon-balls|pokecog|super-mushroom|warp-pipe|thwomp|staryu|star-gate|starfighter|light-sabers|companion-cube|conway|mighty-boosh|van-damme|goomba|big-diamond/
const WHOLE = new Set('all-for-one amputation annexation arrest arson automatic-sas avoidance awareness bad-breath bad-gnome balkenkreuz barbute batwing-emblem beast-eye behold betrayal biceps bindle blindfold body-balance body-height body-swapping bone-gnawer bone-knife booze bottled-shadow bowels bowen-knot bowie-knife brass-eye brass-knuckles brutal-helm brute bully butterfly-knife caged-ball caltrops cancel carnivore-mouth cement-shoes character charm charging cheerful choice click clout coma confirmed confrontation conqueror contortionist convict convince cook crush cyclops daemon-pull dark-squad defibrilate delighted demolish despair detour disintegrate distraction distress dodge dodging doubled dread drink-me drinking drop-weapon drowning duality duel duration eating electric-whip elysium-shade embrassed-energy embryo encirclement energise enrage evasion expand expander expense extra-lucid extra-time fall-down falling fear female-legs fist flatten foot-trip fomorian fortified gaze giant gloop grab grapple grim-reaper guards half-body-crawling halt hammer-sickle hand-wing head-shot healing help hidden hot-spices human-cannonball human-target icarus idea ifrit imp implosion inner-self injustice inspiration internal-injury internal-organ invisible join kneeling knife-thrust leak leeching-worm leek leg liar life-bar life-in-the-balance life-tap look-at love-injection lucifer-cannon machete maggot melting-metal morbid-humour mucous-pillar mug-shot mute new-born nothing-to-say ninja-star nunchaku occupy one-eyed oppression overdose overdrive overlord-helm overmind paranoia pay-money poison poison-bottle poison-cloud poison-gas pounce protect pummeled push pyre pyromaniac quicksand read reaper-scythe regeneration revolt riposte rogue run ak47 ak47u running-ninja sad-crab screaming select sergeant share shatter shout shrug silence silenced sing sink skeletal-hand skeleton-inside sleepy sly smart smitten snatch spatter spill split-body splurt sprint stomp strafe strong surprised surrounded-eye suspicious swallow swallower switch-weapon take-my-money talk tap targeted targeting tearing telefrag temptation terror think thrust transform transfuse trample tribunal-jury trigger-hurt troglodyte tumor udder unbalanced uncertainty uprising vote walk well wisdom worm-mouth worried-eyes loot save load sell-card buy-card upgrade usable spawn-node toad-teeth tire-iron trade allied-star iron-cross anarchy barbarian ninja-heroic-stance ninja-velociraptor pope-crown prank-glasses private private-first-class corporal rank-1 rank-2 rank-3 contract hole sail bull paper poppy barbed-wire'.split(' '))
/** Caught by the two above, and wanted. */
const WANTED = new Set('abacus antibody artillery-shell candle-flame canadian-goose cowboy-boot crystal-cluster crystal-growth eyedropper fire-extinguisher flame flamingo goose hanging-sign heavy-rain level-crossing lightning-storm lit-candelabra manta-ray nautilus-shell shiny-apple shiny-purse smoking-volcano sound-waves sperm-whale spiral-shell trilobite turtle-shell venus-flytrap vote'.split(' '))
/** Taken from Material Design Icons. No logos, faces or weapons. */
const SIGNS = `
application-outline arrow-top-right-thick axis-arrow chart-line currency-btc currency-eur currency-gbp currency-inr currency-jpy currency-usd finance gate-not gate-or gate-xor
map-marker peace power server slash-forward swim wifi
ab-testing abjad-arabic abjad-hebrew abugida-devanagari abugida-thai alphabet-cyrillic alphabet-greek alphabet-latin ampersand amplifier angle-acute
angle-obtuse angle-right antenna api at axe baby-carriage bacteria badminton balloon bandage barcode beaker beehive-outline bicycle bike-pedal
billiards biohazard blood-bag bone bottle-tonic-plus bottle-wine bowl-mix bowling bug bugle bullhorn bullseye-arrow bus-double-decker bus-school
calendar-month camera-iris candle candy car-shift-pattern card-account-details cards-playing-spade cart cash-register cassette chandelier
chart-bell-curve chart-scatter-plot chart-timeline-variant checkerboard chef-hat chili-mild chip city clipboard-text cloud code-braces code-brackets
code-json code-parentheses code-tags coffee-maker comma compost cone console content-cut credit-card cross cross-celtic curling cursor-default
curtains cylinder decimal delta desktop-tower dharmachakra diving-snorkel division dog dolly dumbbell dump-truck ear-hearing ear-hearing-loop
egg-easter egg-fried eiffel-tower email engine equal excavator exclamation-thick exponent eye face-mask fan faucet fencing ferry file-document
filmstrip fish fishbowl flag-checkered flask flask-round-bottom flower-poppy flower-tulip food-croissant food-drumstick food-steak food-turkey
football-helmet format-bold format-letter-case format-list-numbered format-paint format-pilcrow format-quote-close format-section fountain-pen-tip
fruit-cherries fruit-citrus fruit-pear fruit-watermelon function function-variant fuse gas-station gift glass-cocktail glass-flute glass-mug
glass-tulip glasses globe-model golf graph greater-than grid grill guitar-acoustic guitar-electric guitar-pick hammer-wrench hand-coin hand-wash
handshake hard-hat hat-fedora headset heart-pulse hexadecimal hexagon hockey-puck hockey-sticks hydro-power ice-cream ideogram-cjk
ideogram-cjk-variant instrument-triangle iron iron-board iv-bag jump-rope karate keg kettle kettle-steam kettlebell khanda lamp latitude less-than
lifebuoy light-switch link-variant longitude map math-compass math-cos math-integral math-log math-sin math-tan matrix medical-bag menorah microwave
molecule-co2 moon-waning-crescent moped mosque motorbike muffin music-accidental-flat music-accidental-natural music-accidental-sharp
music-clef-alto music-note-eighth music-note-half music-note-quarter music-note-whole music-rest-quarter nail needle newspaper-variant nut octahedron
om package-variant-closed palette-swatch paper-roll parking pasta pentagon percent periodic-table ph pi pier-crane pillar pipe pipe-valve pipe-wrench
piston pizza pliers plus-minus-variant plus-thick poker-chip pot-steam pound power-plug power-socket-eu power-socket-us prescription projector
projector-screen pyramid qrcode racing-helmet radiator radio receipt-text record-player regex rice road-variant robot rugby ruler-square safe
safety-goggles satellite-variant sawtooth-wave scale-balance scale-bathroom scissors-cutting scoreboard screw-lag seatbelt set-all set-center set-none
set-square shaker shark shoe-ballet shoe-heel shopping shower-head sigma sign-direction sign-yield silo silverware sine-wave sitemap skate ski
soccer-field sofa-single solar-panel source-branch source-fork source-merge source-pull soy-sauce space-station sphere spirit-level spray square-root
square-wave stadium star-crescent star-david steering stove surfing syllabary-hangul syllabary-hiragana syllabary-katakana synagogue table-large
table-tennis taco tag tangram tape-measure taxi tea teddy-bear temple-buddhist temple-hindu tennis tent test-tube text-box thermometer toggle-switch toilet
town-hall tractor traffic-light train tram translate transmission-tower triangle triangle-wave truck-cargo-container truck-trailer tshirt-crew tsunami
typewriter variable volleyball water-pump weather-hurricane weather-lightning weather-tornado web webcam webhook weight-lifter wheel-barrow
wheelchair-accessibility white-balance-sunny yoga
`.trim().split(/\s+/)
/** As wide and as high as a sculpture gets, in its own pixels. */
const SIZE = 52

/** 1 where the drawing is, 0 where it is not, standing in the middle of the lower edge. */
async function small(body, box) {
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box} ${box}" width="208" height="208" color="#fff">${body}</svg>`)
  const { data, info } = await sharp(await sharp(svg).trim().toBuffer()).resize(SIZE, SIZE, { fit: 'inside', kernel: 'lanczos3' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const bits = new Uint8Array(SIZE * SIZE), left = (SIZE - info.width) >> 1, top = SIZE - info.height
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3] > 120) bits[(y + top) * SIZE + x + left] = 1
  return bits
}

/** How much of it is edge. Lines of one or two pixels make noise and not a thing. */
function edges(bits) {
  let edge = 0, area = 0
  for (let y = 1; y < SIZE - 1; y++) for (let x = 1; x < SIZE - 1; x++) if (bits[y * SIZE + x]) {
    area++
    if (!bits[y * SIZE + x - 1] || !bits[y * SIZE + x + 1] || !bits[(y - 1) * SIZE + x] || !bits[(y + 1) * SIZE + x]) edge++
  }
  return { rough: edge / Math.max(1, area), area }
}

const asText = bits => {
  const bytes = Buffer.alloc((SIZE * SIZE) / 8)
  bits.forEach((bit, i) => { if (bit) bytes[i >> 3] |= 128 >> (i & 7) })
  return bytes.toString('base64')
}

const names = Object.keys(icons).filter(name => WANTED.has(name) || (!PARTS.test(name) && !WHOLE.has(name))).sort()
const kept = [], fiddly = []
await Promise.all(Array.from({ length: 10 }, async (_, lane) => {
  for (let at = lane; at < names.length; at += 10) {
    const bits = await small(icons[names[at]].body, 512), { rough, area } = edges(bits)
    if (!WANTED.has(names[at]) && (rough > 0.895 || area < 260)) { fiddly.push([names[at], rough]); continue }
    kept.push([names[at], asText(bits)])
  }
}))
for (const name of SIGNS) if (!kept.some(one => one[0] === name)) kept.push([name, asText(await small(signs[name].body, 24))])
kept.sort((a, b) => (a[0] < b[0] ? -1 : 1))
// In 256 small files, so a phone reads a few of them and not all. sculpture.ts finds a shape's file by the same sum.
const folder = new URL('../src/site/pixelCards/shapes/', import.meta.url)
rmSync(folder, { recursive: true, force: true })
mkdirSync(folder)
const files = Map.groupBy(kept, ([name]) => [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 256)
for (const [n, lines] of files) writeFileSync(new URL(`${n}.txt`, folder), lines.map(line => line.join(' ')).join('\n') + '\n')
writeFileSync(new URL('../packages/course/src/shape-names.ts', import.meta.url), `// Made by scripts/shapes.mjs: the name of every shape a course's picture can be sculpted from.\nexport const SHAPE_NAMES = \`\n${kept.map(([name]) => name).join('\n')}\n\`\n`)
console.log(`${kept.length} shapes kept, ${fiddly.length} too fiddly: ${fiddly.sort((a, b) => a[1] - b[1]).slice(0, 60).map(([name, rough]) => `${name} ${rough.toFixed(2)}`).join(', ')}`)
