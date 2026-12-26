/** Lets the page answer a touch between two bits of long work: wait for it often, it only stops when it is time to. */
export function breathing(most = 8): () => Promise<void> | null {
  let since = performance.now()
  return () => performance.now() - since < most ? null : new Promise(ok => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = () => { port1.close(); since = performance.now(); ok() }
    port2.postMessage(0)
  })
}
