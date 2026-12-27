import { createEffect, createMemo, createSignal, onCleanup, untrack } from "solid-js";

const SHOW_DELAY = 300;
const MIN_VISIBLE_TIME = 500;

/**
 * When to show a loader. Fast loads never show it, and once it shows it stays long enough to not flash
 * @param {() => boolean} loading
 * @returns {() => boolean}
 */
export function createDelayedLoading(loading) {
  const isLoading = createMemo(() => !!loading());
  const [loaderVisible, setLoaderVisible] = createSignal(false);
  let shownAt = 0;

  createEffect(() => {
    const visible = isLoading();
    if (visible === untrack(loaderVisible)) return;
    const delay = visible ? SHOW_DELAY : shownAt + MIN_VISIBLE_TIME - performance.now();
    const timeout = setTimeout(() => {
      if (visible) shownAt = performance.now();
      setLoaderVisible(visible);
    }, delay);
    onCleanup(() => clearTimeout(timeout));
  });

  return loaderVisible;
}
