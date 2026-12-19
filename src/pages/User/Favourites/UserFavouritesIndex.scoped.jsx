import { A, useParams } from "@solidjs/router";
import { createEffect, For, on, Show } from "solid-js";
import { useUser } from "@/state/providers.js";
import { setUserFavouritesType, userFavouritesType } from "@/state/globalState.js";
import { FavouriteSectionScoped } from "./FavouriteSection.scoped.jsx";
import "./UserFavouritesIndex.scoped.css"

const FAVOURITE_TYPES = [
  { type: "anime", label: "Anime", title: "Favourite anime" },
  { type: "manga", label: "Manga", title: "Favourite manga" },
  { type: "characters", label: "Characters", title: "Favourite characters" },
  { type: "staff", label: "Staff", title: "Favourite staff" },
  { type: "studios", label: "Studios", title: "Favourite studios" },
];

export function IndexFavouriteScoped() {
  const params = useParams();
  const { user } = useUser();
  createEffect(on(user, u => {
    document.title = `${u.name} favourites - LOB`;
  }));

  const hasFavourites = type => user().favourites[type]?.edges.length > 0;
  const selected = () => {
    const fromUrl = FAVOURITE_TYPES.find(favourite => favourite.type === params.favouriteType);
    if (fromUrl) return fromUrl;

    const saved = FAVOURITE_TYPES.find(favourite => favourite.type === userFavouritesType());
    if (saved && hasFavourites(saved.type)) return saved;

    return FAVOURITE_TYPES.find(favourite => hasFavourites(favourite.type)) || FAVOURITE_TYPES[0];
  };

  createEffect(() => {
    if (FAVOURITE_TYPES.some(favourite => favourite.type === params.favouriteType)) {
      setUserFavouritesType(params.favouriteType);
    }
  });

  return (
    <div class="user-profile-favourites">
      <nav class="favourite-types" aria-label="Favourite types">
        <ul>
          <For each={FAVOURITE_TYPES}>{favourite => (
            <Show when={hasFavourites(favourite.type) || selected().type === favourite.type}>
              <li>
                <A
                  scoped
                  class="type-link"
                  noScroll
                  classList={{ selected: selected().type === favourite.type }}
                  href={"/user/" + user().name + "/favourites/" + favourite.type}
                >
                  {favourite.label}
                </A>
              </li>
            </Show>
          )}</For>
        </ul>
      </nav>
      <Show when={selected()} keyed>{favourite => (
        <FavouriteSectionScoped title={favourite.title} type={favourite.type} />
      )}</Show>
    </div>
  );
}
