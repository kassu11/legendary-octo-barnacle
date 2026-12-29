import { A, useParams, useSearchParams } from "@solidjs/router";
import { createEffect, createMemo, createRenderEffect, createSignal, ErrorBoundary, For, Show } from "solid-js";
import { queries } from "@/api/api.js";
import { createJsonGetFetcher, sendFetcher } from "@/api/fetcherUtils.js";
import { SortIcon } from "@/assets/icons.jsx";
import { FilterSearchInput, MobileFilters } from "@/components/filters/FilterLayout.scoped.jsx";
import { FilterSelect, SORT_REVERSE_SUFFIX } from "@/components/filters/FilterSelect.scoped.jsx";
import { LoaderCircle } from "@/components/LoaderCircle.scoped.jsx";
import { CharacterRoleSelect } from "@/components/search/inputs/CharacterRoleSelect.jsx";
import { StaffRoleSelect } from "@/components/search/inputs/StaffRoleSelect.jsx";
import { VoiceActorLanguageSelect } from "@/components/search/inputs/VoiceActorLanguageSelect.jsx";
import { Tooltip } from "@/components/Tooltip.scoped";
import { voiceActorLanguages } from "@/state/globalState";
import { createPageLoading } from "@/state/pageHeight";
import { useMediaInfo, useResponsive } from "@/state/providers";
import { createCleanUpAbortController } from "@/utils/abortUtils";
import { malCharacterUrl, malPersonName, malStaffUrl } from "@/utils/malUtils.js";
import { fuse } from "@/utils/stringUtils.js";
import { arrayUtils } from "@/utils/utils.js";
import { compareCharacterRelevance, compareStaffRelevance, mangaStaff } from "./entityRelevance.js";
import "./Entities.scoped.css";
import { PageMessage } from "@/components/PageMessage.scoped.jsx";

const RELEVANCE_SORT = { id: "relevance", description: "Relevance", type: "order" };
const NAME_SORT = { id: "name", description: "Name", type: "alphabetic" };
const FAVOURITES_SORT = { id: "favourites", description: "Favourites", type: "numeric" };

const SORT_COMPARES = {
  relevance: (a, b, reversed) => (a.index - b.index) * (reversed ? -1 : 1),
  name: (a, b, reversed) => a.name.localeCompare(b.name) * (reversed ? -1 : 1),
  favourites: (a, b, reversed) => (reversed ? a.favourites - b.favourites : b.favourites - a.favourites),
};

const sameValues = (a, b) => a.length === b.length && a.every((value, i) => value === b[i]);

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
  const sorts = [];
  for (const token of sortTokens) {
    const reversed = token.endsWith(SORT_REVERSE_SUFFIX);
    const compare = SORT_COMPARES[reversed ? token.slice(0, -SORT_REVERSE_SUFFIX.length) : token];
    if (compare) sorts.push({ compare, reversed });
  }

  return entries.sort((a, b) => {
    for (const sort of sorts) {
      const result = sort.compare(a, b, sort.reversed);
      if (result) return result;
    }
    return a.index - b.index;
  });
};

// Details in parentheses, like "Key Animation (eps 1, 3)", are left out of the filter
const staffRoleGroup = position => position.replace(/\s*\(.*\)\s*$/, "");

