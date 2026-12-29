import { Button } from "@/components/ui/Button.scoped.jsx";
import { A, useParams, useSearchParams } from "@solidjs/router";
import { batch, createEffect, createMemo, createRenderEffect, createSignal, ErrorBoundary, For, onCleanup, Show, untrack } from "solid-js";
import "./EntitiesIndex.scoped.css";
import { capitalize, languageFromCountry } from "@/utils/formatUtils.js";
import { queries } from "@/api/api.js";
import { modes } from "@/constants/constants.js";
import { asserts, signals, arrayUtils } from "@/utils/utils.js";
import { debounce, leadingAndTrailing } from "@solid-primitives/scheduled";
import { LoaderCircle } from "@/components/LoaderCircle.scoped.jsx";
import { Tooltip } from "@/components/Tooltip.scoped";
import { createAnilistFetcher, createJsonGetFetcher, sendAnilistFetcher, sendFetcher } from "@/api/fetcherUtils.js";
import { getFetcherValueFromStorage, setFetcherValueToStorage } from "@/utils/storageUtils";
import { isTypeFunction } from "@/utils/functionUtils";
import { createCleanUpAbortController } from "@/utils/abortUtils";
import { useMediaInfo, useResponsive } from "@/state/providers";
import { voiceActorLanguages } from "@/state/globalState";
import { fuse } from "@/utils/stringUtils.js";
import { jikanCharacterUrl, jikanStaffUrl } from "@/utils/urlUtils.js";
import { FilterSearchInput, MobileFilters } from "@/components/filters/FilterLayout.scoped.jsx";
import { FilterSelect, SORT_REVERSE_SUFFIX } from "@/components/filters/FilterSelect.scoped.jsx";
import { CharacterRoleSelect } from "@/components/search/inputs/CharacterRoleSelect.jsx";
import { StaffRoleSelect } from "@/components/search/inputs/StaffRoleSelect.jsx";
import { VoiceActorLanguageSelect } from "@/components/search/inputs/VoiceActorLanguageSelect.jsx";
import { SortIcon, SourceIcon } from "@/assets/icons.jsx";
import { createPageLoading } from "@/state/pageHeight";
import { PageMessage } from "@/components/PageMessage.scoped.jsx";

const ANILIST_PAGE_SIZE = 25;

const SOURCE_OPTIONS = [
  { id: "anilist", description: "AniList" },
  { id: "mal", description: "MyAnimeList" },
];

const RELEVANCE_SORT = { id: "relevance", description: "Relevance", type: "order" };
const NAME_SORT = { id: "name", description: "Name", type: "alphabetic" };
const FAVOURITES_SORT = { id: "favourites", description: "Favourites", type: "numeric" };

const SORT_COMPARES = {
  relevance: (a, b, reversed) => (a.index - b.index) * (reversed ? -1 : 1),
  name: (a, b, reversed) => a.name.localeCompare(b.name) * (reversed ? -1 : 1),
  favourites: (a, b, reversed) => (reversed ? a.favourites - b.favourites : b.favourites - a.favourites),
};

const sameValues = (a, b) => a?.length === b?.length && !!a?.every((value, i) => value === b[i]);

const splitTokens = tokens => {
  const included = new Set();
  const excluded = new Set();
  for (const token of tokens) {
    if (token[0] === "-") excluded.add(token.slice(1));
    else included.add(token);
  }
  return { included, excluded };
};

const passesTokens = (values, { included, excluded }) => {
  if (included.size && !values.some(value => included.has(value))) return false;
  return !values.some(value => excluded.has(value));
};

const sortEntries = (entries, sortTokens) => {
  const sorts = sortTokens.map(token => {
    const reversed = token.endsWith(SORT_REVERSE_SUFFIX);
    return { compare: SORT_COMPARES[reversed ? token.slice(0, -SORT_REVERSE_SUFFIX.length) : token], reversed };
  }).filter(sort => sort.compare);

  return entries.sort((a, b) => {
    for (const sort of sorts) {
      const result = sort.compare(a, b, sort.reversed);
      if (result) return result;
    }
    return a.index - b.index;
  });
};

const staffRoleGroup = role => role.replace(/\s*\(.*\)\s*$/, "");

// Saved languages that the media doesn't have are skipped, so the selection isn't lost on media without them
function createShownVoiceActorLanguages(languageCounts) {
  const { anilistData } = useMediaInfo();
  const [shownLanguages, setShownLanguages] = createSignal([]);

  createEffect(() => {
    const counts = languageCounts();
    let languages = voiceActorLanguages().filter(language => counts[language]);
    if (!languages.length) {
      const originLanguage = languageFromCountry(anilistData()?.data.data.Media.countryOfOrigin);
      if (counts[originLanguage]) languages = [originLanguage];
      else languages = counts.Japanese ? ["Japanese"] : Object.keys(counts).slice(0, 1);
    }
    setShownLanguages(current => sameValues(current, languages) ? current : languages);
  });

  return shownLanguages;
}

