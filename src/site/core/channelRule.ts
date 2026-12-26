export type SyntaxChannel = 'stable' | 'beta' | 'alpha' | 'dev' | 'local'

/**
 * Which channel a page is, from the build's own setting, or from the host when the build has none. This function's own
 * text also runs in the page's head, before anything loads (channelSky.ts, devHomeScript.ts), so it uses no outside name.
 */
export function channelOf(setting: string, hostname: string): SyntaxChannel {
  const said = setting.trim().toLowerCase()
  if (said === 'stable' || said === 'beta' || said === 'alpha' || said === 'dev' || said === 'local') return said
  const host = hostname.toLowerCase()
  if (
    /^(localhost|127\.0\.0\.1|::1|\[::1\])$|\.local$|^10(\.\d{1,3}){3}$|^172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2}$|^192\.168(\.\d{1,3}){2}$|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])(\.\d{1,3}){2}$/.test(
      host,
    )
  )
    return 'local'
  if (/^dev\.|-dev\./.test(host)) return 'dev'
  if (/^beta\.|-beta\./.test(host)) return 'beta'
  if (/^alpha\.|-alpha\./.test(host)) return 'alpha'
  return 'stable'
}
