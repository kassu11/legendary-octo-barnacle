import { Link } from "@/components/ui/Link.scoped.jsx";
import { ErrorBoundary, For, Show } from "solid-js";
import "./Genres.scoped.css";
import { A } from "@solidjs/router";

export const Genres = (props) => {
  const ageQuery = () => props.isAdult ? "&age=any" : "";

  return (
    <ErrorBoundary fallback="Genres error">
      <Show when={props.genres?.length}>
        <div class="wrapper" classList={{loading: props.loading}}>
          <h2>
            <Link href={"/ani/search/" + props.type.toLowerCase() + "?" + props.genres.map(genre => "genre=" + encodeURIComponent(genre)).join("&") + ageQuery()}>Genres</Link>
          </h2>
          <ul class="genres">
            <For each={props.genres}>{genre => (
              <li class="genre">
                <A scoped href={"/ani/search/" + props.type.toLowerCase() + "?genre=" + encodeURIComponent(genre) + ageQuery()}>
                  {genre}
                </A>
              </li>
            )}</For>
          </ul>
        </div>
      </Show>
    </ErrorBoundary>
  );
};
