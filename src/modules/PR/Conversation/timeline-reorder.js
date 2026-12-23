/**
 * PRitty — Timeline Reorder
 * Detects old/new GitHub DOM and applies CSS classes for layout.
 * CSS column-reverse handles timeline item reversal.
 * CSS order properties control section positioning.
 */

PRitty.TimelineReorder = {
  REORDERED_ATTR: "data-pritty-reordered",

  /** Safe to call repeatedly — GitHub can load the PR body after the timeline. */
  apply() {
    const S = PRitty.Selectors;
    const discussion = document.querySelector(S.CONV_TIMELINE);
    if (!discussion) return;
    if (discussion.hasAttribute(this.REORDERED_ATTR) && !discussion.querySelector(S.CONV_PR_BODY)) return;

    // --- Detect DOM version ---
    const newOuter = document.querySelector(S.CONV_OUTER);
    const oldOuter = document.querySelector(S.CONV_OUTER_OLD);
    const timelineActions = document.querySelector(".discussion-timeline-actions");
    // New DOM is identified by the outer container actually wrapping the timeline —
    // NOT by whether .discussion-timeline-actions has children. GitHub renders the
    // deployment/merge status box ("This branch has not been deployed") into that
    // container intermittently, which previously flipped this to the legacy branch
    // and bailed out (oldOuter is null on new DOM), silently dropping the reorder.
    const isNewDOM = !!newOuter && newOuter.contains(discussion);

    const outer = isNewDOM ? newOuter : oldOuter;
    if (!outer) return;

    // --- Find PR body ---
    const prBody = discussion.querySelector(S.CONV_PR_BODY);

    if (isNewDOM) {
      // New DOM: use flex + order to arrange sections
      outer.classList.add("pritty-conv-outer");
      discussion.classList.add("pritty-conv-timeline");

      if (prBody) {
        outer.insertBefore(prBody, discussion);
        prBody.classList.add("pritty-pr-body");
      }
    } else {
      // Old DOM: column-reverse on outer, prepend PR body to timeline-actions
      outer.classList.add("pritty-conv-outer-legacy");
      discussion.classList.add("pritty-conv-timeline");

      if (prBody && timelineActions) {
        timelineActions.prepend(prBody);
        prBody.classList.add("pritty-pr-body");
      }
    }

    discussion.setAttribute(this.REORDERED_ATTR, "true");
  },
};
