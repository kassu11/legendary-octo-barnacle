import { A, useSearchParams } from "@solidjs/router";
import { batch, createMemo, createRenderEffect, createSignal, ErrorBoundary, For, Match, Show, Switch } from "solid-js";
import { HeartIcon } from "@/assets/icons.jsx";
import { ExpandableDescription } from "@/components/ExpandableDescription.scoped.jsx";
import { SORT_REVERSE_SUFFIX } from "@/components/filters/FilterSelect.scoped.jsx";
import { MediaCard } from "@/components/media/MediaCard.scoped";
import { MediaRowCard } from "@/components/media/MediaRowCard.scoped";
import { MediaStatusProgress } from "@/components/media/MediaStatusProgress.scoped";
import { CardStyleToggle } from "@/components/search/CardStyleToggle.scoped";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";
import { Link } from "@/components/ui/Link.scoped.jsx";
import { VirtualGrid } from "@/components/VirtualGrid.scoped";
import { VirtualList } from "@/components/VirtualList.scoped";
import { MEDIA_TYPES } from "@/constants/pageTypes.js";
import { createMalMedia } from "@/hooks/createMalMedia.js";
import { mediaEditNewerThan, searchPageCardStyle, setSearchPageCardStyle, token2 } from "@/state/globalState.js";
import { wrapToArray } from "@/utils/arrayUtils.js";
import { compactNumber } from "@/utils/formatUtils.js";
import { malPersonName, malStaffUrl } from "@/utils/malUtils.js";
import { fuse } from "@/utils/stringUtils.js";
import { DEFAULT_SORT, EntityMobileActiveQueries, EntitySearchControls } from "./EntitySearchControls.scoped.jsx";
import "./EntityPage.scoped.css";
import { PageMessage } from "@/components/PageMessage.scoped.jsx";

const LOADERS = Array(20).fill(0);

const parseTokens = tokens => {
  const included = new Set();
  const excluded = new Set();
  for (const token of tokens) {
    if (token[0] === "-") excluded.add(token.slice(1));
    else included.add(token);
  }
  return { included, excluded };
};
const passes = (value, { included, excluded }) => (!included.size || included.has(value)) && !excluded.has(value);

const addCount = (counts, value) => {
  if (value != null) counts[value] = (counts[value] || 0) + 1;
};

const releaseDate = ({ startDate }) => startDate?.year ? startDate.year * 10000 + (startDate.month || 0) * 100 + (startDate.day || 0) : undefined;

const compareNumbers = (a, b, reversed) => {
  if (a == null || b == null) return (a == null) - (b == null);
  return reversed ? a - b : b - a;
};

const SORT_COMPARES = {
  popularity: (a, b, reversed) => compareNumbers(a.popularity, b.popularity, reversed),
  averageScore: (a, b, reversed) => compareNumbers(a.averageScore, b.averageScore, reversed),
  favourites: (a, b, reversed) => compareNumbers(a.favourites, b.favourites, reversed),
  releaseDate: (a, b, reversed) => compareNumbers(releaseDate(a), releaseDate(b), reversed),
  title: (a, b, reversed) => a.title.userPreferred.localeCompare(b.title.userPreferred) * (reversed ? -1 : 1),
};

/**
 * MyAnimeList page of a character, staff member or studio with all of their media.
 * MyAnimeList gives all the media at once, so they are filtered and sorted here
 * @param {Object} props
 * @param {boolean} [props.typeSelect] Media can be anime and manga
 * @param {boolean} [props.characterFilters] Character role filter
 * @param {boolean} [props.staffFilters] Staff role filter
 * @param {string} props.cacheKey Key of the row heights
 * @param {boolean} props.loaded Header data has loaded
 * @param {boolean} props.loading
 * @param {string} [props.image]
 * @param {boolean} [props.logo] The image is a logo, so all of it is shown
 * @param {string} [props.name]
 * @param {string[]} [props.alternativeNames]
 * @param {number} [props.favourites]
 * @param {string} [props.malUrl]
 * @param {string} [props.websiteUrl]
 * @param {{ name: string, url: string }[]} [props.links]
 * @param {{ label: string, text: string }[]} [props.info]
 * @param {string} [props.description]
 * @param {{ person: Object, language: string }[]} [props.voiceActors]
 * @param {{ key: string, type: "anime"|"manga", media: Object, filterRoles: Iterable<string>, characterRole?: Object, staffRole?: Object }[]} [props.entries] Undefined while they are loading
 */
