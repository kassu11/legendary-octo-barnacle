import { createEffect, createMemo, createSignal, For, onCleanup, onMount } from "solid-js";
import "./StatGroupVirtualGrid.scoped.css";

const COLUMN_MIN_WIDTH_REM = 22;
const DEFAULT_ROW_HEIGHT = 400;
const OVERSCAN = 800;

// Measured row heights by the list width and the groups in the row, so a page that is opened again gets the same layout
const heightCache = new Map();
const heightKey = (width, rowKey) => Math.round(width) + ":" + rowKey;
const estimate = { total: 0, count: 0 };
const estimatedHeight = () => estimate.count ? estimate.total / estimate.count : DEFAULT_ROW_HEIGHT;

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

// Only renders the rows near the viewport, the height of the other rows is padding. The rows can have different heights.
// The list keeps the row at the top of the viewport in place when rows above it change their height.
// Children get the group and its index
export function StatGroupVirtualGrid(props) {
  let ref;
  const [width, setWidth] = createSignal(0);
  const [columns, setColumns] = createSignal(1);
  const [gap, setGap] = createSignal(0);
  const [measured, setMeasured] = createSignal(undefined, { equals: false });
  const [viewport, setViewport] = createSignal({ top: 0, bottom: 0 });

  const rows = createMemo(() => {
    const keys = [];
    const rowByKey = new Map();
    for (let i = 0; i < props.each.length; i += columns()) {
      const key = props.each.slice(i, i + columns()).map(group => group.name).join("+");
      rowByKey.set(key, keys.length);
      keys.push(key);
    }
    return { keys, rowByKey };
  });

  // tops[i] is the top of the row i, and tops[length] is the full height plus one gap
  const tops = createMemo(() => {
    measured();
    const { keys } = rows();
    const tops = new Float64Array(keys.length + 1);
    for (let i = 0; i < keys.length; i++) {
      tops[i + 1] = tops[i] + (heightCache.get(heightKey(width(), keys[i])) ?? estimatedHeight()) + gap();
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
    // This observer can run before the list observer sets the new width
    const listWidth = ref.getBoundingClientRect().width;
    for (const entry of entries) {
      const rowKey = keyByElement.get(entry.target);
      const height = entry.borderBoxSize[0].blockSize;
      // Hidden rows have no height
      if (rowKey === undefined || !height) continue;
      const key = heightKey(listWidth, rowKey);
      if (height === heightCache.get(key)) continue;

      if (heightCache.has(key)) estimate.total -= heightCache.get(key);
      else estimate.count++;
      estimate.total += height;
      heightCache.set(key, height);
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

  // The row at the top of the viewport and the distance from the viewport top to the top of the row
  let anchor = null;
  const anchorFromViewport = () => {
    const listTop = ref.getBoundingClientRect().top;
    if (listTop >= 0) return null;
    const row = findFirst(rowCount(), i => listTop + tops()[i + 1] - gap() > 0);
    if (row === rowCount()) return null;
    return { key: rows().keys[row], offset: listTop + tops()[row] };
  };

  createEffect(() => {
    tops();
    if (!anchor) return;
    const row = rows().rowByKey.get(anchor.key);
    if (row === undefined) {
      anchor = null;
      return;
    }
    const delta = ref.getBoundingClientRect().top + tops()[row] - anchor.offset;
    if (Math.abs(delta) >= 1) window.scrollBy(0, delta);
  });

  const updateViewport = () => {
    const { top } = ref.getBoundingClientRect();
    setViewport({ top: -top - OVERSCAN, bottom: window.innerHeight - top + OVERSCAN });
  };

  const onScroll = () => {
    updateViewport();
    anchor = anchorFromViewport();
  };

  onMount(() => {
    // The gap can change with media queries
    const listObserver = new ResizeObserver(([entry]) => {
      const listWidth = entry.borderBoxSize[0].inlineSize;
      const listGap = parseFloat(getComputedStyle(ref).rowGap) || 0;
      const minWidth = COLUMN_MIN_WIDTH_REM * parseFloat(getComputedStyle(document.documentElement).fontSize);
      setWidth(listWidth);
      setGap(listGap);
      setColumns(Math.max(1, Math.floor((listWidth + listGap) / (minWidth + listGap))));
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
    <div data-scope-root class="stat-group-virtual-grid" ref={elem => ref = elem} style={{ "padding-top": `${paddingTop()}px`, "padding-bottom": `${paddingBottom()}px` }}>
      <For each={visibleKeys()}>{key => {
        const start = () => rows().rowByKey.get(key) * columns();
        const groups = () => props.each.slice(start(), start() + columns());
        return (
          <div class="row" style={{ "grid-template-columns": `repeat(${columns()}, minmax(0, 1fr))` }} ref={element => observeRow(element, key)}>
            <For each={groups()}>{(group, i) => props.children(group, () => start() + i())}</For>
          </div>
        );
      }}</For>
    </div>
  );
}
