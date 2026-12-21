import { defineWorkerMod } from '../workerSdk'

defineWorkerMod({
  id: 'mod.strip-tokens',
  name: 'Cobalt Strip Tokens',
  tokens: {
    'library.strip@1': {
      '--sx-tint-1': '#e8efff',
      '--sx-pill-bg': '#1d55ee',
      '--sx-ink': '#ffffff',
      '--sx-ink-muted': '#1d55ee',
      '--sx-border': '#9bb6fa',
    },
  },
})
