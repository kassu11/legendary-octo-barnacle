import { createEffect, createMemo, createSignal, ErrorBoundary, For, on, Show } from "solid-js";
import { A } from "@solidjs/router";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { ChevronDownIcon, EyeIcon, EyeOffIcon, SearchIcon } from "@/assets/icons.jsx";
import "./Tags.scoped.css";

const PREVIEW_COUNT = 10;

const isSpoiler = tag => tag.isMediaSpoiler || tag.isGeneralSpoiler;

export const Tags = (props) => {
  const [showSpoilers, setShowSpoilers] = createSignal(false);
  const [showAll, setShowAll] = createSignal(false);
  const ageQuery = () => props.isAdult ? "&age=any" : "";

  createEffect(on(() => props.tags, () => {
    setShowSpoilers(false);
    setShowAll(false);
  }));

  const visibleTags = createMemo(() => (showSpoilers() ? props.tags : props.tags?.filter(tag => !isSpoiler(tag))) || []);
  const shownTags = () => showAll() ? visibleTags() : visibleTags().slice(0, PREVIEW_COUNT);

  function nonSpoilerAndHighRankTags() {
    const tags = [];
    for (const tag of props.tags) {
      if (tag.rank < 90 && tags.length >= 3) {
        break;
      }
      if (showSpoilers() || !isSpoiler(tag)) {
        tags.push(`tag=${encodeURIComponent(tag.name)}`);
      }
    }
    return tags;
  }

  return (
    <ErrorBoundary fallback="Tags error">
      <Show when={props.tags?.length}>
        <div class="pg-media-tags" classList={{loading: props.loading}}>
          <div class="header">
            <h2>Tags</h2>
            <Show when={props.tags.some(isSpoiler)}>
              <button class="header-button" aria-pressed={showSpoilers()} onClick={() => setShowSpoilers(state => !state)}>
                <span>
                  <Show when={!showSpoilers()} fallback="Hide spoilers">Show spoilers</Show>
                </span>
                <Show when={!showSpoilers()} fallback={<EyeOffIcon scoped class="icon" />}>
                  <EyeIcon scoped class="icon" />
                </Show>
              </button>
            </Show>
            <A scoped class="header-button" href={"/ani/search/" + props.type.toLowerCase() + "?" + nonSpoilerAndHighRankTags().join("&") + ageQuery()}>
              <span>Find similar</span>
              <SearchIcon scoped class="icon" />
              <Tooltip placements={["bottom", "top"]}>Search media with the top tags</Tooltip>
            </A>
          </div>
          <ol id="media-tags-list">
            <For each={shownTags()}>{tag => (
              <li classList={{ spoiler: isSpoiler(tag) }}>
                <A scoped href={ "/ani/search/" + props.type.toLowerCase() + "?tag=" + encodeURIComponent(tag.name) + "&rank=" + tag.rank + ageQuery()}>{tag.name} <span>{tag.rank}%</span></A>
                <Show when={tag.description}>
                  <Tooltip>{tag.description}</Tooltip>
                </Show>
              </li>
            )}</For>
          </ol>
          <Show when={visibleTags().length > PREVIEW_COUNT}>
            <button class="show-all" aria-expanded={showAll()} aria-controls="media-tags-list" onClick={() => setShowAll(state => !state)}>
              <span>
                <Show when={showAll()} fallback={`Show all ${visibleTags().length} tags`}>Show less</Show>
              </span>
              <ChevronDownIcon scoped class="icon" />
            </button>
          </Show>
        </div>
      </Show>
    </ErrorBoundary>
  );
};
