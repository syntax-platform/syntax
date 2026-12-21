import { defineWorkerMod } from '../workerSdk'

defineWorkerMod({
  id: 'mod.crash',
  name: 'Crash Mod',
  replace: {
    'library.card.cover@1': () => {
      throw new Error('Cover renderer exploded')
    },
  },
})