export function AnimeCharacters() {
  return (
    <Characters type="anime" />
  );
}

export function MangaCharacters() {
  return (
    <Characters type="manga" />
  );
}

export function AnimeStaff() {
  return (
    <Staff malSource />
  );
}

export function MangaStaff() {
  return (
    <Staff />
  );
}

function Characters(props) {
  const { anilistData } = useMediaInfo();
  const [searchParams] = useSearchParams();
  const idMal = () => anilistData()?.data.data.Media.idMal;

  return (
    <ErrorBoundary fallback={<PageMessage>Characters page error</PageMessage>}>
      <div class="entities-page">
        <Show when={searchParams.source === "mal"} fallback={<CharactersReel idMal={idMal()} type={props.type} />}>
          <Show when={idMal()} fallback={<NoMalEntry loaded={!!anilistData()} />}>
            <MalCharacters idMal={idMal()} type={props.type} />
          </Show>
        </Show>
      </div>
    </ErrorBoundary>
  );
}

function Staff(props) {
  const { anilistData } = useMediaInfo();
  const [searchParams] = useSearchParams();
  const idMal = () => props.malSource ? anilistData()?.data.data.Media.idMal : undefined;

  return (
    <ErrorBoundary fallback={<PageMessage>Staff page error</PageMessage>}>
      <div class="entities-page">
        <Show when={props.malSource && searchParams.source === "mal"} fallback={<AnilistStaff idMal={idMal()} />}>
          <Show when={idMal()} fallback={<NoMalEntry loaded={!!anilistData()} />}>
            <MalStaff idMal={idMal()} />
          </Show>
        </Show>
      </div>
    </ErrorBoundary>
  );
}

function NoMalEntry(props) {
  return (
    <Show when={props.loaded}>
      <p class="empty">This media has no MyAnimeList entry.</p>
    </Show>
  );
}

/**
 * @param {Object} props
 * @param {HTMLElement} [props.scrollTarget]
 * @param {boolean} [props.characterFilters] Character role and voice actor language filters, instead of the staff role filter
 * @param {Object} props.roleCounts
 * @param {Object} [props.languageCounts] Use with characterFilters
 * @param {string[]} [props.languages] Languages of the voice actors shown on the cards. Use with characterFilters
 * @param {boolean} [props.favouritesSort] Data has favourite counts to sort by
 * @param {boolean} [props.sourceSelect] Data can also be loaded from MyAnimeList
 * @param {number} props.visibleCount
 * @param {number} props.totalCount
 * @param {boolean} [props.incomplete] Not every page is loaded yet
 * @param {string} props.title Heading of the list, for example "Characters"
 * @param {string} props.noun Plural name of the entries, for example "characters"
 */
function EntityFilters(props) {
  const { isMobilLarge } = useResponsive();
  const [searchParams] = useSearchParams();
  const totalText = () => props.totalCount + (props.incomplete ? "+" : "");
  const filterCount = () => arrayUtils.wrapToArray(searchParams.role).length + (searchParams.source === "mal" ? 1 : 0);

  return (
    <div class="filters">
      <div class="header">
        <h2>{props.title}</h2>
        <p class="count">
          <Show when={props.visibleCount !== props.totalCount} fallback={`${totalText()} ${props.noun}`}>
            {props.visibleCount} of {totalText()} {props.noun}
          </Show>
        </p>
      </div>
      <Show when={isMobilLarge()} fallback={
        <>
          <FilterSearchInput scrollTarget={props.scrollTarget} />
          <EntitySelects {...props} />
        </>
      }>
        <MobileFilters search={<FilterSearchInput scrollTarget={props.scrollTarget} />} filterCount={filterCount()}>
          <EntitySelects {...props} />
        </MobileFilters>
      </Show>
    </div>
  );
}

function EntitySelects(props) {
  const [searchParams, setSearchParams] = useSearchParams();
  const updateSearchParams = params => setSearchParams(params, { replace: true });
  const sortOptions = () => props.favouritesSort ? [RELEVANCE_SORT, NAME_SORT, FAVOURITES_SORT] : [RELEVANCE_SORT, NAME_SORT];
  const sortValues = () => searchParams.sort ? arrayUtils.wrapToArray(searchParams.sort) : [RELEVANCE_SORT.id];

  return (
    <div class="selects">
      <Show when={props.sourceSelect}>
        <FilterSelect param="source" radio autoClose noEscapeCancel defaultValue="anilist" each={SOURCE_OPTIONS} value={[searchParams.source === "mal" ? "mal" : "anilist"]} icon={<SourceIcon />} button="Source" tooltip="Site the list is loaded from. MyAnimeList often lists more characters and staff" setSearchParams={updateSearchParams} />
      </Show>
      <Show when={props.characterFilters} fallback={<StaffRoleSelect counts={props.roleCounts} />}>
        <CharacterRoleSelect counts={props.roleCounts} />
        <Show when={props.languages.length}>
          <VoiceActorLanguageSelect counts={props.languageCounts} languages={props.languages} />
        </Show>
      </Show>
      <FilterSelect param="sort" sort noEscapeCancel defaultValue={RELEVANCE_SORT.id} each={sortOptions()} value={sortValues()} icon={<SortIcon />} button="Sort" tooltip="Order of the list. Click a sort again to reverse it, hold Ctrl to sort by multiple fields" setSearchParams={updateSearchParams} />
    </div>
  );
}

