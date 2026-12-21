import { A } from "@solidjs/router";
import { createSignal, For, Match, onCleanup, onMount, Show, Switch } from "solid-js";
import { ImageLoader } from "@/components/media/ImageLoader.scoped.jsx";
import { MediaCard } from "@/components/media/MediaCard.scoped.jsx";
import { PersonHoverCard } from "@/components/media/PersonHoverCard.scoped.jsx";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";
import { formatTitleToUrl } from "@/utils/formatUtils.js";
import "./StatPersonCards.scoped.css";

// People that are only scrolled past don't use the rate limit
const FETCH_DELAY = 150;

export function StatPersonCards(props) {
  const [expanded, setExpanded] = createSignal(false);
  const shownIds = () => expanded() ? props.ids : props.ids.slice(0, props.previewSize);

  onMount(() => {
    const timeout = setTimeout(() => props.fetchPreviewCards(props.person, props.view), FETCH_DELAY);
    onCleanup(() => clearTimeout(timeout));
  });

  const showAll = e => {
    if (expanded() || e.currentTarget.scrollLeft <= 0) return;
    setExpanded(true);
    props.fetchAllCards(props.person, props.view);
  };

  return (
    <div data-scope-root class="stat-person-cards">
      <GridReelAutoFill scoped class="grid-reel-auto-fill" onScroll={showAll}>
        <For each={shownIds()}>{id => (
          <Switch>
            <Match when={props.view === "media"}>
              <MediaCard media={props.cards[id]?.data} modified={props.cards[id]?.modified} showAdult showHaltedStatus hideTitle hoverCard />
            </Match>
            <Match when={props.view === "characters"}>
              <div class="character">
                <Show when={props.cards[id]?.data}>{character => (
                  <A scoped class="character-link" href={"/ani/character/" + id + "/" + formatTitleToUrl(character().name.userPreferred)} aria-label={character().name.userPreferred}>
                    <ImageLoader scoped class="cover" src={character().image.large} />
                    <PersonHoverCard name={character().name.userPreferred} image={character().image.large} kind="Character" media={character().media.nodes[0]} />
                  </A>
                )}</Show>
              </div>
            </Match>
          </Switch>
        )}</For>
      </GridReelAutoFill>
    </div>
  );
}
