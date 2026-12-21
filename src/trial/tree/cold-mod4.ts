import { defineTreeModule, disableExtension } from './foundation'

export default defineTreeModule({
  id: 'cold.mod4',
  name: 'Hide Add Course Button',
  extensions: [
    disableExtension({
      target: 'library.add-button@1',
    }),
  ],
})
