# Block contract

**Version** 1. **Source** `packages/lesson/src/block.ts`. **Decisions** 15, 17, 21; spec 09 section 4.4, spec 04 section 5. **Test** `packages/lesson/test/contracts.test.mjs`, plus the tier 1 runner in S0.5 pull request 4.

Two tiers, one type.

- **Author tier**, about ten fields: `block.ts` calls `defineBlock` with `id`, `title`, `description`, `props`, `state`, `initial`, `solution`, `grade`, `describe` and `examples`. `view.tsx` default-exports `blockView(block, View)`. The view gets `props`, `state` and `setState`, plus `phase`, `locked`, `grade`, `solution`, `active` and `ctx`.
- **Official tier** adds fine-grained `actions` with `apply` and `solve`, plus `isReady`, `onRetry`, `lint`, `a11y`, `version` and `upgrades`. `syntax:choice` uses it.

Rules:

- The role is inferred: `grade` means an answer block, `state` without `grade` means a figure, neither means content.
- `grade` returns `correct()`, `wrong(feedback?)`, `partial(score, feedback?)` or `invalid(message)`.
- `defineBlock` returns the content factory, so `numberDial({ target: 7 })` is the lesson node. It freezes the block version into the node.
- `block.ts` never imports React (`BLOCK_LOGIC_IMPORTS_UI`). `grade`, `solution`, `initial` and `describe` are pure, so every problem is proven in Node.
- Defaults: Check is ready when the state differs from `initial`. Try again keeps the state. Reveal shows `solution`.
