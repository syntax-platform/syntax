// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { channelScript, writeChannelSky } from '../channelSky/channelSky'
import { getChannelLabel } from '../core/channel'
import { channelOf } from '../core/channelRule'

/** Runs the page's own script for an address and returns the channel it names, or null. */
function named(setting: string, hostname: string): string | null {
  const documentElement = { dataset: {} as Record<string, string> }
  new Function('location', 'document', 'getComputedStyle', channelScript(setting))(
    { hostname, pathname: '/' },
    { documentElement, querySelector: () => null, addEventListener: () => {}, hidden: false },
    () => ({ getPropertyValue: () => '' }),
  )
  return documentElement.dataset.channel ?? null
}

const HOSTS = [
  'localhost', '127.0.0.1', '[::1]', 'mac.local', '10.0.0.4', '10.example.com', '172.16.0.2', '172.32.0.2',
  '192.168.1.9', '100.77.20.104', '100.200.1.1', 'dev.example.com', 'app-dev.example.com', 'beta.example.com',
  'app-beta.example.com', 'alpha.example.com', 'alphabet.example.com', 'example.github.io', 'developer.example.com',
]

describe('the channel sky', () => {
  it('names the same channel as core/channelRule.ts at every host and setting', () => {
    for (const envChannel of ['', 'stable', 'beta', 'alpha', 'dev', 'local', 'nonsense']) {
      for (const hostname of HOSTS) {
        const label = getChannelLabel(channelOf(envChannel, hostname))
        expect(named(envChannel, hostname), `${envChannel} ${hostname}`).toBe(label?.toLowerCase() ?? null)
      }
    }
  })

  it('is in the page before the app, with a sky for each channel', () => {
    const page = writeChannelSky('<html><head></head><body></body></html>', ' Dev ')
    expect(page).toContain('("dev", location.hostname)')
    for (const look of ["html[data-channel='beta']", "html[data-channel='beta'][data-theme='dark']", "html[data-channel='alpha']", "html[data-channel='alpha'][data-theme='dark']", "html[data-channel='dev']", "html[data-channel='dev'][data-theme='dark']"]) {
      expect(page).toContain(`${look}{--sky-clouds:url("data:image/svg+xml,`)
    }
    expect(page.indexOf('--sky-clouds:')).toBeLessThan(page.indexOf('</head>'))
  })
})
