import { useParams, useSearchParams } from "@solidjs/router";
import { createEffect, createMemo, createSignal, Show, untrack } from "solid-js";
import { createStore } from "solid-js/store";
import { queries } from "@/api/api.js";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { LoaderCircle } from "@/components/LoaderCircle.scoped.jsx";
import { Button, ButtonGroup } from "@/components/ui/Button.scoped.jsx";
import { StatGroupVirtualGrid } from "@/pages/User/Stats/Groups/StatGroupVirtualGrid.scoped.jsx";
import { SortHeaderButtons } from "@/pages/User/Stats/SortHeaderButtons.scoped.jsx";
import { setUserStatsSort, setUserStatsVoiceActorView, userStatsSort, userStatsVoiceActorView } from "@/state/globalState.js";
import { useUser } from "@/state/providers.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { fuse } from "@/utils/stringUtils.js";
import { arrayUtils } from "@/utils/utils.js";
import { statsUserColor } from "@/utils/userStatsUtils.js";
import { StatPersonItem } from "./StatPersonItem.scoped.jsx";
import "./StatPeople.scoped.css";
import { createPageLoading } from "@/state/pageHeight";
import { createDelayedLoading } from "@/hooks/createDelayedLoading.js";

const METRICS = {
  anime: ["count", "meanScore", "minutesWatched"],
  manga: ["count", "meanScore", "chaptersRead"],
};
const PREVIEW_SIZE = 5;
// One Anilist page
const CARD_FETCH_SIZE = 50;

const requestedIds = { media: new Set(), characters: new Set() };
const [cardStore, setCardStore] = createStore({ media: {}, characters: {} });

export function StatPeople(props) {
  const params = useParams();
  const { user } = useUser();
  const userName = createMemo(() => user().name);
  const [peopleData, setPeopleData] = createSignal();

  const [peopleLoading, setPeopleLoading] = createSignal(false);
  const peopleOutdated = () => peopleData()?.type !== props.type || peopleData().userName.toLowerCase() !== params.name.toLowerCase();
  createPageLoading(() => peopleLoading() && peopleOutdated());
  // People that failed to load have no data and aren't loading
  const loaderVisible = createDelayedLoading(() => peopleOutdated() && (!!peopleData() || peopleLoading()));
  const peopleController = createCleanUpAbortController();
  let peopleFetcher;
  createEffect(() => {
    const signal = peopleController.abortAndRenew();
    const { type, group } = props;
    const name = userName();

    if (group === "voiceActors") peopleFetcher = createAnilistFetcher(queries.anilistGetUserAnimeVoiceActors, { name }, signal);
    else if (type === "anime") peopleFetcher = createAnilistFetcher(queries.anilistGetUserAnimeStaff, { name }, signal);
    else peopleFetcher = createAnilistFetcher(queries.anilistGetUserMangaStaff, { name }, signal);

    const fetcher = peopleFetcher;
    sendAnilistFetcher(fetcher, {
      name: "Anilist user " + props.title.toLowerCase() + " stats",
      sessionCache: false,
      onFetch: () => peopleController.disable(),
      onStart: () => setPeopleLoading(true),
      onStop: () => {
        setPeopleLoading(false);
        // The people of the previous user are kept only until the people of this user are loaded or they fail to load
        if (fetcher === peopleFetcher && peopleOutdated()) setPeopleData(undefined);
      },
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== peopleFetcher.cacheKey) return;
        const statistics = res.data.data.User.statistics[type];
        const people = statistics[group].map(({ staff, voiceActor, ...stats }) => {
          const person = voiceActor ?? staff;
          return {
            ...stats,
            key: "staff-" + person.id,
            id: person.id,
            name: person.name.userPreferred,
            image: person.image.large,
            ranks: {},
          };
        });
        // The sorted lists have the same objects, so the virtual grid keeps their cards when the order changes
        const sorted = {};
        for (const metric of METRICS[type]) {
          sorted[metric] = people.toSorted((a, b) => b[metric] - a[metric] || a.name.localeCompare(b.name));
          sorted[metric].forEach((person, i) => person.ranks[metric] = i + 1);
        }
        const { count, minutesWatched, chaptersRead } = statistics;
        setPeopleData({ type, userName: name, userColor: untrack(() => statsUserColor(user())), totals: { count, minutesWatched, chaptersRead }, sorted });
      }
    });
  });

  return (
    <div class="people-container" classList={{ loading: loaderVisible() }} style={{ "--user-color": peopleData()?.userColor }}>
      <LoaderCircle scoped class="loader-circle" />
      <Show when={peopleData()}>
        <StatPeopleList title={props.title} type={peopleData().type} totals={peopleData().totals} sorted={peopleData().sorted} characters={props.characters} />
      </Show>
    </div>
  );
}

