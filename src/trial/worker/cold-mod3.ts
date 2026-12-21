import { defineWorkerMod, ui } from './workerSdk'

export default defineWorkerMod({
  id: 'cold.mod3',
  name: 'Course Grid Banner',
  wrap: {
    'library.grid@1': ({ count, total }) =>
      ui.stack(
        {},
        ui.banner(`Showing ${count} of ${total} courses`, {
          testId: 'cold-banner',
        }),
        ui.outlet(),
      ),
  },
})
