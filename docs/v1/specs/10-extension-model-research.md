> Detailed design spec. Where this file and docs/v1/DECISIONS.md differ, DECISIONS.md wins.

# 10. Extension and Patching Model: Research and Recommendation

Research lead: extension and patching model. Status: research input for 02 (API surface), for critique.
Question from the owner (BRIEF 0.2): "Fabric Mixins are one option, but is it the best? Find the best of the best (even if infeasible), the best simple option, and judge whether patching would cause bugs for small models."

Trade-offs are ranked by functionality, then reliability, then simplicity, then extensibility (BRIEF 0). Ease of use for small models is treated as a top concern throughout (BRIEF 0.2).

How this was researched: primary docs and source pages for every system below were read through fetch agents during this session, with short verbatim quotes checked against the page. Every claim carries a link. Anything that was not read verbatim is marked **(unverified)**. Two pages could not be read (Emacs `add-hook` depth and advice `depth`, both rate limited), and those details are left out instead of filled from memory.

---

## 0. Answer in one page

1. **Mixins are the best tool for a host that cannot be changed. Syntax is not that host.** Mixin exists because Minecraft is closed, obfuscated and does not ship extension points, so mods must rewrite bytecode. Even there, Fabric's own docs push authors away from the raw forms: "Overwriting is inherently incompatible, and unless the intent is to use that incompatibility, it should never be done" and events "often substitute the use of mixins" ([Fabric mixin intro](https://wiki.fabricmc.net/tutorial:mixin_introduction), [Fabric events](https://docs.fabricmc.net/develop/events)). Syntax owns its core and can add a typed extension point in a minor release. The right model is **cooperative**: core exposes named, typed points, and mods compose on them. Raw patching stays available only as a tracked escape hatch.

2. **The best of the best** is not one system. It is six ideas from six systems:
   - CodeMirror's rule that **every extension point defines how multiple contributions combine** (facets with a `combine` function and precedence).
   - Fabric and MixinExtras' rule that **compose-by-default beats exclusive**: wrappers chain, overwrites conflict.
   - JupyterLab and Backstage's **"core is built from the same plugins"** with replaceable, disable-able units.
   - Harmony's and Emacs's **inspectable patch state**: you can always ask "who changed this, in what order".
   - VS Code's **isolation and bisect**: the editor keeps running, and a bad extension can be found in O(log N) steps.
   - Rust's **Crater**: test the whole ecosystem against every host change before shipping it.
   The infeasible ideal on top: every combination of installed mods proven to work against every Syntax version. Section 2 explains what of that is reachable.

3. **The best simple option for Syntax** is a ladder of six mechanisms, each with exactly one job, so there is one obvious way to do each thing (section 3):

   | Rung | Verb | Job | Composes? |
   |---|---|---|---|
   | 1 | `ctx.<area>.add(...)` and `ctx.ui.slot(...)` | Add new things and add UI into named places | Always |
   | 2 | `ctx.events.on(...)` | Observe | Always |
   | 3 | `ctx.hooks.tap(...)` | Change a value or a decision. The hook's name fixes its kind (filter, veto, wrap); the author never chooses | Always (chained) |
   | 4 | `ctx.ui.wrap(...)` / `ctx.ui.replace(...)` | Change an existing piece of UI. The wrapper is a normal React component that receives `Original` | `wrap` yes, `replace` exclusive with a report |
   | 5 | `ctx.<area>.override(id, ...)` | Swap another owner's registered item (a block, a command, a screen) | Exclusive with a report |
   | 6 | `ctx.internals.*` | Escape hatch: internal surfaces, tracked method patches, global CSS, raw DOM | Tracked, attributed, cleaned up, no promise |

   This is 02's design with five corrections: wrappers become components (fixes a Rules of Hooks trap that 02's own example falls into), the `props` patch is dropped, auto-generated internal surfaces become explicit typed handles, cross-mod conflicts never throw, and a tracked raw patch replaces "no raw patching at all" (which full-access mods would get around untracked anyway).

4. **Small models and patching:** raw patching (Mixin-style injection, Harmony prefixes, monkey patching, DOM edits, global CSS) **would cause bugs**: it is fragile for experts, its failure modes are silent, and small models are weakest exactly on rare, new APIs. Rungs 1 to 3 are easy for a small model and hard to misuse when the types are strict. Rung 4 is safe if the wrapper is a component and the host detects the three classic wrapper bugs at runtime. Rungs 5 and 6 should never appear in templates or default skills. Section 4 walks every mechanism end to end with the bugs and how the tooling surfaces them.

---

## 1. Survey: the strongest extensibility models

For each system: how mods extend or change behavior, how conflicts are detected and resolved, how compatibility survives host updates, and what breaks in practice.

### 1.1 Fabric: Mixins, Fabric API events, entrypoints

