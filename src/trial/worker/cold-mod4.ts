import { defineWorkerMod } from './workerSdk'

export default defineWorkerMod({
  id: 'cold.mod4',
  name: 'Hide Add Course Button',
  hide: ['library.add-button@1'],
})
