// TRIAL ONLY: a tiny MCP Apps host built on ext-apps' own AppBridge, to run both card entries the same way.
import { AppBridge, PostMessageTransport } from '@modelcontextprotocol/ext-apps/app-bridge'
declare const BUNDLE: string
declare const SNAP: unknown
const log = (m: string) => { (window as any).__log = [...((window as any).__log ?? []), m] }
const iframe = document.createElement('iframe')
iframe.style.cssText = 'width:680px;height:600px;border:1px solid #ccc'
iframe.srcdoc = (window as any).BUNDLE
document.body.append(iframe)
iframe.onload = async () => {
  const bridge = new AppBridge(null, { name: 'trial-host', version: '1' }, { openLinks: {}, serverTools: {} } as any)
  bridge.oninitialized = () => {
    log('initialized')
    bridge.sendToolInputPartial({ arguments: { course: { name: 'Half' } } })
    bridge.sendToolInput({ arguments: { course: { name: 'Fractions' } } })
    setTimeout(() => bridge.sendToolResult({ content: [{ type: 'text', text: 'Created' }], structuredContent: { courseId: 'c1' }, _meta: { syntax: (window as any).SNAP } } as any), 300)
  }
  bridge.onsizechange = (p: any) => log('size ' + JSON.stringify(p))
  await bridge.connect(new PostMessageTransport(iframe.contentWindow!, iframe.contentWindow!))
  bridge.setHostContext({ theme: 'light', displayMode: 'inline', containerDimensions: { width: 680, maxHeight: 600 } } as any)
}
