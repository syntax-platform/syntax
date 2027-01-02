// What's Running: every part of Syntax that costs something or that somebody can reach, and the states all of it can be in.
// docs/running/whats-running.md explains it.
//
// A new part is one entry here and nothing else:
//   what      what it is, in plain words
//   address   where somebody meets it, when they can
//   needs     the parts that must be on for it to work
//   states    each state it can be in, in plain words
//   read      (live) => the state it is in now, read from the service itself
//   set       (state, live) => puts it there. Left out, something else decides, and `fixed` says what
//   usage     [environment, service] at Railway, for what it costs
//   seconds   how long it may take to be there. Left out, three minutes
//
// `live` is what talks to the services: { railway, github, web }. Nothing here knows a terminal, so a page can use it too.
export const BETA = 'https://beta.syntax1.one'
export const APP = 'https://app.syntax1.one'
export const SERVER = 'https://api.syntax1.one'
export const LANDING = 'https://syntax1.one'

const online = url => async ({ web }) => ((await web.buildOf(url)) ? 'on' : 'off')

export const PARTS = {
  'beta-site': {
    what: "Beta's site, which everybody uses", address: BETA,
    states: { on: 'on' },
    read: online(BETA),
    fixed: 'A release puts it there, and Go Back the one before it.',
  },
  database: {
    what: 'Where accounts, courses and progress are kept',
    states: { on: 'on' },
    read: async ({ web }) => ((await web.health(SERVER)).db === 'ok' ? 'on' : 'off'),
    fixed: 'It is never turned off from here.',
    usage: ['production', 'Postgres'],
  },
  server: {
    what: "Beta's server: accounts, courses, and the AIs that make them", address: SERVER,
    needs: ['database'],
    states: { on: 'on' },
    read: async ({ web }) => ((await web.health(SERVER)).ok ? 'on' : 'off'),
    fixed: 'It is never turned off from here.',
    usage: ['production', 'syntax-server'],
  },
  admin: {
    what: 'Where admins run Syntax',
    needs: ['server', 'database'],
    states: { asleep: 'asleep when unused', on: 'always on' },
    read: async ({ railway }) => ((await railway.sleeps('production', 'syntax-admin')) ? 'asleep' : 'on'),
    set: (state, { railway }) => railway.setSleeps('production', 'syntax-admin', state === 'asleep'),
    usage: ['production', 'syntax-admin'],
  },
  voice: {
    what: "What a lesson says aloud, made when it is first needed",
    needs: ['server', 'database'],
    states: { asleep: 'asleep when unused', off: 'off' },
    // It sleeps whenever nobody asks it for a sentence, so it is off when the server does not know where it is.
    read: async ({ web }) => ((await web.health(SERVER)).voice ? 'asleep' : 'off'),
    set: (state, { railway }) => railway.setVariable('production', 'syntax-server', 'VOICE_URL', state === 'asleep' ? 'http://syntax-voice.railway.internal:8880' : null),
    usage: ['production', 'syntax-voice'],
    seconds: 8 * 60,
  },
  app: {
    what: 'The old address', address: APP,
    needs: ['beta-site'],
    states: { beta: 'sends people on to Beta', shows: 'shows the newest release itself' },
    read: async ({ web }) => ((await web.buildOf(APP)) === 'off' ? 'beta' : 'shows'),
    set: (state, { github }) => github.setAppSite(state),
    seconds: 15 * 60,
  },
  landing: {
    what: 'The landing page: where its buttons lead', address: LANDING,
    states: { beta: 'leads to Beta', stable: 'leads to Stable' },
    read: async ({ web }) => ((await web.leadsTo(LANDING, APP)) ? 'stable' : 'beta'),
    fixed: 'It follows the release it came with.',
  },
  daily: {
    what: 'A new Beta every morning, when something changed',
    states: { on: 'on', off: 'paused' },
    read: async ({ github }) => ((await github.daily()) ? 'on' : 'off'),
    set: (state, { github }) => github.setDaily(state === 'on'),
  },
  stable: {
    what: 'Stable, which is 1.0',
    states: { off: 'closed until 1.0', on: 'open' },
    read: async ({ github }) => ((await github.stableIsOpen()) ? 'on' : 'off'),
    fixed: 'Only the owner opens and closes it: the repository variable STABLE_OPEN.',
  },
  alpha: {
    what: "What is left of Alpha: its server and its database. What is in the database stays",
    states: { off: 'off', on: 'on' },
    read: async ({ railway }) => ((await railway.runs('beta', 'syntax-server')) || (await railway.runs('beta', 'Postgres')) ? 'on' : 'off'),
    set: async (state, { railway }) => {
      const both = ['Postgres', 'syntax-server']
      for (const service of state === 'on' ? both : both.reverse()) await (state === 'on' ? railway.start('beta', service, ALPHA_FOLLOWS[service]) : railway.stop('beta', service))
    },
    usage: ['beta', 'syntax-server', 'Postgres'],
    seconds: 10 * 60,
  },
}
const ALPHA_FOLLOWS = { 'syntax-server': { repository: 'syntax-platform/syntax', branch: 'main' } }

/** What all of it should be. `beta` is what we want now. */
export const STATES = {
  beta: {
    what: 'Beta for everybody. Everything else sleeps when unused, leads to Beta, or is off',
    parts: { 'beta-site': 'on', database: 'on', server: 'on', admin: 'asleep', voice: 'asleep', app: 'beta', landing: 'beta', daily: 'on', stable: 'off', alpha: 'off' },
  },
  quiet: {
    what: 'The same for the least money: no voice, and no new Betas by themselves',
    parts: { 'beta-site': 'on', database: 'on', server: 'on', admin: 'asleep', voice: 'off', app: 'beta', landing: 'beta', daily: 'off', stable: 'off', alpha: 'off' },
  },
  stable: {
    what: '1.0: Stable on the old address and the landing page, Beta beside it',
    parts: { 'beta-site': 'on', database: 'on', server: 'on', admin: 'asleep', voice: 'asleep', stable: 'on', app: 'shows', landing: 'stable', daily: 'on', alpha: 'off' },
  },
}