export function EntityPage(props) {
  const [searchParams] = useSearchParams();
  const [malMedia, detailsLoading, anilistLoading] = createMalMedia(() => props.entries);

  const filters = createMemo(() => ({
    q: decodeURIComponent(wrapToArray(searchParams.q).at(-1) || "").trim(),
    sort: searchParams.sort ? wrapToArray(searchParams.sort) : [DEFAULT_SORT],
    type: props.typeSelect ? MEDIA_TYPES.find(type => type.id === wrapToArray(searchParams.type).at(-1))?.id : undefined,
    role: wrapToArray(searchParams.role),
    format: wrapToArray(searchParams.format),
    status: wrapToArray(searchParams.status),
    season: wrapToArray(searchParams.season),
    year: wrapToArray(searchParams.year),
    genre: wrapToArray(searchParams.genre),
    onList: token2() ? wrapToArray(searchParams.onList).at(-1) : undefined,
    adult: wrapToArray(searchParams.age).at(-1) === "any",
  }));

  const [visibleEntries, setVisibleEntries] = createSignal([]);
  const [filterCounts, setFilterCounts] = createSignal({ role: {}, format: {}, status: {}, season: {}, year: {}, genre: {} });
  const [statusCounts, setStatusCounts] = createSignal({ listed: 0, missing: 0, total: 0 });
  const [shownPage, setShownPage] = createSignal();
  const resultsLoading = () => shownPage() !== props.cacheKey;

  createRenderEffect(() => {
    const { q, sort, type, onList, adult, ...values } = filters();
    const listStatuses = { listed: 0, missing: 0, total: 0, manga: {} };
    if (!props.entries) {
      setStatusCounts(listStatuses);
      return;
    }
    // The details change the order and hide adult media, so the cards are shown only after them. Shown cards stay until then
    const waitForCards = detailsLoading() || (onList && anilistLoading());

    const searchRegex = fuse(q);
    const roleFilter = parseTokens(values.role);
    const formatFilter = parseTokens(values.format);
    const statusFilter = parseTokens(values.status);
    const seasonFilter = parseTokens(values.season);
    const yearFilter = parseTokens(values.year);
    const genreFilter = parseTokens(values.genre);

    const medias = malMedia();
    const visible = [];
    const counts = { role: {}, format: {}, status: {}, season: {}, year: {}, genre: {} };

    for (const entry of props.entries) {
      const { media, modified } = medias.get(entry.key);
      if (type && entry.type !== type) continue;
      if (media.isAdult && !adult) continue;

      const edit = mediaEditNewerThan(media.id, modified);
      const listStatus = (edit === undefined ? media.mediaListEntry : edit)?.status;
      const year = media.seasonYear ?? media.startDate?.year;
      const roles = [...entry.filterRoles];
      const genres = media.genres || [];

      listStatuses.total++;
      if (listStatus) {
        listStatuses.listed++;
        addCount(listStatuses, listStatus);
        if (entry.type === "manga") addCount(listStatuses.manga, listStatus);
      } else if (!media.id) {
        listStatuses.missing++;
      }
      if (waitForCards) continue;

      for (const role of roles) addCount(counts.role, role);
      for (const genre of genres) addCount(counts.genre, genre);
      addCount(counts.format, media.format);
      addCount(counts.status, media.status);
      addCount(counts.season, media.season);
      addCount(counts.year, year);

      if (roleFilter.included.size && !roles.some(role => roleFilter.included.has(role))) continue;
      if (roles.some(role => roleFilter.excluded.has(role))) continue;
      if (!passes(media.format, formatFilter) || !passes(media.status, statusFilter)) continue;
      if (!passes(media.season, seasonFilter) || !passes(String(year), yearFilter)) continue;
      if (![...genreFilter.included].every(genre => genres.includes(genre)) || genres.some(genre => genreFilter.excluded.has(genre))) continue;
      if ((onList === "true" && !listStatus) || (onList === "false" && listStatus)) continue;
      if (searchRegex) {
        const texts = [media.title.userPreferred, entry.media.title];
        for (const { character } of entry.staffRole?.characters || []) texts.push(character.name.userPreferred);
        if (!searchRegex.test(texts.join(" "))) continue;
      }
      visible.push(entry);
    }

    if (waitForCards) {
      setStatusCounts(listStatuses);
      return;
    }

    visible.sort((a, b) => {
      const mediaA = medias.get(a.key).media;
      const mediaB = medias.get(b.key).media;
      for (const token of sort) {
        const reversed = token.endsWith(SORT_REVERSE_SUFFIX);
        const order = SORT_COMPARES[reversed ? token.slice(0, -SORT_REVERSE_SUFFIX.length) : token]?.(mediaA, mediaB, reversed);
        if (order) return order;
      }
      return SORT_COMPARES.title(mediaA, mediaB);
    });

    batch(() => {
      setVisibleEntries(visible);
      setFilterCounts(counts);
      setStatusCounts(listStatuses);
      setShownPage(props.cacheKey);
    });
  });

  const [resultList, setResultList] = createSignal();
  const mediaOf = entry => malMedia().get(entry.key)?.media;
  const modifiedOf = entry => malMedia().get(entry.key)?.modified;

  return (
    <ErrorBoundary fallback={<PageMessage>MyAnimeList page has crashed</PageMessage>}>
      <EntitySearchControls
        typeSelect={props.typeSelect}
        characterFilters={props.characterFilters}
        staffFilters={props.staffFilters}
        filters={filters()}
        counts={filterCounts()}
        entriesLoading={resultsLoading()}
        scrollTarget={resultList()}
      />
      <div class="entity-page">
        <Show when={props.loaded} fallback={
          <Show when={props.loading}>
            <div class="page-header">
              <div class="cover loader" classList={{ logo: props.logo }} />
            </div>
          </Show>
        }>
          <EntityHeader
            image={props.image}
            logo={props.logo}
            name={props.name}
            alternativeNames={props.alternativeNames}
            favourites={props.favourites}
            malUrl={props.malUrl}
            websiteUrl={props.websiteUrl}
            links={props.links}
            info={props.info}
            description={props.description}
          />
          <Show when={props.voiceActors?.length}>
            <VoiceActors voiceActors={props.voiceActors} />
          </Show>
        </Show>

        <Show when={token2() && (props.entries || props.loading || props.loaded)}>
          <div class="status-progress">
            <Show when={statusCounts().total} fallback={<div class="status-progress-loader" />}>
              <MediaStatusProgress alwaysShow counts={statusCounts()} missingLabel={anilistLoading() ? "Loading" : "No AniList data"} />
            </Show>
          </div>
        </Show>

        <EntityMobileActiveQueries filters={filters()} characterFilters={props.characterFilters} />

        <div class="results" ref={setResultList}>
          <Switch>
            <Match when={resultsLoading() && (props.entries || props.loading || props.loaded)}>
              <VirtualGrid each={LOADERS}>{() => <MediaCard />}</VirtualGrid>
            </Match>
            <Match when={resultsLoading()}>
              <p class="empty">Not found.</p>
            </Match>
            <Match when={!visibleEntries().length}>
              <p class="empty">
                <Show when={statusCounts().total} fallback="No media.">No media match the filters.</Show>
              </p>
            </Match>
            <Match when={searchPageCardStyle() === "rows"}>
              <VirtualList cacheKey={props.cacheKey} each={visibleEntries()}>{entry => (
                <MediaRowCard malLinks fetchListEntry media={mediaOf(entry)} modified={modifiedOf(entry)} showStatus showType characterRole={entry.characterRole} voiceActorLanguages={[]} staffRole={entry.staffRole} />
              )}</VirtualList>
            </Match>
            <Match when={true}>
              <VirtualGrid each={visibleEntries()}>{entry => (
                <MediaCard malLinks media={mediaOf(entry)} modified={modifiedOf(entry)} coverFadeIn showScore showStatus showHaltedStatus showAdult quickActions={!!mediaOf(entry)?.id} fetchListEntry hoverCard characterRole={entry.characterRole} voiceActorLanguages={[]} staffRole={entry.staffRole} />
              )}</VirtualGrid>
            </Match>
          </Switch>
        </div>
      </div>
    </ErrorBoundary>
  );
}

