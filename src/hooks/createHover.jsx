import { createSignal, onCleanup } from "solid-js";
import { Portal } from "solid-js/web";

/**
 * @typedef {"top" | "bottom" | "left" | "right"} HoverSide
 * @typedef {"start" | "center" | "end"} HoverAlign
 * @typedef {HoverSide | `${HoverSide}-${HoverAlign}`} HoverPlacement
 *
 * @typedef {Object} HoverOptions
 * @property {HoverPlacement[]} [placements] Placements tried in order, the first one that fits is used. The last one is the fallback.
 * @property {number} [offset] Gap between the trigger and the floating element
 * @property {number} [alignOffset] Inset from the aligned edge for "start" and "end" alignments, e.g. "right-start" with 25 moves the floating element 25px down
 * @property {(trigger: HTMLElement, floating: HTMLElement) => void} [place] Custom positioning, replaces placements. placeFirstFit can be used inside it
 * @property {boolean} [stopPropagation] While this hover is open, the hovers of its ancestor triggers stay closed, e.g. a hover inside a card that has its own hover
 * @property {boolean} [ignoreStopPropagation] Stays open when a hover inside the trigger has stopPropagation, e.g. a delete button on top of a card that has its own hover
 * @property {boolean} [openOnTap] A tap on the trigger opens the hover on touch devices, not only a long press. Only for buttons that do nothing else than show the hover
 * @property {boolean} [keepOpenOnClick] Clicking a button or a link inside the trigger doesn't close the hover, e.g. a card with its own quick actions
 * @property {boolean} [touchMenu] The buttons inside the trigger are a menu on touch devices. While drag hovering, the button under the finger gets the data-release-target attribute, and lifting the finger clicks it. A tap on one of the buttons closes all the touch hovers
 *
 * @typedef {Object} Hover
 * @property {(elem: HTMLElement) => void} triggerRef Ref for the element that opens the hover
 * @property {(elem: HTMLElement) => void} floatingRef Ref for the element that gets positioned next to the trigger
 * @property {import("solid-js").Accessor<boolean>} isOpen
 * @property {import("solid-js").Accessor<boolean>} isActionsOpen Like isOpen, but on touch devices only for the trigger the long press started on, not for the ones the finger is dragged over. For buttons that show on hover, e.g. quick actions
 */

const HOVER_SELECTOR = ":hover, :focus-visible, :has(:focus-visible)";
const FOCUS_SELECTOR = ":focus-visible, :has(:focus-visible)";
// How long a touch has to stay still on a trigger before it starts drag hovering
const LONG_PRESS_DELAY = 300;
// How far the finger can move before the touch counts as scrolling
const TOUCH_MOVE_TOLERANCE = 10;
// How far the finger can move up or down from where the drag started before the page starts to scroll
const DRAG_SCROLL_DEAD_ZONE = 60;
// How far past the dead zone the finger moves to reach the max scroll speed
const DRAG_SCROLL_RAMP = 120;
// Smallest scroll zone kept between the dead zone and the viewport edge, so a drag that starts near the edge can still scroll
const DRAG_SCROLL_MIN_ZONE = 32;
// Scroll speed in pixels per millisecond at the end of the ramp
const DRAG_SCROLL_MAX_SPEED = 1.5;
// Scroll speed in pixels per millisecond up to which the hovers still open under the finger
const DRAG_SCROLL_HOVER_SPEED = 0.1;

/**
 * @typedef {Object} HoverEntry
 * @property {HTMLElement} [trigger]
 * @property {HTMLElement} [floating]
 * @property {(open: boolean) => void} setOpen
 * @property {(open: boolean) => void} setActionsOpen
 * @property {(trigger: HTMLElement, floating: HTMLElement) => void} [place]
 * @property {boolean} [stopPropagation]
 * @property {boolean} [ignoreStopPropagation]
 * @property {boolean} [openOnTap]
 * @property {boolean} [keepOpenOnClick]
 * @property {boolean} [touchMenu]
 * @property {boolean} [disposed]
 */

