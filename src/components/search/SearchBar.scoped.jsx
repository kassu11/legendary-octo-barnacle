import { useParsedSearchParams, useResponsive } from "@/state/providers";
import "./SearchBar.scoped.css";
import { MediaSortSelect } from "./inputs/MediaSortSelect.scoped.jsx";
import { SearchActiveQueries, useActiveSearchQueries } from "./SearchActiveQueries.scoped";
import { MediaFormatSelect } from "./inputs/MediaFormatSelect.scoped.jsx";
import { MediaSourceSelect } from "./inputs/MediaSourceSelect.scoped.jsx";
import { MediaCountrySelect } from "./inputs/MediaCountrySelect.scoped.jsx";
import { MediaStatusSelect } from "./inputs/MediaStatusSelect.scoped.jsx";
import { MediaExternalSourcesSelect } from "./inputs/MediaExternalSourcesSelect.scoped.jsx";
import { MediaAgeSelect } from "./inputs/MediaAgeSelect.scoped.jsx";
import { MediaSeasonSelect } from "./inputs/MediaSeasonSelect.scoped";
import { MediaGenresAndTagsSelect, setAnilistGenresAndTagsData } from "./inputs/MediaGenresAndTagsSelect.scoped";
import { TwoStateToggle } from "@/components/filters/TwoStateToggle.scoped";
import { MediaYearSelect } from "./inputs/MediaYearSelect.scoped";
import { MediaProgressSelect } from "./inputs/MediaProgressSelect.scoped";
import { MediaLengthSelect } from "./inputs/MediaLengthSelect.scoped";
import { MediaTagRankSlider } from "./inputs/MediaTagRankSlider.scoped";
import { MediaUsersSelect, setUsersData, usersData } from "./inputs/MediaUsersSelect.scoped";
import { MediaTypeSelect } from "./inputs/MediaTypeSelect.scoped";
import { MediaGroupBySelect } from "./inputs/MediaGroupBySelect";
import { CharacterRoleSelect } from "./inputs/CharacterRoleSelect";
import { VoiceActorLanguageSelect } from "./inputs/VoiceActorLanguageSelect";
import { StaffRoleSelect } from "./inputs/StaffRoleSelect";
import { LicensedIcon, OnListIcon } from "@/assets/icons.jsx";
import { DesktopFilters, FilterGroup, FilterGroups, FilterSearchInput, MobileFilters } from "@/components/filters/FilterLayout.scoped.jsx";
import { ScrollToListStartButton } from "@/components/filters/ScrollToListStartButton.scoped.jsx";
import { batch, createEffect, createMemo, createSignal, Show } from "solid-js";
import { useParams, useSearchParams } from "@solidjs/router";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { queries } from "@/api/api.js";
import { setCachedUserInfos } from "@/state/globalState.js";
import { setFetcherValueToStorage } from "@/utils/storageUtils.js";
import { addApplicationNotification } from "@/state/notifications";
import { arrayUtils } from "@/utils/utils.js";

// Anilist doesn't provide descriptions for genres, only for tags
const genreDescriptions = {
  "Action":        "Exciting fights, chases and physical conflict drive the story.",
  "Adventure":     "Characters travel or explore, often on a journey or quest.",
  "Comedy":        "Focuses on humor and making the audience laugh.",
  "Drama":         "Emotional, character-driven stories with serious conflicts.",
  "Ecchi":         "Contains sexual humor and suggestive fan service, without explicit content.",
  "Fantasy":       "Set in worlds with magic, supernatural creatures or other fantastical elements.",
  "Hentai":        "Sexually explicit adult content.",
  "Horror":        "Aims to frighten, disturb or unsettle the audience.",
  "Mahou Shoujo":  "Magical girls who transform and use their powers, often to fight evil.",
  "Mecha":         "Features giant robots or mechanical suits piloted by people.",
  "Music":         "Music or musicians are central to the story.",
  "Mystery":       "Revolves around solving a crime, puzzle or unexplained event.",
  "Psychological": "Explores the minds, emotions and mental states of the characters.",
  "Romance":       "Focuses on romantic relationships between characters.",
  "Sci-Fi":        "Based on imagined science and technology, such as space travel or the future.",
  "Slice of Life": "Depicts the everyday lives of the characters.",
  "Sports":        "Centers around a sport and its competitions.",
  "Supernatural":  "Includes ghosts, spirits, powers or other phenomena beyond the natural world.",
  "Thriller":      "Tense and suspenseful, keeping the audience on edge.",
};

