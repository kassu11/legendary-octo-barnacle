import { For, Show } from "solid-js";
import "./Tags.scoped.css";

/**
 * MyAnimeList themes and demographics, in the place of the AniList tags. AniList has no matching filters, so the links open MyAnimeList
 * @param {Object} props
 * @param {{ name: string, url: string }[]} [props.themes]
 * @param {{ name: string, url: string }[]} [props.demographics]
 * @param {{ name: string, url: string }[]} [props.explicitGenres]
 */
export function TagsJikan(props) {
  return (
    <Show when={props.themes?.length || props.demographics?.length || props.explicitGenres?.length}>
      <section class="media-tags">
        <TagGroup title="Themes" tags={props.themes} />
        <TagGroup title="Demographics" tags={props.demographics} />
        <TagGroup title="Explicit genres" tags={props.explicitGenres} />
      </section>
    </Show>
  );
}

function TagGroup(props) {
  return (
    <Show when={props.tags?.length}>
      <div class="group">
        <h2>{props.title}</h2>
        <ul>
          <For each={props.tags}>{tag => (
            <li>
              <a href={tag.url} target="_blank" rel="noreferrer">{tag.name}</a>
            </li>
          )}</For>
        </ul>
      </div>
    </Show>
  );
}