/** @type {WeakMap<Element, Set<HoverEntry>>} */
const entriesByTrigger = new WeakMap();
/** @type {Set<HoverEntry>} */
const openEntries = new Set();
// Hovers closed by a click stay closed until their trigger is no longer hovered or focused
/** @type {Set<HoverEntry>} */
const clickedEntries = new Set();
const CLICKABLE_SELECTOR = "a[href], button, input, select, textarea, label, summary, [role='button']";
let entryCount = 0;
let frame;
let pointerTarget;
// Touch devices keep :hover stuck on the last tapped element, so touch input opens hovers based on touchTarget instead
let touchInput = false;
let touchTarget;
// The element the latest long press started on
let pressTarget;
let releaseButton;
/** @type {{ id: number, x: number, y: number, target: Element, onTrigger: boolean, dragging: boolean, timer?: number } | undefined} */
let touch;
/** @type {{ x: number, y: number, startY: number, frame: number, time?: number, remainder: number, blocked: boolean } | undefined} */
let dragScroll;

// Touch events are always dispatched to the element the touch started on.
// Virtualized lists can remove that element while drag scrolling, and then the events no longer reach window,
// so these are listened to on the element itself for the duration of the touch.
const touchTargetListeners = [
  ["touchmove", handleTouchMove, { passive: false }],
  ["touchend", handleTouchEnd, { passive: false }],
  ["touchcancel", handleTouchCancel, { passive: true }],
];

// Holding a finger still on a trigger starts drag hovering.
// While dragging, the page doesn't scroll and the hovers follow the element under the finger,
// so multiple hovers can be checked in one press. The last one stays open after lifting the finger.
// Moving the finger far enough up or down from where the drag started scrolls the page.
// While it scrolls fast, only the open hovers under the finger stay open, and no new hovers open until the scrolling slows down or stops.
// Lifting the finger while the page scrolls keeps it scrolling until the next tap.
function handleTouchStart(e) {
  stopDragScroll();
  cancelTouch();
  if (e.touches.length !== 1) {
    return;
  }

  const { identifier, clientX, clientY } = e.touches[0];
  const onTrigger = isInsideTrigger(e.target);
  touch = { id: identifier, x: clientX, y: clientY, target: e.target, onTrigger, dragging: false };
  if (onTrigger) {
    touch.timer = setTimeout(startTouchDrag, LONG_PRESS_DELAY);
  }
  for (const [type, listener, options] of touchTargetListeners) {
    touch.target.addEventListener(type, listener, options);
  }
}

function startTouchDrag() {
  touch.dragging = true;
  touchTarget = touch.target;
  pressTarget = touch.target;
  dragScroll = { x: touch.x, y: touch.y, startY: touch.y, remainder: 0, blocked: false, frame: requestAnimationFrame(updateDragScroll) };
}

function handleTouchMove(e) {
  const point = touch && findTouch(e.changedTouches, touch.id);
  if (!point) {
    return;
  }

  if (touch.dragging) {
    if (e.cancelable) {
      e.preventDefault();
    }
    dragScroll.x = point.clientX;
    dragScroll.y = point.clientY;
    updateDragTarget();
  } else if (Math.hypot(point.clientX - touch.x, point.clientY - touch.y) > TOUCH_MOVE_TOLERANCE) {
    // Scrolling closes the touch hovers
    cancelTouch();
    touchTarget = undefined;
  }
}

function handleTouchEnd(e) {
  if (!touch || !findTouch(e.changedTouches, touch.id)) {
    return;
  }

  if (touch.dragging) {
    // Lifting the finger shouldn't click the element under it
    if (e.cancelable) {
      e.preventDefault();
    }
    // Lifting the finger inside a scroll zone keeps the page scrolling, unless it chose a button
    if (releaseButton || dragScroll.blocked || !dragScrollSpeed(dragScroll)) {
      stopDragScroll();
    }
    releaseButton?.click();
  } else {
    // A tap doesn't open hovers. It keeps a hover opened by a long press open, so the buttons inside it can be clicked
    touchTarget = findTrigger(touch.target, entry => openEntries.has(entry) || entry.openOnTap);
  }
  cancelTouch();
}

