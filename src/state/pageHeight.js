import { createRenderEffect, onCleanup } from "solid-js";

// Virtual lists measure their full height, and nested content starts its own loading, a few frames after the data is set
const SETTLE_FRAMES = 6;

let releaseFrame;
let kept = false;
const loadingContents = new Set();

export const releasePageHeight = () => {
  cancelAnimationFrame(releaseFrame);
  kept = false;
  document.documentElement.style.removeProperty("--kept-page-height");
  document.documentElement.style.removeProperty("overflow-anchor");
};

const releaseAfterFrames = frames => {
  cancelAnimationFrame(releaseFrame);
  releaseFrame = requestAnimationFrame(() => {
    if (frames > 0) return releaseAfterFrames(frames - 1);
    // The fallback font gives the texts a different height
    if (document.fonts.status === "loading") return releaseAfterFrames(1);
    releasePageHeight();
  });
};

// The height is in the Navigation API state of the history entry. The router compares history.state when a link is clicked,
// so a height in it would make a link to the current page add a new history entry
export const savePageHeight = () => {
  // The entry already has the height of a page that is still being restored
  if (kept) return;
  const pageHeight = document.getElementById("page-content")?.offsetHeight;
  if (pageHeight) window.navigation?.updateCurrentEntry({ state: { pageHeight } });
};

// Back and forward navigation and reloads give the page the height it had when it was left, until its content has loaded.
// The page is then high enough for the scroll position that the browser restores
const restorePageHeight = () => {
  const pageHeight = window.navigation?.currentEntry?.getState()?.pageHeight;
  if (!pageHeight) return releasePageHeight();
  kept = true;
  document.documentElement.style.setProperty("--kept-page-height", `${pageHeight}px`);
  // Content that loads above the restored position would otherwise move it
  document.documentElement.style.setProperty("overflow-anchor", "none");
  if (!loadingContents.size) releaseAfterFrames(SETTLE_FRAMES);
};

/**
 * Every page and component that loads the main content of a page calls this, so a restored page height is kept until the content is shown.
 * Loading that starts after the page has loaded, like the next page of an infinite list, doesn't change the page height
 * @param {() => boolean} isLoading
 */
export const createPageLoading = isLoading => {
  const id = Symbol();
  const stopLoading = () => {
    if (loadingContents.delete(id) && !loadingContents.size && kept) releaseAfterFrames(SETTLE_FRAMES);
  };

  createRenderEffect(() => {
    if (!isLoading()) return stopLoading();
    loadingContents.add(id);
    cancelAnimationFrame(releaseFrame);
  });
  onCleanup(stopLoading);
};

restorePageHeight();
// This is added before the router's own listener, so the height is set before the page changes
window.addEventListener("popstate", restorePageHeight);
// The history entry has already changed in popstate, so the height of the page that is left is saved here
window.navigation?.addEventListener("navigate", e => {
  if (e.navigationType === "traverse") savePageHeight();
});
window.addEventListener("pagehide", savePageHeight);
