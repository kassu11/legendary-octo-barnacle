import { A, useParams } from "@solidjs/router";
import { createEffect, For, on, Show } from "solid-js";
import { useUser } from "@/state/providers.js";
import { setUserFavouritesType, userFavouritesType } from "@/state/globalState.js";
import { FAVOURITE_TYPES } from "@/constants/pageTypes.js";
import { FavouriteSectionScoped } from "./FavouriteSection.scoped.jsx";
import "./UserFavouritesIndex.scoped.css"
import { setPageTitle } from "@/utils/setPageTitle";

export function IndexFavouriteScoped() {
  const params = useParams();
  const { user } = useUser();
  createEffect(on(user, u => {
    setPageTitle(`${u.name} favourites - LOB`);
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

  return (
    <div class="user-profile-favourites">
      <nav class="favourite-types" aria-label="Favourite types">
        <ul>
          <For each={FAVOURITE_TYPES}>{favourite => (
            <Show when={hasFavourites(favourite.id) || selected().id === favourite.id}>
              <li>
                <A
                  scoped
                  class="type-link"
                  replace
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
