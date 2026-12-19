import { A, useParams } from "@solidjs/router";
import { createEffect, createSignal, For, on, Show, untrack } from "solid-js";
import { useUser } from "@/state/providers.js";
import { historyNavigation, scrollToSubNavigation, setUserFavouritesType, userFavouritesType } from "@/state/globalState.js";
import { scrollYBelowNavigation } from "@/utils/scrollUtils.js";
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
