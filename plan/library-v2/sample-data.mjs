// Writes src/site/library/shelf/sample-data.json: placeholder schools, classes and courses for Library and Classes prototypes and tests.
// Run: node plan/library-v2/sample-data.mjs. It refuses data whose references do not resolve.
import fs from 'fs'
const REAL = { 'Circuits That Decide':'sample-boolean-circuits','Charts That Fool You':'sample-charts-that-tell-truth','Counting Arrangements':'sample-counting-arrangements','Clocks and Leftovers':'sample-modular-clocks','Orbits and Gravity':'sample-orbits-and-gravity','Patterns in Sound':'sample-patterns-in-sound','Sorting and Order':'sample-sorting-and-order','Springs and Pendulums':'sample-springs-and-pendulums' }
const HUE = { Math:['blue','sky','rose'], Science:['teal','indigo','orange'], English:['coral','amber'], History:['plum','neutral'], Languages:['green','emerald'], Computing:['violet','emerald'], Art:['rose','amber'] }
const ART = { Math:['arc','angle','slope','dots'], Science:['orbit','wave','arc'], English:['letter','pen'], History:['path','tree'], Languages:['letter','bars'], Computing:['gate','sort','tree'], Art:['pen','wave'] }
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
const courses = {}; let n = 0
const course = (name, subject, lessons) => {
  const id = REAL[name] ?? 'ph-' + slug(name)
  const ref = REAL[name] ? 'syntax:' + id : 'course:' + id + '@' + (1 + n % 3)
  courses[id] ??= { ref, name, subject, lessons: REAL[name] ? 4 : lessons ?? 3 + (n % 4), colour: HUE[subject][n % HUE[subject].length], picture: ART[subject][n % ART[subject].length], by: REAL[name] ? 'Syntax' : ['Maker One','Maker Two','Maker Three'][n % 3], placeholder: !REAL[name], updated: `2026-${String(9 + (n % 3)).padStart(2,'0')}-${String(3 + (n * 5) % 25).padStart(2,'0')}` }
  n++
  return courses[id].ref
}
// topics: [topic, [ 'C:Course' | 'A:Assignment' , due?, helpsIndex? ]]
const cls = (id, name, subject, grades, teacher, maker, standing, topics) => {
  const doc = { schemaVersion: 1, kind: 'class', id, name, subject, grades, teacher, colour: HUE[subject][0], topics: [], work: [] }
  topics.forEach(([tname, items, old]) => {
    const t = slug(tname); doc.topics.push({ id: t, name: tname, ...(old ? { outdated: true } : {}) })
    let lastA = null
    for (const [label, due, helps] of items) {
      const kind = label[0] === 'C' ? 'course' : 'assignment'; const title = label.slice(2); const wid = `${t}-${slug(title)}`.slice(0, 64)
      doc.work.push({ id: wid, topic: t, kind, ...(kind === 'course' ? { ref: course(title, subject) } : { title }), ...(due ? { due } : {}), ...(helps && lastA ? { for: lastA } : {}) })
      if (kind === 'assignment') lastA = wid
    }
  })
  return { doc, maker, standing }
}
const D = { mon:'2026-12-14', tue:'2026-12-15', wed:'2026-12-16', thu:'2026-12-17', fri:'2026-12-18', next:'2026-12-22', past:'2026-12-09', older:'2026-11-27' }
const academy = [
  cls('math-9','Math 9','Math',['9'],'Teacher A','Maker One','official',[
    ['Circles',[['A:Circle Worksheet',D.tue],['C:Parts of a Circle',null,true],['C:Area of a Circle',D.thu],['A:Circles Test',D.fri]]],
    ['Clocks and Remainders',[['C:Clocks and Leftovers'],['C:Counting Arrangements']]],
    ['Lines',[['C:Slope Without Formulas',D.older],['C:Where Lines Meet',D.older],['A:Lines Quiz',D.older]]],
    ['Number Review',[['C:Fractions Again',D.older],['C:Negative Numbers',D.older]],true]]),
  cls('science-9','Science 9','Science',['9'],'Teacher B','Maker Two','community',[
    ['Waves',[['C:Patterns in Sound',D.wed],['A:Sound Lab Write Up',D.fri]]],
    ['Forces',[['C:Springs and Pendulums'],['C:Push and Pull']]],
    ['Space',[['C:Orbits and Gravity',D.next],['C:Phases of the Moon']]]]),
  cls('english-9','English 9','English',['9'],'Teacher C','Maker One','community',[
    ['Short Stories',[['A:Story Draft',D.wed],['C:Show It, Do Not Tell It',null,true]]],
    ['Sentences',[['C:Commas That Matter'],['C:Active Voice']]]]),
  cls('history-9','History 9','History',['9'],'Teacher D','Maker Three','community',[['Rivers and Cities',[['C:Why Cities Start at Rivers'],['C:Reading an Old Map']]]]),
  cls('french-9','French 9','Languages',['9'],'Teacher E','Maker Two','community',[['At the Market',[['C:Asking for Things'],['C:Numbers and Prices',D.thu]]]]),
  cls('math-10','Math 10','Math',['10'],'Teacher A','Maker One','official',[['Trigonometry',[['C:Triangles That Match'],['C:The Unit Circle'],['C:Heights You Cannot Reach']]],['Quadratics',[['C:Curves That Turn'],['C:Where a Curve Crosses']]]]),
  cls('science-10','Science 10','Science',['10'],'Teacher F','Maker Two','community',[['Atoms',[['C:Building Atoms'],['C:Why Things React']]],['Light',[['C:Mirrors and Bends'],['C:Colour and Light']]]]),
  cls('computing-10','Computing 10','Computing',['10'],'Teacher G','Maker Three','official',[['Logic',[['C:Circuits That Decide'],['C:True, False, and Maybe']]],['Order',[['C:Sorting and Order'],['C:Finding Things Fast']]]]),
  cls('english-10','English 10','English',['10'],'Teacher C','Maker One','community',[['Arguments',[['C:Claims and Reasons'],['C:Spotting a Weak Argument']]]]),
  cls('history-10','History 10','History',['10'],'Teacher D','Maker Three','community',[['Trade',[['C:The Spice Routes'],['C:What Money Is']]]]),
  cls('math-11','Math 11','Math',['11'],'Teacher H','Maker Two','community',[['Functions',[['C:Machines With Rules'],['C:Growth That Doubles'],['C:Undoing Powers']]],['Chance',[['C:Counting Arrangements'],['C:Fair and Unfair Games']]]]),
  cls('physics-11','Physics 11','Science',['11'],'Teacher F','Maker Two','official',[['Motion',[['C:Speed and Time Graphs'],['C:Falling Things']]],['Swinging',[['C:Springs and Pendulums'],['C:Orbits and Gravity']]]]),
  cls('computing-11','Computing 11','Computing',['11'],'Teacher G','Maker Three','community',[['Programs',[['C:Loops and Patterns'],['C:Breaking a Problem Up']]]]),
  cls('statistics-12','Statistics 12','Math',['12'],'Teacher H','Maker One','community',[['Pictures of Data',[['C:Charts That Fool You'],['C:Averages That Hide Things']]],['Chance',[['C:Surprising Odds'],['C:Sampling a Crowd']]]]),
  cls('calculus-12','Calculus 12','Math',['12'],'Teacher A','Maker One','official',[['Change',[['C:Slopes of Curves'],['C:Very Small Steps'],['C:Area Under a Curve']]]]),
  cls('art-mixed','Art','Art',['9','10','11','12'],'Teacher J','Maker Three','community',[['Seeing',[['C:Drawing What You See'],['C:Light and Shadow']]]]),
]
const past = [cls('math-8','Math 8','Math',['8'],'Teacher K','Maker One','community',[['Shapes',[['C:Angles in Shapes'],['C:Fractions Again']]]])]
const tutoring = [
  cls('math-booster','Math Booster','Math',['9','10'],'Teacher A','Maker One','official',[['Saturday Practice',[['C:Mental Math Tricks',D.next],['C:Word Problems, One Step at a Time']]],['Test Prep',[['C:Area of a Circle'],['C:Checking Your Own Work']]]]),
  cls('reading-club','Reading Club','English',['7','8','9'],'Tutor B','Maker Two','community',[['This Month',[['C:Reading Between the Lines']]]]),
]
const club = [
  cls('making-games','Making Games','Computing',['8','9','10'],'Coach A','Maker Three','official',[['Your First Game',[['C:Loops and Patterns',D.wed],['C:A Ball That Bounces']]],['Levels',[['C:Finding Things Fast']]]]),
  cls('robots','Robots','Computing',['8','9','10'],'Coach B','Maker Three','community',[['Sensing',[['C:Circuits That Decide'],['C:Robots That Listen']]]]),
]
const school = (id, name, mark, colour, grades, list, old = []) => ({ id, name, mark, colour, grades, years: [{ id: '2025-26', starts: '2025-09-02', ends: '2026-06-25' }, { id: '2026-27', starts: '2026-09-01', ends: '2027-06-24' }],
  classes: [...list.map(c => ({ class: c.doc.id, year: '2026-27', ...(c.standing === 'official' ? { official: { by: name } } : {}) })), ...old.map(c => ({ class: c.doc.id, year: '2025-26' }))] })
