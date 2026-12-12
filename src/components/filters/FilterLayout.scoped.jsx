import { createEffect, createSignal, onCleanup, Show } from "solid-js";
import { CloseIcon, EditIcon, FiltersIcon, SearchIcon } from "@/assets/icons.jsx";
import { useResponsive } from "@/state/providers.js";
import { useSearchParams } from "@solidjs/router";
import { scrollYBelowNavigation } from "@/utils/scrollUtils.js";
import { arrayUtils } from "@/utils/utils.js";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import "./FilterLayout.scoped.css";

export function FilterGroups(props) {
  return (
    <div class="filter-groups">
      {props.children}
    </div>
  );
}

/**
 * @param {Object} props
 * @param {string} props.title
 * @param {boolean} [props.wide] Wider columns, for filters with long labels or large inputs
 */
export function FilterGroup(props) {
  return (
    <section class="filter-group" classList={{ [props.class]: !!props.class, wide: props.wide }}>
      <h3>{props.title}</h3>
      <div class="filters">
        {props.children}
      </div>
    </section>
  );
}

/**
 * Search input bound to the "q" search param
 *
 * @param {Object} props
 * @param {HTMLElement} [props.scrollTarget] Searching scrolls back up to this element, if the page is scrolled past it. Without it scrolls to the top of the page
 * @param {number} [props.debounce=400] Typing within this many milliseconds replaces the history entry
 * @param {boolean} [props.autofocus] Focuses the input whenever this turns true
 * @param {boolean} [props.focusShortcut] Ctrl + F focuses the input. When it's already focused, Ctrl + F opens the browser's find
 */
export function FilterSearchInput(props) {
  const { isTouch } = useResponsive();
  const [searchParams, setSearchParams] = useSearchParams();
  const value = () => decodeURIComponent(arrayUtils.wrapToArray(searchParams.q).at(-1) || "");
  let input;

  createEffect(() => {
    if (props.autofocus) input.focus();
  });

  createEffect(() => {
    if (!props.focusShortcut) return;
    const focusOnCtrlF = e => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== "f") return;
      if (document.activeElement === input) return;
      e.preventDefault();
      input.focus();
      input.select();
    };
    window.addEventListener("keydown", focusOnCtrlF);
    onCleanup(() => window.removeEventListener("keydown", focusOnCtrlF));
  });

  // The first input of a search adds a history entry, the rest of the typing replaces it
  let replace = false, timeout;
  const handleInput = e => {
    setSearchParams({ q: encodeURIComponent(e.target.value) || undefined, skipSortByMatch: undefined }, { replace });
    replace = true;
    clearTimeout(timeout);
    timeout = setTimeout(() => replace = false, props.debounce ?? 400);
    // The results could be off the screen, for example when using the mobile search bar
    // Only searching scrolls, so going back and forward in history keeps the scroll position
    const targetY = scrollYBelowNavigation(props.scrollTarget);
    if (window.scrollY > targetY) window.scrollTo(0, targetY);
  };
  const handleKeyDown = e => {
    // Close the mobile keyboard when search is pressed
    if (e.key === "Enter" && isTouch()) input.blur();
  };
  // Pointerdown fires before the focus moves, so it can tell whether the input was focused
  let inputWasFocused = false;
  const handleClearPointerDown = () => inputWasFocused = document.activeElement === input;
  const clearSearch = () => {
    input.value = "";
    // Dispatch an input event so the search is cleared the same way as typing would
    input.dispatchEvent(new Event("input", { bubbles: true }));
    if (inputWasFocused) input.focus();
    inputWasFocused = false;
  };

  return (
    <label class="search-input">
      <SearchIcon scoped />
      <input type="search" placeholder="Search..." ref={elem => input = elem} onInput={handleInput} onKeyDown={handleKeyDown} value={value()} enterkeyhint="search" />
      <Show when={value()}>
        <button type="button" class="clear-button" onPointerDown={handleClearPointerDown} onMouseDown={e => e.preventDefault()} onClick={clearSearch} aria-label="Clear search">
          <CloseIcon scoped />
        </button>
      </Show>
    </label>
  );
}

function EditModeButton(props) {
  return (
    <button class="edit-mode-button" classList={{ active: props.editMode }} onClick={() => props.onEditModeChange(!props.editMode)} aria-pressed={props.editMode} aria-label="Edit mode">
      <EditIcon scoped />
      <Tooltip placements={["bottom", "top"]}>{props.editMode ? "Exit edit mode" : "Edit mode"}</Tooltip>
    </button>
  );
}

/**
 * Centered search bar with a button that shows the filters below it
 *
 * @param {Object} props
 * @param {HTMLElement} [props.scrollTarget] Passed to the search input
 * @param {boolean} [props.searchFocusShortcut] Ctrl + F focuses the search input
 * @param {number} props.filterCount Shown on top of the filters button
 * @param {boolean} [props.editModeButton] Button next to the search input that toggles edit mode
 * @param {boolean} [props.editMode] Use with editModeButton
 * @param {(enabled: boolean) => void} [props.onEditModeChange] Use with editModeButton
 * @param {import("solid-js").JSX.Element} props.children Filters shown when the filters button is toggled on
 */