function updateCacheMap(start, end, cacheMap, entries) {
  for (let i = start; i <= end; i++) {
    cacheMap[entries[i].id] = i;
  }

  return cacheMap;
}

function CharactersReel(props) {
  const params = useParams();
  const [pagelessCacheLoading, setPagelessCacheLoading] = createSignal(false);
  createPageLoading(() => pagelessCacheLoading());
  const [pagelessCacheData, setPagelessCacheData] = createSignal(undefined, { equals: false });

  createRenderEffect(async () => {
    setPagelessCacheLoading(true);
    const pagelessFetcher = createAnilistFetcher(queries.anilistCharacters, { id: params.id, page: "pageless"});
    const data = await getFetcherValueFromStorage(pagelessFetcher, null, { sessionCache: false });

    batch(() => {
      if (data) setPagelessCacheData(data);
      else {
        setPagelessCacheData({
          data: null,
          name: "Anilist characters pageless",
          expires: new Date().setHours(24 * 356),
          modified: new Date(),
          cacheKey: pagelessFetcher.cacheKey
        });
      }
      setPagelessCacheLoading(false);
    });
  });

  const mutateCache = mutate => {
    if (isTypeFunction(mutate)) mutate = mutate(untrack(pagelessCacheData));
    setFetcherValueToStorage(mutate, { sessionCache: false });
  };

  const updateCache = (onePageRes, pagelessFetcher) => {
    if (!onePageRes.data.data.Media.characters.edges?.length) return;
    if (pagelessFetcher.cacheKey !== pagelessCacheData().cacheKey) return;

    setPagelessCacheData(pagelessRes => {
      try {
        if (!pagelessRes?.data?.items?.length) {
          pagelessRes.data = {
            items: onePageRes.data.data.Media.characters.edges,
            indices: updateCacheMap(0, onePageRes.data.data.Media.characters.edges.length - 1, {}, onePageRes.data.data.Media.characters.edges),
          };
          return pagelessRes;
        }

        for (let i = 0; i < onePageRes.data.data.Media.characters.edges.length; i++) {
          const character = onePageRes.data.data.Media.characters.edges[i];
          const newIndex = i + (onePageRes.data.data.Media.characters.pageInfo.currentPage - 1) * onePageRes.data.data.Media.characters.pageInfo.perPage;
          const cacheIndex = pagelessRes.data.indices[character.id];
          if (character.id in pagelessRes.data.indices) {
            if (cacheIndex < newIndex) {
              for (let j = cacheIndex; j < newIndex; j++) {
                pagelessRes.data.items[j] = pagelessRes.data.items[j + 1];
              }
            } else if (cacheIndex > newIndex) {
              for (let j = newIndex; j > cacheIndex; j--) {
                pagelessRes.data.items[j] = pagelessRes.data.items[j - 1];
              }
            }

            pagelessRes.data.items[newIndex] = character;
            updateCacheMap(Math.min(newIndex, cacheIndex), Math.max(newIndex, cacheIndex), pagelessRes.data.indices, pagelessRes.data.items);
          } else {
            // New id added
            pagelessRes.data.items.splice(newIndex, 0, character);
            updateCacheMap(newIndex, pagelessRes.data.items.length - 1, pagelessRes.data.indices, pagelessRes.data.items);
          }
        }

        return pagelessRes;
      } finally {
        mutateCache(pagelessRes);
      }
    });
  }

  const [isDebug, setIsDebug] = signals.debug();

  return (
    <Show when={!pagelessCacheLoading()}>
      <Show when={modes.debug}>
        <Button onClick={() => setIsDebug(s => !s)}>debug: {"" + isDebug()}</Button>
      </Show>
      <CharactersPage cache={pagelessCacheData()?.data?.items || []} updateCache={updateCache} isDebug={isDebug()} idMal={props.idMal} type={props.type} />
    </Show>
  );
}

