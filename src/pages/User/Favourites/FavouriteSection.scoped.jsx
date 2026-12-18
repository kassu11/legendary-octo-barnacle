import { Button } from "@/components/ui/Button.scoped.jsx";
import { Show, Switch, Match, createSignal } from "solid-js";
import { useAuthentication, useUser } from "@/state/providers.js";
import { FavouritesContext } from "@/state/providers.js";
import { FavouritesPageScoped } from "./FavouritesPage.scoped.jsx";
import { queries } from "@/api/api.js";
import { asserts } from "@/utils/utils.js";
import "./FavouriteSection.scoped.css"
import { createAnilistFetcher, fetcherToFetch } from "@/api/fetcherUtils.js";
import { addApplicationNotification } from "@/state/notifications";

export function FavouriteSectionScoped(props) {
  asserts.assertTruthy(props.title, "title missing");
  asserts.assertTruthy(props.type, "type missing");
  const [hasFavourites, setHasFavourites] = createSignal(true);
  const [reorder, setReorder] = createSignal(false);
  const [allEdges, setAllEdges] = createSignal([]);
  const { authUserData } = useAuthentication();
  const { user } = useUser();

  let ol, dragging, offsetX,offsetY;

  const resetOrder = () => {
    setReorder(false);
    allEdges().forEach(edge => {
      const elem = ol.querySelector(`li[data-id="${edge.node.id}"]`);
      if (elem) {
        ol.append(elem);
      }
    });
  }

  const dragStart = e => {
    if (!reorder()) {
      return;
    }
    const dragged = e.target.closest("li");
    if (!dragged) {
      return
    }

    dragged.classList.add("dragging");
    ol.classList.add("dragging");
    const rect = dragged.getBoundingClientRect();
    if (e.type === "touchstart") {
      const touch = e.touches[0];
      offsetX = touch.clientX - rect.x;
      offsetY = touch.clientY - rect.y;
    } else {
      offsetX = e.clientX - rect.x;
      offsetY = e.clientY - rect.y;
    }
    dragging = dragged;
  }

  const dragMove = e => {
    if (!reorder() || !dragging) {
      return;
    }

    if (e.type === "touchmove") {
      const touch = e.touches[0];
      const target = document.elementFromPoint(touch.clientX, touch.clientY)?.closest("li");
      if (target) { 
        if (dragging.nextElementSibling === target) { target.after(dragging); } 
        else { target.before(dragging); } 
      }
      translateMove();
    }
    else if (e.buttons === 1 && e.target?.tagName === "LI") {
      if (dragging.nextElementSibling === e.target) { e.target.after(dragging); } 
      else { e.target.before(dragging); } 
    } else if(e.buttons !== 1) {
      dragEnd();
    }

    if (e.buttons === 1) {
      translateMove();
    }

    function translateMove() {
      const rect = dragging.getBoundingClientRect();
      let curX = 0, curY = 0, x = e.clientX, y = e.clientY;
      if (e.type === "touchmove") {
        const touch = e.touches[0];
        x = touch.clientX;
        y = touch.clientY;
      }
      if (dragging.style.transform) {
        const numbers = dragging.style.transform.match(/-?[\d.]+(?=px)/g).map(Number);
        [curX, curY] = numbers;
      }
      dragging.style.transform = `translate(${curX + (x - (rect.x + offsetX))}px, ${curY + (y - (rect.y + offsetY))}px)`;
    }
  }

  const dragEnd = () => {
    if (dragging) {
      dragging.style.transform = null;
      dragging.classList.remove("dragging");
      ol.classList.remove("dragging");
    }
    dragging = null;
  }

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
      <ol ref={el => ol = el} classList={{reorder: reorder(), grid: props.type !== "studios", flex: props.type === "studios"}} onMouseMove={dragMove} onTouchMove={dragMove} onTouchEnd={dragEnd} onMouseDown={dragStart} onTouchStart={dragStart} >
        <FavouritesContext.Provider value={{ type: props.type, setAllEdges, allEdges, reorder }}>
          <Show when={user().id} keyed>
            <FavouritesPageScoped page={1} setHasFavourites={setHasFavourites} />
          </Show>
        </FavouritesContext.Provider>
      </ol>
    </section>
  );
}


