// The recovery page in index.html must work when the app cannot, so the app loads only without it.
if (!window.__syntaxRecovery) {
  import('./app').catch(error => {
    console.error('Syntax could not load.', error)
    window.location.hash = '#/recovery'
  })
}

export {}
