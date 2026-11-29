// @syntax/api: everything an extension calls, plus the shared contracts the host and the CLI
// both use (manifest, messages, diagnostics, events, CLI envelope). The host provides this
// module at runtime, so every extension gets the live copy (DECISIONS 1).
export * from './ids.ts'
export * from './messages.ts'
export * from './diagnostics.ts'
export * from './manifest.ts'
export * from './events.ts'
export * from './extension.ts'
export * from './cli.ts'
export * from './version.ts'
