import { A } from "@solidjs/router";
import { For } from "solid-js";
import "./GenreOverview.scoped.css";

export function GenreOverview(props) {
  return (
    <div data-scope-root class="genre-overview">
      <h3>{props.title}</h3>
      <ol>
        <For each={props.genres}>{genre => (
          <li class="item">
            <A scoped class="link" noScroll href={"/user/" + props.userName + "/" + props.type + "/list?genre=" + encodeURIComponent(genre.genre)}>
              {genre.genre} <span class="percentage">{Math.round(genre.count / props.total * 100)}%</span>
            </A>
          </li>
        )}</For>
      </ol>
    </div>
  );
}