function CharactersPage(props) {
  const params = useParams();
  const { anilistData } = useMediaInfo();
  const [searchParams] = useSearchParams();
  const searchRegex = createMemo(() => fuse(decodeURIComponent(arrayUtils.wrapToArray(searchParams.q).at(-1) || "").trim()));
  const roleValues = createMemo(() => arrayUtils.wrapToArray(searchParams.role));
  const sortValues = createMemo(() => searchParams.sort ? arrayUtils.wrapToArray(searchParams.sort) : [RELEVANCE_SORT.id]);
  const [page, setPage] = createSignal(props.cache.length ? undefined : 1);
  const [anilistCharactersLoading, setAnilistCharactersLoading] = createSignal(false);
  const [anilistCharactersData, setAnilistCharactersData] = createSignal(undefined, { equals: false });
  const anilistCharactersController = createCleanUpAbortController();
  let anilistCharactersFetcher;
  createEffect(() => {
    const signal = anilistCharactersController.abortAndRenew();

    const { id } = params;
    const p = page();
    if (!id || !p) return;

    const pagelessFetcher = createAnilistFetcher(queries.anilistCharacters, { id, page: "pageless"});
    anilistCharactersFetcher = createAnilistFetcher(queries.anilistCharacters, { id, page: p }, signal);

    sendAnilistFetcher(anilistCharactersFetcher, {
      name: "Anilist characters",
      cache: null,
      debug: props.isDebug,
      active: (_, settings) => !settings.debug,
      onFetch: () => anilistCharactersController.disable(),
      onStart: () => setAnilistCharactersLoading(true),
      onStop: () => setAnilistCharactersLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== anilistCharactersFetcher.cacheKey) return;
        setAnilistCharactersData(res.data.data.Media);

        if (!res.data.data.Media.characters.edges.length) return;
        asserts.assertTruthy(ANILIST_PAGE_SIZE === res.data.data.Media.characters.pageInfo.perPage, "Page count is wrong");
        freshPages.add(res.data.data.Media.characters.pageInfo.currentPage);

        props.updateCache(res, pagelessFetcher);
        updatePage();
      }
    });
  });

  const hasNextPage = createMemo(prev => prev && !(anilistCharactersData()?.characters.pageInfo.hasNextPage === false), true);

  const [visibleCharacters, setVisibleCharacters] = createSignal([]);
  const [roleCounts, setRoleCounts] = createSignal({});
  const [languageCounts, setLanguageCounts] = createSignal({});
  const shownLanguages = createShownVoiceActorLanguages(languageCounts);

  const previewCharacters = createMemo(() => {
    const media = anilistData()?.data.data.Media;
    if (media?.id != params.id || !media.characterPreview) return [];
    return media.characterPreview.edges.map(edge => ({ ...edge, voiceActorRoles: edge.voiceActors.map(voiceActor => ({ voiceActor })) }));
  });
  const characterEdges = () => props.cache.length ? props.cache : previewCharacters();

  createRenderEffect(() => {
    const regex = searchRegex();
    const roleFilter = splitTokens(roleValues());
    const languages = new Set(shownLanguages());
    const roles = {};
    const languageCount = {};
    const visible = [];

    characterEdges().forEach((edge, index) => {
      const role = edge.role.toLowerCase();
      roles[role] = (roles[role] || 0) + 1;

      const edgeLanguages = new Set();
      const actorRoles = [];
      for (const actorRole of edge.voiceActorRoles) {
        edgeLanguages.add(actorRole.voiceActor.language);
        if (languages.has(actorRole.voiceActor.language)) actorRoles.push(actorRole);
      }
      for (const language of edgeLanguages) languageCount[language] = (languageCount[language] || 0) + 1;

      if (!passesTokens([role], roleFilter)) return;
      if (regex && !regex.test([edge.node.name.userPreferred, edge.name, ...actorRoles.map(actorRole => actorRole.voiceActor.name.userPreferred)].join(" "))) return;
      visible.push({ edge, actorRoles, index, name: edge.node.name.userPreferred, page: Math.floor(index / ANILIST_PAGE_SIZE) + 1 });
    });

    setRoleCounts(roles);
    setLanguageCounts(languageCount);
    setVisibleCharacters(sortEntries(visible, sortValues()));
  });

  const showMalFallback = () => !!searchRegex() && !!props.idMal && !visibleCharacters().length && !hasNextPage() && !anilistCharactersLoading();

  const freshPages = new Set();
  const triggerPage = leadingAndTrailing(debounce, num => !anilistCharactersLoading() && setPage(num), 1000);

  function updatePage() {
    const nextPage = getPageNumberByScrollPosition();
    if (nextPage) {
      triggerPage(nextPage);
    }
  }

  function getPageNumberByScrollPosition() {
    const nextPage = untrack(hasNextPage);
    const pageCount = Math.ceil(props.cache.length / ANILIST_PAGE_SIZE);
    // Filters can hide the cards of the last page, so the end of the list counts as the last page
    const lastPageVisible = pageCount > 0 && (visiblePages.has(pageCount) || listEndVisible);

    if (lastPageVisible && !freshPages.has(pageCount)) {
      return pageCount;
    } else if (lastPageVisible && nextPage && freshPages.has(pageCount)) {
      return pageCount + 1;
    } else {
      const notFreshPages = [...visiblePages.difference(freshPages)].sort((a, b) => b - a);

      if (!notFreshPages.length) {
        return;
      }

      return arrayUtils.atPercent(notFreshPages, .5);
    }
  }

  const [pageSection, setPageSection] = createSignal();
  let listEnd;
  let listEndVisible = false;
  const visiblePages = new Set();
  const intersectionCallback = (entries) => {
    for (const entry of entries) {
      if (entry.target === listEnd) {
        listEndVisible = entry.isIntersecting;
        continue;
      }

      const page = parseInt(entry.target.dataset.page);
      asserts.assertTruthy(Number.isInteger(page));

      if (entry.isIntersecting) {
        visiblePages.add(page);
      } else {
        visiblePages.delete(page);
      }
    }

    updatePage();
  };

  const intersectionObserver = new IntersectionObserver(intersectionCallback, { rootMargin: "500px" });
  onCleanup(() => intersectionObserver.disconnect());

  const ageQuery = () => anilistData()?.data.data.Media.isAdult ? "?age=any" : "";

  return (
    <section class="entities-list" ref={setPageSection}>
      <EntityFilters
        scrollTarget={pageSection()}
        characterFilters
        roleCounts={roleCounts()}
        languageCounts={languageCounts()}
        languages={shownLanguages()}
        sourceSelect={!!props.idMal}
        visibleCount={visibleCharacters().length}
        totalCount={characterEdges().length}
        incomplete={hasNextPage() && characterEdges().length > 0}
        title="Characters"
        noun="characters"
      />
      <ol class="entity-grid">
        <For each={visibleCharacters()}>{character => (
          <Show when={character.actorRoles.length} fallback={
            <EntityCard
              href={"/ani/character/" + character.edge.node.id + ageQuery()}
              image={character.edge.node.image.large}
              name={character.name}
              detail={capitalize(character.edge.role)}
              alt="Character"
              page={character.page}
              intersectionObserver={intersectionObserver}
            />
          }>
            <For each={character.actorRoles}>{actorRole => (
              <EntityCard
                href={"/ani/character/" + character.edge.node.id + ageQuery()}
                image={character.edge.node.image.large}
                name={character.name}
                detail={capitalize(character.edge.role)}
                alt="Character"
                actorHref={"/ani/staff/" + actorRole.voiceActor.id + ageQuery()}
                actorImage={actorRole.voiceActor.image.large}
                actorName={actorRole.voiceActor.name.userPreferred}
                actorNotes={actorRole.roleNotes}
                actorDetail={actorRole.dubGroup ? `${actorRole.voiceActor.language} (${actorRole.dubGroup})` : actorRole.voiceActor.language}
                page={character.page}
                intersectionObserver={intersectionObserver}
              />
            )}</For>
          </Show>
        )}</For>
      </ol>
      <div class="list-end" ref={elem => {
        listEnd = elem;
        intersectionObserver.observe(elem);
      }} />
      <Show when={anilistCharactersLoading() && page() > Math.ceil(props.cache.length / ANILIST_PAGE_SIZE) && props.cache.length}>
        <LoaderCircle scoped class="loader-circle">
          <Tooltip placements={["bottom", "top"]}>Loading characters</Tooltip>
        </LoaderCircle>
      </Show>
      <Show when={showMalFallback()} fallback={
        <Show when={!visibleCharacters().length && props.cache.length && !hasNextPage()}>
          <p class="empty">No characters match the filters.</p>
        </Show>
      }>
        <MalCharacters idMal={props.idMal} type={props.type} fallback />
      </Show>
    </section>
  );
}