**How mods change behavior.**
- **Mixins** rewrite classes at load time. Injector kinds have very different compatibility. From the Fabric introduction table: injectors are such that "multiple injectors may target the same element and chain with one another for compatibility"; redirectors make it "impossible for more than on[e] Redirector to apply to the same target"; and "Overwriting is inherently incompatible" ([mixin intro](https://wiki.fabricmc.net/tutorial:mixin_introduction)).
- Even `@Inject` is discouraged when a narrower tool fits: "It is important to not use `@Inject`, and in particular its cancelling, if the goal can be achieved with a more precise and less intrusive changes" ([mixin injects](https://wiki.fabricmc.net/tutorial:mixin_injects)).
- **MixinExtras** (bundled with Fabric Loader since 0.15) exists to make patches chain. `@WrapOperation` "should be used in favour of `Redirect`s ... as unlike `Redirect`s, this chains when used by multiple people", and "The first to be applied receives an `Operation` representing the vanilla call, if another is applied it receives an `Operation` representing the first one's wrapping" ([WrapOperation](https://github.com/LlamaLad7/MixinExtras/wiki/WrapOperation)). `@ModifyExpressionValue` and `@WrapWithCondition` likewise: "Multiple mods can do this at the same time, and all their modifications will be applied" ([ModifyExpressionValue](https://github.com/LlamaLad7/MixinExtras/wiki/ModifyExpressionValue), [WrapWithCondition](https://github.com/LlamaLad7/MixinExtras/wiki/WrapWithCondition)).
- **Fabric API events** are the cooperative layer: "Events are hooks that satisfy common use cases and/or provide enhanced compatibility and performance between mods that hook into the same areas of the code. The use of events often substitutes the use of mixins" ([events](https://docs.fabricmc.net/develop/events)). An event is built with `EventFactory.createArrayBacked`; the invoker loops over listeners and returns the first result that is not `PASS` (`SUCCESS` and `FAIL` both stop processing).
- **Entrypoints** (`main`, `client`, `server`, plus custom ones) are how mods start and how mods offer APIs to each other: "Mods can call each others' entrypoints for integration purposes", and "When the provider is not present, the entrypoint will simply be ignored" ([entrypoint](https://wiki.fabricmc.net/documentation:entrypoint)).

**Conflicts.** Two `@Overwrite`s: "The mixin with the highest defined priority will win, and only the overwrite from that mixin will actually be present in the target class. If a later mixin tries to overwrite a method from a mixin with a higher priority, a warning is generated" ([Overwriting Methods](https://github.com/SpongePowered/Mixin/wiki/Introduction-to-Mixins---Overwriting-Methods)). An overwrite also silently wipes others' work: "any other mod using a transformer to change the target method will have their changes eradicated" (same page). An injector whose target is missing usually fails silently: "Silent failure is usually reserved for Injectors whose Injection Points match no opcodes"; `require` turns that into an error ([Callback Injectors](https://github.com/SpongePowered/Mixin/wiki/Advanced-Mixin-Usage---Callback-Injectors)).

**Compatibility across updates.** None by design: injection points are queries against the target's bytecode. "With the exception of `HEAD` ... all injection points, especially those using `ordinal` offsets or with other parameterised settings, should be checked when the target codebase changes" (Callback Injectors page). Fabric's answer is to keep stable behavior in Fabric API modules and leave Mixins as the last resort. Entrypoint order "is mostly undefined and cannot be altered" ([entrypoint](https://wiki.fabricmc.net/documentation:entrypoint)).

**What breaks in practice.** Injection points that no longer match after a game update (silent unless `require` is set); two redirects or overwrites on the same target; ordinal and local-variable capture ("`@Local` capture is particularly brittle specifically in the context of obfuscated code", [mixin injects](https://wiki.fabricmc.net/tutorial:mixin_injects)). Debugging needs special flags (`-Dmixin.debug.export=true`, `-Dmixin.dumpTargetOnFailure=true`) and handler names mangled as `<injector type>$<session id>$<modid>$<method>` so a crash can be traced to a mod ([mixin export](https://wiki.fabricmc.net/tutorial:mixin_export)). A crash report that names the culprit mod is widely described by the community but was **not found verbatim** in the pages read.

**Lesson for Syntax.** Copy the *ranking* (events and chaining wrappers first, exclusive overwrite last, with priority and a warning) and the *attribution*. Do not copy the targeting model (string descriptors and ordinals): it is the root of Mixin fragility, and Syntax has no need for it because it owns core.

### 1.2 Forge and NeoForge: event bus, capabilities, data-driven registries

**How mods change behavior.** A typed event bus with five priorities, "executed from highest to lowest priority"; cancellable events where "If an event is cancelled, other event handlers for this event will not run" unless a listener sets `receiveCanceled`; some events return a `TriState` where `DEFAULT` means "execute default Vanilla behavior" ([NeoForge events](https://docs.neoforged.net/docs/concepts/events)). Two buses: a per-mod lifecycle bus and the game bus. Registries keyed by namespaced IDs, filled through `DeferredRegister` ([registries](https://docs.neoforged.net/docs/concepts/registries)). **Capabilities** "separate what a block, entity or item stack can do from how it does it", so "my fluid container [is] compatible with fluid containers from other mods" ([capabilities](https://docs.neoforged.net/docs/inventories/capabilities)). Data maps attach "data-driven, reloadable objects" to registered entries ([data maps](https://docs.neoforged.net/docs/resources/server/datamaps/)). Access transformers widen visibility of vanilla members ([ATs](https://docs.neoforged.net/docs/advanced/accesstransformers)).

**Conflicts.** Capability providers "are asked for a capability in the order that they are registered"; to go first, register at higher priority. What happens when two providers both answer is **not stated** (unverified). Data maps have explicit mergers: "A merger can be used to handle conflicts between multiple data packs", default "will overwrite existing values". Dependencies are declared as `required`, `optional`, `incompatible` ("prevents the mod from loading if this dependency is present") or `discouraged` ("presents a warning"), with `ordering` `BEFORE`/`AFTER` that "may cause a crash due to a cyclic dependency" ([mod files](https://docs.neoforged.net/docs/gettingstarted/modfiles)). Duplicate mod IDs stop the game from loading.

**Compatibility.** The docs are versioned per Minecraft release; no deprecation policy or update-breakage list was found (unverified). NeoForge's stance on Mixins was **not found** in its docs (the mod file format simply supports a `[[mixins]]` section).

**Lesson for Syntax.** Typed events with a small number of named priorities, explicit "decision" results (`TriState`, `PASS/SUCCESS/FAIL`), capabilities as typed services keyed by token, and declared mergers for shared data. NeoForge's per-mod lifecycle bus is a reminder that "setup" and "runtime" events should not share a channel.

### 1.3 Harmony (C#, Unity and RimWorld)

**How mods change behavior.** Runtime method patching with prefix, postfix, transpiler (rewrite IL), finalizer (wrap in try/catch) and reverse patch ([patching](https://harmony.pardeike.net/articles/patching.html)). A prefix returning `false` skips the original: "The first prefix that returns false will skip all remaining prefixes unless they have no side effects ... and will skip the original too", and "It is not recommended to skip the original unless you want to completely change the way it works ... using a postfix or a transpiler is always preferred" ([prefix](https://harmony.pardeike.net/articles/patching-prefix.html)). Postfixes always run: "Harmony will not skip any postfix regardless of what any prefix or the original method do" ([postfix](https://harmony.pardeike.net/articles/patching-postfix.html)).

**Conflicts.** Patches stack: "Patching a method does not override any previous patches that other users of Harmony apply to the same method" ([execution](https://harmony.pardeike.net/articles/execution.html)). Ordering by `[HarmonyPriority]` (default `Priority.Normal`, 400) plus `[HarmonyBefore]`/`[HarmonyAfter]` naming other owners' IDs; the docs' own example shows two same-priority postfixes where "the second Postfix overrides the result of the first one", fixed by `HarmonyAfter` ([priorities](https://harmony.pardeike.net/articles/priorities.html)). Patch state is inspectable: `Harmony.GetPatchInfo(original)` returns owners and every prefix, postfix and transpiler with index, priority, before and after; `Harmony.GetAllPatchedMethods()` lists everything patched by anyone ([basics](https://harmony.pardeike.net/articles/basics.html)).

**Compatibility.** None by design. Transpilers re-run "every time someone else adds a transpiler for the same methods"; authors are told "don't depend on fixed counts or structures" ([transpiler](https://harmony.pardeike.net/articles/patching-transpiler.html)). Limits: inlined methods cannot be patched, "Patching generic methods ... is tricky", "You cannot add fields to classes" ([intro](https://harmony.pardeike.net/articles/intro.html)).

**What breaks in practice.** The RimWorld community guide: postfixes "are guaranteed to run ... Use these for greatest compatibility"; a skipping prefix "will cause compatibility issues if you're not very careful"; "Transpilers are difficult to debug and therefore hard to create/maintain/update" ([RimWorld wiki](https://rimworldwiki.com/wiki/Modding_Tutorials/Harmony)).

**Lesson for Syntax.** Harmony is the clearest proof that **"after" patches compose and "skip the original" patches do not**. Copy: priority plus before/after by owner ID (02 already does), and a `GetPatchInfo` equivalent that any author or agent can query.

### 1.4 Emacs: advice and hooks

**How mods change behavior.** Hooks are the primary mechanism; advice wraps any named function with a combinator: `:before`, `:after`, `:around` ("provide the old function as an extra argument"), `:override` ("completely replaces the old function"), `:before-while`, `:before-until`, `:after-while`, `:after-until`, `:filter-args`, `:filter-return` ([combinators](https://www.gnu.org/software/emacs/manual/html_node/elisp/Advice-Combinators.html)). Note how this list is exactly "filter", "veto" and "wrap" in different clothes.

**Conflicts and inspection.** Advice is tracked: `advice-member-p` and `advice-mapc` list it, `advice-remove` undoes it. The manual's argument for advice over raw redefinition is the tracking itself: modifying a function "via lower-level primitives like `fset`, `defalias`, or `cl-letf`" is "even more problematic"; advice "keeps track of the modifications, so they can be listed and undone" ([named functions](https://www.gnu.org/software/emacs/manual/html_node/elisp/Advising-Named-Functions.html)). The `depth` ordering property exists but could not be read this session (unverified).

**Guidance.** The strongest statement found anywhere against patching, from the people who built the most flexible patching system: "Modifying a named function should be reserved for the cases where you cannot modify Emacs's behavior in any other way. If it is possible to do the same thing via a hook, that is preferable"; "If you are writing code for release, for others to use, try to avoid including advice in it"; "It is generally cleaner to create a new hook in `foo`, and make `bar` use the hook"; it "can be a source of bugs, since existing callers to the function may assume the old behavior" (same page).

**Lesson for Syntax.** (a) The missing-hook answer is "add a hook to core", which Syntax can do. (b) If raw patching is allowed at all, it must be *tracked* (listable, removable, attributed), never raw assignment.

### 1.5 Eclipse and OSGi: extension points and the extension registry

**How mods extend.** Plugins declare extension points; other plugins contribute extensions; the host reads them through `IExtensionRegistry` (`registry.getExtensionPoint("org.eclipse.ui.views")`, then `point.getExtensions()`) ([runtime registry](https://help.eclipse.org/latest/topic/org.eclipse.platform.doc.isv/guide/runtime_registry.htm)). The point's schema and lazy class loading were not covered by the page read (unverified). OSGi's whiteboard pattern: "a server that uses the OSGi service registry to find its constituents, where each constituent is registered as a service", preferred over listeners because the "listener" model "is more work" ([OSGi enRoute patterns](https://enroute.osgi.org/FAQ/400-patterns.html)).

**Compatibility.** Eclipse's API evolution rules are the most rigorous public statement of compatibility discipline: "API Prime Directive: When evolving the Component API from release to release, do not break existing Clients"; "Every aspect of the API matters to some Client"; adding a method to an interface "which Clients may implement ... is definitely a breaking change"; deprecated elements "need to continue working as advertised for a couple more releases" ([Evolving Java-based APIs](https://wiki.eclipse.org/Evolving_Java-based_APIs)). API Tooling baselines and OSGi semantic version rules were not readable (unverified).

**What breaks.** Not documented in the pages read. **Lesson for Syntax:** the whiteboard pattern is what a typed registry is; the API discipline matters more than the mechanism. The practical Syntax equivalent of Eclipse's API baselines is an automated `.d.ts` diff in core CI (section 3.8).

### 1.6 VS Code: contribution points, activation events, extension API

**How mods extend.** JSON contribution points in `package.json` (`contributes.commands`, `menus` with `when` clauses and `group@n` ordering, `keybindings`, `views`) plus a code API ([contribution points](https://code.visualstudio.com/api/references/contribution-points); menu ordering details came from a summary, unverified verbatim). Activation is lazy; since 1.74 many activation events are implied by contributions ([activation events](https://code.visualstudio.com/api/references/activation-events)).

**Protecting the host.** Extensions run in a separate Extension Host so that "misbehaving extensions should not impact the user experience", preventing them from "Impacting startup performance; Slowing down UI operations; Modifying the UI" ([extension host](https://code.visualstudio.com/api/advanced-topics/extension-host)). The no-DOM rule, verbatim: "Extensions have no access to the DOM of VS Code UI. You cannot write an extension that applies custom CSS to VS Code or adds an HTML element to VS Code UI", so that "we can continue to improve the DOM of VS Code without breaking existing extensions" ([capabilities overview](https://code.visualstudio.com/api/extension-capabilities/overview)). Extension bisect halves the enabled set each round, "O(log N)", and the isolation "guarantees that VS Code keeps running, the cursor always blinks, and that you can always save your work" ([bisect](https://code.visualstudio.com/blogs/2021/02/16/extension-bisect)). Proposed APIs are "subject to change, only available in Insiders distribution and should not be used in published extensions" ([proposed API](https://code.visualstudio.com/api/advanced-topics/using-proposed-api)).

**Conflicts.** How two extensions binding the same key are resolved was **not documented** in the pages read (unverified).

**What breaks.** By design, nothing in the UI, because extensions cannot touch it. The cost is functionality: VS Code cannot be themed beyond tokens or restructured, which is the opposite of what the owner wants (BRIEF 0: "a mod, not a sandboxed widget"). V1 of Syntax already tried this model and failed (BRIEF 3).

**Lesson for Syntax.** Keep the *guarantees* (sealed shell, recovery, bisect), not the *wall*. VS Code's own reason for the wall ("improve the DOM without breaking extensions") is the reason Syntax's escape hatch must be labeled "no promise".

### 1.7 Obsidian: Plugin and Component lifecycle, monkey-around

**How mods extend.** `Plugin extends Component`; `addCommand`, `addRibbonIcon`, `addStatusBarItem`, `addSettingTab`, `registerView`, `registerMarkdownPostProcessor`, `registerEditorExtension` (a CodeMirror 6 extension) ([obsidian.d.ts](https://raw.githubusercontent.com/obsidianmd/obsidian-api/master/obsidian.d.ts), Plugin declarations read verbatim; `Component` signatures from a partial summary, unverified verbatim). Plugins have full DOM and app access. Guidelines: "Any resources created by the plugin, such as event listeners, must be destroyed or released when the plugin unloads", preferably with `registerEvent()` and friends ([plugin guidelines](https://docs.obsidian.md/Plugins/Releasing/Plugin+guidelines)).

**Patching.** Not part of the API. The community uses [monkey-around](https://github.com/pjeby/monkey-around): "Co-operatively, removably, monkeypatch around JS methods"; `around()` returns an uninstaller, and "the uninstallers can be called in any order"; a wrapper uninstalled while another sits on top stays as a pass-through and "will delegate to the original method"; `dedupe(key, ...)` ensures "one (and only one) version of the patch is applied". The Obsidian guidelines page has **no guidance on monkey patching** (checked).

**Conflicts and compatibility.** Not managed by the host. Plugins patching private methods break when Obsidian changes them; no first-party conflict report exists (based on the absence of any such API in `obsidian.d.ts`; the breakage claim itself is community knowledge, unverified).

**Lesson for Syntax.** Obsidian proves the owner's target feel (full access, simple files, cleanup on unload) works at scale. Its gap is exactly patching: no attribution, no conflict report, no compatibility label. monkey-around's out-of-order uninstall is the right mechanism for Syntax's tracked escape hatch.

### 1.8 WordPress: actions and filters, plus Gutenberg's React filters and SlotFill

**How mods extend.** "an action takes the info it receives, does something with it, and returns nothing"; "a filter takes the info it receives, modifies it somehow, and returns it", and filters "should never have side effects" ([hooks](https://developer.wordpress.org/plugins/hooks/)). `add_filter($hook, $callback, $priority = 10, $accepted_args = 1)`: "Lower numbers correspond with earlier execution, and functions with the same priority are executed in the order in which they were added" ([add_filter](https://developer.wordpress.org/reference/functions/add_filter/)).

**Gutenberg (React).** `@wordpress/hooks` requires a namespace per callback ("vendor/plugin/function") so it can be removed by namespace ([hooks package](https://developer.wordpress.org/block-editor/reference-guides/packages/packages-hooks/)). Component filters: `editor.BlockEdit` "receives the original block `BlockEdit` component and returns a new wrapped component", with a warning that because it "is run for all blocks, consuming it has the potential for performance regressions", and that changing saved markup causes "A block validation error" ([block filters](https://developer.wordpress.org/block-editor/reference-guides/filters/block-filters/)). SlotFill: "`Slot` and `Fill` are a pair of components which enable developers to render React UI elsewhere in a React element tree" ([SlotFill](https://developer.wordpress.org/block-editor/reference-guides/components/slot-fill/)).

**Conflicts.** Filters simply chain; which plugin "wins" is whoever runs last (inferred from the execution rule, unverified as stated policy). There is no conflict report.

**Recovery.** Since 5.2, extensions "which are causing a fatal error are paused for that client", via a recovery link and cookie ([recovery mode](https://make.wordpress.org/core/2019/04/16/fatal-error-recovery-mode-in-5-2/)); how the culprit is identified is not in the post (unverified).

**Lesson for Syntax.** WordPress is the largest real-world proof that **filters plus actions plus named slots** give near-total functionality for ordinary authors, including millions of non-experts. Its React-era `editor.BlockEdit` is the direct ancestor of 02's `wrap`, with the documented performance cost of wrapping everything. Its weakness is untyped string hook names and silent last-writer-wins.

### 1.9 Figma and Raycast: host APIs

**Figma.** Plugin code runs in a sandbox that "does not expose browser APIs"; UI is an `<iframe>`; the two talk "through message passing"; the manifest pins an `api` version and "we don't auto-upgrade the api version of plugins to give you the chance to test your plugin against the new version" ([how plugins run](https://developers.figma.com/docs/plugins/how-plugins-run/), [manifest](https://developers.figma.com/docs/plugins/manifest/)).

**Raycast.** "Extensions are built with TypeScript, React, and Node"; "Use our built-in UI components to be consistent with all our extensions"; a returned React component "will automatically be rendered as the root component"; commands are unloaded when closed ([overview](https://developers.raycast.com/), [lifecycle](https://developers.raycast.com/information/lifecycle)). Consistency is enforced by store review ("Extensions that just replace the view's content when it's expected to push a new screen will be rejected", [store prep](https://developers.raycast.com/basics/prepare-an-extension-for-store)). Whether extensions can render arbitrary DOM is not stated in these pages (unverified).

**Conflicts.** None possible: extensions only add, never change the host.

**Lesson for Syntax.** A host-owned component library plus review gives a consistent, high-quality look; this is what `@syntax/ui` and `@syntax/blocks` should do for courses. Figma's "pin the API version and do not auto-upgrade" maps to the build tool writing `"syntax": "^0.4.0"`. Neither model can change the host, so neither is enough alone.

### 1.10 Browser extensions: content scripts and declarative APIs

**How mods change behavior.** Content scripts "live in an isolated world" but "share access to the page's DOM" ([Chrome content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts)); "Content scripts cannot see JavaScript variables defined by page scripts" ([MDN](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Content_scripts)). The page owner never promised a stable DOM, so DOM patches break when sites change (common knowledge; the docs read do not state it, unverified).

**Conflicts, declarative style.** `declarativeNetRequest` lets the *browser* resolve conflicts. Within one extension, rules sort "by priority" then by action. Across extensions a single action is chosen with `block` > `redirect` > `allow`, and "If two rules are of the same type, Chrome chooses the rule from the most recently installed extension"; "Browser vendors have agreed not to standardize the order in which rules with the same action and priority run" ([DNR](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest)). The older `webRequest`: "a request is considered canceled if at least one extension instructs to cancel"; "the most recently installed extension wins, and all others are ignored"; "An extension is not notified if its instruction to modify or redirect has been ignored", though `onActionIgnored` exists ([webRequest](https://developer.chrome.com/docs/extensions/reference/api/webRequest)).

**Lesson for Syntax.** Two lessons. (1) A conflict rule that depends on *install order* is legal but surprising; Syntax's deterministic tie-break by ID and dependency order is better. (2) "Not notified when ignored" is the anti-pattern; Syntax's conflict report and `onActionIgnored`-style log event are the fix.

### 1.11 React-specific patterns

| Pattern | What it is | Fit for Syntax |
|---|---|---|
| **Slots / SlotFill** | Named places that render contributed components ([Gutenberg SlotFill](https://developer.wordpress.org/block-editor/reference-guides/components/slot-fill/)) | Core of rung 1. Safest UI extension; composes perfectly. |
| **Component overrides (MUI `slots`/`slotProps`)** | Replace an inner part of a component by passing a component; "Use the `slots` prop when you need to replace the slot's styles and functionality" ([MUI](https://mui.com/material-ui/customization/overriding-component-structure/)) | The idea behind surfaces. MUI notes `slotProps` "is not dynamically typed based on the custom `slots` prop": typing overrides is a known hard spot. |
| **HOC component filters** (`editor.BlockEdit`) | A filter that receives a component and returns a wrapped one | Ancestor of `ctx.ui.wrap`. Performance warning applies to "wrap everything". |
| **Render props** | Pass a function that renders | Useful inside blocks; not an extension mechanism between mods. |
| **Context injection** | Providers supply services to subtrees | How `ModLayer` attributes rendering; how services reach React. Not a mod-facing mechanism by itself. |
| **Extension tree (Backstage)** | "Backstage apps are built up from a tree of extensions"; each attaches to an input that "matches its own output"; any extension "can be disabled"; `override` "creates a new extension, it does not mutate the existing extension" ([extensions](https://backstage.io/docs/frontend-system/architecture/extensions), [overrides](https://backstage.io/docs/frontend-system/architecture/extension-overrides)) | Strong validation of "core is built from replaceable, disable-able units with IDs". Duplicate-ID behavior is ambiguous in their docs ("will either result in an error or one of the extensions will override the others"). |
| **Token DI (JupyterLab)** | Services identified by typed tokens; `requires` fails activation if missing, `optional` gives `null`; providers activate before consumers; replace a core plugin by providing its token and disabling the original via `disabledExtensions` ([JupyterLab](https://jupyterlab.readthedocs.io/en/latest/extension/extension_dev.html)) | Matches 02's `ServiceToken`. "A token can only be registered with the system once." |
| **Grafana UI extensions** | Plugins `add` into extension points the owner renders, or `expose` components consumed by ID; breaking changes "must introduce a new version suffix", old and new served side by side ([concepts](https://grafana.com/developers/plugin-tools/how-to-guides/ui-extensions/ui-extensions-concepts), [versioning](https://grafana.com/developers/plugin-tools/how-to-guides/ui-extensions/versioning-extensions)) | Good model for surface versions: ship v1 and v2 side by side instead of skipping old patches. |
| **Module Federation** | Runtime sharing of modules between separately built apps; singletons load the higher version on mismatch with a warning ([shared config](https://module-federation.io/configure/shared.html)) | Already rejected by 01 for loading (one host owns one copy). Not an extension model. |
| **tapable / Rollup hooks** | Typed hook kinds: basic, waterfall (transform), bail (first non-undefined wins), loop; ordering by `stage` and `before` ([tapable](https://github.com/webpack/tapable)); Rollup hook kinds `first`, `sequential`, `parallel` with `order: 'pre' \| 'post'` ([Rollup](https://rollupjs.org/plugin-development/#build-hooks)) | Direct precedent for 02's filter (waterfall), veto (bail) and wrap hooks, in the JS ecosystem models know well. |

### 1.12 CodeMirror 6: facets (added; the best composition design found)

Not on the requested list, but it is the cleanest answer to "how do contributions from mods that do not know each other combine". "A facet is an extension point", and each facet decides how provided values combine: "an array of provided values, or some value computed from those", for example "takes the value with the highest precedence" or "compute the logical or of the input values" ([CodeMirror guide](https://codemirror.net/docs/guide/)). Precedence is "determined first by explicitly set precedence category, and within that, by the position the extension has in the (flattened) collection"; extensions are "deduplicated during the configuration process". Marijn Haverbeke's design goal: "A good extensible system also makes sure multiple extensions that don't know anything about each other can be combined, and compose in ways that don't cause problems"; a facet "combines the parameters given by multiple users in some reasonable way, or raises an error if they conflict" ([Facets as Composable Extension Points](https://marijnhaverbeke.nl/blog/facets.html)).

**Lesson for Syntax.** Every extension point should *declare* its combine rule (list, first wins, exclusive with a report, chained filter). That turns conflict handling from per-mechanism special cases into one property of each point, which is easy to document, test (02's API-50) and show in tooling.

### 1.13 Elm and H5P host protocols

**Elm ports.** "Ports allow communication between Elm and JavaScript"; "Ports are about creating strong boundaries! Definitely do not try to make a port for every JS function you need"; "use one or two ports to send messages back and forth" with tagged messages like `{ tag: "active-users-changed", ... }`; custom elements embed JS widgets ([ports](https://guide.elm-lang.org/interop/ports.html), [custom elements](https://guide.elm-lang.org/interop/custom_elements.html)). The guide pages read do not themselves claim "no runtime exceptions" (unverified on these pages).

**H5P** uses an object contract: `getAnswerGiven`, `getScore`, `getMaxScore`, `showSolutions`, `resetTask`, `getXAPIData`, `getCurrentState` ([H5P contracts](https://h5p.org/documentation/developers/contracts)). An industry study of interactive lesson platforms also informed the use of a small host protocol and machine-readable state and actions.

**Conflicts and compatibility.** A protocol has no conflicts between interactives (each owns its box) and survives host changes as long as the message set is versioned. It changes nothing about the host.

**Lesson for Syntax.** This is the right model *inside the lesson*, between the player and blocks (the content design owns it). It is the opposite of patching: the block never reaches into the player, and the player never reaches into the block. For small models it is the easiest model of all, because a block is "implement these five functions".

### 1.14 Summary table

| System | Extend by | Change existing behavior by | Conflict handling | Survives host updates by | Typical breakage |
|---|---|---|---|---|---|
| Fabric | Registries, events, entrypoints | Mixins (inject, wrap, redirect, overwrite) | Chaining injectors; priority and a warning for overwrites; `require` for missing targets | Fabric API modules; Mixins have none | Injection points stop matching; redirect and overwrite clashes |
| NeoForge | Registries, data maps | Event bus with priority and cancel; ATs; Mixins allowed | Priority order; data map mergers; declared `incompatible` | Per-version docs | (not documented) |
| Harmony | (game APIs) | Prefix, postfix, transpiler, finalizer | Stacking; priority with before/after by owner; `GetPatchInfo` | None | Skipping prefixes; transpilers |
| Emacs | Hooks | Advice combinators | Depth ordering; tracked and listable | Convention: prefer hooks | Advised callers assume old behavior |
| Eclipse/OSGi | Extension points, services | Contribute or replace services | Registry lookup; service ranking (not read) | Strict API rules, baselines | (not documented) |
| VS Code | Contribution points, API | Cannot change the UI | (not documented) | Isolation; proposed API gate | Functionality limits, not breakage |
| Obsidian | `add*` / `register*` | Raw DOM and monkey-around | None in host | `@since`, feature checks | Patches on private methods |
| WordPress | Actions, SlotFill | Filters, HOC component filters | Numeric priority, last writer wins | Long deprecation | Silent filter clashes; wrap-all performance |
| Figma / Raycast | Host API calls, host components | Cannot | None needed | Pinned API version; review | Functionality limits |
| Browser ext. | Content scripts | DOM patching; declarative rules | Browser-resolved, install recency | Declarative APIs only | Sites change the DOM |
| React patterns | Slots, extension trees, tokens | Component overrides, HOCs | Varies; mostly last wins | Versioned suffixes (Grafana) | Untyped overrides |
| CodeMirror | Facets | Higher-precedence values, combine functions | Declared per facet; explicit precedence | Facet contracts | (rare) |
| Elm / H5P | Protocol messages or object methods | Cannot; each widget owns its box | None needed | Versioned contract | None between widgets |

---

## 2. What the best systems agree on (the "best of the best")

Seven conclusions hold across every system above. Each maps to a Syntax rule.

1. **Cooperative points beat patching wherever the host can add them.** Fabric (events "often substitute the use of mixins"), Emacs ("If it is possible to do the same thing via a hook, that is preferable"), Harmony ("using a postfix ... is always preferred"), VS Code (no DOM at all). Patching exists only because a host failed to offer a point. **Syntax rule:** a missing point is a core bug fixed in a minor release; patching is a stopgap, not the design.

2. **Compose by default; exclusive only by explicit choice, and then report.** MixinExtras exists to make wrappers chain; Harmony postfixes always run; WordPress filters chain; CodeMirror facets combine. Exclusive forms (Overwrite, Redirect, skipping prefix, webRequest redirect) are where every conflict comes from. **Syntax rule:** every point declares its combine rule; only `replace` and `override` are exclusive.

3. **The combine rule belongs to the point, not to the contributor.** CodeMirror is explicit about this; Fabric's array-backed invoker is the same idea in code (the event author writes the loop). **Syntax rule:** a slot says `list` or `single`; a hook says `filter`, `veto` or `wrap`; a surface says it is wrappable and replaceable. Authors never pick the semantics.

4. **Deterministic order, named constraints, cycles reported.** Harmony priority plus before/after; tapable `stage` and `before`; NeoForge `ordering`; Fabric phase ordering. Install-order tie-breaks (Chrome) surprise users. **Syntax rule:** 02 section 4.2 already has this; keep it.

5. **Patch state must be inspectable and attributed.** Harmony `GetPatchInfo`, Emacs `advice-mapc`, Mixin's mangled handler names. Silent overrides are the worst failure (webRequest: "not notified"). **Syntax rule:** a host-computed "who changed this" view for every point, available to people (dev overlay), the CLI and agents (JSON).

6. **The host must stay usable no matter what mods do.** VS Code isolation and bisect, WordPress recovery mode, Fabric keeping the game launchable. **Syntax rule:** 02's sealed zone, recovery without mods, health probe; add bisect (section 3.9).

7. **Compatibility is a discipline plus a test, not a mechanism.** Eclipse's Prime Directive; Grafana's versioned suffixes served side by side; Figma's pinned API version; Rust's Crater, which builds and tests a large share of the crates ecosystem with a start and end toolchain and flags crates that pass on start and fail on end ([Crater](https://github.com/rust-lang/crater), [rustc dev guide](https://rustc-dev-guide.rust-lang.org/tests/crater.html)). **Syntax rule:** typed, versioned points; automated API diff in CI; an ecosystem test run on every core PR (section 3.8).

**The infeasible ideal.** A system where every combination of installed mods is proven correct against every Syntax version, and where a mod can change any line of core with a patch that is re-verified automatically when core changes (semantic patches checked by a compiler). This is out of reach: combinations grow exponentially, and verifying arbitrary behavior is undecidable. The reachable approximation is: (a) mods only meet at typed points whose combine rules are known, so pairwise interaction is predictable from types alone; (b) every catalog mod has an automated test (the universal block probe from BRIEF 4 makes this nearly free for courses); (c) Crater-style runs test each mod against the next Syntax, and conflict reports test pairs at runtime on real devices.

---

## 3. The best simple option for Syntax

### 3.1 Constraints that decide it

- React and TypeScript web app, one realm, mods with full code access (BRIEF 0, 01 runtime).
- Core Syntax must never break: sealed zone and recovery (02 section 3).
- Core is owned by the same team and ships often: adding a point is cheap.
- ES module bindings cannot be reassigned from outside a bundle, so "patch any core function" is not possible without core routing calls through something patchable (02 section 6.7, correct).
- Authors are often small models working from types, skills and an MCP (BRIEF 0.2).

Given these, Mixin-style patching would have to be built by making every core function go through a registry. That *is* a hook system, minus the types and names. So the question is not "Mixins or not", but "which named points, with which combine rules, and what escape hatch".

### 3.2 The ladder (one job per rung)

Rule for authors, docs, skills and the MCP: **use the lowest rung that does the job.** The tooling suggests the lower rung when it sees a higher one used for a lower job.

| Rung | Mechanism | API | Combine rule | Failure isolation | Who uses it |
|---|---|---|---|---|---|
| 1 | **Registries and slots** | `ctx.screens.add`, `ctx.library.add`, `ctx.blocks.register`, `ctx.commands.add`, `ctx.keys.bind`, `ctx.settings.define`, `ctx.ui.panel`, `ctx.sound.register`, `ctx.documents.registerType`, `ctx.services.provide`, `ctx.ui.slot` | IDs namespaced, never collide. Slots: `list` (ordered) or `single` (sealed switcher) | Per entry error boundary or guarded call | Every course, every tool |
| 2 | **Events** | `ctx.events.on(name, listener)` | All listeners run | A throwing listener is logged; others still run | Tools reacting to learning (streaks, flashcards) |
| 3 | **Hooks** | `ctx.hooks.tap(name, handler, opts?)` | Fixed by the hook: `filter` chains values, `veto` takes the first non-pass verdict, `wrap` chains with `next` | A throwing handler is skipped; value passes through | Tools changing decisions (XP, sounds, Continue gate, grading) |
| 4 | **UI surfaces** | `ctx.ui.wrap(surface, Component, opts?)`, `ctx.ui.replace(surface, Component, opts)` | `wrap` chains (first is innermost); `replace` exclusive per render, priority then ordering, runtime conflict report | A throwing layer falls back one layer inward | Tools changing how core looks (Library cards, lesson feedback) |
| 5 | **Registry override** | `ctx.blocks.override(id, def, opts)`, same on commands, screens and other registries that allow it | Exclusive, same rule and report as `replace` | Falls back to the original entry when the override throws | A better `syntax:multiple-choice`, a replacement sound pack |
| 6 | **Internals (escape hatch)** | `ctx.internals.surface(handle)`, `ctx.internals.patchMethod(obj, name, wrapper, opts)`, `ctx.internals.globalStyles(css, opts)`, plus raw DOM | Tracked, ordered, removable in any order (monkey-around semantics) | Health probe; auto-removal on unload | Rare; "Uses Syntax internals" label |

Compared with 02's "five mechanisms", the ladder is the same core with the escape hatch named and bounded. Courses built from the template should need only rung 1 (and the content model). Rungs 2 to 4 cover tools. Rungs 5 and 6 are expert features.

### 3.3 Rung 1: registries and slots (keep 02, two fixes)

02 sections 5.3 to 5.11 and 5.8 are right. Two fixes:

- **One call shape everywhere.** Every add takes one object with an `id`, returns a `Disposer`, and validates with zod at the call site with a fix hint (01 section 6.4). Small models learn one pattern and reuse it.
- **Slot entries are components, not render functions.** 02 already types `component: ComponentType<{ context: C }>`; keep it, and make `syntax check` warn when an inline arrow is passed (it defeats React DevTools names and makes hooks lint unreliable, see 3.6).

### 3.4 Rung 2: events (keep 02)

`AppEventMap` in 02 section 5.12 is right. Add one rule: **events are delivered after the fact and cannot change anything.** If a small model tries to "block" something in an event listener (for example calling `ctx.nav.go` back inside `route.changed`), the dev log warns: `route.changed listener in "streaks" navigated during the event. To stop or redirect navigation, tap the "nav.before" hook instead.`

### 3.5 Rung 3: hooks (keep 02, guard the three kinds)

02's three hook kinds are the Emacs combinators reduced to the useful set (`:filter-return` is filter, `:before-while` is veto, `:around` is wrap) and match tapable's waterfall and bail hooks. Keep `HookMap` keyed by name so **the hook name fixes the kind** and TypeScript gives the handler its exact signature. Add runtime guards (dev and `syntax test` always; production logs only):

| Kind | Classic bug | Guard |
|---|---|---|
| filter | Forgets `return` (arrow with braces) | TypeScript: handler return type is `V`, so `void` fails the build. Runtime: `undefined` result is replaced by the input value and logged `HOOK_FILTER_NO_VALUE`. |
| filter | Mutates the input in place | Inputs are deep-frozen in dev, so mutation throws at the exact line; message says "Return a new value instead of changing the one you were given." |
| filter, veto | Returns a Promise | Types forbid it; runtime detects a thenable, ignores it, logs `HOOK_ASYNC_RESULT`. |
| veto | Denies always, learner is stuck | The host shows the denial as attributed UI where it matters (for `player.continue`: "Draw asks you to sketch your work first."), and the compatibility report counts denials. Sealed destinations ignore `deny` (02 API-06). |
| wrap | Never calls `next`, so core logic is skipped | Host records whether `next` ran. Not calling it is legal (that is a replacement) but is reported as a fact: "streaks replaced Syntax's grading for 3 problems (next() was not called)." |
| wrap | Calls `next` twice | Allowed but logged once at debug, since it doubles side effects. |
| any | Slow handler during render | Handlers are synchronous; over 4 ms logs `HOOK_SLOW` with the handler's owner. |

Keep wrap hooks few. Every wrap hook in `HookMap` should have a reason it cannot be a filter or a veto. Today only `problem.grade` needs it.

### 3.6 Rung 4: UI surfaces (change 02's shape)

**Change 1: the wrapper is a React component that receives `Original` as a prop.**

02's shape is `Wrapper<P> = (props: P, Original: ComponentType<P>) => ReactNode`, a plain callback that "may use hooks". This collides with how React and its lint rules recognize components. React's linter flags hook calls inside callbacks ("React Hook ... cannot be called inside a callback", per the rule docs at [react.dev rules-of-hooks lint](https://react.dev/reference/eslint-plugin-react-hooks/lints/rules-of-hooks) and the message as shown in the [Bun lint docs](https://bun.com/docs/lint/rules/react/rules-of-hooks)), and React requires hooks to run in the same order on every render ([Rules of Hooks](https://react.dev/reference/rules/rules-of-hooks)). 02's own example 8.4 contains the bug this shape invites:

```tsx
// 02 section 8.4, as written: the second useStreak call only happens when the first returns > 0,
// so the number of hook calls changes between renders. React throws on the render where it changes.
{useStreak(props.entry.id) > 0 && <span className="streak-flame">{useStreak(props.entry.id)}</span>}
```

A careful human wrote that in a design document. A small model will write it far more often. The fix is to make the wrapper an ordinary named component, which every model already knows how to write and every linter already checks:

```tsx
/** @since 0.1.0 */
export type SurfaceProps<K extends SurfaceId> = SurfaceMap[K]['props']
export type WrapperProps<P> = P & { Original: ComponentType<P> }

export interface UiApi {
  // ...slot, panel from 02 5.8
  wrap<K extends SurfaceId>(surface: K, component: ComponentType<WrapperProps<SurfaceProps<K>>>, opts?: WrapOptions<SurfaceProps<K>>): Disposer
  replace<K extends SurfaceId>(surface: K, component: ComponentType<SurfaceProps<K>>, opts: ReplaceOptions<SurfaceProps<K>>): Disposer
  wrap<P>(surface: SurfaceHandle<P>, component: ComponentType<WrapperProps<P>>, opts?: WrapOptions<P>): Disposer
  replace<P>(surface: SurfaceHandle<P>, component: ComponentType<P>, opts: ReplaceOptions<P>): Disposer
  defineSurface<P>(id: string, component: ComponentType<P>, opts?: { version?: number }): ComponentType<P> & SurfaceHandle<P>
}

export interface WrapOptions<P> extends Ordering {
  /** Only wrap when this is true, for example only your own course's card. */
  when?: (props: P) => boolean
  /** Shown in the Extensions manager and conflict reports. */
  reason?: string
}
export interface ReplaceOptions<P> extends WrapOptions<P> {
  /** Required: a replacement hides core and other extensions' work, so say why. */
  reason: string
  /** Higher wins when two replacements apply to the same render. Default 0. */
  priority?: number
}
```

The streak example becomes:

```tsx
function StreakCard({ Original, ...props }: WrapperProps<LibraryCardProps>) {
  const streak = useStreak(props.entry.id)          // top level, always called
  return (
    <div className="streak-card">
      <Original {...props} />
      {streak > 0 && <span className="streak-flame">{streak}</span>}
    </div>
  )
}
ctx.ui.wrap('library.card', StreakCard, { reason: 'Show study streaks on course cards' })
```

**Change 2: drop the `props` patch.** It is a one-line `wrap` (`({ Original, ...p }) => <Original {...p} title="x" />`), it duplicates a concept, and a model choosing between `props`, `wrap` and `replace` has three ways to be wrong instead of two. Simplicity wins at equal functionality (BRIEF 0.1).

**Change 3: move surfaces from `ctx.patch` to `ctx.ui`.** "Change UI" then always starts with `ctx.ui` (slot, wrap, replace, panel). One namespace per intent is easier to discover from autocomplete and from the MCP.

**Change 4: three runtime detections the host can compute (facts, not declarations):**

1. **`Original` not rendered.** `Original` is a host component, so the host knows whether it rendered during a layer's render. A `wrap` that never renders `Original` is a disguised replacement. If inner layers from *other* mods exist, record a conflict: "Cozy Cards' wrap on Library card does not render the original, so changes from Streaks are hidden. If this is intended, use ctx.ui.replace." Dev warning once per layer per session; conflict report entry in all builds.
2. **Stable tree under `when`.** If `when` flips, the layer must not disappear from the tree, or React discards the state of everything below it (React keeps state "for as long as it's being rendered at its position in the UI tree", [react.dev, preserving state](https://react.dev/learn/preserving-and-resetting-state); not re-read this session, unverified verbatim). The host therefore always renders every layer element and, when `when` is false, the layer renders `<Original {...props} />` itself. This is an implementation rule for core, invisible to authors, and it prevents a whole class of "my input lost its text" bugs.
3. **Layout breakage.** A wrapper that adds a block element around a grid item can break layout. The host cannot prove layout correctness, so this is caught by tooling: `syntax test` renders each patched stable surface in Storybook with and without the mod and attaches both screenshots to the report. The dev overlay (3.9) outlines patched surfaces so the author sees what changed.

**Change 5: internal surfaces become explicit typed handles, not an auto-wrapping Vite plugin.**

02 section 6.1 proposes a Vite plugin that wraps every exported component in non-sealed folders with an ID derived from its path (`ui/LibraryPage#DocumentRow`), patched through `internal('...')` with `any` props. Three problems, in ranking order:

- *Reliability:* IDs derived from file paths change on every refactor or rename, and patches then skip silently at runtime. Props are `any`, so the first sign of a prop rename is a runtime throw.
- *Small models:* `internal('ui/LibraryPage#DocumentRow')` is an unguessable string with untyped props, exactly the low-frequency, unverifiable API that models hallucinate (section 4.1).
- *Simplicity:* a build transform over all of core, invisible in the source, with DevTools noise and a per-component subscription.

Replacement with the same reach: core marks components explicitly with `patchable(id, Component, { stability: 'stable' | 'internal' })`, and a core ESLint rule fails the build when an exported component in `src/ui/**`, `src/shell/**` or `src/lessons/**` is neither `patchable` nor listed in `src/extensions/sealed.ts`. Because `@syntax/api` is host code (01 section 5.3), core also exports typed handles for internal surfaces from `@syntax/api/internals`:

```ts
import { internals } from '@syntax/api/internals'
ctx.internals.surface(internals.LibraryDocumentRow)     // typed: SurfaceHandle<DocumentRowProps>
ctx.ui.wrap(internals.LibraryDocumentRow, MyRow, { reason: 'Show word counts' })
```

Result: same "change almost anything" reach; IDs chosen by humans so they survive refactors; typed props; autocomplete for models; and a removed internal surface is a **compile error** on the next build (`Property 'LibraryDocumentRow' does not exist`), plus a runtime skip with a message for old builds. The cost is one wrapper call per exported component in core, enforced by lint.

### 3.7 Rung 5: registry override (align 01 and 02)

01 section 6.4 throws `OVERRIDE_CONFLICT` on a second override; 02 section 5.14 throws `SERVICE_CONFLICT` on a second provider; 02 section 6.3 picks a winner for `replace` and reports. Three rules for one situation. Unify on 02's `replace` rule for all exclusive mechanisms (`replace`, `override`, second `provide`, two screens claiming one path):

- **Never throw on a cross-mod conflict.** Throwing makes the outcome depend on activation order and, if uncaught, fails the *innocent* mod's whole activation because another mod exists. A conflict is a fact to report, not an error in either mod.
- Winner: highest `priority`, then the ordering rule (02 section 4.2), so it is deterministic on every device.
- Loser: stays active, its contribution is inactive, and the conflict report says so with a "Use X instead" action that is stored per point and synced.
- Log: `contribution.conflict.found` with both owners, the point, and the winner (08 section 6.2 subjects and outcomes).

Duplicate IDs *within one mod* still throw `DUPLICATE_ID` (always a bug in that mod).

### 3.8 Rung 6: internals, the escape hatch (change 02: allow it, tracked)

02 section 6.7 rejects a generic `around(object, method)`. The reasoning about ES modules is right for core functions, but full-access mods can still patch anything reachable: `window.fetch`, `history.pushState`, `HTMLElement.prototype`, a shared library object, another mod's exported service object. Emacs's argument applies: if people will patch anyway, give them a tracked way, because untracked patches cannot be listed, attributed or undone. In a hot-reload loop untracked patches also **stack** (each reload wraps the already-wrapped function), a classic bug that a small model will hit on its first `syntax dev` session.

```ts
/** No compatibility promise. Every call is recorded and shown as "Uses Syntax internals". @since 0.1.0 */
export interface InternalsApi {
  /** Typed handle to an internal (no-promise) surface, for ctx.ui.wrap and ctx.ui.replace. */
  surface<P>(handle: SurfaceHandle<P>): SurfaceHandle<P>
  /**
   * Wrap a method on any object you can reach (monkey-around semantics: stackable,
   * removable in any order, removed automatically on unload, deduplicated across reloads by owner and key).
   */
  patchMethod<T extends object, K extends MethodKeys<T>>(
    target: T, method: K,
    wrapper: (original: T[K]) => T[K],
    opts: { reason: string } & Ordering,
  ): Disposer
  /** App-wide CSS in @layer syntax.mods.<id>; checked by the health probe (02 section 6.6). */
  globalStyles(css: string, opts: { reason: string; id?: string }): Disposer
}
```

Rules: `reason` is required (Mixin asks overwrite authors to justify; here the type system does). Patches on objects owned by sealed code (`src/extensions/**`, the router, account) are refused with `RESERVED_TARGET` when the host can identify them (it can for the objects it exports; it cannot for arbitrary globals, which is what the health probe is for). Raw DOM writes outside the mod's own roots remain possible and are flagged by `syntax check` (section 4.3), not blocked.

### 3.9 Inspection, bisect and compatibility tooling (add to 02)

- **"Who changed this" for every point.** One host function, `inspectPoint(id)`, returns the ordered contributors with owner, kind, order, `when` results and recent failures (the Harmony `GetPatchInfo` and Emacs `advice-mapc` equivalent). Surfaced three ways: a dev overlay (hold Alt and hover any patched surface to see "Library card: core LibraryCard, wrapped by Streaks, replaced by Cozy Cards"), the CLI (`syntax inspect library.card --json`), and the MCP.
- **Extension bisect** in the Extensions manager, copied from VS Code: "Find the extension causing a problem" halves the enabled set each step and asks "Is the problem still there?" Log events `extension.bisect.started`, `.completed`. Cheap (state plus reloads), and the right tool for problems the ledger cannot attribute (wrong layout, wrong behavior without a throw).
- **API diff in core CI.** Generate the `.d.ts` report for `@syntax/api` and fail CI on a breaking change unless the change is listed with a version bump (Eclipse API baseline idea; a tool such as Microsoft API Extractor produces such reports, [api-extractor.com](https://api-extractor.com/), not read this session).
- **Surface adapters instead of skips.** When core breaks a stable surface's props, core ships `adapt: (v2Props) => v1Props` for the old version, Grafana-style side by side ([versioning extensions](https://grafana.com/developers/plugin-tools/how-to-guides/ui-extensions/versioning-extensions)), so old wrappers keep working. 02 section 6.4's "skip with a message" stays as the fallback when no adapter exists.
- **Syntax Crater.** On every core PR, Infra previews run `syntax test` for every catalog extension against the base and the PR build and post a table of new failures. Courses get this almost free because the universal block probe (empty Check is incorrect, Reveal, Check is correct) tests every problem (BRIEF 4). This is the single most effective compatibility measure found, and the one Fabric and Obsidian lack.
- **Codemods for deprecations.** `syntax upgrade` rewrites deprecated calls to their replacements (each `@deprecated` tag carries a machine-readable replacement). Evidence that this works for model-written code is in section 4.1.

---

## 4. Small-model reality check

### 4.1 What the evidence says about models and APIs

- **Rare APIs get hallucinated.** On CloudAPIBench, GPT-4o produced valid invocations for only 38.58% of low-frequency API tasks, and over half of those failures called APIs that do not exist ([CloudAPIBench summary](https://alphaxiv.org/benchmarks/columbia-university/cloudapibench); paper [arXiv 2407.09726](https://arxiv.org/abs/2407.09726)). Retrieving documentation at inference time helped (47.94%) but irrelevant docs hurt high-frequency cases. Every Syntax API is "low frequency" by definition: it did not exist at training time. **Implication:** small surface, one pattern, types and docs delivered in context by the MCP, and no stringly typed targets.
- **Types catch most model errors.** In generated TypeScript, "on average 94% of compilation errors result from failing type checks" (syntax errors about 6%), and type-constrained decoding cut compiler errors by 74.8% and 56.0% on HumanEval and MBPP ([Mündler et al., PLDI 2025, arXiv 2504.09246](https://arxiv.org/abs/2504.09246); figures from the search summary of the paper, and the conference abstract reports different numbers, so treat the exact figures as approximate). **Implication:** every point keyed by a typed map; every handler fully typed; `any` never appears in the public surface.
- **Models reproduce deprecated usage from training data.** Across seven LLMs and 28,125 completion prompts, all models produced deprecated API usages; a simple "replace the deprecated call and regenerate" baseline fixed over 85% in the v1 preprint ([arXiv 2406.09834](https://arxiv.org/abs/2406.09834), ICSE 2025). **Implication:** deprecations must be build errors in `syntax check` with an automatic fix, not console warnings.
- **Patching is hard for experts.** Every patching system's own docs warn against its strong forms (sections 1.1, 1.3, 1.4). If experts are told "last resort", small models should not see the option at all unless asked.

**Verdict.** Patching *would* cause bugs for small models if it means Mixin-style targeting, Harmony prefixes, monkey patching or DOM edits: these fail silently, depend on order, and break on host updates with no compile-time signal. Typed points (rungs 1 to 3) are the easiest things a model can write: a function or component with an exact type. Typed surface wraps (rung 4) are safe once the wrapper is a component and the host detects the three wrapper bugs. Rungs 5 and 6 belong to humans or to explicit requests.

### 4.2 How easy each mechanism is to use correctly and to misuse

| Mechanism | Easy to get right? | Easy to misuse? | Main misuse | Caught by |
|---|---|---|---|---|
| Registry add | Very (one object, one call) | Hard | Bad ID, missing field | zod at call site with hint; types |
| Slot | Very | Hard | Wrong slot name; inline arrow component | Typed `SlotMap`; lint |
| Event | Very | Low | Trying to change behavior from a listener | Dev log hint pointing to the right hook |
| Filter hook | Easy | Low | Missing return, mutation | Types; deep freeze in dev |
| Veto hook | Easy | Medium | Deny everything | Attributed UI; sealed bypass; report counts |
| Wrap hook | Medium | Medium | Not calling `next` | Host records as a fact; report |
| `ui.wrap` | Easy (it is a component) | Medium | Not rendering `Original`; layout | Host detection; screenshot diff |
| `ui.replace` | Easy | High (hides others) | Replacing when a wrap would do | Required `reason`; conflict report; `syntax check` hint when the replacement renders the core component inside |
| `override` | Medium | High | Breaking another mod's block contract | Block contract tests (universal probe) run against the override |
| `internals.*` | Hard | Very high | Anything | Lint, report label, health probe, never in templates |

### 4.3 Making the wrong thing hard: tooling rules

**Types.** Every point is a key of a map (`SlotMap`, `HookMap`, `SurfaceMap`, `AppEventMap`, `RegistryTypes`). No `string` targets, no `any` props. Module augmentation for mods' own points, with `defineSlot`/`defineFilter`/`defineSurface` returning typed handles so cross-mod use is typed too (02 section 8.6). `replace`, `override` and every `internals` call require `reason` at the type level.

**`@syntax/eslint-plugin`, enabled by the template, run by `syntax check`:**

| Rule | Level | Message (exact) |
|---|---|---|
| `react-hooks/rules-of-hooks` | error | (React's own message) |
| `syntax/prefer-lower-rung` | warn | `This wrap never renders Original. Use ctx.ui.replace('library.card', ...) so other extensions see it as a replacement.` |
| `syntax/no-raw-listeners` | error | `window.addEventListener is not removed when your extension unloads. Use ctx.dom.on(window, 'resize', ...).` |
| `syntax/no-foreign-dom` | warn | `document.querySelector('.sx-header') reads Syntax's internal markup, which can change in any update. Use a slot or a surface instead. See syntax inspect.` |
| `syntax/no-global-mutation` | error | `Assigning window.fetch is not tracked or undone. Use ctx.internals.patchMethod(window, 'fetch', ..., { reason }).` |
| `syntax/no-deprecated` | error | `ctx.sound.play('click') is deprecated since 0.1.0. Use 'lightweight-choice'. Run syntax upgrade to fix automatically.` |
| `syntax/internals-in-course` | warn | `Courses rarely need Syntax internals. This course will show "Uses Syntax internals; may break on any Syntax update" on its install page.` |
| `syntax/inline-component` | warn | `Pass a named component (function StreakCard() {...}) so React DevTools and crash reports can name it.` |

**Runtime detections** (all host-computed): wrapper did not render `Original`; wrap hook skipped `next`; filter returned `undefined`; mutation of frozen input; async result from a sync hook; slow handler; ordering cycle; exclusive conflict; patch on a missing target; global CSS failing the health probe; listeners or patches surviving a reload (leak check from 01 section 9.3).

**Conflict and compatibility reports** (02 sections 6.5 and 7.6) printed by `syntax dev`, shown in the Extensions manager, and returned as JSON by `syntax check --json` and the MCP, so an agent reads the same facts a person sees.

**Error message rule** (consistent with 08 section 5): every message names the extension, the point, what happened, and the exact fix, with a code. Examples:

```
HOOK_FILTER_NO_VALUE  "streaks" tapped "xp.award" but its handler returned nothing. Syntax used the original value (10). Return a number from the handler.
SURFACE_ORIGINAL_HIDDEN  "cozy-cards" wraps "library.card" without rendering Original, so changes from "streaks" are hidden. If you meant to replace the card, use ctx.ui.replace with a reason.
SURFACE_TARGET_MISSING  "word-count" wraps internal surface "LibraryDocumentRow", which this Syntax (0.6.0) no longer has. The change was skipped. Rebuild against @syntax/api 0.6 to see the replacement.
POINT_CONFLICT  "cozy-cards" and "minimal-library" both replace "library.card". Active: "cozy-cards" (priority 0, ID order). The user can switch in Extensions > Conflicts.
```

Example structured log line (08 section 6.1 schema):

```json
{"time":"2026-11-29T14:05:02.114Z","level":"warn","event":"patch.original.skipped","source":"syntax","syntaxVersion":"1.0.0-beta.12+5ea7bed","session":"s_k3x9a2","extensionId":"cozy-cards","extensionVersion":"1.2.0","phase":"render","code":"SURFACE_ORIGINAL_HIDDEN","message":"Wrap on library.card did not render Original; 1 inner layer hidden","hint":"Use ctx.ui.replace if this is intended","data":{"surface":"library.card","hiddenOwners":["streaks"]}}
```

(`patch` is an allowed subject in 08 section 6.2; `skipped` is an allowed outcome.)

### 4.4 End to end: how a user and an agent use each mechanism

Each walkthrough: the request, what the agent does, the bugs it can hit, and how the system makes them visible and fixable. "The agent" is a small model with the MCP (types, intent table, `syntax check`, `syntax dev`, `syntax test`, `syntax inspect`).

**A. Registry and slot: "Add a flashcards tool with a header button."**
1. The agent asks the MCP intent table "add a button to the header" and gets `ctx.ui.slot('shell.header.actions', { id, component })` with a snippet. It adds a screen with `ctx.screens.add` and a command with `ctx.commands.add`.
2. Bugs: typo in slot name (type error, fixed before running); ID `"Flash Cards"` (zod error at activation: `"Flash Cards" is not a valid ID path. Use lowercase letters, digits, "-", "_", "." or "/", for example "flash-cards".`); inline arrow component (lint warning).
3. `syntax dev` shows the button live; the compatibility report lists "Header (1 button)". Nothing else to go wrong: slots cannot conflict.

**B. Event: "Queue a review card whenever a lesson is completed."**
1. `ctx.events.on('lesson.completed', ({ lesson }) => ctx.storage.set(...))`.
2. Bugs: the listener throws on a missing field (logged `event:lesson.completed` failure, others still run, dev overlay shows the stack attributed to the mod); `window.addEventListener` used instead of `ctx.dom.on` (lint error); duplicate listeners after reload (impossible through `ctx`, flagged by the leak check otherwise).
3. `syntax test` replays a recorded lesson completion and asserts the storage write.

**C. Filter and veto hooks: "Double XP on weekends" and "require a sketch before Continue."**
1. `ctx.hooks.tap('xp.award', xp => isWeekend() ? xp * 2 : xp)` and `ctx.hooks.tap('player.continue', ({ lesson }) => hasSketch(lesson) ? 'pass' : 'deny')`.
2. Bugs: `xp => { xp * 2 }` (type error: void is not number); returning `'block'` (type error: not a `Verdict`); denying on lessons without a drawing workspace so learners are stuck (the player shows "Draw asks you to sketch your work first." with the mod's icon, and `syntax test` runs every lesson's Continue path and fails: `player.continue was denied on 14 pages by "sketch-first". Learners cannot continue there.`).
3. Ordering with another XP mod is deterministic and visible in `syntax inspect xp.award`.

**D. Wrap hook: "Accept answers within 5% for numeric problems."**
1. `ctx.hooks.tap('problem.grade', (c, next) => isNumeric(c) ? tolerant(c) : next(c))`.
2. Bugs: forgetting `next` on the non-numeric path (host records "replaced Syntax's grading for 212 problems"; `syntax test` runs the universal probe and fails where Reveal then Check no longer returns correct); throwing (falls back to core grading for that call, logged).
3. The compatibility report states the fact; the agent reads it from `syntax check --json` and fixes the branch.

**E. UI wrap: "Show my streak on course cards."**
1. The agent writes `function StreakCard({ Original, ...props })` and `ctx.ui.wrap('library.card', StreakCard, { reason })`.
2. Bugs: conditional hook (lint error); forgets `<Original {...props} />` (host detection, dev warning, and `prefer-lower-rung` lint); passes only `entry` to `Original` (type error: missing `onOpen`, `layout`); wraps a grid item in a `div` and breaks the grid (screenshot diff in `syntax test`, dev overlay outline); throws for one entry (that card renders the core card, 02 API-10).
3. With Cozy Cards also installed, `syntax inspect library.card` shows the order and confirms both apply.

**F. UI replace: "Make the Library cards illustrated like the original."**
1. `ctx.ui.replace('library.card', CozyCard, { reason: 'Illustrated cards like the original Library', when: p => p.entry.kind === 'course' })`.
2. Bugs: missing `reason` (type error); a second replacement installed by the user (conflict report with "Use Minimal Library instead"; neither mod fails); replacement throws (core card renders, replacement off for the session, toast names the mod).
3. A course that only wants its own card uses `ctx.library.add({ card })` and never conflicts; the intent table lists that first.

**G. Registry override: "Replace multiple choice with a version that shuffles options."**
1. `ctx.blocks.override('syntax:multiple-choice', { ...def, component: ShuffledChoice }, { reason })`.
2. Bugs: the override's `grade` disagrees with its `solution` (the universal probe over every course using the block fails in `syntax test`, naming the override); a second override (conflict report, deterministic winner).
3. Because the block contract (schema, grade, solution, describe) is fixed, an override is testable mechanically, which is why this rung is acceptable at all.

**H. Internals: "Log every network request my course makes."**
1. The intent table offers no rung 1 to 5 answer, so the MCP returns the internals entry with its warning. `ctx.internals.patchMethod(window, 'fetch', orig => (...a) => { log(a); return orig(...a) }, { reason: 'Debug network calls' })`.
2. Bugs: assigning `window.fetch = ...` directly (lint error with the fix); patch stacking on reload (impossible through `patchMethod`, which deduplicates by owner and key); patch left after uninstall (removed by the scope).
3. The install page and compatibility report show "Uses Syntax internals: window.fetch (Debug network calls)". If a learner's Syntax breaks, bisect finds it.

### 4.5 What the MCP and skills should encode

- **An intent table** as the first thing an agent sees: about 40 rows of "I want to ..." mapped to the one rung and API with a ten-line snippet. Ordered from rung 1 down. No row points to rung 6 except "something no extension point covers", which also says how to request a new point.
- **The course template uses rung 1 only.** Interactivity goes through blocks and custom pages (content design), never patches. This is the "lock in structure" rule (BRIEF 0.2).
- **Skills state the ladder rule** ("use the lowest rung that works") and the three wrapper rules (render `Original`, hooks at top level, named component).
- **Every check is machine-readable**: `syntax check --json`, `syntax inspect --json`, `syntax test --json` (08 section 3.3), so the agent's fix loop runs on facts.

---

## 5. Recommendation

Adopt 02's cooperative model (registries, slots, events, typed hooks, surfaces, services, sealed core) as the Syntax extension model, **not** a Mixin-style patcher. Make the following changes, ranked by the owner's order.

**Functionality**
1. Add a tracked escape hatch, `ctx.internals.patchMethod` and `ctx.internals.globalStyles`, with required `reason`, monkey-around semantics, automatic cleanup and a compatibility label. Full-access mods can patch globals anyway; tracking makes it attributable, removable and reload-safe.
2. Keep "change almost anything" via internal surfaces, but as explicit, typed handles from `@syntax/api/internals`, with a core lint rule that every exported non-sealed component is `patchable`.

**Reliability**
3. Wrappers are React components with an `Original` prop; drop the callback shape (fixes a Rules of Hooks trap, including in 02 section 8.4).
4. Host detects a wrap that does not render `Original` and reports hidden layers; layers stay in the tree when `when` flips.
5. Cross-mod conflicts never throw: one deterministic winner rule plus report and user choice for `replace`, `override`, services and paths (align 01 section 6.4 and 02 sections 5.14 and 6.5).
6. Hook runtime guards (no value, mutation, async, `next` skipped, slow).
7. Compatibility tooling: API diff in CI, surface adapters, Syntax Crater on every core PR, codemods via `syntax upgrade`.
8. Extension bisect in the Extensions manager.

**Simplicity**
9. Drop `ctx.patch.props`; move `wrap`, `replace` and `defineSurface` to `ctx.ui`. One namespace per intent.
10. Present the model as a six-rung ladder with one job per rung, in docs, skills and the MCP intent table.

**Extensibility**
11. Every point declares its combine rule (CodeMirror facets), and `syntax inspect` shows it with the contributors.

### 5.1 Concrete edits to 02-api-surface.md

| 02 section | Change |
|---|---|
| 0 (decisions 2, 6, 7) | "Five ways" becomes the six-rung ladder. Decision 6: "wrap chains; replace and override are exclusive with a report; conflicts never throw." Decision 7: internal surfaces are typed handles, not auto-generated. |
| 4.1 | Add the rung column and the "lowest rung that works" rule. Add `internals` as rung 6. |
| 4.3 | Add rows: wrap did not render `Original` (report), wrap hook skipped `next` (fact), filter returned no value (pass-through plus log). |
| 5.1 `ModContext` | Remove `patch`; add `internals`. Keep `experimental` separate (new APIs landing) from `internals` (no promise). |
| 5.8 `UiApi` | Add `wrap`, `replace`, `defineSurface` with the `WrapperProps<P>` shape from section 3.6; `replace` requires `reason`. |
| 5.12 hooks | Add the guard table (section 3.5). State that each wrap hook needs a written reason it is not a filter or veto. |
| 5.13 | Delete `props`. Replace `Wrapper<P>` with `WrapperProps<P>`. Replace `internal(id: string)` with handles from `@syntax/api/internals`. |
| 5.14 | `provide` for an already provided token records a conflict and returns a disposer; it does not throw. |
| 6.1 | Replace the auto-wrapping Vite plugin with explicit `patchable(id, C, { stability })` plus the core lint rule. |
| 6.2 | Add the stable-tree rule (layers always rendered; `when` false renders `Original`) and the `Original`-rendered detection. |
| 6.4 | Add surface adapters (`adapt`) before the skip fallback. |
| 6.7 | Replace "no generic around" with the tracked `internals.patchMethod` and its rules. |
| 7 | Add API diff in CI, Syntax Crater, and `syntax upgrade` codemods. |
| 8.4 | Rewrite the streak example as a named component with one top-level hook call. Remove the `props` mention. |
| 9 | Remove the "generic around" rejection row; add rows for "auto-generated internal surfaces" and "callback wrappers" as rejected, with the reasons in sections 3.6 and 3.8. |
| 10 | Add tests: SURF-01 wrap without `Original` produces one `SURFACE_ORIGINAL_HIDDEN` report when another mod's inner layer exists; SURF-02 toggling `when` keeps an input's typed text in the core component; HOOK-01 filter returning `undefined` passes the input through and logs once; HOOK-02 mutation of a filter input throws in dev with the documented message; INT-01 50 reloads of a mod using `patchMethod(window, 'fetch')` leave exactly one wrapper; INT-02 uninstalling two stacked `patchMethod` mods in either order restores the original; CONF-01 a second provider of a service activates normally and the report names the winner; BIS-01 bisect over 8 fixture mods identifies the planted culprit in at most 4 rounds. |
| 11 | Add to authoring tools: `@syntax/eslint-plugin` rules from section 4.3, `syntax inspect`, screenshot diff of patched surfaces in `syntax test`. |

### 5.2 Alternatives rejected

| Alternative | Why rejected (ranking order) |
|---|---|
| **Mixin-style patcher over core functions** (route every core function through a patch table) | Reliability: string or path targets break silently on refactors; order-dependent; no types. Small models: unguessable targets. Simplicity: this is a hook system without names. Functionality gained over typed hooks plus internals is small, because core can add a hook in a minor release. |
| **No raw patching at all** (02 as written) | Functionality and reliability: full-access mods patch globals anyway, untracked and stacking across reloads. A tracked hatch costs about 60 lines (monkey-around is a model). |
| **VS Code wall** (no DOM, no UI changes) | Fails functionality, the top priority (BRIEF 0). V1 already failed this way. |
| **Only `wrap`, no `replace`** (detect exclusivity purely at runtime) | Simpler surface, but loses the declared intent that drives registration-time conflict reports and the required `reason`. Two verbs with clear meanings beat one verb with hidden modes. |
| **Keep `props` patch** | Duplicates `wrap`; adds a wrong choice for models. |
| **Numeric priority only** (WordPress) | Priority wars and no way to say "after Draw". Keep 02's `order` plus `before`/`after` by owner. |
| **Install-order tie-breaks** (Chrome) | Different result on different devices. Keep ID and dependency order. |

---

## 6. Owner questions

1. **Escape hatch.** Should mods be able to patch any reachable JavaScript object (for example `window.fetch`) through a tracked `ctx.internals.patchMethod`, shown on the install page as "Uses Syntax internals; may break on any Syntax update"? Recommended: yes. They can do it untracked anyway; tracking makes it visible and undoable.
2. **Internal surfaces.** Is it acceptable that every exported core component is marked patchable by hand (enforced by lint), instead of automatically by a build plugin? Recommended: yes. Hand-chosen names survive refactors and give typed props that small models can use.
3. **Syntax Crater.** Should every core PR run the tests of every catalog extension and post the results on the PR, even if it slows CI? Recommended: yes, starting with official extensions and growing as the catalog grows.
4. **Courses using internals.** Should a course that uses internals be allowed on the Community Hub with a label, or need a review? Recommended: allowed with the label during alpha; revisit when the Hub has real traffic.

---

## 7. Sources

**Read this session through fetch agents (quotes verified on the page unless marked):**
- Fabric and Mixin: [mixin introduction](https://wiki.fabricmc.net/tutorial:mixin_introduction), [mixin injects](https://wiki.fabricmc.net/tutorial:mixin_injects), [events](https://docs.fabricmc.net/develop/events), [entrypoint](https://wiki.fabricmc.net/documentation:entrypoint), [mixin export](https://wiki.fabricmc.net/tutorial:mixin_export), [Overwriting Methods](https://github.com/SpongePowered/Mixin/wiki/Introduction-to-Mixins---Overwriting-Methods), [Callback Injectors](https://github.com/SpongePowered/Mixin/wiki/Advanced-Mixin-Usage---Callback-Injectors) (tail summarized), [MixinExtras README](https://github.com/LlamaLad7/MixinExtras), [WrapOperation](https://github.com/LlamaLad7/MixinExtras/wiki/WrapOperation), [ModifyExpressionValue](https://github.com/LlamaLad7/MixinExtras/wiki/ModifyExpressionValue), [WrapWithCondition](https://github.com/LlamaLad7/MixinExtras/wiki/WrapWithCondition). Not found: Fabric event phases on the docs page, the `allow` attribute, a crash-report-names-the-mod statement.
- NeoForge: [events](https://docs.neoforged.net/docs/concepts/events), [registries](https://docs.neoforged.net/docs/concepts/registries), [capabilities](https://docs.neoforged.net/docs/inventories/capabilities), [mod files](https://docs.neoforged.net/docs/gettingstarted/modfiles), [access transformers](https://docs.neoforged.net/docs/advanced/accesstransformers), [data maps](https://docs.neoforged.net/docs/resources/server/datamaps/). Not found: stance on Mixins, registry freezing, two-provider capability rule.
- Harmony: [intro](https://harmony.pardeike.net/articles/intro.html), [patching](https://harmony.pardeike.net/articles/patching.html), [prefix](https://harmony.pardeike.net/articles/patching-prefix.html), [postfix](https://harmony.pardeike.net/articles/patching-postfix.html), [transpiler](https://harmony.pardeike.net/articles/patching-transpiler.html), [finalizer](https://harmony.pardeike.net/articles/patching-finalizer.html), [priorities](https://harmony.pardeike.net/articles/priorities.html), [execution](https://harmony.pardeike.net/articles/execution.html), [basics](https://harmony.pardeike.net/articles/basics.html), [RimWorld wiki](https://rimworldwiki.com/wiki/Modding_Tutorials/Harmony).
- Emacs: [Advising Functions](https://www.gnu.org/software/emacs/manual/html_node/elisp/Advising-Functions.html), [Advising Named Functions](https://www.gnu.org/software/emacs/manual/html_node/elisp/Advising-Named-Functions.html), [Advice Combinators](https://www.gnu.org/software/emacs/manual/html_node/elisp/Advice-Combinators.html). Not read (rate limited): Hooks, Setting Hooks, Core Advising Primitives, Coding Conventions.
- CodeMirror: [system guide](https://codemirror.net/docs/guide/), [Facets as Composable Extension Points](https://marijnhaverbeke.nl/blog/facets.html).
- Eclipse and OSGi: [runtime registry](https://help.eclipse.org/latest/topic/org.eclipse.platform.doc.isv/guide/runtime_registry.htm), [Evolving Java-based APIs](https://wiki.eclipse.org/Evolving_Java-based_APIs) (part 1), [enRoute patterns](https://enroute.osgi.org/FAQ/400-patterns.html). Not readable: API Rules of Engagement (404), OSGi semantic versioning body.
- VS Code: [contribution points](https://code.visualstudio.com/api/references/contribution-points) (menus and keybindings from a summary), [activation events](https://code.visualstudio.com/api/references/activation-events), [extension host](https://code.visualstudio.com/api/advanced-topics/extension-host), [capabilities overview](https://code.visualstudio.com/api/extension-capabilities/overview), [extension bisect](https://code.visualstudio.com/blogs/2021/02/16/extension-bisect), [proposed API](https://code.visualstudio.com/api/advanced-topics/using-proposed-api).
- Obsidian: [obsidian.d.ts](https://raw.githubusercontent.com/obsidianmd/obsidian-api/master/obsidian.d.ts) (Plugin verbatim, Component from summary), [monkey-around](https://github.com/pjeby/monkey-around), [plugin guidelines](https://docs.obsidian.md/Plugins/Releasing/Plugin+guidelines).
- WordPress: [hooks](https://developer.wordpress.org/plugins/hooks/), [filters](https://developer.wordpress.org/plugins/hooks/filters/), [add_filter](https://developer.wordpress.org/reference/functions/add_filter/), [recovery mode](https://make.wordpress.org/core/2019/04/16/fatal-error-recovery-mode-in-5-2/), [@wordpress/hooks](https://developer.wordpress.org/block-editor/reference-guides/packages/packages-hooks/), [block filters](https://developer.wordpress.org/block-editor/reference-guides/filters/block-filters/), [SlotFills](https://developer.wordpress.org/block-editor/reference-guides/slotfills/), [Slot/Fill component](https://developer.wordpress.org/block-editor/reference-guides/components/slot-fill/).
- Figma and Raycast: [how plugins run](https://developers.figma.com/docs/plugins/how-plugins-run/), [manifest](https://developers.figma.com/docs/plugins/manifest/), [Raycast overview](https://developers.raycast.com/), [lifecycle](https://developers.raycast.com/information/lifecycle), [store prep](https://developers.raycast.com/basics/prepare-an-extension-for-store), [manifest](https://developers.raycast.com/information/manifest).
- Browser extensions: [Chrome content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts), [MDN content scripts](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Content_scripts), [declarativeNetRequest](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest), [webRequest](https://developer.chrome.com/docs/extensions/reference/api/webRequest).
- React and JS ecosystems: [Backstage extensions](https://backstage.io/docs/frontend-system/architecture/extensions), [overrides](https://backstage.io/docs/frontend-system/architecture/extension-overrides), [blueprints](https://backstage.io/docs/frontend-system/architecture/extension-blueprints), [JupyterLab extension dev](https://jupyterlab.readthedocs.io/en/latest/extension/extension_dev.html), [Grafana UI extension concepts](https://grafana.com/developers/plugin-tools/how-to-guides/ui-extensions/ui-extensions-concepts), [Grafana versioning](https://grafana.com/developers/plugin-tools/how-to-guides/ui-extensions/versioning-extensions), [Grafana expose a component](https://grafana.com/developers/plugin-tools/how-to-guides/ui-extensions/expose-a-component), [Module Federation shared](https://module-federation.io/configure/shared.html), [MUI slots](https://mui.com/material-ui/customization/overriding-component-structure/), [tapable](https://github.com/webpack/tapable), [Rollup build hooks](https://rollupjs.org/plugin-development/#build-hooks).
- Host protocols: [Elm ports](https://guide.elm-lang.org/interop/ports.html), [Elm custom elements](https://guide.elm-lang.org/interop/custom_elements.html), [H5P contracts](https://h5p.org/documentation/developers/contracts).

**From web search result summaries (abstract level, not full papers):**
- [LLMs Meet Library Evolution: deprecated API usage, arXiv 2406.09834](https://arxiv.org/abs/2406.09834) (ICSE 2025).
- [Type-Constrained Code Generation with Language Models, arXiv 2504.09246](https://arxiv.org/abs/2504.09246) (PLDI 2025); figures differ between versions.
- [On Mitigating Code LLM Hallucinations with API Documentation, arXiv 2407.09726](https://arxiv.org/abs/2407.09726) and [CloudAPIBench summary](https://alphaxiv.org/benchmarks/columbia-university/cloudapibench).
- [Crater](https://github.com/rust-lang/crater), [rustc dev guide: Crater](https://rustc-dev-guide.rust-lang.org/tests/crater.html).
- React hooks lint: [rules-of-hooks lint](https://react.dev/reference/eslint-plugin-react-hooks/lints/rules-of-hooks), [Rules of Hooks](https://react.dev/reference/rules/rules-of-hooks), [Bun rules-of-hooks](https://bun.com/docs/lint/rules/react/rules-of-hooks).

**Cited from knowledge, not read this session (unverified):** [react.dev preserving and resetting state](https://react.dev/learn/preserving-and-resetting-state); [API Extractor](https://api-extractor.com/).

**Local (read this session):** `BRIEF.md` in the planning notes; `designs\02-api-surface.md` (all); `designs\01-runtime.md` (sections 1, 6, 10.6, 10.7, 11); `designs\08-experience-edge-cases-logging.md` (sections 5, 6.1, 6.2); the prior authoring sessions (searched).
