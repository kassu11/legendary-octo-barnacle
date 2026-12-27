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
import { MediaUsersSelect } from "./inputs/MediaUsersSelect.scoped";
import { MediaTypeSelect } from "./inputs/MediaTypeSelect.scoped";
import { MediaGroupBySelect } from "./inputs/MediaGroupBySelect";
import { CharacterRoleSelect } from "./inputs/CharacterRoleSelect";
import { VoiceActorLanguageSelect } from "./inputs/VoiceActorLanguageSelect";
import { StaffRoleSelect } from "./inputs/StaffRoleSelect";
import { LicensedIcon, OnListIcon } from "@/assets/icons.jsx";
import { DesktopFilters, FilterGroup, FilterGroups, FilterSearchInput, MobileFilters } from "@/components/filters/FilterLayout.scoped.jsx";
import { ScrollToListStartButton } from "@/components/filters/ScrollToListStartButton.scoped.jsx";
import { createEffect, createMemo, createSignal, Show } from "solid-js";
import { useParams, useSearchParams } from "@solidjs/router";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { queries } from "@/api/api.js";
import { createUsersMediaIdsFetch } from "@/hooks/createUsersMediaIdsFetch.js";
import { token2 } from "@/state/globalState.js";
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
  createUsersMediaIdsFetch(
    () => [...parsedSearchParams().users, ...parsedSearchParams().excludedUsers],
    userName => setSearchParams({ user: arrayUtils.wrapToArray(searchParams.user).filter(name => name.toLowerCase() !== "in-" + userName && name.toLowerCase() !== "ex-" + userName) }, { replace: true }),
  );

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
  const [, setSearchParams] = useSearchParams();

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
        <MediaUsersSelect
          users={parsedSearchParams().users}
          excludedUsers={parsedSearchParams().excludedUsers}
          onChange={(users, excludedUsers) => setSearchParams({ user: [...users.map(name => "in-" + name), ...excludedUsers.map(name => "ex-" + name)] }, { replace: true })}
        />
        <Show when={token2()}>
          <TwoStateToggle name="onList" label="On My List" icon={<OnListIcon />} tooltip="Click once to show only media on your list, twice to hide media on your list" />
        </Show>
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
