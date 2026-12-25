/**
 * The pictures on the tabs, our own drawing: lines at rest, solid where you are. `line` is only a line in both, `gap` cuts
 * a solid one open. The first frame (index.html) has the same ones, drawn before any of this is there.
 */
export const TAB_ICONS = {
  library: { solid: 'M3.5 4.5h4.4v15H3.5zM10 4.5h4.4v15H10zM16.4 5.6l3-.8 3.3 13.9-3 .8z', line: '', gap: '' },
  community: { solid: 'M12 5.8a6.2 6.2 0 1 0 0 12.4a6.2 6.2 0 1 0 0-12.4z', line: 'M17.4 7.9c2.7-.5 4.6-.3 5 .6c.8 1.7-3.2 5-8.9 7.5S2.4 19.2 1.6 17.5c-.4-.9.5-2.4 2.4-4', gap: 'M20 10.7c-1.5 1.4-3.8 3-6.5 4.2s-5.3 2-7.4 2.3' },
  create: { solid: 'M4 20l1.1-4.9L16.3 3.9a1.9 1.9 0 0 1 2.7 0l1.1 1.1a1.9 1.9 0 0 1 0 2.7L8.9 18.9z', line: '', gap: 'M13.6 6.6l3.8 3.8' },
  profile: { solid: 'M12 3.8a4.1 4.1 0 1 0 0 8.2a4.1 4.1 0 1 0 0-8.2zM4.2 20.2c.6-3.6 3.7-5.4 7.8-5.4s7.2 1.8 7.8 5.4z', line: '', gap: '' },
} as const

export type TabIconName = keyof typeof TAB_ICONS

export function TabIcon({ name }: { name: TabIconName }) {
  const { solid, line, gap } = TAB_ICONS[name]
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path className="is-solid" d={solid} />
      {gap && <path className="is-gap" d={gap} />}
      {line && <path d={line} />}
    </svg>
  )
}
