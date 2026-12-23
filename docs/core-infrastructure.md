# Core Infrastructure

**Files:** `src/core/namespace.js`, `src/core/icons.js`, `src/core/utils.js`, `src/modules/github-state.js`, `src/features/action-buttons-bar/header-actions.js`, `src/content.js`

These modules provide the foundation that all features build on.

---

## Namespace (`src/core/namespace.js`)

**Must load first.** Creates the shared global that all modules attach to.

```js
window.PRitty = window.PRitty || {};

// Attribute used to tag all PRitty-injected DOM elements for cleanup
PRitty.INJECTED_ATTR = "data-pritty-injected";

// Centralized GitHub DOM selectors — see the file for the full list
PRitty.Selectors = { TAB, SELECTED_TAB, STATE_INDICATOR, CONFLICT_INDICATOR, /* … */ };
```

**Choosing a selector:** prefer hooks GitHub sets on purpose — `data-telemetry-action`, `data-testid`, `data-component`, `data-diff-type`, `aria-*`, ids. Avoid CSS-module class names: their format has changed repeatedly (`Foo-module__bar__hash` → `bar__hash` on PR pages, `Foo-module_HASH_bar` on blob pages). Where a class is unavoidable, match only the local name, e.g. `[class*="markdownBlob"]`.

**Why centralized selectors?** GitHub frequently changes DOM structure and class names. Centralizing selectors means you only need to update one file when this happens.

---

## Page Scope (`src/core/page-scope.js`)

Runs at `document_start` on every GitHub page and keeps the `pritty-pr` class on `<html>` in sync with the URL, including GitHub's in-page navigation (`navigation` `currententrychange` event).

All scripts and styles load on every GitHub page, because opening a PR from a list never reloads the page. So **any CSS rule that targets GitHub's own elements on PR pages must start with `.pritty-pr`**, or it will leak into Issues, Actions, etc.

- `PRitty.PageScope.isPR()` — is this URL a PR page
- `PRitty.PageScope.sync()` — re-apply the class

---

## Icons (`src/core/icons.js`)

SVG icon strings for UI elements. Each is a complete `<svg>` element string.

```js
PRitty.Icons = {
  check:   /* green checkmark, 16x16, class="pritty-checks-icon" */,
  x:       /* red X mark, 16x16, class="pritty-checks-icon" */,
  pending: /* gray filled circle, 16x16, class="pritty-checks-icon" */,
  merge:   /* git merge branches, 14x14 */,
  review:  /* speech bubble/comment, 14x14 */,
};
```

Used by inserting into `innerHTML`:
```js
btn.innerHTML = `${PRitty.Icons.merge} PR Actions`;
```

---

## Utils (`src/core/utils.js`)

Shared DOM helpers on `PRitty.Utils`. Used throughout all modules.

### `waitForElement(selector, timeout = 10000)`

Returns a Promise that resolves when a matching element appears in the DOM:

```js
// Uses MutationObserver on document.body (childList + subtree)
// Rejects with timeout error after 10s (configurable)
const el = await PRitty.Utils.waitForElement(".some-selector");
```

### `findTab(label)`

Finds a PR tab element by partial text match:

```js
// Searches the PR navigation links for textContent including label
const checksTab = PRitty.Utils.findTab("Checks");     // → Checks tab element
const filesTab  = PRitty.Utils.findTab("Files changed"); // → Files tab element
```

### `isPRittyElement(el)`

Checks if an element is inside any PRitty-injected container:

```js
// Walks up the DOM looking for [data-pritty-injected] ancestor
PRitty.Utils.isPRittyElement(someButton); // → true/false
```

### `findButtonByText(text)` / `findButtonByPrefix(prefix)`

Find native GitHub buttons, **excluding** PRitty's own buttons:

```js
// Exact match (trimmed)
PRitty.Utils.findButtonByText("Ready for review");
// Prefix match (trimmed, startsWith)
PRitty.Utils.findButtonByPrefix("Squash and merge");
```

Both scan all `<button>` elements on the page and filter out PRitty UI via `isPRittyElement()`.

### `scrollAndClick(el)`

Scroll an element into view (instant) and click it immediately. Used by action buttons to trigger native GitHub buttons:

