import { createEffect, on, onCleanup, Show } from "solid-js";
import { CloseIcon } from "@/assets/icons.jsx";
import "./Drawer.scoped.css";

const SLIDE_DURATION = 250;
const PEEK_SCREEN_RATIO = .5;
const PEEK_MIN_HEIGHT = 300;
// Larger than the move limit of the FilterSelect touch hold, so a hold is always cancelled before the drawer starts to drag
const DRAG_SLOP = 10;
const SNAP_DURATION = 200;
const SNAP_EASING = "cubic-bezier(.25, 1, .5, 1)";
const SNAP_DISTANCE = 50;
// Pixels per millisecond
const FLING_VELOCITY = .4;
const FLING_MAX_PAUSE = 80;
const CLOSE_DRAG_DISTANCE = 100;
const KEYBOARD_MIN_HEIGHT = 100;
const MOUSE_UNDRAGGABLE = "button, a, input, textarea, select, label";
const TEXT_FIELD = "textarea, input:not([type=checkbox], [type=radio], [type=range], [type=button], [type=submit], [type=reset], [type=file], [type=color])";

const isScrollContainer = elem => /auto|scroll/.test(getComputedStyle(elem).overflowY);
const viewportHeight = () => window.visualViewport?.height ?? window.innerHeight;

/**
 * Modal bottom sheet that slides up from the bottom of the screen.
 *
 * It opens to the peek height, half of the screen. Scrolling or dragging up expands it to the full height,
 * which is the height of the content, at most the height of the screen. Focusing a text field also expands it.
 * The content can't scroll before the drawer is expanded.
 *
 * Dragging down anywhere moves an expanded drawer back to the peek height. In a scroll container this only works
 * when it is scrolled to the top. A drag that goes far enough below the peek height closes the drawer.
 *
 * The drawer keeps its size when its content changes, and it stays above the mobile keyboard.
 * The dialog itself gets the focus when it opens, so the mobile keyboard doesn't open.
 *
 * @param {Object} props
 * @param {boolean} props.open
 * @param {string} props.label Accessible name of the dialog
 * @param {() => void} props.onClose Called when the user closes the drawer: backdrop click, drag, close button or Esc. Set open to false to close it
 * @param {() => void} [props.onEscape] Replaces onClose for the Esc key
 * @param {() => void} [props.onShow] Called after the dialog is shown and sized
 * @param {() => void} [props.onClosed] Called after the closing animation, when the dialog is closed
 * @param {string} [props.title] Heading in the drawer header. Without it there is no header
 * @param {boolean} [props.closeButton] Close button in the header, use with title
 * @param {boolean} [props.centered] Centered modal without the slide and drag, for wide screens
 * @param {import("solid-js").JSX.Element} props.children
 */