function StatPeopleList(props) {
  const [searchParams] = useSearchParams();
  const sort = () => userStatsSort() === "planned" ? "count" : userStatsSort();
  const view = () => props.characters ? userStatsVoiceActorView() : "media";
  const metric = () => {
    if (sort() === "progress") return props.type === "anime" ? "minutesWatched" : "chaptersRead";
    return sort();
  };

  const searchRegex = createMemo(() => fuse(decodeURIComponent(arrayUtils.wrapToArray(searchParams.q).at(-1) || "").trim()));
  const shownPeople = createMemo(() => {
    const people = props.sorted[metric()];
    const regex = searchRegex();
    return regex ? people.filter(person => regex.test(person.name)) : people;
  });

  const cardController = createCleanUpAbortController();
  const fetchCards = (cardView, ids) => {
    if (!ids.length) return;
    for (const id of ids) requestedIds[cardView].add(id);

    const fetcher = cardView === "media"
      ? createAnilistFetcher(queries.anilistGetMediasWithIds(ids.length), { id_in: ids }, cardController.signal)
      : createAnilistFetcher(queries.anilistGetCharacterIds(ids.length), { ids }, cardController.signal);
    sendAnilistFetcher(fetcher, {
      name: "Anilist " + props.title.toLowerCase() + " " + cardView,
      setValue: res => {
        const cards = {};
        for (const page of Object.values(res.data.data)) {
          for (const card of page[cardView]) cards[card.id] = { data: card, modified: res.modified };
        }
        setCardStore(cardView, cards);
      },
      onStop: () => {
        // Failed and aborted requests are sent again the next time the person is shown
        for (const id of ids) {
          if (!cardStore[cardView][id]) requestedIds[cardView].delete(id);
        }
      },
    });
  };

  const cardIds = (person, cardView) => cardView === "media" ? person.mediaIds : person.characterIds;

  // One request has a full page of cards, so the cards of the next people are fetched with the cards of the shown person
  const fetchPreviewCards = (person, cardView) => {
    const people = shownPeople();
    const isMissing = id => !requestedIds[cardView].has(id);
    if (!cardIds(person, cardView).slice(0, PREVIEW_SIZE).some(isMissing)) return;

    const ids = new Set();
    for (let i = people.indexOf(person); i >= 0 && i < people.length && ids.size < CARD_FETCH_SIZE; i++) {
      for (const id of cardIds(people[i], cardView).slice(0, PREVIEW_SIZE)) {
        if (isMissing(id) && ids.size < CARD_FETCH_SIZE) ids.add(id);
      }
    }
    fetchCards(cardView, [...ids]);
  };
  const fetchAllCards = (person, cardView) => {
    fetchCards(cardView, cardIds(person, cardView).filter(id => !requestedIds[cardView].has(id)));
  };

  return (
    <section class="people">
      <div class="section-header">
        <h2>{props.title}</h2>
        <div class="settings">
          <Show when={props.characters}>
            <ButtonGroup scrollable label="View">
              <Button choice aria-pressed={view() === "media"} onClick={() => setUserStatsVoiceActorView("media")}>Anime</Button>
              <Button choice aria-pressed={view() === "characters"} onClick={() => setUserStatsVoiceActorView("characters")}>Characters</Button>
            </ButtonGroup>
          </Show>
          <SortHeaderButtons type={props.type} state={sort()} setState={setUserStatsSort} />
        </div>
      </div>
      <Show when={shownPeople().length} fallback={
        <p class="empty">
          <Show when={searchRegex()} fallback={"No " + props.title.toLowerCase() + "."}>No {props.title.toLowerCase()} match the search.</Show>
        </p>
      }>
        <StatGroupVirtualGrid each={shownPeople()}>{person => (
          <StatPersonItem type={props.type} person={person} metric={metric()} totals={props.totals} view={view()} previewSize={PREVIEW_SIZE} cardStore={cardStore} fetchPreviewCards={fetchPreviewCards} fetchAllCards={fetchAllCards} />
        )}</StatGroupVirtualGrid>
      </Show>
    </section>
  );
}
