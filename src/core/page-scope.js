/**
 * PRitty — Page Scope
 * Marks <html> with `pritty-pr` while a PR page is open, so PR-only CSS never
 * leaks into other GitHub pages. Runs at document_start to avoid a layout flash.
 */

PRitty.PageScope = {
  PR_CLASS: "pritty-pr",

  isPR() {
    return /^\/[^/]+\/[^/]+\/pull\/\d+/.test(window.location.pathname);
  },

  sync() {
    document.documentElement.classList.toggle(this.PR_CLASS, this.isPR());
  },
};

PRitty.PageScope.sync();
// Fires for pushState/replaceState/traversal, i.e. GitHub's in-page navigation
window.navigation?.addEventListener("currententrychange", () => PRitty.PageScope.sync());
