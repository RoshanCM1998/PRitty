/**
 * PRitty — Namespace & Constants
 * Loaded first. Creates the shared namespace all modules attach to.
 */

window.PRitty = window.PRitty || {};

PRitty.INJECTED_ATTR = PRitty.INJECTED_ATTR || "data-pritty-injected";

/** GitHub DOM selectors used across modules */
PRitty.Selectors = PRitty.Selectors || {
  // PR header
  PAGE_HEADER: "#partial-discussion-header",
  HEADER_ACTIONS: ".gh-header-actions",
  STATE_INDICATOR: '[data-component="StateLabel"]',

  // Tabs
  TAB: 'nav[aria-label="Pull request navigation"] a',
  SELECTED_TAB: 'nav[aria-label="Pull request navigation"] a[aria-current="page"]',

  // Merge / conflicts — GitHub renders a "Conflicts" section on clean PRs too, so require the alert icon
  CONFLICT_INDICATOR: '[data-testid="mergebox-partial"] section[aria-label="Conflicts"]:has(.octicon-alert-fill)',

  // Native "Submit review" button (Files Changed toolbar)
  NATIVE_REVIEW_BTN: 'button[data-telemetry-action="pull_requests.review.open"]',

  // Checks list (merge box). avatars…/in/9426 is the Azure Pipelines GitHub App
  CHECK_ROW:         '[data-testid="mergebox-partial"] [data-listview-component="items-list"] > li',
  CHECK_ROW_AZURE:   'img[src*="/in/9426?"], h4 a[href*="visualstudio.com"], h4 a[href*="dev.azure.com"]',
  CHECK_ROW_ACTIONS: '[data-action="open_check_actions"] > div',

  // File tree sidebar (Files Changed tab)
  FILE_TREE_SIDEBAR:      '#pr-file-tree',
  FILE_TREE_ROOT:         '#pr-file-tree ul[role="tree"]',
  FILE_TREE_ITEM:         '#pr-file-tree li[role="treeitem"]',
  FILE_TREE_ITEM_CONTENT: '[class*="TreeView-item-content"]',

  // Diff containers
  DIFF_CONTAINER:         '[role="region"][id^="diff-"]',
  DIFF_FILE_HEADER:       '[data-diff-header-wrapper]',
  // Same button toggles back to "collapse", so match only its expand state
  DIFF_EXPAND_ALL_BTN:    '.js-expand-all-difflines-button:has(.octicon-unfold)',
  DIFF_VIEWED_BTN:        'button[data-telemetry-action="pull_requests.diff.toggle_viewed"]',
  // Only side-by-side tables have 4 columns (unified and added/deleted files have 3)
  DIFF_SPLIT_COL:         'table[role="grid"] > colgroup > col:nth-child(4)',

  // Conversation tab containers
  CONV_OUTER:       ".pull-discussion-timeline",
  CONV_OUTER_OLD:   "#discussion_bucket .Layout-main > div",
  CONV_TIMELINE:    ".js-discussion",
  CONV_PR_BODY:     'rails-partial[data-partial-name$=".Body"] > .TimelineItem',
  CONV_COMMENT_BOX: "#issue-comment-box",

  // PR Files Toolbar (sticky header on Files Changed tab)
  PR_FILES_TOOLBAR:       'section:has([data-testid="collapse-file-tree-button"])',
  DIFF_CHANGED_LINE:      'code[data-diff-type="addition"], code[data-diff-type="deletion"]',

  // Repository-level nav bar (Code / Issues / Pull requests / Actions / …)
  REPO_NAV: 'nav[aria-label="Repository"]',

  // Markdown editor — comment forms (used by markdown-preview.js)
  // Files Changed tab: Primer React MarkdownEditor component, including its action buttons
  MD_EDITOR_REACT:  'fieldset:has(textarea[aria-label="Markdown value"])',
  // Files Changed tab: textarea wrapper span inside MarkdownEditor (its ancestor hides on Preview)
  MD_TEXTAREA_SPAN: 'span:has(> textarea)',
  // Conversation tab: standard GitHub comment forms — <tab-container> web component
  // with js- behavior class (both stable). Covers main comment box + inline reply forms.
  MD_COMMENT_FORM:  'tab-container.js-previewable-comment-form',
};