export function MediaInfoCharactersJikan() {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const searchRegex = createMemo(() => fuse(decodeURIComponent(arrayUtils.wrapToArray(searchParams.q).at(-1) || "").trim()));
  const roleValues = createMemo(() => arrayUtils.wrapToArray(searchParams.role));
  const sortValues = createMemo(() => searchParams.sort ? arrayUtils.wrapToArray(searchParams.sort) : [RELEVANCE_SORT.id]);

  const [charactersData, setCharactersData] = createSignal();
  const [charactersLoading, setCharactersLoading] = createSignal(false);
  createPageLoading(() => charactersLoading() && !charactersData());
  const charactersController = createCleanUpAbortController();
  let charactersFetcher;
  createEffect(() => {
    const signal = charactersController.abortAndRenew();
    charactersFetcher = createJsonGetFetcher(queries.myAnimeListMediaCharactersById, { id: params.id, type: params.type }, signal);
    setCharactersData(undefined);

    sendFetcher(charactersFetcher, {
      name: "Tenrai characters",
      sessionCache: false,
      onFetch: () => charactersController.disable(),
      onStart: () => setCharactersLoading(true),
      onStop: () => setCharactersLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === charactersFetcher.cacheKey) setCharactersData(res.data.data.toSorted(compareCharacterRelevance));
      }
    });
  });

  const [visibleCharacters, setVisibleCharacters] = createSignal([]);
  const [roleCounts, setRoleCounts] = createSignal({});
  const [languageCounts, setLanguageCounts] = createSignal({});

  // Saved languages that the media doesn't have are skipped, so the selection isn't lost on media without them
  const [shownLanguages, setShownLanguages] = createSignal([]);
  createRenderEffect(() => {
    const counts = languageCounts();
    let languages = voiceActorLanguages().filter(language => counts[language]);
    if (!languages.length) languages = counts.Japanese ? ["Japanese"] : Object.keys(counts).slice(0, 1);
    setShownLanguages(current => sameValues(current, languages) ? current : languages);
  });

  createRenderEffect(() => {
    const regex = searchRegex();
    const roleFilter = splitTokens(roleValues());
    const languages = new Set(shownLanguages());
    const roles = {};
    const languageCount = {};
    const visible = [];

    charactersData()?.forEach((entry, index) => {
      const role = entry.role.toLowerCase();
      roles[role] = (roles[role] || 0) + 1;

      const voiceActors = [];
      for (const voiceActor of entry.voice_actors || []) {
        languageCount[voiceActor.language] = (languageCount[voiceActor.language] || 0) + 1;
        if (languages.has(voiceActor.language)) voiceActors.push(voiceActor);
      }

      if (!passesTokens([role], roleFilter)) return;
      if (regex && !regex.test([entry.character.name, ...voiceActors.map(voiceActor => voiceActor.person.name)].join(" "))) return;
      visible.push({ entry, voiceActors, index, name: malPersonName(entry.character.name), favourites: entry.favorites || 0 });
    });

    setRoleCounts(roles);
    setLanguageCounts(languageCount);
    setVisibleCharacters(sortEntries(visible, sortValues()));
  });

  const [pageSection, setPageSection] = createSignal();
  const totalCount = () => charactersData()?.length || 0;

  return (
    <ErrorBoundary fallback={<PageMessage>Characters page error</PageMessage>}>
      <div class="entities-page">
        <section class="entities-list" ref={setPageSection}>
          <EntityFilters
            scrollTarget={pageSection()}
            characterFilters
            roleCounts={roleCounts()}
            languageCounts={languageCounts()}
            languages={shownLanguages()}
            visibleCount={visibleCharacters().length}
            totalCount={totalCount()}
            title="Characters"
            noun="characters"
          />
          <ol class="entity-grid">
            <For each={visibleCharacters()}>{character => (
              <Show when={character.voiceActors.length} fallback={
                <EntityCard
                  href={malCharacterUrl(character.entry.character)}
                  image={character.entry.character.images.webp.image_url}
                  name={character.name}
                  detail={character.entry.role}
                  alt="Character"
                />
              }>
                <For each={character.voiceActors}>{voiceActor => (
                  <EntityCard
                    href={malCharacterUrl(character.entry.character)}
                    image={character.entry.character.images.webp.image_url}
                    name={character.name}
                    detail={character.entry.role}
                    alt="Character"
                    actorHref={malStaffUrl(voiceActor.person)}
                    actorImage={voiceActor.person.images.jpg.image_url}
                    actorName={malPersonName(voiceActor.person.name)}
                    actorDetail={voiceActor.language}
                  />
                )}</For>
              </Show>
            )}</For>
          </ol>
          <EntityListStatus loading={charactersLoading()} loaded={!!charactersData()} visibleCount={visibleCharacters().length} totalCount={totalCount()} noun="characters" />
        </section>
      </div>
    </ErrorBoundary>
  );
}

