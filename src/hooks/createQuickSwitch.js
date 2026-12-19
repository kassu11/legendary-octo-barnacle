import { useLocation } from "@solidjs/router";
import { createEffect, createSignal, on, onCleanup } from "solid-js";

const SWIPE_MIN_DISTANCE = 60;
const SWIPE_MAX_DURATION = 800;
const ENTER_TIMEOUT = 4000;
const ENTER_RETRY_FRAMES = 10;
const LEAVE_ANIMATION = { duration: 120, easing: "ease-in", fill: "forwards" };
const ENTER_ANIMATION = { duration: 220, easing: "cubic-bezier(.2, .8, .2, 1)" };

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const slide = (elements, from, to, options) => elements.map(element => element.animate([
  { translate: from * 3 + "rem 0", opacity: from ? 0 : 1 },
  { translate: to * 3 + "rem 0", opacity: to ? 0 : 1 },
], options));

const insideHorizontalScroller = (element, root) => {
  for (let elem = element; elem && elem !== root; elem = elem.parentElement) {
    if (elem.tagName === "DIALOG") return true;
    if (elem.scrollWidth > elem.clientWidth && /auto|scroll/.test(getComputedStyle(elem).overflowX)) return true;
  }
  return false;
};

/**
 * Switches to the previous or next page with a horizontal touch swipe, and optionally with Ctrl + ArrowLeft / ArrowRight.
 * A swipe slides the content out, opens the page, and slides the content in when the URL changes.
 * Put the returned touch handlers on the element that receives the swipes.
 *
 * @param {Object} options
 * @param {(direction: 1 | -1) => (() => void) | undefined} options.target Returns a function that opens the page in the direction (1 is next, -1 is previous). Returns undefined when there is no page in that direction
 * @param {() => Element[]} options.slideElements Elements that slide. Do not include fixed position elements or their ancestors, because translate moves fixed elements too
 * @param {boolean} [options.keyboard] Ctrl + ArrowLeft / ArrowRight also opens the page, without the animation
 * @param {(touch: Touch) => boolean} [options.acceptSwipe] Returns false when a swipe that starts at this touch must not switch the page
 */
export function createQuickSwitch(options) {
  const location = useLocation();
  const currentPath = () => location.pathname + location.search;
  const [sliding, setSliding] = createSignal(false);
  let enterDirection = 0;
  let leaveAnimations = [];
  let enterTimeout;
  let swipeStart;

  const cancelLeave = () => {
    clearTimeout(enterTimeout);
    for (const animation of leaveAnimations) animation.cancel();
    leaveAnimations = [];
  };

  const slideIn = (direction, path, framesLeft) => {
    if (path !== currentPath()) return;
    const elements = options.slideElements();
    if (elements.length) {
      const animations = slide(elements, direction, 0, ENTER_ANIMATION);
      Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
        if (!enterDirection && !leaveAnimations.length) setSliding(false);
      });
    } else if (framesLeft > 0) {
      requestAnimationFrame(() => slideIn(direction, path, framesLeft - 1));
    } else {
      setSliding(false);
    }
  };

  createEffect(on(currentPath, path => {
    cancelLeave();
    if (!enterDirection) return;
    slideIn(enterDirection, path, ENTER_RETRY_FRAMES);
    enterDirection = 0;
  }, { defer: true }));

  onCleanup(() => clearTimeout(enterTimeout));

  const shake = () => {
    if (reducedMotion()) return;
    for (const element of options.slideElements()) {
      element.animate({ translate: ["0 0", "-6px 0", "5px 0", "-3px 0", "0 0"] }, { duration: 300, easing: "ease-out" });
    }
  };

  const switchPage = (direction, animate) => {
    const open = options.target(direction);
    if (!open) {
      if (animate) shake();
      return false;
    }
    if (!animate || reducedMotion()) {
      open();
      return true;
    }

    cancelLeave();
    leaveAnimations = slide(options.slideElements(), 0, -direction, LEAVE_ANIMATION);
    if (!leaveAnimations.length) {
      open();
      return true;
    }

    setSliding(true);
    leaveAnimations[0].finished.then(() => {
      enterDirection = direction;
      enterTimeout = setTimeout(() => {
        cancelLeave();
        slideIn(enterDirection, currentPath(), 0);
        enterDirection = 0;
      }, ENTER_TIMEOUT);
      open();
    }, () => {});
    return true;
  };

  if (options.keyboard) {
    const keyController = new AbortController();
    onCleanup(() => keyController.abort());
    window.addEventListener("keydown", e => {
      if (e.target !== document.body || !e.ctrlKey || e.shiftKey || e.altKey) return;
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (switchPage(e.key === "ArrowRight" ? 1 : -1, false)) e.preventDefault();
    }, { signal: keyController.signal });
  }

  const onTouchStart = e => {
    const touch = e.touches[0];
    if (e.touches.length !== 1 || options.acceptSwipe?.(touch) === false || insideHorizontalScroller(e.target, e.currentTarget)) {
      swipeStart = undefined;
      return;
    }
    swipeStart = { x: touch.clientX, y: touch.clientY, time: e.timeStamp };
  };

  const onTouchEnd = e => {
    if (!swipeStart) return;
    const deltaX = e.changedTouches[0].clientX - swipeStart.x;
    const deltaY = e.changedTouches[0].clientY - swipeStart.y;
    const duration = e.timeStamp - swipeStart.time;
    swipeStart = undefined;
    if (Math.abs(deltaX) < SWIPE_MIN_DISTANCE || Math.abs(deltaX) < Math.abs(deltaY) * 2 || duration > SWIPE_MAX_DURATION) return;
    switchPage(deltaX < 0 ? 1 : -1, true);
  };

  const onTouchCancel = () => swipeStart = undefined;

  return { onTouchStart, onTouchEnd, onTouchCancel, sliding };
}
