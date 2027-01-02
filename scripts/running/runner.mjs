// Reads what runs, says what would change, and changes it: one part at a time, each looked after before the next. When one
// fails, what was changed is put back. It knows no service: parts.mjs says what there is.

/** Every part with the state it is in: { id: { state } }, or { id: { problem } } for one that cannot be seen from here. */
export async function readAll(parts, live) {
  const found = await Promise.all(Object.entries(parts).map(async ([id, part]) => {
    try { return [id, { state: await part.read(live) }] } catch (error) { return [id, { problem: error.message }] }
  }))
  return Object.fromEntries(found)
}

const isOff = state => state === 'off'

/** In the order they stand on each other: a part comes after all it needs. */
export function inOrder(parts) {
  const order = []
  const visit = (id, from = []) => {
    if (from.includes(id)) throw new Error(`${[...from, id].join(' needs ')}: a circle.`)
    if (order.includes(id)) return
    for (const need of parts[id].needs ?? []) visit(need, [...from, id])
    order.push(id)
  }
  Object.keys(parts).forEach(id => visit(id))
  return order
}

/**
 * What has to change for `wanted` ({ part: state }): first what comes on, from the ground up, then what goes off, from the
 * top down. Nothing, when it is all there. Throws, and says why in one sentence, when it may not or cannot be done.
 */
export function planTo(parts, now, wanted) {
  for (const [id, state] of Object.entries(wanted)) {
    const part = parts[id]
    if (!part) throw new Error(`There is no part called ${id}. There are: ${Object.keys(parts).join(', ')}.`)
    if (!(state in part.states)) throw new Error(`${id} can be ${Object.keys(part.states).join(' or ')}, not ${state}.`)
    if (!now[id].problem && now[id].state !== state && !part.set) throw new Error(`${id} is ${part.states[now[id].state]}, and I cannot change that. ${part.fixed}`)
  }
  const unseen = Object.keys(wanted).find(id => now[id].problem)
  if (unseen) throw new Error(`I cannot see ${unseen} from here, so nothing was changed: ${now[unseen].problem}.`)
  const after = id => wanted[id] ?? now[id].state
  for (const [id, { needs = [] }] of Object.entries(parts)) {
    const missing = !isOff(after(id)) && needs.find(need => isOff(after(need)))
    if (missing && (id in wanted || missing in wanted)) throw new Error(`${id} needs ${missing}, which would be off.`)
  }
  const steps = inOrder(parts).filter(id => id in wanted && now[id].state !== wanted[id]).map(id => ({ id, from: now[id].state, to: wanted[id] }))
  return [...steps.filter(({ to }) => !isOff(to)), ...steps.filter(({ to }) => isOff(to)).reverse()]
}

/** Puts one part in a state and waits until the service itself says so. */
async function change(parts, live, { id, to }, { wait, every }) {
  const part = parts[id]
  await part.set(to, live)
  let last
  for (let passed = 0; passed <= (part.seconds ?? 180); passed += every) {
    last = await part.read(live).then(state => ({ state }), error => ({ problem: error.message }))
    if (last.state === to) return
    await wait(every * 1000)
  }
  throw new Error(last.problem ?? `it is still ${part.states[last.state]}`)
}

/** Does the steps. Answers { ok: true }, or { ok: false, problem } with everything put back that could be. */
export async function go(parts, live, steps, { say = () => {}, wait = ms => new Promise(done => setTimeout(done, ms)), every = 5 } = {}) {
  const begun = [], expected = Object.fromEntries(Object.entries(await readAll(parts, live)).map(([id, { state }]) => [id, state]))
  for (const step of steps) {
    begun.unshift(step)
    say({ doing: step })
    try {
      await change(parts, live, step, { wait, every })
      expected[step.id] = step.to
      // What it stands on, and what stands on it, must be as it was. A server that starts again has a minute.
      const near = Object.keys(parts).filter(id => expected[id] && (parts[id].needs?.includes(step.id) || parts[step.id].needs?.includes(id)))
      for (let passed = 0, hurt = near; hurt.length; passed += every) {
        const now = await readAll(parts, live)
        hurt = near.filter(id => now[id].state !== expected[id])
        if (hurt.length && passed >= 60) throw new Error(`${hurt.join(' and ')} did not stay as it was`)
        if (hurt.length) await wait(every * 1000)
      }
      say({ done: step })
    } catch (error) {
      const left = []
      for (const { id, from } of begun) await change(parts, live, { id, to: from }, { wait, every }).catch(() => left.push(id))
      const others = begun.length > 1 ? 'Everything I changed is' : 'It is'
      return { ok: false, problem: `${step.id} would not go to "${parts[step.id].states[step.to]}" (${error.message}). ${left.length ? `I could not put back ${left.join(' and ')}: look at it now.` : `${others} as it was.`}` }
    }
  }
  return { ok: true }
}
