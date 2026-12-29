import { A } from "@solidjs/router";
import { For, Show } from "solid-js";
import "./Genres.scoped.css";

const ANILIST_GENRES = new Set(["Action", "Adventure", "Comedy", "Drama", "Ecchi", "Fantasy", "Horror", "Hentai", "Mystery", "Romance", "Sci-Fi", "Slice of Life", "Sports", "Supernatural"]);

/**
 * Genres that AniList also has open the search page. The others open their page on MyAnimeList
 * @param {Object} props
 * @param {{ name: string, url: string }[]} [props.genres]
 * @param {"ANIME"|"MANGA"} [props.type]
 * @param {boolean} [props.isAdult]
 */
export function MediaGenresJikan(props) {
  const ageQuery = () => props.isAdult ? "&age=any" : "";

  return (
    <ul data-scope-root class="media-genres">
      <For each={props.genres}>{genre => (
        <li>
          <Show when={ANILIST_GENRES.has(genre.name)} fallback={
            <a class="genre" href={genre.url} target="_blank" rel="noreferrer">{genre.name}</a>
          }>
            <A scoped class="genre" href={"/ani/search/" + props.type?.toLowerCase() + "?genre=" + encodeURIComponent(genre.name) + ageQuery()}>{genre.name}</A>
          </Show>
        </li>
      )}</For>
    </ul>
  );
}