function updateDragTarget() {
  // Floating elements in #hovers have pointer-events: none, so they are skipped
  const elem = document.elementFromPoint(dragScroll.x, dragScroll.y);
  if (dragScroll.blocked || Math.abs(dragScrollSpeed(dragScroll)) <= DRAG_SCROLL_HOVER_SPEED) {
    setDragTarget(elem, elem);
    return;
  }

  // While the page scrolls fast, the finger doesn't open every card it passes, but a hover that is already open stays open under it
  const openTrigger = findTrigger(elem, entry => openEntries.has(entry));
  setDragTarget(openTrigger, openTrigger && elem);
}

function findTrigger(elem, matches) {
  for (; elem; elem = elem.parentElement) {
    for (const entry of entriesByTrigger.get(elem) ?? []) {
      if (matches(entry)) {
        return elem;
      }
    }
  }
}

function setDragTarget(elem, pointedElem) {
  touchTarget = elem;
  const button = findReleaseButton(pointedElem);
  if (button !== releaseButton) {
    releaseButton?.removeAttribute("data-release-target");
    button?.setAttribute("data-release-target", "");
    releaseButton = button;
  }
}

// Lifting the finger on the button the long press started on does nothing, so the press can be cancelled
function findReleaseButton(elem) {
  const button = elem?.closest(CLICKABLE_SELECTOR);
  if (!button || button === touch.target.closest(CLICKABLE_SELECTOR)) {
    return;
  }

  for (let ancestor = button; ancestor; ancestor = ancestor.parentElement) {
    for (const entry of entriesByTrigger.get(ancestor) ?? []) {
      if (entry.touchMenu) {
        return button;
      }
    }
  }
}

function handleTouchCancel() {
  stopDragScroll();
  cancelTouch();
}

function cancelTouch() {
  if (!touch) {
    return;
  }

  clearTimeout(touch.timer);
  releaseButton?.removeAttribute("data-release-target");
  releaseButton = undefined;
  for (const [type, listener, options] of touchTargetListeners) {
    touch.target.removeEventListener(type, listener, options);
  }
  touch = undefined;
}

function updateDragScroll(time) {
  // Long frames are capped, so the page doesn't jump after the tab was in the background
  const elapsed = Math.min(time - (dragScroll.time ?? time), 50);
  dragScroll.time = time;

  const speed = dragScrollSpeed(dragScroll);
  if (speed) {
    // Scrolling in whole device pixels keeps the steps even on high-DPI screens.
    // Smaller amounts are carried over to the next frame, because scrollBy can round them away
    const pixelRatio = window.devicePixelRatio || 1;
    dragScroll.remainder += speed * elapsed;
    const amount = Math.trunc(dragScroll.remainder * pixelRatio) / pixelRatio;
    if (amount) {
      dragScroll.remainder -= amount;
      const previousScrollY = window.scrollY;
      window.scrollBy({ top: amount, behavior: "instant" });
      // The page doesn't move at its top and bottom, even when the finger is in a scroll zone
      dragScroll.blocked = window.scrollY === previousScrollY;
      // The page moves under a still finger, so the element under it changes without a touchmove
      if (touch?.dragging) {
        updateDragTarget();
      }
    }
  } else {
    dragScroll.remainder = 0;
    dragScroll.blocked = false;
  }

  dragScroll.frame = requestAnimationFrame(updateDragScroll);
}

function stopDragScroll() {
  if (dragScroll) {
    cancelAnimationFrame(dragScroll.frame);
    dragScroll = undefined;
  }
}

/**
 * @param {{ y: number, startY: number }} scroll Finger position and drag start position in the viewport
 * @returns {number} Scroll speed in pixels per millisecond, negative scrolls up and 0 is inside the dead zone
 */
