/**
 * PRitty — Entry Point
 * Handles injection, re-injection on SPA navigation, and bootstrap.
 */

(function () {
  "use strict";

  /** Inject (or re-inject) all PRitty UI into the page. */
  function inject() {
    // Only our own bar: other features' nodes carry the same attribute
    document.querySelectorAll(".pritty-actions").forEach((el) => el.remove());

    if (PRitty.Settings.get('showActionBar')) {
      document.body.appendChild(PRitty.HeaderActions.createAll());
    }
  }

  /** Pathname the action bar was built for; its state is per PR. */
  let _barPR = null;

  /** Apply every PR feature to the current DOM. Idempotent — runs on each DOM change. */
  function enhance() {
    PRitty.PageScope.sync();
    if (!PRitty.PageScope.isPR()) {
      document.querySelectorAll(".pritty-actions, .pritty-scroll-top").forEach((el) => el.remove());
      return;
    }

    // Body class for conditional CSS (metadata events visibility)
    document.body.classList.toggle('pritty-show-conv-activity', !!PRitty.Settings.get('showConvActivity'));

    // Re-inject header actions if removed, or when a different PR was opened
    const pr = window.location.pathname.split("/").slice(0, 5).join("/");
    if (pr !== _barPR || !document.querySelector(".pritty-actions")) {
      _barPR = pr;
      inject();
    }

    PRitty.ScrollTop.create();

    if (PRitty.Settings.get('convSorting')) {
      PRitty.TimelineReorder.apply();
    }

    // File tree enhancements (Files Changed tab)
    const fileTree = document.querySelector(PRitty.Selectors.FILE_TREE_SIDEBAR);
    if (fileTree && !fileTree.hasAttribute('data-pritty-tree-enhanced')) {
      PRitty.FileTreeEnhancements.init();
    }

    // Diff navigation buttons (Files Changed tab toolbar)
    const filesToolbar = document.querySelector(PRitty.Selectors.PR_FILES_TOOLBAR);
    if (filesToolbar && !filesToolbar.hasAttribute(PRitty.DiffNav.ENHANCED_ATTR)) {
      PRitty.DiffNav.init();
    }

    // Split diff resizer (Files Changed tab, split view)
    const diffsList = document.querySelector('[data-testid="progressive-diffs-list"]');
    if (diffsList) {
      const isSplit = !!diffsList.querySelector(PRitty.Selectors.DIFF_SPLIT_COL);
      const isEnhanced = diffsList.hasAttribute(PRitty.SplitDiffResizer.ENHANCED_ATTR);
      if (isSplit && !isEnhanced) {
        PRitty.SplitDiffResizer.init();
      } else if (!isSplit && isEnhanced) {
        PRitty.SplitDiffResizer.destroy();
      }
    }

    // Azure build re-run buttons (checks expanded list)
    PRitty.ChecksRerun.init();

    // Hide "Start a review" + Ctrl+Enter direct post
    if (PRitty.Settings.get('commentShortcut')) {
      PRitty.CommentShortcut.init();
      PRitty.CommentShortcut.removeStartReviewButtons();
    }

    // Quick markdown preview for newly rendered comment forms
    if (PRitty.Settings.get('quickPreview')) {
      PRitty.MarkdownPreview.enhance();
    }
  }

  /**
   * Start on any GitHub page: PRs are usually opened by in-page navigation,
   * which never re-runs content scripts.
   */
  async function init() {
    await PRitty.Settings.load();
    enhance();

    let _rafId = 0;
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(_rafId);
      _rafId = requestAnimationFrame(enhance);
    });

    // <html>, not <body>: Turbo can swap the body element
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  // Bootstrap
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
