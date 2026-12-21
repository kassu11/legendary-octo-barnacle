import { useSearchParams } from "@solidjs/router";
import { createEffect, createMemo, createSignal, Show } from "solid-js";
import { createStore } from "solid-js/store";
import { queries } from "@/api/api.js";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { FilterSearchInput, MobileSearchBar } from "@/components/filters/FilterLayout.scoped.jsx";
import { LoaderCircle } from "@/components/LoaderCircle.scoped.jsx";
import { Button, ButtonGroup } from "@/components/ui/Button.scoped.jsx";
import { StatGroupVirtualGrid } from "@/pages/User/Stats/Groups/StatGroupVirtualGrid.scoped.jsx";
import { SortHeaderButtons } from "@/pages/User/Stats/SortHeaderButtons.scoped.jsx";
import { useResponsive, useUser } from "@/state/providers.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { fuse } from "@/utils/stringUtils.js";
import { arrayUtils } from "@/utils/utils.js";
import { VoiceActorItem } from "./VoiceActorItem.scoped.jsx";
import "./UserStatsVoiceActorsIndex.scoped.css";

const METRICS = ["count", "meanScore", "minutesWatched"];
const PREVIEW_SIZE = 5;
// One Anilist page
const CARD_FETCH_SIZE = 50;

const requestedIds = { media: new Set(), characters: new Set() };
const [cardStore, setCardStore] = createStore({ media: {}, characters: {} });

export function StatsAnimeVoiceActors() {
  const { user } = useUser();
  const [voiceActorsData, setVoiceActorsData] = createSignal();

  const voiceActorsController = createCleanUpAbortController();
  let voiceActorsFetcher;
  let previousUserName;
  createEffect(() => {
    const signal = voiceActorsController.abortAndRenew();
    const { name } = user();
    if (previousUserName !== name) setVoiceActorsData(undefined);
    previousUserName = name;
    voiceActorsFetcher = createAnilistFetcher(queries.anilistGetUserAnimeVoiceActors, { name }, signal);

    sendAnilistFetcher(voiceActorsFetcher, {
      name: "Anilist user voice actor stats",
      sessionCache: false,
      onFetch: () => voiceActorsController.disable(),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== voiceActorsFetcher.cacheKey) return;
        const { count, minutesWatched, voiceActors } = res.data.data.User.statistics.anime;
        const actors = voiceActors.map(({ voiceActor, ...stats }) => ({
          ...stats,
          key: "staff-" + voiceActor.id,
          id: voiceActor.id,
          name: voiceActor.name.userPreferred,
          image: voiceActor.image.large,
          ranks: {},
        }));
        // The sorted lists have the same actor objects, so the virtual grid keeps their cards when the order changes
        const sorted = {};
        for (const metric of METRICS) {
          sorted[metric] = actors.toSorted((a, b) => b[metric] - a[metric] || a.name.localeCompare(b.name));
          sorted[metric].forEach((actor, i) => actor.ranks[metric] = i + 1);
        }
        setVoiceActorsData({ totals: { count, minutesWatched }, sorted });
      }
    });
  });

  return (
    <div class="voice-actors-container" classList={{ loading: !voiceActorsData() }}>
      <LoaderCircle scoped class="loader-circle" />
      <Show when={voiceActorsData()}>
        <VoiceActorList totals={voiceActorsData().totals} sorted={voiceActorsData().sorted} />
      </Show>
    </div>
  );
}

function VoiceActorList(props) {
  const { isMobilLarge } = useResponsive();
  const [searchParams] = useSearchParams();
  const [section, setSection] = createSignal();
  const [metric, setMetric] = createSignal("count");
  const [view, setView] = createSignal("media");

  const searchRegex = createMemo(() => fuse(decodeURIComponent(arrayUtils.wrapToArray(searchParams.q).at(-1) || "").trim()));
  const shownActors = createMemo(() => {
    const actors = props.sorted[metric()];
    const regex = searchRegex();
    return regex ? actors.filter(actor => regex.test(actor.name)) : actors;
  });

  const cardController = createCleanUpAbortController();
  const fetchCards = (cardView, ids) => {
    if (!ids.length) return;
    for (const id of ids) requestedIds[cardView].add(id);

    const fetcher = cardView === "media"
      ? createAnilistFetcher(queries.anilistGetMediasWithIds(ids.length), { id_in: ids }, cardController.signal)
      : createAnilistFetcher(queries.anilistGetCharacterIds(ids.length), { ids }, cardController.signal);
    sendAnilistFetcher(fetcher, {
      name: "Anilist voice actor " + cardView,
      setValue: res => {
        const cards = {};
        for (const page of Object.values(res.data.data)) {
          for (const card of page[cardView]) cards[card.id] = { data: card, modified: res.modified };
        }
        setCardStore(cardView, cards);
      },
      onStop: () => {
        // Failed and aborted requests are sent again the next time the actor is shown
        for (const id of ids) {
          if (!cardStore[cardView][id]) requestedIds[cardView].delete(id);
        }
      },
    });
  };

  const cardIds = (actor, cardView) => cardView === "media" ? actor.mediaIds : actor.characterIds;

  // One request has a full page of cards, so the cards of the next actors are fetched with the cards of the shown actor
  const fetchPreviewCards = (actor, cardView) => {
    const actors = shownActors();
    const isMissing = id => !requestedIds[cardView].has(id);
    if (!cardIds(actor, cardView).slice(0, PREVIEW_SIZE).some(isMissing)) return;

    const ids = new Set();
    for (let i = actors.indexOf(actor); i >= 0 && i < actors.length && ids.size < CARD_FETCH_SIZE; i++) {
      for (const id of cardIds(actors[i], cardView).slice(0, PREVIEW_SIZE)) {
        if (isMissing(id) && ids.size < CARD_FETCH_SIZE) ids.add(id);
      }
    }
    fetchCards(cardView, [...ids]);
  };
  const fetchAllCards = (actor, cardView) => {
    fetchCards(cardView, cardIds(actor, cardView).filter(id => !requestedIds[cardView].has(id)));
  };

  return (
    <section class="voice-actors" ref={setSection}>
      <div class="section-header">
        <h2>Voice Actors</h2>
        <div class="settings">
          <ButtonGroup scrollable label="View">
            <Button choice aria-pressed={view() === "media"} onClick={() => setView("media")}>Anime</Button>
            <Button choice aria-pressed={view() === "characters"} onClick={() => setView("characters")}>Characters</Button>
          </ButtonGroup>
          <SortHeaderButtons type="anime" state={metric()} setState={setMetric} />
        </div>
      </div>
      <Show when={isMobilLarge()} fallback={
        <div class="search">
          <FilterSearchInput scrollTarget={section()} focusShortcut />
        </div>
      }>
        <MobileSearchBar scrollTarget={section()} focusShortcut />
      </Show>
      <Show when={shownActors().length} fallback={
        <p class="empty">
          <Show when={searchRegex()} fallback="No voice actors.">No voice actors match the search.</Show>
        </p>
      }>
        <StatGroupVirtualGrid each={shownActors()}>{actor => (
          <VoiceActorItem actor={actor} metric={metric()} totals={props.totals} view={view()} previewSize={PREVIEW_SIZE} cardStore={cardStore} fetchPreviewCards={fetchPreviewCards} fetchAllCards={fetchAllCards} />
        )}</StatGroupVirtualGrid>
      </Show>
    </section>
  );
}