const everyClass = [...academy, ...past, ...tutoring, ...club]
const at = s => Date.parse(s + ':00Z')
const ls = c => Array.from({ length: c.lessons }, (_, i) => i)
const prog = (name, finished, opened) => { const id = REAL[name] ?? 'ph-' + slug(name); const c = courses[id]; if (!c) throw Error(name); return [id, { finished: finished === 'all' ? c.lessons : finished, of: c.lessons, openedAt: at(opened), ...(finished === 'all' ? { finishedAt: at(opened) } : {}) }] }
const loose = [course('Reading the Night Sky','Science'), course('Knots and Loops','Math')]
const out = {
  about: 'Placeholder data for Library and Classes prototypes. Every school, person, class and course named here is made up, except the eight courses with placeholder: false, which are the real files in /courses. The shape is the proposal in data-today-and-needed.md. Pretend today is the value of "today".',
  today: '2026-12-14',
  schools: [school('example-academy','Example Academy','shield','blue',['8','9','10','11','12'],academy,past), school('example-tutoring','Example Tutoring','spark','amber',['7','8','9','10'],tutoring), school('example-coding-club','Example Coding Club','brackets','violet',['8','9','10'],club)],
  classes: everyClass.map(c => ({ ...c.doc, maker: c.maker })),
  courses: Object.values(courses),
  people: {
    ana: { who: 'Grade 9, three schools, seven classes, one past class',
      schools: [{ id:'example-academy', grade:'9', addedAt: at('2026-09-01T07:00') },{ id:'example-tutoring', addedAt: at('2026-09-12T09:00') },{ id:'example-coding-club', addedAt: at('2026-10-07T16:30') }],
      classes: [['math-9','example-academy'],['science-9','example-academy'],['english-9','example-academy'],['history-9','example-academy'],['french-9','example-academy'],['math-8','example-academy'],['math-booster','example-tutoring'],['making-games','example-coding-club']].map(([id, s], i) => ({ id, school: s, addedAt: at('2026-09-01T07:0' + (i % 8)) })),
      courses: loose, pins: [{ kind:'class', id:'math-9', at: at('2026-09-20T12:00') }],
      done: { 'math-9/lines-lines-quiz': { done: true, at: at('2026-11-27T15:00') } },
      own: [{ id:'own-1', class:'math-9', title:'Ask about question 6', due: D.mon }],
      progress: Object.fromEntries([prog('Parts of a Circle',2,'2026-12-13T19:40'),prog('Slope Without Formulas','all','2026-11-20T18:00'),prog('Where Lines Meet','all','2026-11-25T18:00'),prog('Fractions Again','all','2026-09-18T18:00'),prog('Negative Numbers',2,'2026-09-24T18:00'),prog('Patterns in Sound',1,'2026-12-11T09:40'),prog('Springs and Pendulums','all','2026-11-12T10:00'),prog('Commas That Matter','all','2026-10-30T18:00'),prog('Asking for Things',3,'2026-12-10T11:00'),prog('Loops and Patterns',1,'2026-12-09T16:50'),prog('Angles in Shapes','all','2026-05-12T18:00'),prog('Knots and Loops',1,'2026-12-06T15:00')]) },
    ben: { who: 'No school, no class', schools: [], classes: [], courses: ['syntax:sample-orbits-and-gravity','syntax:sample-boolean-circuits'], pins: [], done: {}, own: [], progress: Object.fromEntries([prog('Orbits and Gravity','all','2026-12-08T20:00'),prog('Circuits That Decide',1,'2026-12-12T20:00')]) },
    cleo: { who: 'Eight courses, about to add Math 9', schools: [], classes: [], courses: Object.values(REAL).map(id => 'syntax:' + id), pins: [], done: {}, own: [], progress: Object.fromEntries([prog('Clocks and Leftovers',2,'2026-12-13T17:00')]) },
  },
}
// checks: every reference resolves, no id twice, every "for" names work in the class
const ids = new Set(out.classes.map(c => c.id)); if (ids.size !== out.classes.length) throw Error('class id twice')
for (const c of out.classes) { const w = new Set(c.work.map(x => x.id)); if (w.size !== c.work.length) throw Error('work twice ' + c.id); for (const x of c.work) { if (x.ref && !Object.values(courses).some(c => c.ref === x.ref)) throw Error(x.ref); if (x.for && !w.has(x.for)) throw Error(x.for); if (!c.topics.some(t => t.id === x.topic)) throw Error(x.topic) } }
for (const s of out.schools) for (const p of s.classes) if (!ids.has(p.class)) throw Error(p.class)
for (const p of Object.values(out.people)) { for (const c of p.classes) if (!ids.has(c.id)) throw Error(c.id); for (const r of p.courses) if (!Object.values(courses).some(c => c.ref === r)) throw Error(r); for (const k of Object.keys(p.done)) { const [c, w] = k.split('/'); if (!out.classes.find(x => x.id === c)?.work.some(x => x.id === w)) throw Error(k) } }
const text = JSON.stringify(out, null, 1); if (text.includes('\u2014')) throw Error('dash')
fs.writeFileSync(new URL('../../src/site/library/shelf/sample-data.json', import.meta.url), text + '\n')
const inSchool = list => new Set(list.flatMap(c => c.doc.work.filter(w => w.ref).map(w => w.ref))).size
console.log({ classes: out.classes.length, courses: out.courses.length, academyCourses: inSchool(academy), tutoring: inSchool(tutoring), club: inSchool(club), chars: text.length, largestClass: Math.max(...out.classes.map(c => JSON.stringify(c).length)) })
