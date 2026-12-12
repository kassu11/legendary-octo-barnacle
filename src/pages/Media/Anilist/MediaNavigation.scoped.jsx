import { A } from "@solidjs/router";
import { Show } from "solid-js";
import { mediaUrl } from "@/utils/formatUtils.js";
import "./MediaNavigation.scoped.css";

/**
 * Tabs of the media page
 * @param {Object} props
 * @param {Object} props.media Anilist media
 * @param {string} [props.sub] Selected sub page, overview when empty
 * @param {boolean} [props.relations] Shows the relations tab
 * @param {boolean} [props.watch] Shows the watch tab
 * @param {boolean} [props.themes] Shows the themes tab
 * @param {boolean} [props.friends] Shows the friends tab
 */
export function MediaNavigation(props) {
  return (
    <nav class="media-navigation" aria-label="Media">
      <ul>
        <li>
          <A scoped class="navigation-link" classList={{ selected: !props.sub }} noScroll href={mediaUrl(props.media)}>Overview</A>
        </li>
        <Show when={props.relations}>
          <li>
            <A scoped class="navigation-link" classList={{ selected: props.sub === "relations" }} noScroll href={mediaUrl(props.media) + "/relations"}>Relations</A>
          </li>
        </Show>
        <li>
          <A scoped class="navigation-link" classList={{ selected: props.sub === "characters" }} noScroll href={mediaUrl(props.media) + "/characters"}>Characters</A>
        </li>
        <li>
          <A scoped class="navigation-link" classList={{ selected: props.sub === "staff" }} noScroll href={mediaUrl(props.media) + "/staff"}>Staff</A>
        </li>
        <Show when={props.watch}>
          <li>
            <A scoped class="navigation-link" classList={{ selected: props.sub === "watch" }} noScroll href={mediaUrl(props.media) + "/watch"}>Watch</A>
          </li>
        </Show>
        <Show when={props.themes}>
          <li>
            <A scoped class="navigation-link" classList={{ selected: props.sub === "themes" }} noScroll href={mediaUrl(props.media) + "/themes"}>Themes</A>
          </li>
        </Show>
        <Show when={props.friends}>
          <li>
            <A scoped class="navigation-link" classList={{ selected: props.sub === "friends" }} noScroll href={mediaUrl(props.media) + "/friends"}>Friends</A>
          </li>
        </Show>
        <li>
          <A scoped class="navigation-link" classList={{ selected: props.sub === "recommendations" }} noScroll href={mediaUrl(props.media) + "/recommendations"}>Recommendations</A>
        </li>
      </ul>
    </nav>
  );
}