/**
 * @param {Object} props
 * @param {number} props.idMal
 * @param {"anime" | "manga"} props.type
 * @param {boolean} [props.fallback] Shown below the AniList list when the search finds nothing there. Hides the filters, but uses their values
 */
function MalCharacters(props) {
  const [searchParams] = useSearchParams();
  const searchRegex = createMemo(() => fuse(decodeURIComponent(arrayUtils.wrapToArray(searchParams.q).at(-1) || "").trim()));
  const roleValues = createMemo(() => arrayUtils.wrapToArray(searchParams.role));
  const sortValues = createMemo(() => searchParams.sort ? arrayUtils.wrapToArray(searchParams.sort) : [RELEVANCE_SORT.id]);
  const [malCharactersLoading, setMalCharactersLoading] = createSignal(false);
  const [malCharactersData, setMalCharactersData] = createSignal(undefined, { equals: false });
  createPageLoading(() => malCharactersLoading() && !malCharactersData());
  const malCharactersController = createCleanUpAbortController();
  let malCharactersFetcher;
  createEffect(() => {
    const signal = malCharactersController.abortAndRenew();
    malCharactersFetcher = createJsonGetFetcher(queries.myAnimeListMediaCharactersById, { id: props.idMal, type: props.type }, signal);

    sendFetcher(malCharactersFetcher, {
      name: "Jikan characters",
      onFetch: () => malCharactersController.disable(),
      onStart: () => setMalCharactersLoading(true),
      onStop: () => setMalCharactersLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === malCharactersFetcher.cacheKey) setMalCharactersData(res.data.data);
      }
    });
  });

  const [visibleCharacters, setVisibleCharacters] = createSignal([]);
  const [roleCounts, setRoleCounts] = createSignal({});
  const [languageCounts, setLanguageCounts] = createSignal({});
  const shownLanguages = createShownVoiceActorLanguages(languageCounts);

  createRenderEffect(() => {
    const regex = searchRegex();
    const roleFilter = splitTokens(roleValues());
    const languages = new Set(shownLanguages());
    const roles = {};
    const languageCount = {};
    const visible = [];

    malCharactersData()?.forEach((entry, index) => {
      const role = entry.role.toLowerCase();
      roles[role] = (roles[role] || 0) + 1;

      const voiceActors = [];
      for (const voiceActor of entry.voice_actors || []) {
        languageCount[voiceActor.language] = (languageCount[voiceActor.language] || 0) + 1;
        if (languages.has(voiceActor.language)) voiceActors.push(voiceActor);
      }

      if (!passesTokens([role], roleFilter)) return;
      if (regex && !regex.test([entry.character.name, ...voiceActors.map(voiceActor => voiceActor.person.name)].join(" "))) return;
      visible.push({ entry, voiceActors, index, name: entry.character.name, favourites: entry.favorites || 0 });
    });

    setRoleCounts(roles);
    setLanguageCounts(languageCount);
    setVisibleCharacters(sortEntries(visible, sortValues()));
  });

  const [pageSection, setPageSection] = createSignal();
  const totalCount = () => malCharactersData()?.length || 0;

  return (
    <section class="entities-list" ref={setPageSection}>
      <Show when={props.fallback} fallback={
        <EntityFilters
          scrollTarget={pageSection()}
          characterFilters
          favouritesSort
          sourceSelect
          roleCounts={roleCounts()}
          languageCounts={languageCounts()}
          languages={shownLanguages()}
          visibleCount={visibleCharacters().length}
          totalCount={totalCount()}
          title="Characters"
          noun="characters"
        />
      }>
        <h2 class="fallback-title">
          <Show when={malCharactersData()} fallback="No AniList characters match the search. Searching MyAnimeList...">
            No AniList characters match the search. Results from MyAnimeList:
          </Show>
        </h2>
      </Show>
      <MalCharacterList characters={visibleCharacters()} />
      <Show when={malCharactersLoading() && !malCharactersData()}>
        <LoaderCircle scoped class="loader-circle">
          <Tooltip placements={["bottom", "top"]}>Loading characters</Tooltip>
        </LoaderCircle>
      </Show>
      <Show when={malCharactersData() && !visibleCharacters().length}>
        <p class="empty">
          <Show when={totalCount()} fallback="No characters.">No characters match the filters.</Show>
        </p>
      </Show>
    </section>
  );
}

