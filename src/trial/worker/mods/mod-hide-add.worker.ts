import { defineWorkerMod } from '../workerSdk'

defineWorkerMod({
  id: 'mod.hide-add',
  name: 'Hide Add Button',
  hide: ['library.add-button@1'],
})