export function Drawer(props) {
  let dialog;
  let animations = [];
  let closing = false;
  let viewportController;

  // Height of the content without limits, measured when the drawer opens
  let naturalHeight = 0;
  let expanded = false;
  let lastViewportHeight = 0;
  let gesture = null;
  // Click after a drag would select the row or press the button under the pointer
  let suppressClick = false;
  let snapping = false;

  const fullHeight = () => Math.min(naturalHeight, viewportHeight());
  const peekHeight = () => Math.min(fullHeight(), Math.max(PEEK_MIN_HEIGHT, window.innerHeight * PEEK_SCREEN_RATIO));
  const isFull = () => expanded || peekHeight() >= fullHeight();

  const translateY = () => parseFloat(getComputedStyle(dialog).translate.split(" ")[1]) || 0;
  const visibleHeight = () => dialog.offsetHeight - translateY();

  const rest = () => {
    snapping = false;
    dialog.style.height = (expanded ? fullHeight() : peekHeight()) + "px";
    dialog.style.translate = "";
  };

  // Drags and snaps only move the drawer, the part below the screen is hidden.
  // A new height on every frame would lay out and paint the content again on every frame
  const place = (visible, height) => {
    dialog.style.height = height + "px";
    dialog.style.translate = `0 ${height - visible}px`;
  };

  const settle = () => {
    const visible = visibleHeight();
    stopAnimations();
    const target = expanded ? fullHeight() : peekHeight();
    if (Math.abs(visible - target) < 1) return rest();

    const height = Math.max(dialog.offsetHeight, target);
    const from = `0 ${height - visible}px`;
    place(target, height);
    snapping = true;
    const animation = dialog.animate({ translate: [from, dialog.style.translate] }, { duration: SNAP_DURATION, easing: SNAP_EASING });
    animations = [animation];
    animation.finished.then(rest, () => {});
  };

  const expand = () => {
    expanded = true;
    settle();
  };

  const measure = () => {
    dialog.style.height = "";
    dialog.style.maxHeight = "none";
    naturalHeight = dialog.offsetHeight;
    dialog.style.maxHeight = "";
    expanded = false;
    rest();
  };

  const resetSize = () => {
    expanded = false;
    snapping = false;
    dialog.style.height = "";
    dialog.style.translate = "";
    dialog.style.marginBottom = "";
  };

  const handleViewportChange = () => {
    // iOS doesn't resize the page for the keyboard, so the drawer is lifted above it
    const vv = window.visualViewport;
    const keyboardHeight = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
    dialog.style.marginBottom = keyboardHeight ? keyboardHeight + "px" : "";

    // Android can close the keyboard and keep the focus, then the next tap on the drawer would open the keyboard again
    const active = document.activeElement;
    if (viewportHeight() > lastViewportHeight + KEYBOARD_MIN_HEIGHT && dialog.contains(active) && active.matches(TEXT_FIELD)) active.blur();
    lastViewportHeight = viewportHeight();

    if (!props.centered && !closing && !gesture?.dragging && !snapping) rest();
  };

  const stopAnimations = () => {
    animations.forEach(animation => animation.cancel());
    animations = [];
    snapping = false;
  };

  const slide = (translate, opacity, easing, fill) => [
    dialog.animate({ translate }, { duration: SLIDE_DURATION, easing, fill }),
    dialog.animate({ opacity }, { duration: SLIDE_DURATION, pseudoElement: "::backdrop", fill }),
  ];

  const show = () => {
    const wasOpen = dialog.open;
    // Opening again during the closing animation starts from where the drawer is now
    const translate = getComputedStyle(dialog).translate;
    const opacity = getComputedStyle(dialog, "::backdrop").opacity;
    closing = false;
    stopAnimations();
    if (wasOpen && !props.centered) rest();

    if (!wasOpen) {
      dialog.showModal();
      lastViewportHeight = viewportHeight();
      viewportController = new AbortController();
      const { signal } = viewportController;
      window.visualViewport?.addEventListener("resize", handleViewportChange, { signal });
      window.visualViewport?.addEventListener("scroll", handleViewportChange, { signal });
      window.addEventListener("resize", handleViewportChange, { signal });
      if (!props.centered) measure();
    }
    props.onShow?.();
    if (props.centered) return;

    animations = wasOpen
      ? slide([translate, "0 0"], [opacity, 1], "ease-out")
      : slide(["0 100%", "0 0"], [0, 1], "ease-out");
  };

  const hide = async () => {
    if (!dialog.open || closing) return;
    if (props.centered) return dialog.close();

    closing = true;
    const translate = getComputedStyle(dialog).translate;
    const opacity = getComputedStyle(dialog, "::backdrop").opacity;
    stopAnimations();
    dialog.style.translate = "";
    // Fill keeps the drawer hidden until it is closed
    animations = slide([translate, "0 100%"], [opacity, 0], "ease-in", "forwards");
    // Opening again cancels the animation
    const finished = await animations[0].finished.then(() => true, () => false);
    if (finished) dialog.close();
  };

  createEffect(on(() => props.open, open => open ? show() : hide()));

  createEffect(on(() => props.centered, centered => {
    if (!dialog.open) return;
    if (centered) resetSize();
    else measure();
  }, { defer: true }));

  onCleanup(() => {
    stopAnimations();
    viewportController?.abort();
  });

  const handleDialogClose = () => {
    if (dialog.open) return;
    closing = false;
    stopAnimations();
    viewportController?.abort();
    resetSize();
    // The browser can close the dialog without a cancel event, for example on a second Esc press
    if (props.open) props.onClose();
    props.onClosed?.();
  };

  const handleCancel = e => {
    e.preventDefault();
    (props.onEscape ?? props.onClose)();
  };

  const ownsEvent = e => !props.centered && !closing && e.target !== dialog && e.target.closest("dialog") === dialog;

  const scrollContainerOf = target => {
    for (let elem = target; elem && elem !== dialog; elem = elem.parentElement) {
      if (elem.scrollHeight > elem.clientHeight && isScrollContainer(elem)) return elem;
    }
  };

  const canScroll = (scroller, dy) => {
    if (!scroller) return false;
    if (dy > 0) return scroller.scrollTop > 0;
    return scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 1;
  };

  const startDrag = (y, time) => {
    const visible = visibleHeight();
    stopAnimations();
    const height = fullHeight();
    gesture = { ...gesture, dragging: true, startY: y, startVisible: visible, visible, height, startFull: isFull(), velocity: 0, lastTime: time };
    suppressClick = true;
    place(visible, height);
  };

  const dragTo = (y, time) => {
    const visible = Math.max(0, Math.min(gesture.startVisible - (y - gesture.startY), gesture.height));
    const elapsed = time - gesture.lastTime;
    if (elapsed > 0) gesture.velocity = gesture.velocity * .2 + (visible - gesture.visible) / elapsed * .8;
    gesture.visible = visible;
    gesture.lastTime = time;
    dialog.style.translate = `0 ${gesture.height - visible}px`;
  };

  const release = time => {
    const { visible, startVisible, startFull, lastTime } = gesture;
    // A finger that stopped before it was lifted doesn't fling
    const velocity = time - lastTime > FLING_MAX_PAUSE ? 0 : gesture.velocity;
    gesture = null;
    setTimeout(() => suppressClick = false);

    const peek = peekHeight();
    // The drawer can be only a little taller than the peek height, then a shorter drag is enough
    const snapDistance = Math.min(SNAP_DISTANCE, (fullHeight() - peek) / 2);
    if (visible < peek) {
      if (peek - visible > CLOSE_DRAG_DISTANCE || velocity < -FLING_VELOCITY) {
        props.onClose();
        // Closing animation starts from the dragged position
        if (!props.open) return;
      }
      expanded = false;
    } else if (Math.abs(velocity) > FLING_VELOCITY) {
      expanded = velocity > 0;
    } else if (startFull) {
      expanded = startVisible - visible < snapDistance;
    } else {
      expanded = visible - startVisible > snapDistance;
    }
    settle();
  };

  const handleTouchStart = e => {
    gesture = null;
    suppressClick = false;
    if (!ownsEvent(e) || e.touches.length > 1) return;

    const { clientX, clientY } = e.touches[0];
    gesture = { startX: clientX, startY: clientY, scroller: scrollContainerOf(e.target), dragging: false };
  };

  const handleTouchMove = e => {
    if (!gesture) return;
    // Content uses the touch for something else, like the FilterSelect hold to select
    if (e.touches.length > 1 || (e.defaultPrevented && !gesture.dragging)) {
      gesture = null;
      return;
    }

    const { clientX, clientY } = e.touches[0];
    if (!gesture.dragging) {
      const dx = clientX - gesture.startX;
      const dy = clientY - gesture.startY;
      const isNative = Math.abs(dx) > Math.abs(dy) || (isFull() && canScroll(gesture.scroller, dy));
      if (Math.hypot(dx, dy) < DRAG_SLOP) {
        // Stops the browser from scrolling before the drag starts
        if (!isNative && e.cancelable) e.preventDefault();
        return;
      }
      if (isNative || !e.cancelable) {
        gesture = null;
        return;
      }
      startDrag(clientY, e.timeStamp);
    }

    e.preventDefault();
    dragTo(clientY, e.timeStamp);
  };

  const handleTouchEnd = e => {
    if (gesture?.dragging) release(e.timeStamp);
    gesture = null;
  };

  const canMouseDragFrom = target => {
    for (let elem = target; elem && elem !== dialog; elem = elem.parentElement) {
      if (elem.matches(MOUSE_UNDRAGGABLE) || isScrollContainer(elem)) return false;
    }
    return true;
  };

  let pointerDownOnBackdrop = false;

  const handlePointerDown = e => {
    pointerDownOnBackdrop = e.target === dialog;
    // Touch uses the touch events, so it can tell a drag from a scroll
    if (e.pointerType === "touch") return;

    suppressClick = false;
    if (!ownsEvent(e) || e.button !== 0 || !canMouseDragFrom(e.target)) return;
    e.preventDefault(); // Prevents text selection
    startDrag(e.clientY, e.timeStamp);
    dialog.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = e => {
    if (e.pointerType !== "touch" && gesture?.dragging) dragTo(e.clientY, e.timeStamp);
  };

  const handlePointerUp = e => {
    if (e.pointerType !== "touch" && gesture?.dragging) release(e.timeStamp);
  };

  const handleClickCapture = e => {
    if (!suppressClick) return;
    suppressClick = false;
    e.preventDefault();
    e.stopPropagation();
  };

  const handleClick = e => {
    // Clicked the backdrop. A drag captures the pointer, so its click is never on the backdrop
    if (pointerDownOnBackdrop && e.target === dialog) props.onClose();
  };

  const handleFocusIn = e => {
    if (ownsEvent(e) && !isFull() && e.target.matches(TEXT_FIELD)) expand();
  };

  const handleWheel = e => {
    if (!ownsEvent(e) || isFull() || e.deltaY <= 0) return;
    e.preventDefault();
    expand();
  };

  const dialogRef = elem => {
    dialog = elem;
    // Without this the dialog focuses its first input or button
    dialog.setAttribute("autofocus", "");
    // Native listeners, because touchmove has to be non passive and the click has to be stopped before Solid's delegated handlers
    dialog.addEventListener("touchstart", handleTouchStart, { passive: true });
    dialog.addEventListener("touchmove", handleTouchMove, { passive: false });
    dialog.addEventListener("touchend", handleTouchEnd);
    dialog.addEventListener("touchcancel", handleTouchEnd);
    dialog.addEventListener("click", handleClickCapture, { capture: true });
    dialog.addEventListener("wheel", handleWheel, { passive: false });
  };

  return (
    <dialog
      data-scope-root
      classList={{ centered: props.centered }}
      aria-label={props.label}
      ref={dialogRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClick={handleClick}
      onFocusIn={handleFocusIn}
      onCancel={handleCancel}
      onClose={handleDialogClose}
    >
      <Show when={!props.centered}>
        <span class="handle" />
      </Show>
      <Show when={props.title}>
        <header class="header">
          <h2>{props.title}</h2>
          <Show when={props.closeButton}>
            <button type="button" class="close-button" aria-label={`Close ${props.label}`} onClick={() => props.onClose()}>
              <CloseIcon scoped />
            </button>
          </Show>
        </header>
      </Show>
      {props.children}
    </dialog>
  );
}
