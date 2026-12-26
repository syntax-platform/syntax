declare module 'winbox/src/js/winbox.js' {
  /** The parts of WinBox 0.2.82 that the reference window uses. */
  export default class WinBox {
    constructor(options: Record<string, unknown>)
    window: HTMLElement
    body: HTMLElement
    x: number
    y: number
    width: number
    height: number
    onclose?: () => boolean
    move(x: number, y: number): this
    close(force?: boolean): void
  }
}
