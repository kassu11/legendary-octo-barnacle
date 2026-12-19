import { Button } from "@/components/ui/Button.scoped.jsx";
import { Show, Switch, Match, createSignal, onCleanup, onMount } from "solid-js";
import { useAuthentication, useUser } from "@/state/providers.js";
import { FavouritesContext } from "@/state/providers.js";
import { FavouritesPageScoped } from "./FavouritesPage.scoped.jsx";
import { queries } from "@/api/api.js";
import { asserts } from "@/utils/utils.js";
import "./FavouriteSection.scoped.css";
import { createAnilistFetcher, fetcherToFetch } from "@/api/fetcherUtils.js";
import { addApplicationNotification } from "@/state/notifications";

// How long a finger has to stay still on an item before it can be dragged
const LONG_PRESS_DELAY = 300;
// How far the finger can move before the touch counts as scrolling
const TOUCH_MOVE_TOLERANCE = 10;

export function FavouriteSectionScoped(props) {
  asserts.assertTruthy(props.title, "title missing");
  asserts.assertTruthy(props.type, "type missing");
  const [hasFavourites, setHasFavourites] = createSignal(true);
  const [reorder, setReorder] = createSignal(false);
  const [allEdges, setAllEdges] = createSignal([]);
  const { authUserData } = useAuthentication();
  const { user } = useUser();

  let ol, dragging, offsetX, offsetY, translateX, translateY, longPress;

  // Moving an element in the DOM restarts its CSS animations, so the cover fade in of media cards plays again and flashes
  const finishAnimations = elem => {
    for (const animation of elem.getAnimations({ subtree: true })) {
      if (animation.effect.getComputedTiming().endTime !== Infinity) animation.finish();
    }
  };

  const resetOrder = () => {
    setReorder(false);
    allEdges().forEach(edge => {
      const elem = ol.querySelector(`li[data-id="${edge.node.id}"]`);
      if (elem) {
        ol.append(elem);
      }
    });
    finishAnimations(ol);
  };

  const startDrag = (item, x, y) => {
    const rect = item.getBoundingClientRect();
    offsetX = x - rect.x;
    offsetY = y - rect.y;
    translateX = 0;
    translateY = 0;
    dragging = item;
    dragging.classList.add("dragging");
    ol.classList.add("dragging");
  };

  const moveDrag = (x, y) => {
    // The dragged item has pointer-events: none, so this finds the item under it
    const target = document.elementFromPoint(x, y)?.closest("li");
    if (target && target !== dragging && ol.contains(target)) {
      if (dragging.nextElementSibling === target) target.after(dragging);
      else target.before(dragging);
      finishAnimations(dragging);
    }

    const rect = dragging.getBoundingClientRect();
    translateX += x - (rect.x + offsetX);
    translateY += y - (rect.y + offsetY);
    dragging.style.transform = `translate(${translateX}px, ${translateY}px)`;
  };

  const endDrag = () => {
    if (dragging) {
      dragging.style.transform = null;
      dragging.classList.remove("dragging");
      ol.classList.remove("dragging");
    }
    dragging = null;
  };

  const handleMouseMove = e => moveDrag(e.clientX, e.clientY);
  const handleMouseUp = () => {
    endDrag();
    window.removeEventListener("mousemove", handleMouseMove);
    window.removeEventListener("mouseup", handleMouseUp);
  };
  const handleMouseDown = e => {
    const item = e.target.closest("li");
    if (!reorder() || e.button !== 0 || !item) {
      return;
    }

    e.preventDefault();
    startDrag(item, e.clientX, e.clientY);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  };

  // Touch drags start after a long press, so a normal swipe still scrolls the page
  const cancelLongPress = () => {
    clearTimeout(longPress?.timer);
    longPress = undefined;
  };
  const handleTouchStart = e => {
    cancelLongPress();
    const item = e.target.closest("li");
    if (!reorder() || e.touches.length !== 1 || !item) {
      return;
    }

    const { clientX, clientY } = e.touches[0];
    longPress = {
      x: clientX,
      y: clientY,
      timer: setTimeout(() => {
        longPress = undefined;
        startDrag(item, clientX, clientY);
        navigator.vibrate?.(10);
      }, LONG_PRESS_DELAY),
    };
  };
  const handleTouchMove = e => {
    const { clientX, clientY } = e.touches[0];
    if (dragging) {
      if (e.cancelable) e.preventDefault();
      moveDrag(clientX, clientY);
    } else if (longPress && Math.hypot(clientX - longPress.x, clientY - longPress.y) > TOUCH_MOVE_TOLERANCE) {
      cancelLongPress();
    }
  };
  const handleTouchEnd = e => {
    cancelLongPress();
    if (dragging) {
      // Stops the emulated mouse events, so lifting the finger doesn't start a mouse drag
      if (e.cancelable) e.preventDefault();
      endDrag();
    }
  };

  onMount(() => {
    // Listeners added in JSX are delegated to the document, where touchmove is passive and can't stop the scroll
    ol.addEventListener("touchstart", handleTouchStart, { passive: true });
    ol.addEventListener("touchmove", handleTouchMove, { passive: false });
    ol.addEventListener("touchend", handleTouchEnd, { passive: false });
    ol.addEventListener("touchcancel", handleTouchEnd);
  });

  onCleanup(() => {
    cancelLongPress();
    window.removeEventListener("mousemove", handleMouseMove);
    window.removeEventListener("mouseup", handleMouseUp);
  });

  return (
    <section class="favourite-section">
      <div class="header">
        <h2>{props.title}</h2>
        <Show when={user().id === authUserData()?.data.id}>
          <Switch>
            <Match when={reorder()}>
              <Button onClick={async () => {
                const newIds = [...ol.querySelectorAll(".favourite-item")].map(elem => +elem.dataset.id);
                const newOrder = newIds.map((_, i) => i + 1);

                let fetcher;
                if (props.type === "anime") fetcher = createAnilistFetcher(queries.anilistUserMutateFavourites, { animeIds: newIds, animeOrder: newOrder }, AbortSignal.timeout(30_000));
                else if (props.type === "manga") fetcher = createAnilistFetcher(queries.anilistUserMutateFavourites, { mangaIds: newIds, mangaOrder: newOrder }, AbortSignal.timeout(30_000));
                else if (props.type === "studios") fetcher = createAnilistFetcher(queries.anilistUserMutateFavourites, { studioIds: newIds, studioOrder: newOrder }, AbortSignal.timeout(30_000));
                else if (props.type === "staff") fetcher = createAnilistFetcher(queries.anilistUserMutateFavourites, { staffIds: newIds, staffOrder: newOrder }, AbortSignal.timeout(30_000));
                else if (props.type === "characters") fetcher = createAnilistFetcher(queries.anilistUserMutateFavourites, { characterIds: newIds, characterOrder: newOrder }, AbortSignal.timeout(30_000));
                else return;

                const res = await fetcherToFetch(fetcher);
                if (res.status === 200) {
                  setAllEdges(edges => {
                    const indexFromId = Object.fromEntries(edges.map((edge, i) => [edge.node.id, i]));
                    return edges.map((_, i) => (edges[indexFromId[newIds[i]]]));
                  });
                  setReorder(false);
                } else {
                  resetOrder();
                  addApplicationNotification({ type: "error", message: "Saving favourites has failed", duration: 30_000 });
                }
              }}>Save</Button>
              <Button onClick={resetOrder}>Cancel</Button>
            </Match>
            <Match when={!reorder()}>
              <Button onClick={() => setReorder(v => !v)}>Reorder</Button>
            </Match>
          </Switch>
        </Show>
      </div>
      <Show when={!hasFavourites()}>
        <p class="empty">No {props.title.toLowerCase()}</p>
      </Show>
      {/* Cards with hover cards already stop these on long press, but studio cards don't have one */}
      <ol
        ref={el => ol = el}
        classList={{ reorder: reorder(), studios: props.type === "studios" }}
        onMouseDown={handleMouseDown}
        onContextMenu={e => reorder() && e.preventDefault()}
        onSelectStart={e => reorder() && e.preventDefault()}
        onDragStart={e => reorder() && e.preventDefault()}
      >
        <FavouritesContext.Provider value={{ type: props.type, setAllEdges, allEdges, reorder }}>
          <Show when={user().id} keyed>
            <FavouritesPageScoped page={1} setHasFavourites={setHasFavourites} />
          </Show>
        </FavouritesContext.Provider>
      </ol>
    </section>
  );
}


