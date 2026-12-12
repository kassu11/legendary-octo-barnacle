import { Link } from "@/components/ui/Link.scoped.jsx";
import { Button } from "@/components/ui/Button.scoped.jsx";
import { createEffect, createMemo, createSignal, ErrorBoundary, For, on, Show } from "solid-js";
import { A } from "@solidjs/router";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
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
          <div class="flex-space-between">
            <h2><Link href={"/ani/search/" + props.type.toLowerCase() + "?" + nonSpoilerAndHighRankTags().join("&") + ageQuery()}>Tags</Link></h2>
            <Show when={props.tags.some(isSpoiler)}>
              <Button scoped class="spoilers" aria-expanded={showSpoilers()} onClick={() => setShowSpoilers(state => !state)}>
                <Show when={!showSpoilers()} fallback="Hide spoilers">Show spoilers</Show>
              </Button>
            </Show>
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
              <Show when={showAll()} fallback={`Show all ${visibleTags().length} tags`}>Show less</Show>
            </button>
          </Show>
        </div>
      </Show>
    </ErrorBoundary>
  );
};