```js
PRitty.Utils.scrollAndClick(mergeBtn);
```

---

## GitHub State Reader (`src/modules/github-state.js`)

Reads live PR information from the DOM. Attached to `PRitty.GitHubState`.

### `getChecksInfo()`

Parses CI/check status:

```js
const info = PRitty.GitHubState.getChecksInfo();
// → { total: 5, passed: 3, failed: 1, pending: 1, unknown: false }
```

**How it works:**
1. Finds the "Checks" tab, extracts count from text like `"Checks 5"`
2. Queries `.merge-status-list .merge-status-item` and `[data-testid="status-check"]`
3. Classifies each by icon class:
   - `color-fg-success` or `octicon-check` → passed
   - `color-fg-danger` or `octicon-x` → failed
   - Everything else → pending
4. If tab shows a count but no status items found → returns `unknown: true`

### `getPRState()`

Detects PR lifecycle state:

```js
const state = PRitty.GitHubState.getPRState();
// → { isDraft: false, isMerged: false, isClosed: false,
//     hasConflicts: false, mergeEnabled: true, mergeBtn: <Element> }
```

**Detection logic:**
- Reads the text of the first `[data-component="StateLabel"]` (the PR header): Draft / Merged / Closed
- `CONFLICT_INDICATOR` matches the merge box's "Conflicts" section only when it shows the alert icon — clean PRs have that section too
- Searches for merge button by prefix: "Merge pull request", "Squash and merge", "Rebase and merge"
- `mergeEnabled` = merge button exists AND is not disabled

### `getCurrentTab()`

Returns which PR tab is active:

```js
PRitty.GitHubState.getCurrentTab();
// → "conversation" | "commits" | "checks" | "files"
```

Reads the text of the PR navigation link with `aria-current="page"`. Defaults to `"conversation"`.

---

## Header Actions Assembly (`src/features/action-buttons-bar/header-actions.js`)

`PRitty.HeaderActions.createAll()` builds the floating bar:

```js
createAll() {
  const container = document.createElement("div");
  container.className = "pritty-actions";
  container.setAttribute(PRitty.INJECTED_ATTR, "true");

  container.appendChild(PRitty.CompleteButton.create());  // PR Actions dropdown
  container.appendChild(PRitty.ReviewButton.create());    // Submit Review button

  return container;
}
```

The returned container gets appended to `document.body` by `content.js`.

---

## Entry Point (`src/content.js`)

IIFE that bootstraps and manages the extension lifecycle.

### `inject()`

Replaces the floating action bar (`.pritty-actions`). Only the bar: other features' nodes also carry `data-pritty-injected`.

### `enhance()`

Applies every PR feature to the current DOM. Idempotent; runs once at start and on every DOM change.

1. Not a PR page → remove the bar and scroll button, stop
2. Inject the bar if missing, or if a different PR was opened
3. Scroll button, timeline order, file tree, diff nav, split resizer, Azure re-run, comment shortcut, markdown preview

### `init()`

Runs on every GitHub page: loads settings, calls `enhance()`, then observes `<html>` (not `<body>`, which Turbo can swap) and re-runs `enhance()` once per animation frame when the DOM changes.

### Bootstrap

```js
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();  // DOM already ready (run_at: document_idle usually hits this path)
}
```

---

## Module Dependency Graph

```
namespace.js
  ↓
page-scope.js (document_start) ◄── used by content.js
  ↓
icons.js ──────────────────────────────────────┐
  ↓                                            │
utils.js ──────────────────────────────┐       │
  ↓                                    │       │
github-state.js ──────────────┐        │       │
  ↓                           │        │       │
pr-actions-button.js ◄────────┤◄───────┤◄──────┤
review-button.js     ◄────────┤◄───────┤◄──────┘
timeline-reorder.js (standalone — reads DOM directly)
scroll-top.js       (standalone — uses only INJECTED_ATTR)
file-tree-enhancements.js (standalone — uses Selectors, reads DOM + embedded JSON)
  ↓
header-actions.js ◄── pr-actions-button, review-button
  ↓
content.js ◄── header-actions, scroll-top, timeline-reorder, file-tree-enhancements
```