function dragScrollSpeed({ y, startY }) {
  const viewportHeight = window.innerHeight;
  const topStart = Math.max(startY - DRAG_SCROLL_DEAD_ZONE, DRAG_SCROLL_MIN_ZONE);
  const bottomStart = Math.min(startY + DRAG_SCROLL_DEAD_ZONE, viewportHeight - DRAG_SCROLL_MIN_ZONE);
  const topDepth = topStart - y;
  const bottomDepth = y - bottomStart;
  const up = topDepth > 0;
  const depth = up ? topDepth : bottomDepth;
  if (depth <= 0) {
    return 0;
  }

  // The max speed is always reachable before the viewport edge
  const ramp = Math.min(DRAG_SCROLL_RAMP, up ? topStart : viewportHeight - bottomStart);
  // Speed eases in, so the scrolling starts slow just outside the dead zone
  const speed = Math.min(depth / ramp, 1) ** 2 * DRAG_SCROLL_MAX_SPEED;
  return up ? -speed : speed;
}

// Long pressing a trigger shouldn't open the browser's context menu, select text or start dragging a link
function preventTouchDefault(e) {
  if (touch?.onTrigger) {
    e.preventDefault();
  }
}

function findTouch(touches, id) {
  return Array.prototype.find.call(touches, t => t.identifier === id);
}

function isInsideTrigger(elem) {
  for (; elem; elem = elem.parentElement) {
    if (entriesByTrigger.has(elem)) {
      return true;
    }
  }
  return false;
}

// A click usually opens something else, like a drawer or a new page, so the hovers of the clicked element close.
// Touch devices would otherwise keep them open, because the tapped element stays hovered.
function handleClick(e) {
  if (!(e.target instanceof Element) || !e.target.closest(CLICKABLE_SELECTOR)) {
    return;
  }

  for (let elem = e.target; elem; elem = elem.parentElement) {
    entriesByTrigger.get(elem)?.forEach(entry => {
      if (!entry.keepOpenOnClick) clickedEntries.add(entry);
      // A choice in a touch menu is done, so the menu and the hovers around it close
      if (entry.touchMenu && touchInput) touchTarget = undefined;
    });
  }
}

const listeners = [
  ["pointerover", e => {
    pointerTarget = e.target;
    touchInput = e.pointerType === "touch";
  }, { passive: true }],
  ["touchstart", handleTouchStart, { passive: true }],
  // Does nothing, the touch target listeners handle touchmove. Browsers decide whether touchmove can be prevented
  // when the touch starts, before those are added, so this non-passive listener lets drag hovering stop the page from scrolling.
  ["touchmove", () => {}, { passive: false }],
  ["contextmenu", preventTouchDefault, {}],
  ["selectstart", preventTouchDefault, {}],
  ["dragstart", preventTouchDefault, {}],
  ["click", handleClick, { passive: true }],
];
for (const [type, listener, options] of listeners) {
  window.addEventListener(type, listener, { ...options, capture: true });
}

