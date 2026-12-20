import { A, useParams } from "@solidjs/router";
import { createEffect, createSignal, For, on, Show, untrack } from "solid-js";
import { useUser } from "@/state/providers.js";
import { historyNavigation, scrollToSubNavigation, setUserFavouritesType, userFavouritesType } from "@/state/globalState.js";
import { scrollYBelowNavigation } from "@/utils/scrollUtils.js";
import { FAVOURITE_TYPES } from "@/constants/pageTypes.js";
import { FavouriteSectionScoped } from "./FavouriteSection.scoped.jsx";
import "./UserFavouritesIndex.scoped.css"

export function IndexFavouriteScoped() {
  const params = useParams();
  const { user } = useUser();
  createEffect(on(user, u => {
    document.title = `${u.name} favourites - LOB`;
  }));

  const hasFavourites = type => user().favourites[type]?.edges.length > 0;
  const selected = () => {
    const fromUrl = FAVOURITE_TYPES.find(favourite => favourite.id === params.favouriteType);
    if (fromUrl) return fromUrl;

    const saved = FAVOURITE_TYPES.find(favourite => favourite.id === userFavouritesType());
    if (saved && hasFavourites(saved.id)) return saved;

    return FAVOURITE_TYPES.find(favourite => hasFavourites(favourite.id)) || FAVOURITE_TYPES[0];
  };

  createEffect(() => {
    if (FAVOURITE_TYPES.some(favourite => favourite.id === params.favouriteType)) {
      setUserFavouritesType(params.favouriteType);
    }
  });

  const [pageElement, setPageElement] = createSignal();

  // Opening the page shows it below the profile navigation and hides the main navigation. History navigation keeps the restored scroll position, but not above the page
  let scrolledPageKey;
  createEffect(() => {
    const target = pageElement();
    const pageKey = user().name;
    if (!target || scrolledPageKey === pageKey) return;
    scrolledPageKey = pageKey;
    const targetY = scrollYBelowNavigation(target);
    if (!untrack(historyNavigation)) scrollToSubNavigation(targetY);
    else if (window.scrollY < targetY) window.scrollTo(0, targetY);
  });

  return (
    <div ref={setPageElement} class="user-profile-favourites">
      <nav class="favourite-types" aria-label="Favourite types">
        <ul>
          <For each={FAVOURITE_TYPES}>{favourite => (
            <Show when={hasFavourites(favourite.id) || selected().id === favourite.id}>
              <li>
                <A
                  scoped
                  class="type-link"
                  noScroll
                  classList={{ selected: selected().id === favourite.id }}
                  href={"/user/" + user().name + "/favourites/" + favourite.id}
                >
                  {favourite.description}
                </A>
              </li>
            </Show>
          )}</For>
        </ul>
      </nav>
      <Show when={selected()} keyed>{favourite => (
        <FavouriteSectionScoped title={favourite.title} type={favourite.id} />
      )}</Show>
    </div>
  );
}
