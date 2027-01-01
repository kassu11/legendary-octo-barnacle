// These match the path of an overview page. The match is the part of the path that the sub pages also start with
export const MEDIA_OVERVIEW_PATH = /^.*\/(?:ani|mal)\/(?:anime|manga)\/\d+(?=(?:\/[^/]*)?\/?$)/;
export const USER_OVERVIEW_PATH = /^.*\/user\/[^/]+(?=\/?$)/;

const isModifiedClick = e => e.ctrlKey || e.metaKey || e.shiftKey || e.altKey;

const overviewIsPreviousEntry = overviewPathPattern => {
  const previousEntry = window.navigation?.entries()[window.navigation.currentEntry.index - 1];
  if (!previousEntry?.url || !previousEntry.sameDocument) return false;
  const overviewPath = new URL(previousEntry.url).pathname.match(overviewPathPattern)?.[0];
  return !!overviewPath && window.location.pathname.toLowerCase().startsWith(overviewPath.toLowerCase() + "/");
};

/**
 * Click handler for overview links on sub pages. Goes back when the overview of the same media or user is the previous history entry.
 * Otherwise the link opens normally
 * @param {MouseEvent} e
 * @param {RegExp} overviewPathPattern
 */
export const goBackToOverview = (e, overviewPathPattern) => {
  if (isModifiedClick(e) || !overviewIsPreviousEntry(overviewPathPattern)) return;
  e.preventDefault();
  history.back();
};

/**
 * Click handler for links that replace both the sub page and the overview before it with another page.
 * Without an overview in the previous history entry, the link opens normally
 * @param {MouseEvent} e
 * @param {RegExp} overviewPathPattern
 * @param {() => void} replacePage Opens the page of the link in the current history entry
 */
export const replaceFromOverview = (e, overviewPathPattern, replacePage) => {
  if (isModifiedClick(e) || !overviewIsPreviousEntry(overviewPathPattern)) return;
  e.preventDefault();
  // Without this, the browser would restore the scroll position of the overview on the opened page
  window.navigation.addEventListener("navigate", navigateEvent => {
    if (navigateEvent.canIntercept) navigateEvent.intercept({ scroll: "manual", focusReset: "manual" });
  }, { once: true });
  // The router must not see this popstate, or it would show the overview before the page of the link
  window.addEventListener("popstate", popstate => {
    popstate.stopImmediatePropagation();
    replacePage();
  }, { once: true, capture: true });
  history.back();
};