export function MediaInfoStaffJikan() {
  const params = useParams();
  const { jikanData } = useMediaInfo();
  const [searchParams] = useSearchParams();
  const searchRegex = createMemo(() => fuse(decodeURIComponent(arrayUtils.wrapToArray(searchParams.q).at(-1) || "").trim()));
  const roleValues = createMemo(() => arrayUtils.wrapToArray(searchParams.role));
  const sortValues = createMemo(() => searchParams.sort ? arrayUtils.wrapToArray(searchParams.sort) : [RELEVANCE_SORT.id]);

  const [staffData, setStaffData] = createSignal();
  const [staffLoading, setStaffLoading] = createSignal(false);
  createPageLoading(() => staffLoading() && !staffData());
  const staffController = createCleanUpAbortController();
  let staffFetcher;
  createEffect(() => {
    const signal = staffController.abortAndRenew();
    const type = params.type;
    staffFetcher = createJsonGetFetcher(type === "anime" ? queries.myAnimeListAnimeStaffById : queries.myAnimeListMangaStaffById, { id: params.id }, signal);
    setStaffData(undefined);

    sendFetcher(staffFetcher, {
      name: "Tenrai staff",
      sessionCache: false,
      onFetch: () => staffController.disable(),
      onStart: () => setStaffLoading(true),
      onStop: () => setStaffLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === staffFetcher.cacheKey) setStaffData({ type, list: res.data.data });
      }
    });
  });

  const staffList = createMemo(() => {
    if (!staffData()) return [];
    const list = staffData().type === "anime" ? staffData().list : mangaStaff(jikanData()?.data.data.authors, staffData().list);
    return list.toSorted(compareStaffRelevance);
  });

  const [visibleStaff, setVisibleStaff] = createSignal([]);
  const [roleCounts, setRoleCounts] = createSignal({});

  createRenderEffect(() => {
    const regex = searchRegex();
    const roleFilter = splitTokens(roleValues());
    const roles = {};
    const visible = [];

    staffList().forEach((entry, index) => {
      const roleGroups = new Set();
      for (const position of entry.positions) roleGroups.add(staffRoleGroup(position));
      for (const role of roleGroups) roles[role] = (roles[role] || 0) + 1;

      if (!passesTokens([...roleGroups], roleFilter)) return;
      if (regex && !regex.test(entry.person.name + " " + entry.positions.join(" "))) return;
      visible.push({ entry, index, name: malPersonName(entry.person.name) });
    });

    setRoleCounts(roles);
    setVisibleStaff(sortEntries(visible, sortValues()));
  });

  const [pageSection, setPageSection] = createSignal();

  return (
    <ErrorBoundary fallback={<PageMessage>Staff page error</PageMessage>}>
      <div class="entities-page">
        <section class="entities-list" ref={setPageSection}>
          <EntityFilters
            scrollTarget={pageSection()}
            roleCounts={roleCounts()}
            visibleCount={visibleStaff().length}
            totalCount={staffList().length}
            title="Staff"
            noun="staff"
          />
          <ol class="entity-grid">
            <For each={visibleStaff()}>{staff => (
              <EntityCard
                href={malStaffUrl(staff.entry.person)}
                image={staff.entry.person.images?.jpg.image_url}
                name={staff.name}
                detail={staff.entry.positions.join(", ")}
                alt="Staff"
              />
            )}</For>
          </ol>
          <EntityListStatus loading={staffLoading()} loaded={!!staffData()} visibleCount={visibleStaff().length} totalCount={staffList().length} noun="staff" />
        </section>
      </div>
    </ErrorBoundary>
  );
}

function EntityListStatus(props) {
  return (
    <>
      <Show when={props.loading && !props.loaded}>
        <LoaderCircle scoped class="loader-circle">
          <Tooltip placements={["bottom", "top"]}>Loading {props.noun}</Tooltip>
        </LoaderCircle>
      </Show>
      <Show when={props.loaded && !props.visibleCount}>
        <p class="empty">
          <Show when={props.totalCount} fallback={`No ${props.noun}.`}>No {props.noun} match the filters.</Show>
        </p>
      </Show>
    </>
  );
}

