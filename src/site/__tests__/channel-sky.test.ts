// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { channelScript, writeChannelSky } from '../channelSky/channelSky'
import { getChannelLabel, resolveChannel } from '../core/channel'

/** Runs the page's own script for an address and returns the channel it names, or null. */
function named(setting: string, hostname: string, pathname = '/'): string | null {
  const documentElement = { dataset: {} as Record<string, string> }
  new Function('location', 'document', 'getComputedStyle', channelScript(setting))(
    { hostname, pathname },
    { documentElement, querySelector: () => null, addEventListener: () => {}, hidden: false },
    () => ({ getPropertyValue: () => '' }),
  )
  return documentElement.dataset.channel ?? null
}

const HOSTS = [
  'localhost', '127.0.0.1', '[::1]', 'mac.local', '10.0.0.4', '10.example.com', '172.16.0.2', '172.32.0.2',
  '192.168.1.9', '100.77.20.104', '100.200.1.1', 'dev.example.com', 'app-dev.example.com', 'beta.example.com',
  'app-beta.example.com', 'example.github.io', 'developer.example.com',
]
const PATHS = ['/', '/dev', '/dev/app/', '/syntax-dev/', '/beta/', '/syntax-beta/app/', '/syntax/', '/devices/']

describe('the channel sky', () => {
  it('names the same channel as core/channel.ts at every address and setting', () => {
    for (const envChannel of ['', 'stable', 'beta', 'dev', 'local', 'nonsense']) {
      for (const hostname of HOSTS) {
        for (const pathname of PATHS) {
          const label = getChannelLabel(resolveChannel({ envChannel, hostname, pathname }).channel)
          expect(named(envChannel, hostname, pathname), `${envChannel} ${hostname}${pathname}`).toBe(
            label?.toLowerCase() ?? null,
          )
        }
      }
    }
  })

  it('is in the page before the app, with a sky for each channel', () => {
    const page = writeChannelSky('<html><head></head><body></body></html>', ' Dev ')
    expect(page).toContain('var channel = "dev"')
    for (const look of ["html[data-channel='beta']", "html[data-channel='beta'][data-theme='dark']", "html[data-channel='dev']", "html[data-channel='dev'][data-theme='dark']"]) {
      expect(page).toContain(`${look}{--sky-clouds:url("data:image/svg+xml,`)
    }
    expect(page.indexOf('--sky-clouds:')).toBeLessThan(page.indexOf('</head>'))
  })
})
