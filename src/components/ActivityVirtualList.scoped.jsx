import { createEffect, createMemo, createSignal, For, onCleanup, onMount, Show, untrack } from "solid-js";
import { debounce } from "@solid-primitives/scheduled";
import { useBeforeLeave } from "@solidjs/router";
import "./ActivityVirtualList.scoped.css";
import { historyNavigation } from "@/state/globalState.js";

// Two list activities share a row only when each of them gets at least half of this width
const PAIR_MIN_WIDTH = 600;
const DEFAULT_HEIGHTS = { text: 160, single: 110, pair: 110, loader: 64 };
const OVERSCAN = 800;

// Average measured row heights by the row kind, for rows that haven't been rendered yet
const estimates = { text: { total: 0, count: 0 }, single: { total: 0, count: 0 }, pair: { total: 0, count: 0 }, loader: { total: 0, count: 0 } };
// Measured row heights by the cacheKey prop, so a list that is rendered again gets the same layout
const heightCaches = new Map();

const estimate = kind => estimates[kind].count ? estimates[kind].total / estimates[kind].count : DEFAULT_HEIGHTS[kind];
const isSmall = entry => entry?.type === "ANIME_LIST" || entry?.type === "MANGA_LIST";
const entryKey = entry => entry.id ?? "loader";

// Index of the first number from 0 to count that passes the check. The check has to fail for all numbers before it
function findFirst(count, check) {
  let low = 0, high = count;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (check(middle)) high = middle;
    else low = middle + 1;
  }
  return low;
}