// Hover state is polled every frame instead of using pointer events,
// because pointerleave is not reliable when elements move or get removed under the cursor.
// Only the triggers that are ancestors of the hovered or focused element can open,
// so we don't need to check every registered trigger.
function tick() {
  const candidates = new Set(openEntries);
  clickedEntries.forEach(entry => candidates.add(entry));
  addAncestorEntries(candidates, pointerTarget);
  addAncestorEntries(candidates, touchTarget);
  addAncestorEntries(candidates, document.activeElement);

  const hoveredEntries = new Set();
  const stoppingTriggers = [];
  for (const entry of candidates) {
    const hovered = !!entry.trigger?.isConnected && (touchInput
      ? entry.trigger.contains(touchTarget) || entry.trigger.matches(FOCUS_SELECTOR)
      : entry.trigger.matches(HOVER_SELECTOR));
    if (!hovered) {
      clickedEntries.delete(entry);
    } else if (!clickedEntries.has(entry)) {
      hoveredEntries.add(entry);
      if (entry.stopPropagation) stoppingTriggers.push(entry.trigger);
    }
  }

  for (const entry of candidates) {
    // Closing a hover can dispose nested hovers during this loop
    if (entry.disposed) {
      continue;
    }

    const stopped = !entry.ignoreStopPropagation && stoppingTriggers.some(trigger => trigger !== entry.trigger && entry.trigger?.contains(trigger));
    const open = hoveredEntries.has(entry) && !stopped;
    // setOpen renders the floating element synchronously, so it can be placed in the same frame
    entry.setOpen(open);
    entry.setActionsOpen(open && (!touchInput || entry.trigger.contains(pressTarget) || entry.trigger.matches(FOCUS_SELECTOR)));

    if (open) {
      openEntries.add(entry);
      if (entry.place && entry.floating?.isConnected) {
        entry.place(entry.trigger, entry.floating);
      }
    } else {
      openEntries.delete(entry);
    }
  }

  frame = entryCount ? requestAnimationFrame(tick) : undefined;
}

function addAncestorEntries(candidates, elem) {
  for (; elem; elem = elem.parentElement) {
    entriesByTrigger.get(elem)?.forEach(entry => candidates.add(entry));
  }
}

function setTrigger(entry, elem) {
  if (entry.trigger === elem) {
    return;
  }

  removeTrigger(entry);
  entry.trigger = elem;
  if (elem) {
    if (!entriesByTrigger.has(elem)) {
      entriesByTrigger.set(elem, new Set());
      // Long press starts drag hovering, and iOS doesn't fire contextmenu for its link and image previews, so they can only be disabled with CSS
      elem.style.setProperty("-webkit-touch-callout", "none");
    }
    entriesByTrigger.get(elem).add(entry);
  }
}

function removeTrigger(entry) {
  const entries = entry.trigger && entriesByTrigger.get(entry.trigger);
  entries?.delete(entry);
  if (entries?.size === 0) {
    entriesByTrigger.delete(entry.trigger);
    entry.trigger.style.removeProperty("-webkit-touch-callout");
  }
}

function register() {
  entryCount++;
  frame ??= requestAnimationFrame(tick);
}

function unregister(entry) {
  entry.disposed = true;
  entryCount--;
  removeTrigger(entry);
  openEntries.delete(entry);
  clickedEntries.delete(entry);
}

import.meta.hot?.dispose(() => {
  cancelAnimationFrame(frame);
  stopDragScroll();
  cancelTouch();
  for (const [type, listener] of listeners) {
    window.removeEventListener(type, listener, { capture: true });
  }
  entryCount = 0;
  openEntries.clear();
  clickedEntries.clear();
});

/**
 * Tracks if the trigger element is hovered or focused, and keeps the floating element positioned next to it.
 * On touch devices the hover opens with a long press and never with a tap, unless openOnTap is set.
 *
 * @example
 * const hover = createHover({ placements: ["top", "bottom"], offset: 8 });
 *
 * <button ref={hover.triggerRef}>...</button>
 * <Show when={hover.isOpen()}>
 *   <HoverPortal>
 *     <div class="tooltip" ref={hover.floatingRef}>...</div>
 *   </HoverPortal>
 * </Show>
 *
 * @param {HoverOptions} [options]
 * @returns {Hover}
 */
export function createHover(options = {}) {
  const [isOpen, setOpen] = createSignal(false);
  const [isActionsOpen, setActionsOpen] = createSignal(false);

  /** @type {HoverEntry} */
  const entry = {
    setOpen,
    setActionsOpen,
    place: options.place ?? (options.placements && placeFirstFit(options)),
    stopPropagation: options.stopPropagation,
    ignoreStopPropagation: options.ignoreStopPropagation,
    openOnTap: options.openOnTap,
    keepOpenOnClick: options.keepOpenOnClick,
    touchMenu: options.touchMenu,
  };

  register();
  onCleanup(() => unregister(entry));

  return {
    triggerRef: elem => setTrigger(entry, elem),
    floatingRef: elem => entry.floating = elem,
    isOpen,
    isActionsOpen,
  };
}

