# File Tree Enhancements

**File:** `src/features/file-tree-enhancements/file-tree-enhancements.js`
**CSS:** `styles/base.css` (File Tree Enhancements section)
**Tab:** Files Changed

Three enhancements for the file tree sidebar in the Files Changed tab:

1. **Viewed Checkboxes** — checkboxes in the tree that sync bidirectionally with GitHub's native "Viewed" buttons
2. **Enhanced File Click** — clicking a file auto-expands collapsed diffs and reveals full content
3. **Scroll Spy** — highlights the currently visible file in the tree as you scroll through diffs

---

## Feature 1: Viewed Checkboxes

### How It Works

**Zero custom state** — GitHub is the single source of truth. No internal checked/unchecked map is maintained.

#### Initial Load

1. Parse GitHub's embedded JSON from `script[data-target="react-app.embeddedData"]`
2. Extract `diffSummaries` → build a `Map<diffId, boolean>` from `{ pathDigest, markedAsViewed }`
3. Use it only for files whose diff is not rendered yet. The native Viewed button wins when present: the JSON is missing after in-page navigation and never updates

#### Checkbox Injection

For each `li[role="treeitem"]` in the file tree, a small checkbox (`.pritty-tree-checkbox`) is inserted before the file/folder icon inside `.PRIVATE_TreeView-item-content`.

#### File Checkbox Behavior

- **On inject:** Read the native Viewed button, else `viewedMap.get(diffId)`; corrected again when the diff renders
- **On click:** Find the matching diff's native Viewed button → call `.click()` on it → update checkbox
- **Matching logic:** the tree row's link is `href="#diff-<hash>"`, and `diff-<hash>` is the diff container's id

#### Folder Checkbox Behavior

- **Checked** = all descendant files are viewed
- **Indeterminate** = some descendant files are viewed
- **Unchecked** = no descendant files are viewed
- **On click:** If not all checked → click native Viewed on all unchecked descendants; if all checked → uncheck all

#### Right-to-Left Sync (native Viewed button → tree checkbox)

A `MutationObserver` on the diff content area watches for `aria-pressed` attribute changes — extremely lightweight, browser only fires on Viewed button toggles. On change → find matching tree checkbox → update it → recalculate parent folder state.

#### Dynamic Tree Items

A secondary `MutationObserver` on the file tree root watches for new `li[role="treeitem"]` nodes and injects checkboxes into them automatically.

### Performance

- No polling, no intervals, no custom state store
- Init: 1 JSON parse + 1 loop over files
- Ongoing: event-driven only (MutationObserver + click handlers)
- Folder calc: on-demand, not continuous

---

## Feature 2: Enhanced File Click

### How It Works

A single delegated event listener on the file tree root `ul[role="tree"]`.

On file link click (skips folders and checkbox clicks):

1. **Let native scroll behavior happen** (no `preventDefault`)
2. Find the matching diff container
3. **Expand collapsed diff:** if the header shows the right-pointing chevron, click that button
4. **Expand all lines:** click the expand-all button once it exists (waits up to 3s). It is a toggle, so it is only matched while it shows the unfold icon

---

## Feature 3: Scroll Spy

### How It Works

An `IntersectionObserver` watches all diff containers (`DIFF_CONTAINER`). When a diff enters or exits the top ~30% of the viewport (below the sticky toolbar), the matching tree item gets a highlight class.

**Detection zone:** `rootMargin: "-80px 0px -70% 0px"` — 80px top offset for the sticky toolbar, bottom 70% excluded so only the file you're actively reading is highlighted.

**On intersection change:**
1. Track which file paths are currently visible (by diff container id)
2. Remove `pritty-tree-active` from all tree items
3. Add `pritty-tree-active` to matching tree items
4. Auto-scroll the sidebar to keep the first active item visible (`scrollIntoView({ block: "nearest" })`)

**Performance:** IntersectionObserver is passive — zero main-thread cost during scroll. A `Map<diffId, treeItem>` is built once at init for O(1) lookups.

---

## DOM Selectors Used

All defined in `PRitty.Selectors` (`src/core/namespace.js`):

| Selector Constant | Value | Purpose |
|---|---|---|
| `FILE_TREE_SIDEBAR` | `#pr-file-tree` | File tree container |
| `FILE_TREE_ROOT` | `#pr-file-tree ul[role="tree"]` | Tree root for event delegation |
| `FILE_TREE_ITEM` | `#pr-file-tree li[role="treeitem"]` | Individual tree items |
| `FILE_TREE_ITEM_CONTENT` | `.PRIVATE_TreeView-item-content` | Content area within tree item |
| `DIFF_CONTAINER` | `[role="region"][id^="diff-"]` | One file's diff |
| `DIFF_FILE_HEADER` | `[data-diff-header-wrapper]` | Diff file header |
| `DIFF_EXPAND_ALL_BTN` | `.js-expand-all-difflines-button:has(.octicon-unfold)` | Expand all lines button |
| `DIFF_VIEWED_BTN` | `button[data-telemetry-action="pull_requests.diff.toggle_viewed"]` | Native "Viewed" toggle button |

---

## CSS Classes

| Class | Element | Purpose |
|---|---|---|
| `.pritty-tree-checkbox` | `<input type="checkbox">` | Viewed checkbox in tree items |
| `.pritty-tree-active` | `li[role="treeitem"]` | Highlights the currently visible file in the tree |

---

## Module API

```js
PRitty.FileTreeEnhancements.init()    // Inject checkboxes, start observers, set up click handler
PRitty.FileTreeEnhancements.destroy() // Remove checkboxes, disconnect observers
```

Both are idempotent. `init()` uses a `data-pritty-tree-enhanced` attribute on `#pr-file-tree` to prevent double initialization.

---

## Integration

- **content.js:** MutationObserver checks for `#pr-file-tree` appearing and calls `init()` if not already enhanced
- **SPA navigation:** Re-detected by MutationObserver when the file tree DOM reappears
- **manifest.json:** Loaded after `scroll-top.js`, before `header-actions.js`
