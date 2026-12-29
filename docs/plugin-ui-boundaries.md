# Plugin UI Boundaries

Core owns application shells, route gates, layout regions, navigation containers, and shared workflow surfaces. Plugin UI enters those surfaces only through declared extension points.

## Extension Points

Use the established registries for plugin-owned UI:

- Plugin manifest for loading metadata and route-required plugin selection.
- Navigation registry for sidebar and mobile navigation entries.
- Route registry and route-access registry for plugin route rules.
- Slot registry for shared workflow regions.
- Provider registry for plugin context providers.
- Domain-action registries for workflow actions such as teaching-session routes.
- Policy-surface registries for report and assessment policy UI.
- Settings extension slots for plugin-owned settings panels such as `admin.settings.appearance`.

Plugin-owned routes may freely compose their own internal components after the plugin has loaded through its manifest.
Teaching Practice registers its page components when the manifest loads the plugin. Its registered pages are direct components, so the route renderer does not trigger a second page chunk after plugin loading completes. Other plugin route registrations retain their existing loading behavior.

## Adding an operational plugin interface

1. Add one entry to the single manifest in `app/extensions/pluginManifest.ts` (`app/plugins/manifest.ts` re-exports it for existing callers). Declare its route patterns, load function, and navigation slots. If the plugin owns a distinct workspace mode, declare `workspaceEntry` with its route, mode, exact backend capability, and required permission keys. A manifest route pattern is a loading hint; it never grants authority. Mark a pattern that only loads an extension on a shared core route with `ownsRoutes: false` (as Themes does for Settings).
2. In the plugin's `register.ts`, import its navigation, route access, page identity, and page route contributions. Use `registerPluginNavigationEntry` for sidebar/mobile items, `registerPluginRouteAccess` for protected paths, `registerPageIdentityRoute` for titles, and `registerPluginPageRoute` for components rendered by `PluginRouteRenderer`. Route entries in Next.js stay thin. Register specific route access rules before a general fallback, and require exact permissions or capabilities for every operational route. A plugin workspace denies unregistered paths.
3. Reuse the existing dashboard shell and component -> hook -> typed API adapter chain. Contribute contextual actions through the existing shared slot or domain action registry that owns the interface; for example timetable contributes a Settings action through `pluginSettingsActions`. Keep the business decision and component in the plugin, and render it only from a declared shared extension point.
4. Exercise the entry, navigation, route, identity, page, disablement, and collision contracts in a focused test. `pluginWorkspaceExtension.test.ts` contains a synthetic fixture that stays outside the production manifest. The first registration of a key or identical page identity pattern wins, making repeated registration deterministic; choose unique keys and route prefixes.

`resolveWorkspaceHomeRoute` reads the manifest workspace entry before ordinary operating-context homes. The dashboard entry dispatcher and login use that same resolver. The shared navigation shell resolves `workspace.primary` for a plugin workspace; ordinary management, teaching, Principal, and freelance navigation retain their existing context paths. The route gate requires a matching registered rule and the backend-projected capability and exact entry permissions. Explicitly disabled capabilities deny the plugin route even if its module was previously loaded. Backend endpoints still decide ownership, scope, lifecycle, and placement isolation. Do not use a role title, route match, installed plugin key, client cache, or page component registration as authority.

This consolidation removes the shared TP route prefix and entry destination branches and the TP/CBC/Timetable component switch in `PluginRouteRenderer`. It adds no API reads; the decision reuses the existing capability response and local registrations. If a plugin load fails, the existing per-route loading error remains the recovery surface. Removing a manifest entry and its registrations reverses the UI extension without a data migration. The synthetic fixture measures deterministic decisions and request count (zero new HTTP requests), not deployment capacity.

The plugin loading guard reads the extension host's manifest and still requires
selective dynamic plugin entry points. The plugin UI boundary guard permits
only those dynamic `register` imports from that exact manifest file. Current
repository-wide architecture validation stops at pre-existing expired
error-copy baselines. The standalone plugin UI boundary check also reports
the two existing public TP admission route imports that are absent from its
baseline; neither route is changed here. Repository-wide lint reports 179
existing errors; changed files pass lint, and the production build passes.

## Entitlement Loading

Selected plugins load independently. A failed optional plugin does not replace an
authorized page with a global error or prevent another selected plugin from
registering. The dashboard shows a plugin loading error only when the current
route requires the failed plugin; visiting that route retries its load. Backend
capability and route permission checks remain authoritative. This boundary can
be diagnosed with the shell regression test and `check:plugin-loading`.

University workspaces disable curriculum queries. The shared curriculum hook
returns a stable empty collection while such a query has no data, and the plugin
registry reacts to changes in selected plugin IDs or route-required IDs rather
than fresh but equivalent context objects. Its loaded, loading, and error state
updates preserve existing values when the result is equivalent. A mounted
disabled-query regression reproduces the former unbounded render cycle and
checks settling, plugin load completion, navigation, page actions, school and
university switching, and optional-plugin failure isolation. The bounded
fixture exceeded 30 renders before the fix and settles below that limit after
it; it measures render work in a test renderer, not browser latency or capacity.

The frontend consumes backend-resolved `product_capabilities` or `effective_capabilities`. It does not decide whether a capability is platform-default, workspace-standard, premium, metered, or an external integration.

An explicit backend capability result is authoritative. When a plugin key is present with `enabled: false`, plugin loading must not be re-enabled by installed plugin keys, route matches, workspace role, or workspace type.

During migration, plugin loading may fall back to active installed plugin keys, route-required plugin IDs, and curriculum type signals only when the backend omitted that specific capability key. A missing capability key is compatibility data; a disabled capability key is a denial.

Route matching is not entitlement, and installation is not entitlement. Both are frontend loading hints only when backend capability data is absent. Backend plugin endpoints must independently verify workspace capability/entitlement and user role/resource permission.

## Theme Boundary

The core shell may consume the resolved theme contract through the existing theme contexts and API client because theme data is needed before plugin registration finishes.

Theme configuration UI is plugin-owned. The themes plugin registers settings panels through declared settings extension slots, and core settings pages render those slots without importing theme plugin components directly.

## Boundary Guard

Run:

```bash
npm run check:plugin-boundaries
```

The guard blocks new direct imports from core-owned app surfaces into plugin UI implementation files. Existing direct route-shell imports are captured in `tools/plugin-ui-boundary-baseline.json` and should be removed as routes move behind declared plugin registries.
# External timetable plugin boundary

The timetable plugin is an external integration, not a frontend-only route
exception. The Stage 0 UI contract is documented in
`docs/external-timetable-plugin-ui-contract.md`.

Teacher timetable views are rendered inside Scholaroscope from backend
projection APIs. Manager timetable editing happens in the independent temporal
portal and may be reached only through a backend-authorized launch action. The
frontend must not infer timetable authority from raw role labels or workspace
types.