// Only renders the rows near the viewport, the height of the other rows is padding.
// Each list activity after a text activity starts a run. Inside a run, the activities make pairs that share a row,
// and when the run has an odd length, its last activity gets a full row.
// The list keeps the activity at the top of the viewport in place when rows above it change their height,
// and on back and forward navigation it scrolls to the activity that was at the top before.
// Children get the entry and its index, and have to render exactly one element without margins.
// Entries are activities and objects without an id (the loader)
export function ActivityVirtualList(props) {
  let ref;
  const [gap, setGap] = createSignal(0);
  const [columns, setColumns] = createSignal(1);
  const [measured, setMeasured] = createSignal(undefined, { equals: false });
  const [viewport, setViewport] = createSignal({ top: 0, bottom: 0 });

  const heights = createMemo(() => {
    if (props.cacheKey == null) return new Map();
    if (!heightCaches.has(props.cacheKey)) heightCaches.set(props.cacheKey, new Map());
    return heightCaches.get(props.cacheKey);
  });

  const runStarts = createMemo(() => {
    const starts = [];
    props.each.forEach((entry, i) => {
      if (isSmall(entry) && !isSmall(props.each[i - 1])) starts.push(i);
    });
    return starts;
  });

  // Only gives the right span for the first activity of a row
  const rowSpan = index => {
    if (columns() === 1 || !isSmall(props.each[index]) || !isSmall(props.each[index + 1])) return 1;
    const starts = runStarts();
    const runStart = starts[findFirst(starts.length, i => starts[i] > index) - 1];
    return (index - runStart) % 2 === 0 ? 2 : 1;
  };

  const rows = createMemo(() => {
    const items = props.each;
    const starts = [], spans = [], keys = [], kinds = [];
    const rowByKey = new Map(), indexByKey = new Map();
    for (let i = 0; i < items.length; i += spans.at(-1)) {
      const span = rowSpan(i);
      const key = span === 2 ? `${entryKey(items[i])}+${entryKey(items[i + 1])}` : `${entryKey(items[i])}`;
      rowByKey.set(key, starts.length);
      indexByKey.set(entryKey(items[i]), i);
      if (span === 2) indexByKey.set(entryKey(items[i + 1]), i + 1);
      starts.push(i);
      spans.push(span);
      keys.push(key);
      kinds.push(span === 2 ? "pair" : isSmall(items[i]) ? "single" : items[i].id === undefined ? "loader" : "text");
    }
    return { starts, spans, keys, kinds, rowByKey, indexByKey };
  });

  // tops[i] is the top of the row i, and tops[length] is the full height plus one gap
  const tops = createMemo(() => {
    measured();
    const { keys, kinds } = rows();
    const tops = new Float64Array(keys.length + 1);
    for (let i = 0; i < keys.length; i++) {
      tops[i + 1] = tops[i] + (heights().get(keys[i]) ?? estimate(kinds[i])) + gap();
    }
    return tops;
  });

  const rowCount = () => rows().keys.length;
  const firstRow = createMemo(() => findFirst(rowCount(), i => tops()[i + 1] - gap() > viewport().top));
  const endRow = createMemo(() => Math.max(findFirst(rowCount(), i => tops()[i] >= viewport().bottom), firstRow()));
  const paddingTop = () => firstRow() < endRow() ? tops()[firstRow()] : 0;
  const paddingBottom = () => {
    if (firstRow() === endRow()) return Math.max(tops()[rowCount()] - gap(), 0);
    return tops()[rowCount()] - tops()[endRow()];
  };
  const visibleKeys = createMemo(() => rows().keys.slice(firstRow(), endRow()));

  const keyByElement = new Map();
  const rowObserver = new ResizeObserver(entries => {
    let changed = false;
    for (const entry of entries) {
      const key = keyByElement.get(entry.target);
      const height = entry.borderBoxSize[0].blockSize;
      // Hidden rows have no height
      if (key === undefined || !height || height === heights().get(key)) continue;

      const kindEstimate = estimates[entry.target.dataset.kind];
      if (heights().has(key)) kindEstimate.total -= heights().get(key);
      else kindEstimate.count++;
      kindEstimate.total += height;
      heights().set(key, height);
      changed = true;
    }
    if (changed) setMeasured();
  });
  onCleanup(() => rowObserver.disconnect());

  const observeRow = (element, key) => {
    keyByElement.set(element, key);
    rowObserver.observe(element);
    onCleanup(() => {
      rowObserver.unobserve(element);
      keyByElement.delete(element);
    });
  };

  // The activity at the top of the viewport and the distance from the viewport top to the top of its row
  let anchor = null;
  let restoring = false;
  const mountPath = location.pathname + location.search;
  const savedAnchor = history.state?.activityAnchor;
  if (untrack(historyNavigation) && savedAnchor && savedAnchor.cacheKey === untrack(() => props.cacheKey)) {
    anchor = { key: savedAnchor.key, offset: savedAnchor.offset };
    restoring = true;
  }

  const rowOfIndex = index => findFirst(rowCount(), i => rows().starts[i] > index) - 1;

  const anchorFromViewport = () => {
    const listTop = ref.getBoundingClientRect().top;
    if (listTop >= 0) return null;
    const row = findFirst(rowCount(), i => listTop + tops()[i + 1] - gap() > 0);
    if (row === rowCount()) return null;
    return { key: entryKey(props.each[rows().starts[row]]), offset: listTop + tops()[row] };
  };

  // Saved to the history entry, so it is still there when the user comes back with the back button
  const saveAnchorNow = () => {
    if (restoring || location.pathname + location.search !== mountPath) return;
    const activityAnchor = anchor && { cacheKey: props.cacheKey, ...anchor };
    history.replaceState({ ...history.state, activityAnchor }, "");
  };
  const saveAnchor = debounce(saveAnchorNow, 200);
  // A link can be clicked before the debounced save, for example while the page still scrolls
  useBeforeLeave(() => {
    saveAnchor.clear();
    saveAnchorNow();
  });

  // Rows above the anchor can change their height or new activities can come on top,
  // so the anchor is moved back to where it was
  createEffect(() => {
    tops();
    if (!anchor) return;
    const index = rows().indexByKey.get(anchor.key);
    if (index === undefined) {
      if (restoring && props.each.length) {
        restoring = false;
        anchor = null;
      }
      return;
    }

    restoring = false;
    const delta = ref.getBoundingClientRect().top + tops()[rowOfIndex(index)] - anchor.offset;
    if (Math.abs(delta) >= 1) window.scrollBy(0, delta);
  });

  const updateViewport = () => {
    const { top } = ref.getBoundingClientRect();
    setViewport({ top: -top - OVERSCAN, bottom: window.innerHeight - top + OVERSCAN });
  };

  const onScroll = () => {
    updateViewport();
    if (restoring) return;
    anchor = anchorFromViewport();
    saveAnchor();
  };

  onMount(() => {
    // The gap can change with media queries
    const listObserver = new ResizeObserver(([entry]) => {
      setGap(parseFloat(getComputedStyle(ref).rowGap) || 0);
      setColumns(entry.contentRect.width >= PAIR_MIN_WIDTH ? 2 : 1);
    });
    listObserver.observe(ref);
    // The body size changes also when something above the list changes its height
    const bodyObserver = new ResizeObserver(updateViewport);
    bodyObserver.observe(document.body);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", updateViewport);
    onCleanup(() => {
      listObserver.disconnect();
      bodyObserver.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", updateViewport);
    });
  });

  return (
    <div data-scope-root class="activity-virtual-list" ref={elem => ref = elem} style={{ "padding-top": `${paddingTop()}px`, "padding-bottom": `${paddingBottom()}px` }}>
      <For each={visibleKeys()}>{key => {
        const row = () => rows().rowByKey.get(key);
        const start = () => rows().starts[row()];
        const isPair = () => rows().spans[row()] === 2;
        return (
          <div class="row" classList={{ pair: isPair() }} data-kind={rows().kinds[row()]} ref={element => observeRow(element, key)}>
            <Show when={props.each[start()]} keyed>{entry => props.children(entry, start)}</Show>
            <Show when={isPair() && props.each[start() + 1]} keyed>{entry => props.children(entry, () => start() + 1)}</Show>
          </div>
        );
      }}</For>
    </div>
  );
}
