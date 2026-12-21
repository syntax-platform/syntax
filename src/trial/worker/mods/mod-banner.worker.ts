import { defineWorkerMod, ui } from '../workerSdk'

defineWorkerMod({
  id: 'mod.banner',
  name: 'Study Banner',
  wrap: {
    'library.grid@1': ({ count, total }) =>
      ui.box(
        { testId: 'mod-grid-wrapper' },
        ui.banner(`Focus session: showing ${count} of ${total} courses`, {
          testId: 'mod-grid-banner',
        }),
        ui.outlet(),
      ),
  },
})