function MalCharacterList(props) {
  return (
    <ol class="entity-grid">
      <For each={props.characters}>{character => (
        <Show when={character.voiceActors.length} fallback={
          <EntityCard
            href={jikanCharacterUrl(character.entry.character)}
            image={character.entry.character.images.webp.image_url}
            name={character.name}
            detail={character.entry.role}
            alt="Character"
          />
        }>
          <For each={character.voiceActors}>{voiceActor => (
            <EntityCard
              href={jikanCharacterUrl(character.entry.character)}
              image={character.entry.character.images.webp.image_url}
              name={character.name}
              detail={character.entry.role}
              alt="Character"
              actorHref={jikanStaffUrl(voiceActor.person)}
              actorImage={voiceActor.person.images.jpg.image_url}
              actorName={voiceActor.person.name}
              actorDetail={voiceActor.language}
            />
          )}</For>
        </Show>
      )}</For>
    </ol>
  );
}

function AnilistStaff(props) {
  const params = useParams();
  const { anilistData } = useMediaInfo();
  const [searchParams] = useSearchParams();
  const searchRegex = createMemo(() => fuse(decodeURIComponent(arrayUtils.wrapToArray(searchParams.q).at(-1) || "").trim()));
  const roleValues = createMemo(() => arrayUtils.wrapToArray(searchParams.role));
  const sortValues = createMemo(() => searchParams.sort ? arrayUtils.wrapToArray(searchParams.sort) : [RELEVANCE_SORT.id]);
  const [staffPage, setStaffPage] = createSignal(1);
  const [anilistStaffPages, setAnilistStaffPages] = createSignal([], { equals: false });
  const [anilistStaffLoading, setAnilistStaffLoading] = createSignal(false);
  const [hasNextStaffPage, setHasNextStaffPage] = createSignal(true);

  createRenderEffect(() => {
    params.id;
    batch(() => {
      setStaffPage(1);
      setAnilistStaffPages([]);
      setHasNextStaffPage(true);
    });
  });

  createPageLoading(() => anilistStaffLoading());
  const anilistStaffController = createCleanUpAbortController();
  createEffect(() => {
    const signal = anilistStaffController.abortAndRenew();
    const id = params.id;
    const page = staffPage();
    const fetcher = createAnilistFetcher(queries.anilistStaff, { id, page }, signal);

    sendAnilistFetcher(fetcher, {
      name: "Anilist medias staff",
      onFetch: () => anilistStaffController.disable(),
      onStart: () => setAnilistStaffLoading(true),
      onStop: () => {
        if (id !== params.id) return;
        setAnilistStaffLoading(false);
        loadNextPageIfListEndVisible();
      },
      setValue: res => {
        if (id !== params.id) return;
        const staff = res.data.data.Media.staff;
        batch(() => {
          setAnilistStaffPages(pages => {
            pages[staff.pageInfo.currentPage - 1] = staff.edges;
            return pages;
          });
          if (staff.pageInfo.currentPage === untrack(staffPage)) setHasNextStaffPage(staff.pageInfo.hasNextPage);
        });
      }
    });
  });

  let listEndVisible = false;
  const loadNextPageIfListEndVisible = () => {
    if (!listEndVisible || anilistStaffLoading() || !hasNextStaffPage()) return;
    if (!anilistStaffPages()[staffPage() - 1]) return;
    setStaffPage(page => page + 1);
  };

  const listEndObserver = new IntersectionObserver(([entry]) => {
    listEndVisible = entry.isIntersecting;
    loadNextPageIfListEndVisible();
    // A list end above the screen also counts, so returning to the middle of the list loads all the pages before it
  }, { rootMargin: "1000000px 0px 800px" });
  onCleanup(() => listEndObserver.disconnect());

  const [visibleStaff, setVisibleStaff] = createSignal([]);
  const [roleCounts, setRoleCounts] = createSignal({});
  const [totalCount, setTotalCount] = createSignal(0);

  const previewStaff = () => {
    const media = anilistData()?.data.data.Media;
    return media?.id == params.id ? media.staffPreview?.edges : undefined;
  };

  createRenderEffect(() => {
    const regex = searchRegex();
    const roleFilter = splitTokens(roleValues());
    const roles = {};
    const visible = [];
    let index = 0;

    for (const edges of anilistStaffPages()[0] ? anilistStaffPages() : [previewStaff()]) {
      for (const edge of edges || []) {
        const roleGroup = staffRoleGroup(edge.role);
        roles[roleGroup] = (roles[roleGroup] || 0) + 1;
        index++;

        if (!passesTokens([roleGroup], roleFilter)) continue;
        if (regex && !regex.test(edge.node.name.userPreferred + " " + edge.role)) continue;
        visible.push({ edge, index, name: edge.node.name.userPreferred });
      }
    }

    setRoleCounts(roles);
    setTotalCount(index);
    setVisibleStaff(sortEntries(visible, sortValues()));
  });

  const showMalFallback = () => !!searchRegex() && !!props.idMal && !visibleStaff().length && !hasNextStaffPage() && !anilistStaffLoading();
  const ageQuery = () => anilistData()?.data.data.Media.isAdult ? "?age=any" : "";

  const [pageSection, setPageSection] = createSignal();

  return (
    <section class="entities-list" ref={setPageSection}>
      <EntityFilters
        scrollTarget={pageSection()}
        roleCounts={roleCounts()}
        sourceSelect={!!props.idMal}
        visibleCount={visibleStaff().length}
        totalCount={totalCount()}
        incomplete={hasNextStaffPage() && totalCount() > 0}
        title="Staff"
        noun="staff"
      />
      <ol class="entity-grid">
        <For each={visibleStaff()}>{staff => (
          <EntityCard
            href={"/ani/staff/" + staff.edge.node.id + ageQuery()}
            image={staff.edge.node.image.large}
            name={staff.name}
            detail={staff.edge.role}
            alt="Staff"
          />
        )}</For>
      </ol>
      <div class="list-end" ref={elem => listEndObserver.observe(elem)} />
      <Show when={anilistStaffLoading()}>
        <LoaderCircle scoped class="loader-circle">
          <Tooltip placements={["bottom", "top"]}>Loading staff</Tooltip>
        </LoaderCircle>
      </Show>
      <Show when={showMalFallback()} fallback={
        <Show when={!visibleStaff().length && !hasNextStaffPage() && !anilistStaffLoading()}>
          <p class="empty">
            <Show when={totalCount()} fallback="No staff.">No staff match the filters.</Show>
          </p>
        </Show>
      }>
        <MalStaff idMal={props.idMal} fallback />
      </Show>
    </section>
  );
}

