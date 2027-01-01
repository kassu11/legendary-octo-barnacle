const OVERVIEW_PATH = /^.*\/(?:ani|mal)\/(?:anime|manga)\/\d+(?=(?:\/[^/]*)?\/?$)/;

const isModifiedClick = e => e.ctrlKey || e.metaKey || e.shiftKey || e.altKey;

const overviewIsPreviousEntry = () => {
  const previousEntry = window.navigation?.entries()[window.navigation.currentEntry.index - 1];
  if (!previousEntry?.url || !previousEntry.sameDocument) return false;
  const overviewPath = new URL(previousEntry.url).pathname.match(OVERVIEW_PATH)?.[0];
  return !!overviewPath && window.location.pathname.startsWith(overviewPath + "/");
};

/**
 * Click handler for overview links on the sub pages of a media. Goes back when the overview is the previous history entry.
 * Otherwise the link opens normally
 * @param {MouseEvent} e
 */
export const goBackToOverview = e => {
  if (isModifiedClick(e) || !overviewIsPreviousEntry()) return;
  e.preventDefault();
  history.back();
};

/**
 * Click handler for links that replace both the sub page and the overview before it with another page.
 * Without an overview in the previous history entry, the link opens normally
 * @param {MouseEvent} e
 * @param {() => void} replacePage Opens the page of the link in the current history entry
 */
export const replaceFromOverview = (e, replacePage) => {
  if (isModifiedClick(e) || !overviewIsPreviousEntry()) return;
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
