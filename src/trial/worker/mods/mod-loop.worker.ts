import { defineWorkerMod, ui } from '../workerSdk'

defineWorkerMod({
  id: 'mod.loop',
  name: 'Infinite Loop Mod',
  add: {
    'library.before-grid@1': () => {
      let spin = 1
      while (spin !== 0) {
        spin = ((spin + 1) & 0x7fffffff) | 1
      }
      return ui.text(String(spin))
    },
  },
})
