import { createEffect, on, onCleanup, Show } from "solid-js";
import { CloseIcon } from "@/assets/icons.jsx";
import "./Drawer.scoped.css";

const SLIDE_DURATION = 250;
const CLOSE_DRAG_DISTANCE = 100;
const UNDRAGGABLE = "button, a, input, textarea, select, label";

const isScrollContainer = elem => /auto|scroll/.test(getComputedStyle(elem).overflowY);

/**
 * Modal bottom sheet that slides up from the bottom of the screen.
 * Drag it down to close it. Scroll containers, buttons, links and form fields don't start the drag.
 * The dialog itself gets the focus when it opens, so the mobile keyboard doesn't open.
 *
 * @param {Object} props
 * @param {boolean} props.open
 * @param {string} props.label Accessible name of the dialog
 * @param {() => void} props.onClose Called when the user closes the drawer: backdrop click, drag, close button or Esc. Set open to false to close it
 * @param {() => void} [props.onEscape] Replaces onClose for the Esc key
 * @param {() => void} [props.onShow] Called after the dialog is shown, for example to move the focus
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

  const stopAnimations = () => {
    animations.forEach(animation => animation.cancel());
    animations = [];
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
    if (!wasOpen) dialog.showModal();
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
  onCleanup(stopAnimations);

  const handleDialogClose = () => {
    if (dialog.open) return;
    closing = false;
    stopAnimations();
    dialog.style.translate = "";
    // The browser can close the dialog without a cancel event, for example on a second Esc press
    if (props.open) props.onClose();
    props.onClosed?.();
  };

  const handleCancel = e => {
    e.preventDefault();
    (props.onEscape ?? props.onClose)();
  };

  const canDragFrom = target => {
    for (let elem = target; elem && elem !== dialog; elem = elem.parentElement) {
      if (elem.matches(UNDRAGGABLE) || isScrollContainer(elem)) return false;
    }
    return target !== dialog;
  };

  let dragStartY, dragDistance = 0, pointerDownOnBackdrop = false;

  const handlePointerDown = e => {
    pointerDownOnBackdrop = e.target === dialog;
    // Events from a drawer that is opened inside this drawer
    if (e.target.closest("dialog") !== dialog) return;
    if (props.centered || closing || e.button !== 0 || !canDragFrom(e.target)) return;

    e.preventDefault(); // Prevents text selection with mouse
    dragStartY = e.clientY;
    dragDistance = 0;
    stopAnimations();
    dialog.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = e => {
    if (dragStartY === undefined) return;
    dragDistance = Math.max(0, e.clientY - dragStartY);
    dialog.style.translate = `0 ${dragDistance}px`;
  };

  const handlePointerUp = () => {
    if (dragStartY === undefined) return;
    dragStartY = undefined;
    if (dragDistance > CLOSE_DRAG_DISTANCE) props.onClose();
    // Closing animation starts from the dragged position
    if (!props.open) return;

    dialog.style.translate = "";
    animations = [dialog.animate({ translate: [`0 ${dragDistance}px`, "0 0"] }, { duration: SLIDE_DURATION, easing: "ease-out" })];
  };

  const handleClick = e => {
    // Clicked the backdrop. A drag captures the pointer, so its click is never on the backdrop
    if (pointerDownOnBackdrop && e.target === dialog) props.onClose();
  };

  return (
    <dialog
      data-scope-root
      classList={{ centered: props.centered }}
      aria-label={props.label}
      ref={elem => {
        dialog = elem;
        // Without this the dialog focuses its first input or button
        dialog.setAttribute("autofocus", "");
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClick={handleClick}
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
