// What the sites and the server say about themselves. Anybody can ask them.
import { commitOfPage } from '../release.mjs'

const get = async url => {
  const answer = await fetch(`${url}${url.includes('?') ? '&' : '?'}check=${Date.now()}`, { signal: AbortSignal.timeout(15_000) })
  if (!answer.ok) throw new Error(`${new URL(url).host} answered ${answer.status}`)
  return answer
}

export const web = {
  buildOf: async url => commitOfPage(await (await get(`${url}/`)).text()),
  health: async url => (await get(`${url}/health`)).json(),
  leadsTo: async (page, address) => (await (await get(`${page}/`)).text()).includes(`href="${address}`),
}
