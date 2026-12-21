import {
  attachExtension,
  defineTreeModule,
  disableExtension,
  overrideExtension,
  overrideTokens,
  wrapExtension,
  type TreeModuleDefinition,
} from './foundation'

// Mod 1: Add a badge to every course card
export const mod1Badge: TreeModuleDefinition = defineTreeModule({
  id: 'mod.badge',
  name: 'Subject Badge',
  extensions: [
    attachExtension({
      target: 'library.card.badge@1',
      factory: ({ course }) => (
        <span
          data-testid="mod-card-badge"
          style={{
            padding: '2px 7px',
            borderRadius: '9999px',
            backgroundColor: 'var(--sx-bg)',
            border: '1px solid var(--sx-border)',
            fontSize: '11px',
            fontWeight: 600,
            color: 'var(--sx-ink)',
          }}
        >
          {course.subject ?? 'Course'}
        </span>
      ),
    }),
  ],
})

// Mod 2: Replace the card's cover
export const mod2Cover: TreeModuleDefinition = defineTreeModule({
  id: 'mod.cover',
  name: 'Minimal Cover',
  extensions: [
    overrideExtension({
      target: 'library.card.cover@1',
      factory: ({ course }) => {
        const pct =
          course.totalLessons > 0
            ? Math.round((course.completedLessons / course.totalLessons) * 100)
            : 0
        return (
          <div
            className="sx-lib-cover"
            data-testid="mod-custom-cover"
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'flex-end',
              padding: '12px',
              background: 'linear-gradient(135deg, var(--sx-tint-1), var(--sx-tint-3))',
            }}
          >
            <span style={{ fontSize: '28px', fontWeight: 700, color: 'var(--sx-accent)' }}>
              {course.name.charAt(0).toUpperCase()}
            </span>
            <span style={{ fontSize: '12px', color: 'var(--sx-ink-muted)' }}>{pct}% done</span>
          </div>
        )
      },
    }),
  ],
})

// Mod 3: Wrap the grid with a banner above it
export const mod3Banner: TreeModuleDefinition = defineTreeModule({
  id: 'mod.banner',
  name: 'Study Banner',
  extensions: [
    wrapExtension({
      target: 'library.grid@1',
      factory: (ctx, original) => (
        <div data-testid="mod-grid-wrapper">
          <div
            data-testid="mod-grid-banner"
            style={{
              marginBottom: '12px',
              padding: '10px 14px',
              borderRadius: 'var(--sx-radius-md)',
              border: '1px solid var(--sx-border)',
              backgroundColor: 'var(--sx-tint-1)',
              fontSize: 'var(--sx-text-meta)',
              color: 'var(--sx-ink)',
            }}
          >
            Focus session: showing {ctx.count} of {ctx.total} courses
          </div>
          {original()}
        </div>
      ),
    }),
  ],
})

// Mod 4: Hide "Add a course"
export const mod4HideAdd: TreeModuleDefinition = defineTreeModule({
  id: 'mod.hide-add',
  name: 'Hide Add Button',
  extensions: [disableExtension({ target: 'library.add-button@1' })],
})

// Mod 5: Restyle the strip through tokens only
export const mod5StripTokens: TreeModuleDefinition = defineTreeModule({
  id: 'mod.strip-tokens',
  name: 'Cobalt Strip Tokens',
  extensions: [
    overrideTokens({
      target: 'library.strip@1',
      tokens: {
        '--sx-tint-1': '#e8efff',
        '--sx-pill-bg': '#1d55ee',
        '--sx-ink': '#ffffff',
        '--sx-ink-muted': '#1d55ee',
        '--sx-border': '#9bb6fa',
      },
    }),
  ],
})

// Mod 6a: Throws on render
export const mod6Crash: TreeModuleDefinition = defineTreeModule({
  id: 'mod.crash',
  name: 'Crash Mod',
  extensions: [
    overrideExtension({
      target: 'library.card.cover@1',
      factory: () => {
        throw new Error('Cover renderer exploded')
      },
    }),
  ],
})

// Mod 6b: Loops forever on render
export const mod6Loop: TreeModuleDefinition = defineTreeModule({
  id: 'mod.loop',
  name: 'Infinite Loop Mod',
  extensions: [
    attachExtension({
      target: 'library.before-grid@1',
      factory: () => {
        let spin = 1
        while (spin !== 0) {
          spin = ((spin + 1) & 0x7fffffff) | 1
        }
        return <span>{spin}</span>
      },
    }),
  ],
})

// Mod 7: Two modules overriding the same node
export const mod7ConflictA: TreeModuleDefinition = defineTreeModule({
  id: 'mod.conflict-a',
  name: 'Cover Alpha',
  extensions: [
    overrideExtension({
      target: 'library.card.cover@1',
      factory: ({ course }) => (
        <div
          className="sx-lib-cover"
          data-testid="mod-conflict-a-cover"
          style={{
            display: 'grid',
            placeItems: 'center',
            backgroundColor: '#e8efff',
            color: '#1d55ee',
            fontWeight: 700,
          }}
        >
          Alpha: {course.name}
        </div>
      ),
    }),
  ],
})

export const mod7ConflictB: TreeModuleDefinition = defineTreeModule({
  id: 'mod.conflict-b',
  name: 'Cover Beta',
  extensions: [
    overrideExtension({
      target: 'library.card.cover@1',
      factory: ({ course }) => (
        <div
          className="sx-lib-cover"
          data-testid="mod-conflict-b-cover"
          style={{
            display: 'grid',
            placeItems: 'center',
            backgroundColor: '#fde9ee',
            color: '#ca2a56',
            fontWeight: 700,
          }}
        >
          Beta: {course.name}
        </div>
      ),
    }),
  ],
})

export const ALL_TREE_MODS: Record<string, TreeModuleDefinition> = {
  badge: mod1Badge,
  cover: mod2Cover,
  banner: mod3Banner,
  'hide-add': mod4HideAdd,
  'strip-tokens': mod5StripTokens,
  crash: mod6Crash,
  loop: mod6Loop,
  'conflict-a': mod7ConflictA,
  'conflict-b': mod7ConflictB,
}