/**
 * A long press started drag hovering, so other touch gestures, like dragging a scroll container, should ignore the current touch
 *
 * @returns {boolean}
 */
export function isTouchDragHovering() {
  return !!touch?.dragging;
}

/**
 * Renders children inside the global #hovers layer, so they are not clipped by overflow of the parent elements.
 * Remember to add position: absolute to the floating element.
 */
export function HoverPortal(props) {
  return (
    <Portal mount={document.getElementById("hovers")}>
      {props.children}
    </Portal>
  );
}

/**
 * Positions the floating element to the first placement that fits.
 * The chosen placement is returned and stored in floating.dataset.placement for styling.
 *
 * @param {HoverOptions} options
 * @returns {(trigger: HTMLElement, floating: HTMLElement) => HoverPlacement}
 */
export function placeFirstFit({ placements, offset = 0, alignOffset = 0 }) {
  const parsed = placements.map(placement => {
    const [side, align = "center"] = placement.split("-");
    return { side, align };
  });

  return (trigger, floating) => {
    // Coordinates are relative to the positioned container, for example #hovers
    const container = floating.offsetParent ?? document.documentElement;
    const containerRect = container.getBoundingClientRect();
    const triggerRect = trigger.getBoundingClientRect();

    const rect = {
      x: triggerRect.left - containerRect.left,
      y: triggerRect.top - containerRect.top,
      width: triggerRect.width,
      height: triggerRect.height,
    };
    const size = { width: floating.offsetWidth, height: floating.offsetHeight };
    const maxX = container.clientWidth - size.width;
    // Visible area of the viewport in container coordinates
    const viewportTop = -containerRect.top;
    const viewportBottom = viewportTop + document.documentElement.clientHeight;

    const positions = parsed.map(placement => {
      const position = computePosition(rect, size, placement, offset, alignOffset);
      // Top and bottom placements are clamped horizontally, so they always fit sideways
      if (placement.side === "top" || placement.side === "bottom") {
        position.x = clamp(position.x, 0, maxX);
      }
      return position;
    });

    const fitsHorizontally = position => position.x >= 0 && position.x <= maxX && position.y >= 0;
    const fitsViewport = position => fitsHorizontally(position) && position.y >= viewportTop && position.y + size.height <= viewportBottom;

    // The current placement is kept while it still fits, so the floating element doesn't jump back while scrolling.
    // Otherwise prefer placements that are fully visible, e.g. "right-start" near the bottom of the viewport swaps to "right-end".
    // If none of them are, fall back to the first one that fits sideways.
    const current = placements.indexOf(floating.dataset.placement);
    const findFit = fits => current !== -1 && fits(positions[current]) ? current : positions.findIndex(fits);
    let index = findFit(fitsViewport);
    if (index === -1) index = findFit(fitsHorizontally);
    if (index === -1) index = placements.length - 1;

    const placement = placements[index];
    const position = positions[index];
    floating.style.left = position.x + "px";
    floating.style.top = position.y + "px";
    if (floating.dataset.placement !== placement) {
      floating.dataset.placement = placement;
    }
    return placement;
  };
}

function computePosition(rect, size, { side, align }, offset, alignOffset) {
  if (side === "left" || side === "right") {
    return {
      x: side === "left" ? rect.x - size.width - offset : rect.x + rect.width + offset,
      y: alignAxis(rect.y, rect.height, size.height, align, alignOffset),
    };
  }

  return {
    x: alignAxis(rect.x, rect.width, size.width, align, alignOffset),
    y: side === "top" ? rect.y - size.height - offset : rect.y + rect.height + offset,
  };
}

function alignAxis(start, triggerSize, floatingSize, align, inset) {
  if (align === "start") return start + inset;
  if (align === "end") return start + triggerSize - floatingSize - inset;
  return start + triggerSize / 2 - floatingSize / 2;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(value, max));
}
