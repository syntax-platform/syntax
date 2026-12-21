import { defineMod, hide } from './foundation'

export default defineMod({
  id: 'cold.mod4',
  name: 'Hide Add Course Button',
  contributions: [hide('library.add-button@1')],
})