/**
 * @param {Object} props
 * @param {boolean} [props.typeSelect] Media type select
 * @param {boolean} [props.typeSearchParam] Type select changes the type search param instead of the path
 * @param {boolean} [props.focusSearch] Focuses the search input
 * @param {boolean} [props.cardStyleToggle] Card style toggle next to the active queries
 * @param {boolean} [props.characterFilters] Role and voice actor language filters of a character page
 * @param {boolean} [props.staffFilters] Role filter of a staff page
 * @param {Object} [props.roleCounts] Media counts by the role, used by the character and staff filters
 * @param {Object} [props.languageCounts] Media counts by the voice actor language, used by the character filters
 * @param {string[]} [props.voiceActorLanguages] Languages of the voice actors shown on the cards, used by the character filters
 */
export function SearchBar(props) {
  const { isMobilLarge } = useResponsive();
  const activeQueries = useActiveSearchQueries();
  const activeFilterCount = createMemo(() => activeQueries().filter(activeQuery => activeQuery.clearable).length);
  const params = useParams();
  const parsedSearchParams = useParsedSearchParams();

  // The search variables need this data, so it is fetched here and not in the filter inputs, which are only rendered while the filters are open
  const genresAndTagsController = createCleanUpAbortController();
  const [genresAndTagsLoading, setGenresAndTagsLoading] = createSignal(false);
  createEffect(() => {
    const signal = genresAndTagsController.abortAndRenew();

    if (params.api === "mal") return;

    const genresAndTagsFetcher = createAnilistFetcher(queries.anilistGenresAndTags, {}, signal);

    sendAnilistFetcher(genresAndTagsFetcher, {
      name: "Anilist genres and tags",
      freshFor: "1d",
      onStart: () => setGenresAndTagsLoading(true),
      onStop: () => setGenresAndTagsLoading(false),
      onFetch: () => genresAndTagsController.disable(),
      setValue: res => {
        setAnilistGenresAndTagsData({
          genres: res.data.data.genres.map(id => ({ description: id, id: id.toLowerCase(), tooltipTitle: "Genre", tooltip: genreDescriptions[id], isAdult: id === "Hentai" })),
          tags: res.data.data.tags.map(tag => ({ description: tag.name, id: tag.name.toLowerCase(), tooltipTitle: tag.category + (tag.isAdult ? " (18+)" : ""), tooltip: tag.description, isAdult: tag.isAdult })),
          validGenres: new Set(res.data.data.genres.map(g => g.toLowerCase())),
          validTags: new Set(res.data.data.tags.map(t => t.name.toLowerCase())),
        });
      }
    });
  });

  const [searchParams, setSearchParams] = useSearchParams();
  const [searchUser, setSearchUser] = createSignal(undefined);
  const anilistUserSearchController = createCleanUpAbortController();

  createEffect(() => {
    const userName = searchUser();
    if (userName) return;

    const { users, excludedUsers } = parsedSearchParams();
    const data = usersData();

    for (let name of users) {
      name = name.toLowerCase();
      if (name && !data[name]) return setSearchUser(name);
    }

    for (let name of excludedUsers) {
      name = name.toLowerCase();
      if (name && !data[name]) return setSearchUser(name);
    }
  });

  createEffect(() => {
    const signal = anilistUserSearchController.abortAndRenew();
    const userName = searchUser();
    if (!userName) return;

    const fetcher = createAnilistFetcher(queries.anilistAllUserMediaIds, { userName, statusNotIn: ["PLANNING"] }, signal);

    sendAnilistFetcher(fetcher, {
      name: "Anilist All User Media IDs",
      sessionCache: false,
      onFetch: () => anilistUserSearchController.disable(),
      // TODO: Change erros better
      onError: async res => {
        if (!res) return;
        if (Error.isError(res)) {
          console.error(res);
          return;
        }
        try {
          const { errors } = await res.json();
          for (const { message, status } of errors) {
            // Token has expired so lets log out the user
            if (status === 404 && message === "User not found") {
              addApplicationNotification({ type: "info", message: `Anilist did not find a valid user with a name: "${userName}".`, duration: 10_000 });
              setSearchParams({ user: arrayUtils.wrapToArray(searchParams.user).filter(name => name.toLowerCase() !== "in-" + userName && name.toLowerCase() !== "ex-" + userName) }, { replace: true });
              return;
            }
          }
        } catch (err) {
          console.error(err);
          addApplicationNotification({ type: "error", message: `Anilist errored with a status code: ${res.status || "404"}.`, duration: 10_000 });
        }
      },
      setValue: res => {
        anilistUserSearchController.disable();

        const entries = res.data.data;
        const name = entries.anime.user.name || entries.manga.user.name;
        const avatar = entries.anime.user.avatar.medium|| entries.manga.user.avatar.medium;
        const id = entries.anime.user.id || entries.manga.user.id;
        const result = {
          name, avatar, id,
          anime: new Set(entries.anime.lists.flatMap(list => list.entries.map(entry => entry.mediaId))),
          manga: new Set(entries.manga.lists.flatMap(list => list.entries.map(entry => entry.mediaId))),
        }

        if (name !== userName) {
          const alternativeCacheKey = createAnilistFetcher(queries.anilistAllUserMediaIds, { userName: name, statusNotIn: ["PLANNING"] }, signal).cacheKey;
          setFetcherValueToStorage({ ...res, cacheKey: alternativeCacheKey }, { sessionCache: false });
        }

        batch(() => {
          setUsersData(obj => {
            obj[userName] = result;
            return obj;
          });

          setCachedUserInfos(obj => {
            obj[id] = { name, avatar }
            return obj;
          });

          setSearchUser(undefined);
        });
      }
    });
  });


  return (
    <Show when={isMobilLarge()} fallback={
      <div class="search-bar">
        <DesktopFilters searchFocusShortcut searchAutofocus={props.focusSearch} filterCount={activeFilterCount()}>
          <SearchFilters typeSelect={props.typeSelect} typeSearchParam={props.typeSearchParam} characterFilters={props.characterFilters} staffFilters={props.staffFilters} roleCounts={props.roleCounts} languageCounts={props.languageCounts} voiceActorLanguages={props.voiceActorLanguages} genresAndTagsLoading={genresAndTagsLoading()} />
        </DesktopFilters>
        <SearchActiveQueries cardStyleToggle={props.cardStyleToggle} />
      </div>
    }>
      <div class="search-bar mobile">
        <MobileFilters search={<FilterSearchInput autofocus={props.focusSearch} focusShortcut />} filterCount={activeFilterCount()} action={<ScrollToListStartButton />}>
          <SearchActiveQueries />
          <SearchFilters typeSelect={props.typeSelect} typeSearchParam={props.typeSearchParam} characterFilters={props.characterFilters} staffFilters={props.staffFilters} roleCounts={props.roleCounts} languageCounts={props.languageCounts} voiceActorLanguages={props.voiceActorLanguages} genresAndTagsLoading={genresAndTagsLoading()} />
        </MobileFilters>
      </div>
    </Show>
  );
}

