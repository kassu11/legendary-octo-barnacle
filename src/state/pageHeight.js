import { createRenderEffect, onCleanup } from "solid-js";
import { getOrInsertSessionStorageInt, setSessionStorageJson } from "@/utils/sessionStorageUtils";

const STORAGE_KEY = "LOB-max-page-height";
// Virtual lists measure their full height, and nested content starts its own loading, a few frames after the data is set
const SETTLE_FRAMES = 6;

let maxPageHeight = getOrInsertSessionStorageInt(STORAGE_KEY, 0);
let releaseFrame;
let kept = false;
const loadingContents = new Set();

const measurePageHeight = () => {
  maxPageHeight = Math.max(maxPageHeight, document.getElementById("page-content")?.offsetHeight ?? 0);
};

const releaseAfterFrames = frames => {
  cancelAnimationFrame(releaseFrame);
  releaseFrame = requestAnimationFrame(() => {
    if (frames > 0) return releaseAfterFrames(frames - 1);
    // The fallback font gives the texts a different height
    if (document.fonts.status === "loading") return releaseAfterFrames(1);
    kept = false;
    document.documentElement.style.removeProperty("--kept-page-height");
    document.documentElement.style.removeProperty("overflow-anchor");
  });
};

// Every navigation gives the page the highest height that any page has had, until the content of the opened page has loaded.
// The page is then always high enough for the scroll position that the browser saves and restores for each history entry
export const keepPageHeight = () => {
  measurePageHeight();
  kept = true;
  document.documentElement.style.setProperty("--kept-page-height", `${maxPageHeight}px`);
  // Content that loads above the restored position would otherwise move it
  document.documentElement.style.setProperty("overflow-anchor", "none");
  if (!loadingContents.size) releaseAfterFrames(SETTLE_FRAMES);
};

/**
 * Every page and component that loads the main content of a page calls this, so the page height is kept until the content is shown.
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

keepPageHeight();
// This is added before the router's own listener, so the height is set before the page changes
window.addEventListener("popstate", keepPageHeight);
window.addEventListener("pagehide", () => {
  measurePageHeight();
  setSessionStorageJson(STORAGE_KEY, maxPageHeight);
});