/**
 * @param {Object} props
 * @param {number} props.idMal
 * @param {boolean} [props.fallback] Shown below the AniList list when the search finds nothing there. Hides the filters, but uses their values
 */
function MalStaff(props) {
  const [searchParams] = useSearchParams();
  const searchRegex = createMemo(() => fuse(decodeURIComponent(arrayUtils.wrapToArray(searchParams.q).at(-1) || "").trim()));
  const roleValues = createMemo(() => arrayUtils.wrapToArray(searchParams.role));
  const sortValues = createMemo(() => searchParams.sort ? arrayUtils.wrapToArray(searchParams.sort) : [RELEVANCE_SORT.id]);
  const [malStaffLoading, setMalStaffLoading] = createSignal(false);
  const [malStaffData, setMalStaffData] = createSignal(undefined, { equals: false });
  createPageLoading(() => malStaffLoading() && !malStaffData());
  const malStaffController = createCleanUpAbortController();
  let malStaffFetcher;
  createEffect(() => {
    const signal = malStaffController.abortAndRenew();
    malStaffFetcher = createJsonGetFetcher(queries.myAnimeListAnimeStaffById, { id: props.idMal }, signal);

    sendFetcher(malStaffFetcher, {
      name: "Jikan staff",
      onFetch: () => malStaffController.disable(),
      onStart: () => setMalStaffLoading(true),
      onStop: () => setMalStaffLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === malStaffFetcher.cacheKey) setMalStaffData(res.data.data);
      }
    });
  });

  const [visibleStaff, setVisibleStaff] = createSignal([]);
  const [roleCounts, setRoleCounts] = createSignal({});

  createRenderEffect(() => {
    const regex = searchRegex();
    const roleFilter = splitTokens(roleValues());
    const roles = {};
    const visible = [];

    malStaffData()?.forEach((entry, index) => {
      for (const position of entry.positions) roles[position] = (roles[position] || 0) + 1;

      if (!passesTokens(entry.positions, roleFilter)) return;
      if (regex && !regex.test(entry.person.name + " " + entry.positions.join(" "))) return;
      visible.push({ entry, index, name: entry.person.name });
    });

    setRoleCounts(roles);
    setVisibleStaff(sortEntries(visible, sortValues()));
  });

  const [pageSection, setPageSection] = createSignal();
  const totalCount = () => malStaffData()?.length || 0;

  return (
    <section class="entities-list" ref={setPageSection}>
      <Show when={props.fallback} fallback={
        <EntityFilters
          scrollTarget={pageSection()}
          sourceSelect
          roleCounts={roleCounts()}
          visibleCount={visibleStaff().length}
          totalCount={totalCount()}
          title="Staff"
          noun="staff"
        />
      }>
        <h2 class="fallback-title">
          <Show when={malStaffData()} fallback="No AniList staff match the search. Searching MyAnimeList...">
            No AniList staff match the search. Results from MyAnimeList:
          </Show>
        </h2>
      </Show>
      <ol class="entity-grid">
        <For each={visibleStaff()}>{staff => (
          <EntityCard
            href={jikanStaffUrl(staff.entry.person)}
            image={staff.entry.person.images.jpg.image_url}
            name={staff.name}
            detail={staff.entry.positions.join(", ")}
            alt="Staff"
          />
        )}</For>
      </ol>
      <Show when={malStaffLoading() && !malStaffData()}>
        <LoaderCircle scoped class="loader-circle">
          <Tooltip placements={["bottom", "top"]}>Loading staff</Tooltip>
        </LoaderCircle>
      </Show>
      <Show when={malStaffData() && !visibleStaff().length}>
        <p class="empty">
          <Show when={totalCount()} fallback="No staff.">No staff match the filters.</Show>
        </p>
      </Show>
    </section>
  );
}