function EntityHeader(props) {
  const alternativeNames = () => (props.alternativeNames || []).filter(Boolean).join(", ");

  return (
    <div class="page-header">
      <img src={props.image} class="cover" classList={{ logo: props.logo }} alt="" />
      <div class="details">
        <div class="title-row">
          <div class="names">
            <h1>{props.name}</h1>
            <Show when={alternativeNames()}>
              <p class="alternative-names">{alternativeNames()}</p>
            </Show>
          </div>
          <div class="toolbar">
            <p class="favourites">
              <HeartIcon scoped class="heart" />
              <span class="visually-hidden">MyAnimeList favourites: </span>
              {compactNumber(props.favourites || 0)}
              <Tooltip placements={["bottom", "top"]}>MyAnimeList favourites</Tooltip>
            </p>
            <CardStyleToggle cardStyle={searchPageCardStyle()} setCardStyle={setSearchPageCardStyle} />
          </div>
        </div>
        <ul class="info">
          <For each={props.info}>{({ label, text }) => (
            <li><strong>{label}:</strong> {text}</li>
          )}</For>
          <li><Link external href={props.malUrl}>MyAnimeList</Link></li>
          <Show when={props.websiteUrl}>
            <li><Link external href={props.websiteUrl}>Website</Link></li>
          </Show>
          <For each={props.links}>{link => (
            <li><Link external href={link.url}>{link.name}</Link></li>
          )}</For>
        </ul>
        <Show when={props.description}>
          <div class="description">
            <ExpandableDescription text={props.description} />
          </div>
        </Show>
      </div>
    </div>
  );
}

function VoiceActors(props) {
  const japaneseFirst = createMemo(() => props.voiceActors.toSorted((a, b) => (b.language === "Japanese") - (a.language === "Japanese")));

  return (
    <section class="voice-actors">
      <h2>Voice actors</h2>
      <GridReelAutoFill scoped class="voice-actor-reel">
        <For each={japaneseFirst()}>{({ person, language }) => (
          <A scoped class="voice-actor" href={malStaffUrl(person)}>
            <img src={person.images.jpg.image_url} alt="" loading="lazy" />
            <span class="text">
              <span class="name line-clamp">{malPersonName(person.name)}</span>
              <span class="language">{language}</span>
            </span>
          </A>
        )}</For>
      </GridReelAutoFill>
    </section>
  );
}
