// Asks the sealed process for a caller that stands still meanwhile, such as the command line (seal.ts).
import { parentPort, workerData, type MessagePort } from 'node:worker_threads'
import { answers, sealer, type Work } from './seal.js'

const { state, port } = workerData as { state: Int32Array; port: MessagePort }
const sealed = sealer()
parentPort!.on('message', async (work: Work) => { answers(state, port, await sealed.ask(work)) })
