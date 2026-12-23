/**
 * PRitty — File Tree Enhancements
 *
 * Two features for the Files Changed tab:
 * 1. Viewed checkboxes in the file tree sidebar (bidirectional sync with native Viewed buttons)
 * 2. Enhanced file click — auto-expands collapsed diffs and reveals full file content
 *
 * Zero custom state — GitHub's embedded JSON and native buttons are the single source of truth.
 */

PRitty.FileTreeEnhancements = (() => {
  const SEL = PRitty.Selectors;
  const ENHANCED_ATTR = "data-pritty-tree-enhanced";
  const CHECKBOX_CLASS = "pritty-tree-checkbox";
  const ACTIVE_CLASS = "pritty-tree-active";

  /** @type {MutationObserver|null} */
  let _diffObserver = null;
  /** @type {MutationObserver|null} */
  let _treeObserver = null;
  /** @type {IntersectionObserver|null} */
  let _scrollSpyObserver = null;
  /** @type {MutationObserver|null} */
  let _diffAreaObserver = null;

  // ─── Helpers ────────────────────────────────────────────────

  /**
   * Viewed state by diff id from GitHub's embedded JSON. Only a fallback for diffs that
   * are not rendered yet: it is absent after in-page navigation and never updates.
   */
  function _parseViewedMap() {
    const map = new Map();
    try {
      const scriptEl = document.querySelector(
        'script[data-target="react-app.embeddedData"]'
      );
      const summaries =
        JSON.parse(scriptEl.textContent).payload.pullRequestsChangesRoute.diffSummaries;
      for (const entry of summaries) {
        map.set(`diff-${entry.pathDigest}`, !!entry.markedAsViewed);
      }
    } catch {
      // Silently fall back to empty map
    }
    return map;
  }

  /** Id of the diff container a file row links to (href="#diff-<hash>"); null for folders. */
  function _getDiffId(treeItem) {
    if (_isFolder(treeItem)) return null;
    const link = treeItem.querySelector('a[href*="#diff-"]');
    return link ? link.getAttribute("href").split("#")[1] : null;
  }

  function _findDiff(treeItem) {
    const id = _getDiffId(treeItem);
    return id ? document.getElementById(id) : null;
  }

  /**
   * Find the native "Viewed" button inside a diff container.
   */
  function _findViewedBtn(diffContainer) {
    if (!diffContainer) return null;
    return diffContainer.querySelector(SEL.DIFF_VIEWED_BTN);
  }

  /**
   * Check if a native Viewed button is currently in "viewed" state.
   */
  function _isViewedBtnPressed(btn) {
    if (!btn) return false;
    return btn.getAttribute("aria-pressed") === "true";
  }

  /**
   * Check if a tree item represents a folder (has aria-expanded attribute).
   */
  function _isFolder(treeItem) {
    return treeItem.hasAttribute("aria-expanded");
  }

  // ─── Feature 1: Viewed Checkboxes ──────────────────────────

  /**
   * Inject a checkbox into a single tree item.
   */
  function _injectCheckbox(treeItem, viewedMap) {
    // Skip if already has a checkbox
    if (treeItem.querySelector(`.${CHECKBOX_CLASS}`)) return;

    const content = treeItem.querySelector(SEL.FILE_TREE_ITEM_CONTENT);
    if (!content) return;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = CHECKBOX_CLASS;
    checkbox.setAttribute("aria-label", "Mark as viewed");

    if (_isFolder(treeItem)) {
      // Folder checkbox — state is computed from children
      checkbox.addEventListener("click", (e) => {
        e.stopPropagation();
        _onFolderCheckboxClick(treeItem, checkbox);
      });
      // Insert before the first child (before the expand icon)
      content.insertBefore(checkbox, content.firstChild);
      // Compute initial state after all checkboxes are injected (deferred)
      requestAnimationFrame(() => _updateFolderCheckbox(treeItem));
    } else {
      // File checkbox
      const viewedBtn = _findViewedBtn(_findDiff(treeItem));
      checkbox.checked = viewedBtn
        ? _isViewedBtnPressed(viewedBtn)
        : viewedMap.get(_getDiffId(treeItem)) || false;

      checkbox.addEventListener("click", (e) => {
        e.stopPropagation();
        _onFileCheckboxClick(treeItem, checkbox);
      });

      // Insert before the file icon (first child of content)
      content.insertBefore(checkbox, content.firstChild);
    }
  }

  /**
   * Handle click on a file checkbox — toggle the native Viewed button.
   */
  function _onFileCheckboxClick(treeItem, checkbox) {
    const viewedBtn = _findViewedBtn(_findDiff(treeItem));

    if (viewedBtn) {
      // The MutationObserver on aria-pressed will sync back,
      // but update immediately for responsiveness
      checkbox.checked = !_isViewedBtnPressed(viewedBtn);
      viewedBtn.click();
    } else {
      // No diff loaded yet — revert checkbox
      checkbox.checked = !checkbox.checked;
    }

    // Update parent folder state
    _updateAncestorFolders(treeItem);
  }

  /**
   * Handle click on a folder checkbox — toggle all descendant file checkboxes.
   */
  function _onFolderCheckboxClick(treeItem, checkbox) {
    const childCheckboxes = treeItem.querySelectorAll(
      `li[role="treeitem"]:not([aria-expanded]) .${CHECKBOX_CLASS}`
    );

    // Determine target: if not all checked → check all; if all checked → uncheck all
    const allChecked =
      childCheckboxes.length > 0 &&
      Array.from(childCheckboxes).every((cb) => cb.checked);
    const targetState = !allChecked;

    for (const cb of childCheckboxes) {
      if (cb.checked !== targetState) {
        const childItem = cb.closest('li[role="treeitem"]');
        const viewedBtn = _findViewedBtn(_findDiff(childItem));

        if (viewedBtn) {
          const isPressed = _isViewedBtnPressed(viewedBtn);
          if (isPressed !== targetState) {
            viewedBtn.click();
          }
          cb.checked = targetState;
        }
      }
    }

    // Update this folder and ancestor folders
    _updateFolderCheckbox(treeItem);
    _updateAncestorFolders(treeItem);
  }

  /**
   * Update a folder checkbox to reflect its children's state.
   */
  function _updateFolderCheckbox(folderItem) {
    const ownContent = folderItem.querySelector(`:scope > * > ${SEL.FILE_TREE_ITEM_CONTENT}`);
    const checkbox = ownContent?.querySelector(`.${CHECKBOX_CLASS}`);
    if (!checkbox) return;

    const childCheckboxes = folderItem.querySelectorAll(
      `li[role="treeitem"]:not([aria-expanded]) .${CHECKBOX_CLASS}`
    );

    if (childCheckboxes.length === 0) {
      checkbox.checked = false;
      checkbox.indeterminate = false;
      return;
    }

    const checkedCount = Array.from(childCheckboxes).filter(
      (cb) => cb.checked
    ).length;

    if (checkedCount === 0) {
      checkbox.checked = false;
      checkbox.indeterminate = false;
    } else if (checkedCount === childCheckboxes.length) {
      checkbox.checked = true;
      checkbox.indeterminate = false;
    } else {
      checkbox.checked = false;
      checkbox.indeterminate = true;
    }
  }

  /**
   * Walk up the tree and update all ancestor folder checkboxes.
   */
  function _updateAncestorFolders(treeItem) {
    let parent = treeItem.parentElement?.closest('li[role="treeitem"]');
    while (parent) {
      if (_isFolder(parent)) {
        _updateFolderCheckbox(parent);
      }
      parent = parent.parentElement?.closest('li[role="treeitem"]');
    }
  }

  /**
   * Inject checkboxes into all tree items.
   */
  function _injectAllCheckboxes() {
    const viewedMap = _parseViewedMap();
    const treeItems = document.querySelectorAll(SEL.FILE_TREE_ITEM);

    for (const item of treeItems) {
      _injectCheckbox(item, viewedMap);
    }
  }

  // ─── Right→Left Sync (native Viewed button → tree checkbox) ─

  /**
   * Start observing diff area for aria-pressed changes on Viewed buttons.
   */
  function _startDiffObserver() {
    if (_diffObserver) _diffObserver.disconnect();

    _diffObserver = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (
          mutation.type === "attributes" &&
          mutation.attributeName === "aria-pressed"
        ) {
          const btn = mutation.target;
          if (!btn.matches(SEL.DIFF_VIEWED_BTN)) continue;

          const isPressed = btn.getAttribute("aria-pressed") === "true";
          _syncTreeCheckboxFromDiff(btn, isPressed);
        }
      }
    });

    // Observe the main content area for attribute changes on Viewed buttons
    const diffArea =
      document.querySelector("#diff-holder") ||
      document.querySelector("[data-target='diff-layout.mainContainer']") ||
      document.querySelector(".js-diff-progressive-container") ||
      document.body;

    _diffObserver.observe(diffArea, {
      attributes: true,
      subtree: true,
      attributeFilter: ["aria-pressed"],
    });
  }

  /**
   * Given a native Viewed button that changed, find and update the matching tree checkbox.
   */
  function _syncTreeCheckboxFromDiff(viewedBtn, isPressed) {
    // O(1) lookup via pre-built map instead of O(n) querySelectorAll scan
    const item = _treeItemMap.get(viewedBtn.closest(SEL.DIFF_CONTAINER)?.id);
    if (item) {
      const checkbox = item.querySelector(`.${CHECKBOX_CLASS}`);
      if (checkbox) {
        checkbox.checked = isPressed;
        _updateAncestorFolders(item);
      }
    }
  }

  // ─── Tree Observer (dynamically added tree items) ──────────

  /**
   * Watch for new tree items being added and inject checkboxes.
   */
  function _startTreeObserver() {
    if (_treeObserver) _treeObserver.disconnect();

    const treeRoot = document.querySelector(SEL.FILE_TREE_ROOT);
    if (!treeRoot) return;

    const viewedMap = _parseViewedMap();

    _treeObserver = new MutationObserver((mutations) => {
      let treeChanged = false;
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType !== Node.ELEMENT_NODE) continue;

          // Check if the added node is a tree item or contains tree items
          if (
            node.matches &&
            node.matches('li[role="treeitem"]')
          ) {
            _injectCheckbox(node, viewedMap);
            treeChanged = true;
          }

          const nested = node.querySelectorAll
            ? node.querySelectorAll('li[role="treeitem"]')
            : [];
          for (const item of nested) {
            _injectCheckbox(item, viewedMap);
            treeChanged = true;
          }
        }
      }
      // Rebuild scroll spy map when new tree items appear
      if (treeChanged) _buildTreeItemMap();
    });

    _treeObserver.observe(treeRoot, { childList: true, subtree: true });
  }

  // ─── Feature 2: Enhanced File Click ────────────────────────

  /**
   * Set up delegated click handler on the file tree root.
   */
  function _setupFileClickHandler() {
    const treeRoot = document.querySelector(SEL.FILE_TREE_ROOT);
    if (!treeRoot) return;

    treeRoot.addEventListener("click", (e) => {
      // Skip if click target is a checkbox
      if (e.target.classList.contains(CHECKBOX_CLASS)) return;

      // Find the clicked tree item
      const treeItem = e.target.closest('li[role="treeitem"]');
      if (!treeItem) return;

      // Skip if it's a folder (has aria-expanded — let native toggle work)
      if (_isFolder(treeItem)) return;

      const diffContainer = _findDiff(treeItem);
      if (!diffContainer) return;

      // 2a — Expand collapsed diff
      diffContainer
        .querySelector(`${SEL.DIFF_FILE_HEADER} button:has(.octicon-chevron-right)`)
        ?.click();

      // 2b — Expand all lines (wait for button to appear if diff was just expanded)
      const expandAllBtn = diffContainer.querySelector(SEL.DIFF_EXPAND_ALL_BTN);
      if (expandAllBtn) {
        expandAllBtn.click();
      } else {
        const obs = new MutationObserver(() => {
          const btn = diffContainer.querySelector(SEL.DIFF_EXPAND_ALL_BTN);
          if (btn) {
            obs.disconnect();
            btn.click();
          }
        });
        obs.observe(diffContainer, { childList: true, subtree: true });
        setTimeout(() => obs.disconnect(), 3000); // safety timeout
      }
    });
  }

  // ─── Feature 3: Scroll Spy ─────────────────────────────────

  /** Map<diffId, treeItem> built once for fast lookup. */
  let _treeItemMap = new Map();
  /** Set of treeItem elements currently highlighted as active. */
  let _activeItems = new Set();

  function _buildTreeItemMap() {
    _treeItemMap.clear();
    const treeItems = document.querySelectorAll(SEL.FILE_TREE_ITEM);
    for (const item of treeItems) {
      if (_isFolder(item)) continue;
      const id = _getDiffId(item);
      if (id) _treeItemMap.set(id, item);
    }
  }

  /** Track which diff containers are already observed. */
  let _observedContainers = new WeakSet();

  /**
   * Observe any diff containers that exist but haven't been observed yet.
   * Safe to call repeatedly — skips already-observed containers.
   */
  function _observeExistingDiffs() {
    if (!_scrollSpyObserver) return;
    const headers = document.querySelectorAll(SEL.DIFF_FILE_HEADER);
    for (const h of headers) {
      const container = h.closest(SEL.DIFF_CONTAINER);
      if (container && !_observedContainers.has(container)) {
        _observedContainers.add(container);
        _scrollSpyObserver.observe(container);
        // Diff rendered after the tree: replace the fallback state with the real one
        const btn = _findViewedBtn(container);
        if (btn) _syncTreeCheckboxFromDiff(btn, _isViewedBtnPressed(btn));
      }
    }
  }

  function _startScrollSpy() {
    _stopScrollSpy();
    _observedContainers = new WeakSet();
    _buildTreeItemMap();

    _scrollSpyObserver = new IntersectionObserver(
      (entries) => {
        let firstAdded = null;

        for (const entry of entries) {
          const item = _treeItemMap.get(entry.target.id);

          if (entry.isIntersecting) {
            if (item && !_activeItems.has(item)) {
              item.classList.add(ACTIVE_CLASS);
              _activeItems.add(item);
              if (!firstAdded) firstAdded = item;
            }
          } else {
            if (item && _activeItems.has(item)) {
              item.classList.remove(ACTIVE_CLASS);
              _activeItems.delete(item);
            }
          }
        }

        // Auto-scroll the tree sidebar to keep the first newly-active item visible
        if (firstAdded) {
          firstAdded.scrollIntoView({ block: "nearest" });
        }
      },
      { rootMargin: "-80px 0px -70% 0px", threshold: 0 }
    );

    // Observe any diff containers already present
    _observeExistingDiffs();

    // Watch for new diff containers being added (handles late-loading diffs)
    const diffArea =
      document.querySelector("[data-target='diff-layout.mainContainer']") ||
      document.querySelector("#diff-holder") ||
      document.body;

    _diffAreaObserver = new MutationObserver((mutations) => {
      let found = false;
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.nodeType !== Node.ELEMENT_NODE) continue;
          if (
            node.matches?.(SEL.DIFF_FILE_HEADER) ||
            node.querySelector?.(SEL.DIFF_FILE_HEADER)
          ) {
            found = true;
          }
        }
      }
      if (found) _observeExistingDiffs();
    });

    _diffAreaObserver.observe(diffArea, { childList: true, subtree: true });
  }

  function _stopScrollSpy() {
    if (_scrollSpyObserver) {
      _scrollSpyObserver.disconnect();
      _scrollSpyObserver = null;
    }
    if (_diffAreaObserver) {
      _diffAreaObserver.disconnect();
      _diffAreaObserver = null;
    }
    _treeItemMap.clear();
    for (const item of _activeItems) {
      item.classList.remove(ACTIVE_CLASS);
    }
    _activeItems.clear();
  }

  // ─── Public API ────────────────────────────────────────────

  function init() {
    const sidebar = document.querySelector(SEL.FILE_TREE_SIDEBAR);
    if (!sidebar) return;

    // Idempotency — skip if already enhanced
    if (sidebar.hasAttribute(ENHANCED_ATTR)) return;
    sidebar.setAttribute(ENHANCED_ATTR, "true");

    // Feature 1: Viewed checkboxes
    _injectAllCheckboxes();
    _startDiffObserver();
    _startTreeObserver();

    // Feature 2: Enhanced file click
    _setupFileClickHandler();

    // Feature 3: Scroll spy (highlight active file in tree)
    _startScrollSpy();
  }

  function destroy() {
    if (_diffObserver) {
      _diffObserver.disconnect();
      _diffObserver = null;
    }
    if (_treeObserver) {
      _treeObserver.disconnect();
      _treeObserver = null;
    }

    // Stop scroll spy
    _stopScrollSpy();

    // Remove all injected checkboxes
    document
      .querySelectorAll(`.${CHECKBOX_CLASS}`)
      .forEach((cb) => cb.remove());

    // Remove enhanced marker
    const sidebar = document.querySelector(SEL.FILE_TREE_SIDEBAR);
    if (sidebar) sidebar.removeAttribute(ENHANCED_ATTR);
  }

  return { init, destroy };
})();
