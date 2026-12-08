/**
 * Opens the Dev and Beta log drawer from elsewhere (the Menu), so no Logs
 * button has to float over the page (rule 2).
 */
type Listener = () => void

const listeners = new Set<Listener>()

export function openLogViewer(): void {
  for (const listener of [...listeners]) listener()
}

export function subscribeLogViewerOpen(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