export function DesktopFilters(props) {
  const [filtersOpen, setFiltersOpen] = createSignal(false);

  return (
    <div class="desktop-filters">
      <div class="search-row">
        <FilterSearchInput scrollTarget={props.scrollTarget} focusShortcut={props.searchFocusShortcut} />
        <Show when={props.editModeButton}>
          <EditModeButton editMode={props.editMode} onEditModeChange={props.onEditModeChange} />
        </Show>
        <button class="filters-button" classList={{ open: filtersOpen() }} onClick={() => setFiltersOpen(open => !open)} aria-expanded={filtersOpen()} aria-label={filtersOpen() ? "Hide filters" : "Show filters"}>
          <FiltersIcon scoped />
          <Show when={props.filterCount}>
            <span class="count">{props.filterCount}</span>
          </Show>
        </button>
      </div>
      <Show when={filtersOpen()}>
        {props.children}
      </Show>
    </div>
  );
}

/**
 * Search bar fixed to the bottom of the screen, with a button that opens the filters inside a modal
 *
 * @param {Object} props
 * @param {import("solid-js").JSX.Element} props.search
 * @param {number} props.filterCount Shown on top of the filters button
 * @param {import("solid-js").JSX.Element} [props.action] Absolutely positioned against the bottom bar
 * @param {boolean} [props.editModeButton] Button next to the search input that toggles edit mode
 * @param {boolean} [props.editMode] Use with editModeButton
 * @param {(enabled: boolean) => void} [props.onEditModeChange] Use with editModeButton
 * @param {import("solid-js").JSX.Element} props.children Content of the modal
 */
export function MobileFilters(props) {
  let dialog, closing = false;
  const SLIDE_DURATION = 250;
  const slide = (from, to, easing, fill) => dialog.animate({ translate: [from, to] }, { duration: SLIDE_DURATION, easing, fill });
  const fadeBackdrop = (from, to, fill) => dialog.animate({ opacity: [from, to] }, { duration: SLIDE_DURATION, pseudoElement: "::backdrop", fill });

  const openFilters = () => {
    dialog.showModal();
    slide("0 100%", "0 0", "ease-out");
    fadeBackdrop(0, 1);
  };
  const closeFilters = async () => {
    if (closing || !dialog.open) return;
    closing = true;
    const from = dialog.style.translate || "0 0";
    dialog.style.translate = "";
    // Fill keeps the modal hidden until it's closed, the animations are removed after closing
    const animations = [fadeBackdrop(1, 0, "forwards"), slide(from, "0 100%", "ease-in", "forwards")];
    await animations[1].finished.catch(() => {});
    dialog.close();
    animations.forEach(animation => animation.cancel());
    closing = false;
  };
  const handleDialogClick = e => {
    // Clicked the backdrop
    if (e.target === dialog && !dragged) closeFilters();
    dragged = false;
  };
  const handleDialogCancel = e => {
    // Escape key, play the closing animation instead of closing instantly
    e.preventDefault();
    closeFilters();
  };

  // Drag the modal header down to close the modal. Pointer events work for both touch and mouse
  let dragStartY, dragged = false;
  const dragDistance = e => Math.max(0, e.clientY - dragStartY);
  const handleDragStart = e => {
    // Don't start dragging from the close button
    if (e.button !== 0 || e.target.closest("button")) return;
    e.preventDefault(); // Prevents text selection with mouse
    dragStartY = e.clientY;
    dragged = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const handleDragMove = e => {
    if (dragStartY === undefined) return;
    if (dragDistance(e) > 5) dragged = true;
    dialog.style.translate = `0 ${dragDistance(e)}px`;
  };
  const handleDragEnd = e => {
    if (dragStartY === undefined) return;
    const distance = dragDistance(e);
    dragStartY = undefined;
    if (distance > 100) return closeFilters();
    // Not dragged far enough, snap back
    dialog.style.translate = "";
    slide(`0 ${distance}px`, "0 0", "ease-out");
  };

  return (
    <>
      <div class="bottom-bar">
        {props.action}
        {props.search}
        <Show when={props.editModeButton}>
          <EditModeButton editMode={props.editMode} onEditModeChange={props.onEditModeChange} />
        </Show>
        <button class="filters-button" onClick={openFilters} aria-label="Open filters">
          <FiltersIcon scoped />
          <Show when={props.filterCount}>
            <span class="count">{props.filterCount}</span>
          </Show>
        </button>
      </div>
      <dialog class="filters-modal" ref={elem => dialog = elem} onClick={handleDialogClick} onCancel={handleDialogCancel}>
        <div class="modal-header" onPointerDown={handleDragStart} onPointerMove={handleDragMove} onPointerUp={handleDragEnd} onPointerCancel={handleDragEnd}>
          <h2>Filters</h2>
          <button class="close-button" onClick={closeFilters} aria-label="Close filters">
            <CloseIcon scoped />
          </button>
        </div>
        <div class="modal-content">
          {props.children}
        </div>
        <div class="modal-footer">
          <button class="show-results" onClick={closeFilters}>Show results</button>
        </div>
      </dialog>
    </>
  );
}
