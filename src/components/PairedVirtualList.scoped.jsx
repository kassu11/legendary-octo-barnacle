import { createEffect, createMemo, createSignal, For, onCleanup, onMount } from "solid-js";
import "./PairedVirtualList.scoped.css";
import { getListHeights } from "@/state/listHeights";

// Two small entries share a row only when each of them gets at least half of this width
const PAIR_MIN_WIDTH = 600;
const DEFAULT_HEIGHTS = { text: 160, single: 110, pair: 110, notification: 110, notificationPair: 110, loader: 64 };
const OVERSCAN = 800;

// Average measured row heights by the row kind, for rows that haven't been rendered yet
const estimates = { text: { total: 0, count: 0 }, single: { total: 0, count: 0 }, pair: { total: 0, count: 0 }, notification: { total: 0, count: 0 }, notificationPair: { total: 0, count: 0 }, loader: { total: 0, count: 0 } };

const estimate = kind => estimates[kind].count ? estimates[kind].total / estimates[kind].count : DEFAULT_HEIGHTS[kind];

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
// List activities and notifications are small entries, and text activities always get a full row.
// Each small entry after a full row entry starts a run. Inside a run, the entries make pairs that share a row,
// and when the run has an odd length, its last entry gets a full row.
// The list keeps the entry at the top of the viewport in place when rows above it change their height.
// Children get accessors of the entry and its index, and have to render exactly one element without margins.
// The rendered elements stay when their entry is replaced with a newer one or moves to another row, so the open hovers inside them stay open.
// Entries are activities, or notifications with the notifications prop, and objects without an id (the loader)
export function PairedVirtualList(props) {
  let ref;
  const [gap, setGap] = createSignal(0);
  const [columns, setColumns] = createSignal(1);
  const [measured, setMeasured] = createSignal(undefined, { equals: false });
  const [viewport, setViewport] = createSignal({ top: 0, bottom: 0 });

  const heights = createMemo(() => props.cacheKey == null ? {} : getListHeights(props.cacheKey));

  const isSmall = entry => props.notifications ? entry?.id !== undefined : entry?.type === "ANIME_LIST" || entry?.type === "MANGA_LIST";

  // A pinned entry can be in the list a second time at its original place
  const entryKeys = createMemo(() => {
    const keys = new Set();
    for (const { id = "loader" } of props.each) keys.add(keys.has(id) ? `${id}-repeated` : id);
    return [...keys];
  });

  const rowKind = (entry, span) => {
    if (entry.id === undefined) return "loader";
    if (props.notifications) return span === 2 ? "notificationPair" : "notification";
    if (span === 2) return "pair";
    return isSmall(entry) ? "single" : "text";
  };

  const runStarts = createMemo(() => {
    const starts = [];
    props.each.forEach((entry, i) => {
      if (isSmall(entry) && !isSmall(props.each[i - 1])) starts.push(i);
    });
    return starts;
  });

  // Only gives the right span for the first entry of a row
  const rowSpan = index => {
    if (columns() === 1 || !isSmall(props.each[index]) || !isSmall(props.each[index + 1])) return 1;
    const starts = runStarts();
    const runStart = starts[findFirst(starts.length, i => starts[i] > index) - 1];
    return (index - runStart) % 2 === 0 ? 2 : 1;
  };

  const rows = createMemo(() => {
    const items = props.each;
    const itemKeys = entryKeys();
    const starts = [], spans = [], keys = [], kinds = [];
    const indexByKey = new Map();
    for (let i = 0; i < items.length; i += spans.at(-1)) {
      const span = rowSpan(i);
      const key = span === 2 ? `${itemKeys[i]}+${itemKeys[i + 1]}` : `${itemKeys[i]}`;
      indexByKey.set(itemKeys[i], i);
      if (span === 2) indexByKey.set(itemKeys[i + 1], i + 1);
      starts.push(i);
      spans.push(span);
      keys.push(key);
      kinds.push(rowKind(items[i], span));
    }
    return { starts, spans, keys, kinds, indexByKey };
  });

  // tops[i] is the top of the row i, and tops[length] is the full height plus one gap
  const tops = createMemo(() => {
    measured();
    const { keys, kinds } = rows();
    const tops = new Float64Array(keys.length + 1);
    for (let i = 0; i < keys.length; i++) {
      tops[i + 1] = tops[i] + (heights()[keys[i]] ?? estimate(kinds[i])) + gap();
    }
    return tops;
  });

  const rowCount = () => rows().keys.length;
  const rowOfIndex = index => findFirst(rowCount(), i => rows().starts[i] > index) - 1;
  const topOfKey = key => {
    const index = rows().indexByKey.get(key);
    if (index !== undefined) return tops()[rowOfIndex(index)];
  };

  // The page is scrolled by the distance that the anchor moves, but only after the rows have rendered.
  // Without this, the visible rows would be removed and rendered again when many entries come on top
  const upcomingScroll = createMemo(() => {
    const { anchorKey, anchorTop } = viewport();
    return anchorKey === undefined ? 0 : (topOfKey(anchorKey) ?? anchorTop) - anchorTop;
  });
  const firstRow = createMemo(() => findFirst(rowCount(), i => tops()[i + 1] - gap() > viewport().top + upcomingScroll()));
  const endRow = createMemo(() => Math.max(findFirst(rowCount(), i => tops()[i] >= viewport().bottom + upcomingScroll()), firstRow()));
  const paddingTop = () => firstRow() < endRow() ? tops()[firstRow()] : 0;
  const paddingBottom = () => {
    if (firstRow() === endRow()) return Math.max(tops()[rowCount()] - gap(), 0);
    return tops()[rowCount()] - tops()[endRow()];
  };
  const visibleKeys = createMemo(() => {
    const { starts } = rows();
    return entryKeys().slice(starts[firstRow()] ?? props.each.length, starts[endRow()]);
  });

  const keyByElement = new Map();
  const rowObserver = new ResizeObserver(entries => {
    let changed = false;
    for (const entry of entries) {
      const key = keyByElement.get(entry.target);
      const height = entry.borderBoxSize[0].blockSize;
      // Hidden rows have no height
      if (key === undefined || !height || height === heights()[key]) continue;

      const kindEstimate = estimates[entry.target.dataset.kind];
      if (key in heights()) kindEstimate.total -= heights()[key];
      else kindEstimate.count++;
      kindEstimate.total += height;
      heights()[key] = height;
      changed = true;
    }
    if (changed) setMeasured();
  });
  onCleanup(() => rowObserver.disconnect());

  // Both entries of a pair are as high as their row, so only the first one is measured.
  // Observing again when the row changes measures the new row, even when the size of the element stays the same
  const observeRow = (element, rowKey) => {
    createEffect(() => {
      const key = rowKey();
      if (key === undefined) return;
      keyByElement.set(element, key);
      rowObserver.observe(element);
      onCleanup(() => {
        rowObserver.unobserve(element);
        keyByElement.delete(element);
      });
    });
  };

  // The entry at the top of the viewport and the distance from the viewport top to the top of its row
  let anchor = null;

  const anchorFromViewport = () => {
    const listTop = ref.getBoundingClientRect().top;
    if (listTop >= 0) return null;
    const row = findFirst(rowCount(), i => listTop + tops()[i + 1] - gap() > 0);
    if (row === rowCount()) return null;
    return { key: entryKeys()[rows().starts[row]], offset: listTop + tops()[row] };
  };

  // Rows above the anchor can change their height or new entries can come on top,
  // so the anchor is moved back to where it was
  createEffect(() => {
    tops();
    if (!anchor) return;
    const anchorTop = topOfKey(anchor.key);
    if (anchorTop === undefined) return;
    const delta = ref.getBoundingClientRect().top + anchorTop - anchor.offset;
    if (Math.abs(delta) >= 1) window.scrollBy(0, delta);
  });

  const updateViewport = () => {
    const { top } = ref.getBoundingClientRect();
    const anchorTop = anchor ? topOfKey(anchor.key) : undefined;
    setViewport({ top: -top - OVERSCAN, bottom: window.innerHeight - top + OVERSCAN, anchorKey: anchorTop === undefined ? undefined : anchor.key, anchorTop });
  };

  const onScroll = () => {
    anchor = anchorFromViewport();
    updateViewport();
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
    <div data-scope-root class="paired-virtual-list" ref={elem => ref = elem} style={{ "padding-top": `${paddingTop()}px`, "padding-bottom": `${paddingBottom()}px` }}>
      <For each={visibleKeys()}>{key => {
        const index = createMemo(previous => rows().indexByKey.get(key) ?? previous);
        const entry = createMemo(previous => props.each[index()] ?? previous);
        const row = createMemo(() => rowOfIndex(index()));
        const measuredRowKey = createMemo(() => rows().starts[row()] === index() ? rows().keys[row()] : undefined);
        return (
          <div class="item" classList={{ paired: rows().spans[row()] === 2 }} data-kind={rows().kinds[row()]} ref={element => observeRow(element, measuredRowKey)}>
            {props.children(entry, index)}
          </div>
        );
      }}</For>
    </div>
  );
}
