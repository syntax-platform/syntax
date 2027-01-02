// What is asked of Railway. `ask(query, variables)` sends it, so a terminal, a workflow and a page can each have a key of their own.
const PROJECT = 'ebb160a6-8f56-4c58-b3a7-076bac7f2e05'
const WORKSPACE = '597fa2ea-b736-4549-abab-e15762ff70ca'
/** Railway's prices for one minute, in dollars: a GB of memory, a whole processor and a GB of disk. Then a GB sent. */
const MONTH = 30 * 24 * 60
const PRICES = { MEMORY_USAGE_GB: 10 / MONTH, CPU_USAGE: 20 / MONTH, DISK_USAGE_GB: 0.15 / MONTH, NETWORK_TX_GB: 0.05 }
const MOVING = ['BUILDING', 'DEPLOYING', 'INITIALIZING', 'QUEUED', 'WAITING', 'REMOVING']
const DAY = 24 * 60 * 60_000
const nodes = ({ edges }) => edges.map(({ node }) => node)

export function railwayOf(ask) {
  const environments = ask('query($p:String!){project(id:$p){environments{edges{node{id name}}}}}', { p: PROJECT }).then(({ project }) => nodes(project.environments))
  environments.catch(() => {}) // Each part that asks says it.
  const environmentId = async name => (await environments).find(one => one.name === name)?.id ?? (() => { throw new Error(`Railway has no environment called ${name}.`) })()

  async function look(environment, service) {
    const e = await environmentId(environment)
    const found = (await ask(`query($e:String!,$p:String!){environment(id:$e,projectId:$p){
      deploymentTriggers{edges{node{id serviceId}}}
      serviceInstances{edges{node{serviceId serviceName sleepApplication latestDeployment{status} activeDeployments{id status}}}}}}`, { e, p: PROJECT })).environment
    const one = nodes(found.serviceInstances).find(({ serviceName }) => serviceName === service)
    if (!one) throw new Error(`Railway has no ${service} in ${environment}.`)
    return { ...one, e, s: one.serviceId, triggers: nodes(found.deploymentTriggers).filter(({ serviceId }) => serviceId === one.serviceId) }
  }
  const settled = async (environment, service) => {
    const one = await look(environment, service)
    if (MOVING.includes(one.latestDeployment?.status)) throw new Error(`${service} is starting or stopping at this moment`)
    return one
  }

  return {
    sleeps: async (environment, service) => (await settled(environment, service)).sleepApplication === true,
    async setSleeps(environment, service, sleeps) {
      const { e, s } = await look(environment, service)
      await ask('mutation($e:String!,$s:String!,$i:ServiceInstanceUpdateInput!){serviceInstanceUpdate(environmentId:$e,serviceId:$s,input:$i)}', { e, s, i: { sleepApplication: sleeps } })
      // The setting counts from the next start.
      await ask('mutation($e:String!,$s:String!){serviceInstanceRedeploy(environmentId:$e,serviceId:$s)}', { e, s })
    },
    /** A setting of a service, or null to take it away. Railway then starts the service again with it. */
    async setVariable(environment, service, name, value) {
      const { e, s } = await look(environment, service)
      const input = { projectId: PROJECT, environmentId: e, serviceId: s, name }
      if (value === null) await ask('mutation($i:VariableDeleteInput!){variableDelete(input:$i)}', { i: input })
      else await ask('mutation($i:VariableUpsertInput!){variableUpsert(input:$i)}', { i: { ...input, value } })
    },
    runs: async (environment, service) => (await settled(environment, service)).activeDeployments.length > 0,
    /** Stops it, here only: no push starts it again, and its disk stays. */
    async stop(environment, service) {
      const { triggers, activeDeployments } = await look(environment, service)
      for (const { id } of triggers) await ask('mutation($id:String!){deploymentTriggerDelete(id:$id)}', { id })
      for (const { id } of activeDeployments) await ask('mutation($id:String!){deploymentRemove(id:$id)}', { id })
    },
    async start(environment, service, follows) {
      const { e, s, triggers, activeDeployments } = await look(environment, service)
      if (follows && !triggers.length) await ask('mutation($i:DeploymentTriggerCreateInput!){deploymentTriggerCreate(input:$i){id}}', { i: { ...follows, provider: 'github', environmentId: e, projectId: PROJECT, serviceId: s } })
      if (!activeDeployments.length) await ask('mutation($e:String!,$s:String!){serviceInstanceDeployV2(environmentId:$e,serviceId:$s)}', { e, s })
    },
    /** What each service cost in the last 24 hours, { 'production/Postgres': dollars }, and how long the credit lasts. */
    async money(now = Date.now()) {
      const answer = await ask(`query($w:String!,$p:String!,$from:DateTime!,$to:DateTime!){
        workspace(workspaceId:$w){customer{remainingUsageCreditBalance isTrialing trialDaysRemaining}}
        project(id:$p){environments{edges{node{id name}}} services{edges{node{id name}}}}
        usage(projectId:$p,startDate:$from,endDate:$to,measurements:[${Object.keys(PRICES)}],groupBy:[ENVIRONMENT_ID,SERVICE_ID]){measurement value tags{environmentId serviceId}}}`,
      { w: WORKSPACE, p: PROJECT, from: new Date(now - DAY).toISOString(), to: new Date(now).toISOString() })
      const names = new Map([...nodes(answer.project.environments), ...nodes(answer.project.services)].map(({ id, name }) => [id, name]))
      const perDay = {}
      for (const { measurement, value, tags } of answer.usage) {
        const key = `${names.get(tags.environmentId)}/${names.get(tags.serviceId)}`
        perDay[key] = (perDay[key] ?? 0) + value * PRICES[measurement]
      }
      const { remainingUsageCreditBalance: credit, isTrialing, trialDaysRemaining } = answer.workspace.customer
      return { perDay, credit, trialDays: isTrialing ? trialDaysRemaining : null }
    },
  }
}

/** When everything stops if nothing changes: when the credit is spent or the trial is over, whichever is first. Null on a paid plan. */
export function endsOn({ credit, trialDays }, costsADay, now = Date.now()) {
  if (trialDays === null) return null
  return new Date(now + Math.min(trialDays, costsADay > 0 ? credit / costsADay : Infinity) * DAY)
}