/**
 * @param {Object} props
 * @param {string} props.href
 * @param {string} props.image
 * @param {string} props.name
 * @param {string} props.detail
 * @param {string} props.alt
 * @param {string} [props.actorHref] Voice actor on the right side of the card
 * @param {string} [props.actorImage]
 * @param {string} [props.actorName]
 * @param {string} [props.actorDetail]
 * @param {string} [props.actorNotes]
 * @param {number} [props.page] AniList page of the entry, observed to refresh the page when it is visible
 * @param {IntersectionObserver} [props.intersectionObserver] Use with page
 */
function EntityCard(props) {
  const observe = elem => props.intersectionObserver?.observe(elem);

  return (
    <li ref={observe} attr:data-page={props.page} class="entity">
      <A scoped href={props.href} class="entity-left">
        <img class="entity-image" src={props.image} alt={props.alt} />
        <div class="content">
          <p class="line-clamp">{props.name}</p>
          <p>{props.detail}</p>
        </div>
      </A>
      <Show when={props.actorHref}>
        <A scoped href={props.actorHref} class="entity-right">
          <div class="content">
            <Show when={props.actorNotes} fallback={
              <p class="line-clamp">{props.actorName}</p>
            }>
              <p class="line-clamp small">{props.actorName}</p>
              <span class="role-notes">({props.actorNotes})</span>
            </Show>
            <p class="voice-actor-language">{props.actorDetail}</p>
          </div>
          <img class="entity-image" src={props.actorImage} alt="Voice actor" />
        </A>
      </Show>
    </li>
  );
}