function SearchFilters(props) {
  const parsedSearchParams = useParsedSearchParams();

  return (
    <FilterGroups>
      <Show when={props.characterFilters}>
        <FilterGroup title="Roles">
          <CharacterRoleSelect counts={props.roleCounts} />
        </FilterGroup>
        <FilterGroup title="Voice Actors">
          <VoiceActorLanguageSelect counts={props.languageCounts} languages={props.voiceActorLanguages} />
        </FilterGroup>
      </Show>
      <Show when={props.staffFilters}>
        <FilterGroup title="Roles">
          <StaffRoleSelect counts={props.roleCounts} />
        </FilterGroup>
      </Show>
      <FilterGroup title="General">
        <MediaSortSelect />
        <Show when={props.typeSelect}>
          <MediaTypeSelect searchParam={props.typeSearchParam} />
        </Show>
        <MediaFormatSelect />
        <MediaStatusSelect />
        <MediaGroupBySelect />
      </FilterGroup>
      <FilterGroup title="Release">
        <Show when={parsedSearchParams().type === "anime"}>
          <MediaSeasonSelect />
        </Show>
        <MediaYearSelect />
        <MediaSourceSelect />
        <MediaCountrySelect />
      </FilterGroup>
      <FilterGroup title="Availability & Lists">
        <MediaExternalSourcesSelect />
        <MediaUsersSelect />
        <TwoStateToggle name="onList" label="On My List" icon={<OnListIcon />} tooltip="Click once to show only media on your list, twice to hide media on your list" />
        <TwoStateToggle name="licensed" label="Licensed" icon={<LicensedIcon />} tooltip="Click once to show only officially licensed media, twice to show only unlicensed media" />
      </FilterGroup>
      <FilterGroup title="Content">
        <MediaGenresAndTagsSelect loading={props.genresAndTagsLoading} />
        <MediaTagRankSlider />
        <MediaAgeSelect />
      </FilterGroup>
      <FilterGroup title="Length">
        <MediaProgressSelect />
        <MediaLengthSelect />
      </FilterGroup>
    </FilterGroups>
  );
}
