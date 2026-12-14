import { A } from "@solidjs/router";
import { For } from "solid-js";
import "./Genres.scoped.css";

export function MediaGenres(props) {
  const ageQuery = () => props.isAdult ? "&age=any" : "";

  return (
    <ul data-scope-root class="media-genres">
      <For each={props.genres}>{genre => (
        <li>
          <A scoped class="genre" href={"/ani/search/" + props.type?.toLowerCase() + "?genre=" + encodeURIComponent(genre) + ageQuery()}>{genre}</A>
        </li>
      )}</For>
    </ul>
  );
}