/**
 * @param {Object} props
 * @param {HTMLElement} [props.scrollTarget]
 * @param {boolean} [props.characterFilters] Character role and voice actor language filters and the favourites sort, instead of the staff role filter
 * @param {Object} props.roleCounts
 * @param {Object} [props.languageCounts] Use with characterFilters
 * @param {string[]} [props.languages] Languages of the voice actors shown on the cards. Use with characterFilters
 * @param {number} props.visibleCount
 * @param {number} props.totalCount
 * @param {string} props.title Heading of the list, for example "Characters"
 * @param {string} props.noun Plural name of the entries, for example "characters"
 */
function EntityFilters(props) {
  const { isMobilLarge } = useResponsive();
  const [searchParams] = useSearchParams();

  return (
    <div class="filters">
      <div class="header">
        <h2>{props.title}</h2>
        <p class="count">
          <Show when={props.visibleCount !== props.totalCount} fallback={`${props.totalCount} ${props.noun}`}>
            {props.visibleCount} of {props.totalCount} {props.noun}
          </Show>
        </p>
      </div>
      <Show when={isMobilLarge()} fallback={
        <>
          <FilterSearchInput scrollTarget={props.scrollTarget} />
          <EntitySelects {...props} />
        </>
      }>
        <MobileFilters search={<FilterSearchInput scrollTarget={props.scrollTarget} />} filterCount={arrayUtils.wrapToArray(searchParams.role).length}>
          <EntitySelects {...props} />
        </MobileFilters>
      </Show>
    </div>
  );
}

function EntitySelects(props) {
  const [searchParams, setSearchParams] = useSearchParams();
  const sortOptions = () => props.characterFilters ? [RELEVANCE_SORT, NAME_SORT, FAVOURITES_SORT] : [RELEVANCE_SORT, NAME_SORT];
  const sortValues = () => searchParams.sort ? arrayUtils.wrapToArray(searchParams.sort) : [RELEVANCE_SORT.id];

  return (
    <div class="selects">
      <Show when={props.characterFilters} fallback={<StaffRoleSelect counts={props.roleCounts} />}>
        <CharacterRoleSelect counts={props.roleCounts} />
        <Show when={props.languages.length}>
          <VoiceActorLanguageSelect counts={props.languageCounts} languages={props.languages} />
        </Show>
      </Show>
      <FilterSelect param="sort" sort noEscapeCancel defaultValue={RELEVANCE_SORT.id} each={sortOptions()} value={sortValues()} icon={<SortIcon />} button="Sort" tooltip="Order of the list. Click a sort again to reverse it, hold Ctrl to sort by multiple fields" setSearchParams={params => setSearchParams(params, { replace: true })} />
    </div>
  );
}

/**
 * @param {Object} props
 * @param {string} props.href
 * @param {string} [props.image]
 * @param {string} props.name
 * @param {string} props.detail
 * @param {string} props.alt
 * @param {string} [props.actorHref] Voice actor on the right side of the card
 * @param {string} [props.actorImage]
 * @param {string} [props.actorName]
 * @param {string} [props.actorDetail]
 */
function EntityCard(props) {
  return (
    <li class="entity">
      <A scoped href={props.href} class="entity-left">
        <img class="entity-image" src={props.image} alt={props.alt} loading="lazy" />
        <div class="content">
          <p class="line-clamp">{props.name}</p>
          <p class="line-clamp">{props.detail}</p>
        </div>
      </A>
      <Show when={props.actorHref}>
        <A scoped href={props.actorHref} class="entity-right">
          <div class="content">
            <p class="line-clamp">{props.actorName}</p>
            <p class="voice-actor-language">{props.actorDetail}</p>
          </div>
          <img class="entity-image" src={props.actorImage} alt="Voice actor" loading="lazy" />
        </A>
      </Show>
    </li>
  );
}
