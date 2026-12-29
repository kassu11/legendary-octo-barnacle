import { createEffect, createMemo, createSignal, onCleanup, Show } from "solid-js";
import { ArrowLeftRightIcon, CloseIcon, EditIcon, FiltersIcon, GlobeIcon, SearchIcon } from "@/assets/icons.jsx";
import { Drawer } from "@/components/ui/Drawer.scoped.jsx";
import { useResponsive } from "@/state/providers.js";
import { A, useSearchParams } from "@solidjs/router";
import { scrollToResults } from "@/hooks/scrollToResults";
import { scrollYBelowNavigation } from "@/utils/scrollUtils.js";
import { arrayUtils } from "@/utils/utils.js";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { ScrollToListStartButton } from "./ScrollToListStartButton.scoped.jsx";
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
 * @param {boolean} [props.fit] Columns grow to fill the row when there are fewer filters than fit in it
 */
export function FilterGroup(props) {
  return (
    <section class="filter-group" classList={{ [props.class]: !!props.class, wide: props.wide, fit: props.fit }}>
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
    if (props.autofocus) input.focus({ preventScroll: true });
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
    if (window.scrollY > scrollYBelowNavigation(props.scrollTarget)) scrollToResults(props.scrollTarget);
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

function PageLinks(props) {
  return (
    <>
      <Show when={props.compareHref}>
        <A scoped class="page-link" href={props.compareHref} aria-label={props.compareLabel}>
          <ArrowLeftRightIcon scoped />
          <Tooltip placements={["bottom", "top"]}>{props.compareLabel}</Tooltip>
        </A>
      </Show>
      <Show when={props.searchMoreHref}>
        <A scoped class="page-link" href={props.searchMoreHref} aria-label={props.searchMoreLabel}>
          <GlobeIcon scoped />
          <Tooltip placements={["bottom", "top"]}>{props.searchMoreLabel}</Tooltip>
        </A>
      </Show>
    </>
  );
}

/**
 * Centered search bar with a button that shows the filters below it
 *
 * @param {Object} props
 * @param {boolean} [props.noSearch] Only the filters button, with a label
 * @param {HTMLElement} [props.scrollTarget] Passed to the search input
 * @param {boolean} [props.searchFocusShortcut] Ctrl + F focuses the search input
 * @param {boolean} [props.searchAutofocus] Focuses the search input whenever this turns true
 * @param {number} props.filterCount Shown on top of the filters button
 * @param {boolean} [props.editModeButton] Button next to the search input that toggles edit mode
 * @param {boolean} [props.editMode] Use with editModeButton
 * @param {(enabled: boolean) => void} [props.onEditModeChange] Use with editModeButton
 * @param {string} [props.compareHref] Link next to the search input to the compare page
 * @param {string} [props.compareLabel] Use with compareHref
 * @param {string} [props.searchMoreHref] Link next to the search input to the search page
 * @param {string} [props.searchMoreLabel] Use with searchMoreHref
 * @param {import("solid-js").JSX.Element} props.children Filters shown when the filters button is toggled on
 */
export function DesktopFilters(props) {
  const [filtersOpen, setFiltersOpen] = createSignal(false);

  return (
    <div class="desktop-filters">
      <div class="search-row">
        <Show when={!props.noSearch}>
          <FilterSearchInput scrollTarget={props.scrollTarget} focusShortcut={props.searchFocusShortcut} autofocus={props.searchAutofocus} />
        </Show>
        <Show when={props.editModeButton}>
          <EditModeButton editMode={props.editMode} onEditModeChange={props.onEditModeChange} />
        </Show>
        <PageLinks compareHref={props.compareHref} compareLabel={props.compareLabel} searchMoreHref={props.searchMoreHref} searchMoreLabel={props.searchMoreLabel} />
        <button class="filters-button" classList={{ open: filtersOpen(), labeled: props.noSearch }} onClick={() => setFiltersOpen(open => !open)} aria-expanded={filtersOpen()} aria-label={filtersOpen() ? "Hide filters" : "Show filters"}>
          <FiltersIcon scoped />
          <Show when={props.noSearch}>Filters</Show>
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
 * Search bar fixed to the bottom of the screen, for pages without filters. A button above it scrolls back to the list start
 *
 * @param {Object} props
 * @param {HTMLElement} [props.scrollTarget] Passed to the search input and the scroll button
 * @param {boolean} [props.focusShortcut] Ctrl + F focuses the search input
 */
export function MobileSearchBar(props) {
  return (
    <div class="bottom-bar">
      <ScrollToListStartButton scrollTarget={props.scrollTarget} />
      <FilterSearchInput scrollTarget={props.scrollTarget} focusShortcut={props.focusShortcut} />
    </div>
  );
}

/**
 * Search bar fixed to the bottom of the screen, with a button that opens the filters inside a modal
 *
 * @param {Object} props
 * @param {import("solid-js").JSX.Element} [props.search] The filters button has a label when there is no search
 * @param {number} props.filterCount Shown on top of the filters button
 * @param {import("solid-js").JSX.Element} [props.action] Absolutely positioned against the bottom bar
 * @param {boolean} [props.editModeButton] Button next to the search input that toggles edit mode
 * @param {boolean} [props.editMode] Use with editModeButton
 * @param {(enabled: boolean) => void} [props.onEditModeChange] Use with editModeButton
 * @param {string} [props.compareHref] Link next to the search input to the compare page
 * @param {string} [props.compareLabel] Use with compareHref
 * @param {string} [props.searchMoreHref] Link next to the search input to the search page
 * @param {string} [props.searchMoreLabel] Use with searchMoreHref
 * @param {import("solid-js").JSX.Element} props.children Content of the modal
 */
export function MobileFilters(props) {
  const [filtersOpen, setFiltersOpen] = createSignal(false);
  const search = createMemo(() => props.search);
  const closeFilters = () => setFiltersOpen(false);

  return (
    <>
      <div class="bottom-bar">
        {props.action}
        {search()}
        <Show when={props.editModeButton}>
          <EditModeButton editMode={props.editMode} onEditModeChange={props.onEditModeChange} />
        </Show>
        <PageLinks compareHref={props.compareHref} compareLabel={props.compareLabel} searchMoreHref={props.searchMoreHref} searchMoreLabel={props.searchMoreLabel} />
        <button class="filters-button" classList={{ labeled: !search() }} onClick={() => setFiltersOpen(true)} aria-label="Open filters">
          <FiltersIcon scoped />
          <Show when={!search()}>Filters</Show>
          <Show when={props.filterCount}>
            <span class="count">{props.filterCount}</span>
          </Show>
        </button>
      </div>
      <Drawer open={filtersOpen()} onClose={closeFilters} label="Filters" title="Filters" closeButton>
        <div class="modal-content">
          {props.children}
        </div>
        <div class="modal-footer" data-drawer-footer>
          <button class="show-results" onClick={closeFilters}>Show results</button>
        </div>
      </Drawer>
    </>
  );
}
