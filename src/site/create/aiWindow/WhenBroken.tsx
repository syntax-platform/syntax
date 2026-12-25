// React takes a whole tree away when one part of it cannot be drawn. A card in a chat must never become an empty box, so
// what broke is told, and something true stands in its place.
import { Component, type ReactNode } from 'react'

/** Draws inside the part that is watched. Called outside it, a page that throws would take everything with it. */
export const Drawn = ({ draw }: { draw: () => ReactNode }) => draw()

export class WhenBroken extends Component<{ then: (error: unknown) => void; instead?: ReactNode; children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() {
    return { broken: true }
  }
  componentDidCatch(error: unknown) {
    this.props.then(error)
  }
  render() {
    return this.state.broken ? this.props.instead ?? null : this.props.children
  }
}
