import { batch, createSignal, For, onMount, Show } from "solid-js";
import { A } from "@solidjs/router";
import { Button } from "@/components/ui/Button.scoped.jsx";
import { FilterSelect } from "@/components/filters/FilterSelect.scoped.jsx";
import { ToggleButton } from "@/components/filters/TwoStateToggle.scoped.jsx";
import { ChartIcon, ExternalLinkIcon, GitBranchIcon, HeartOutlineIcon, GroupIcon, LanguageIcon, LayoutGridIcon, PinIcon, PlayerMediumIcon, ProgressIcon, RepeatOutlineIcon, SeasonIcon, SortIcon, StartDateIcon, EditIcon, TvOutlineIcon } from "@/assets/icons.jsx";
import { MANGA_UNIT_OPTIONS } from "@/constants/filterOptions.js";
import { useAuthentication } from "@/state/providers";
import { addApplicationNotification } from "@/state/notifications";
import { clearIndexedDBStore } from "@/utils/indexedDBUtils";
import {
  cachedUserInfos,
  comparePageCardStyle,
  currentMediaListCardStyle,
  profileSwitcherPinned,
  searchPageCardStyle,
  searchPageGroupBy,
  searchPageGroupSeasonalBy,
  searchPageGroupTBABy,
  setCachedUserInfos,
  setComparePageCardStyle,
  setCurrentMediaListCardStyle,
  setProfileSwitcherPinned,
  setSearchPageCardStyle,
  setSearchPageGroupBy,
  setSearchPageGroupSeasonalBy,
  setSearchPageGroupTBABy,
  setSettingsShowDevBranch,
  setThemePlayerSize,
  setUserFavouritesType,
  setUserMediaListAutoSave,
  setUserMediaListCardStyle,
  setUserStatsIncludeRepeats,
  setUserStatsPage,
  setUserStatsLengthMetric,
  setUserStatsMangaUnit,
  setUserStatsReleaseYearMetric,
  setUserStatsScoreMetric,
  setUserStatsSeasonMetric,
  setUserStatsSort,
  setUserStatsStartYearMetric,
  setUserStatsVoiceActorView,
  setUserStatsType,
  setVoiceActorLanguages,
  settingsShowDevBranch,
  themePlayerSize,
  userFavouritesType,
  userMediaListAutoSave,
  userMediaListCardStyle,
  userStatsIncludeRepeats,
  userStatsPage,
  userStatsLengthMetric,
  userStatsMangaUnit,
  userStatsReleaseYearMetric,
  userStatsScoreMetric,
  userStatsSeasonMetric,
  userStatsSort,
  userStatsStartYearMetric,
  userStatsVoiceActorView,
  userStatsType,
  voiceActorLanguages,
} from "@/state/globalState";
import { FAVOURITE_TYPES, MEDIA_TYPES, STATS_PAGES } from "@/constants/pageTypes.js";
import { setPageTitle } from "@/utils/setPageTitle";
import "./SettingsIndex.scoped.css";

const CARD_STYLE_OPTIONS = [
  { id: "cards", description: "Cards" },
  { id: "rows", description: "Rows" },
];

const COMPARE_CARD_STYLE_OPTIONS = [
  { id: "users", description: "Users" },
  ...CARD_STYLE_OPTIONS,
];

const GROUP_BY_OPTIONS = [
  { id: "format", description: "Format" },
  { id: "season", description: "Season" },
  { id: "year", description: "Release Year" },
];

const THEME_PLAYER_SIZE_OPTIONS = [
  { id: "small", description: "Small" },
  { id: "medium", description: "Medium" },
  { id: "full", description: "Full screen" },
];

const SCORE_METRIC_OPTIONS = [
  { id: "count", description: "Titles" },
  { id: "progress", description: "Hours or chapters" },
];

const CHART_METRIC_OPTIONS = [
  ...SCORE_METRIC_OPTIONS,
  { id: "meanScore", description: "Mean score" },
];

const STATS_SORT_OPTIONS = [
  ...CHART_METRIC_OPTIONS,
  { id: "planned", description: "Planned" },
];

const VOICE_ACTOR_VIEW_OPTIONS = [
  { id: "media", description: "Anime" },
  { id: "characters", description: "Characters" },
];

const VOICE_ACTOR_LANGUAGES = ["Japanese", "English", "Korean", "Chinese", "Spanish", "Portuguese", "French", "German", "Italian", "Hebrew", "Hungarian"];

const ANILIST_SETTINGS_LINKS = [
  { href: "https://anilist.co/settings", label: "Profile" },
  { href: "https://anilist.co/settings/account", label: "Account" },
  { href: "https://anilist.co/settings/media", label: "Anime & Manga" },
  { href: "https://anilist.co/settings/lists", label: "Lists" },
  { href: "https://anilist.co/settings/notifications", label: "Notifications" },
];

export function SettingsPage() {
  const { authUserData, logoutUser } = useAuthentication();
  const [storageUsage, setStorageUsage] = createSignal();
  const [clearingCache, setClearingCache] = createSignal(false);

  setPageTitle("Settings - LOB");

  onMount(async () => {
    const estimate = await navigator.storage?.estimate?.();
    if (estimate) setStorageUsage(estimate.usage);
  });

  const savedUserCount = () => Object.keys(cachedUserInfos() || {}).length;

  const voiceActorLanguageOptions = () => {
    const languages = new Set([...VOICE_ACTOR_LANGUAGES, ...(voiceActorLanguages() || [])]);
    return [...languages].map(language => ({ id: language, description: language }));
  };

  const pickStatsType = type => {
    batch(() => {
      setUserStatsType(type);
      if (type !== "anime" && STATS_PAGES.find(page => page.id === userStatsPage())?.animeOnly) setUserStatsPage("overview");
    });
  };

  const pickStatsPage = page => {
    batch(() => {
      setUserStatsPage(page);
      if (STATS_PAGES.find(option => option.id === page)?.animeOnly) setUserStatsType("anime");
    });
  };

  const clearCache = async () => {
    setClearingCache(true);
    try {
      await clearIndexedDBStore("fetches");
      for (const key of Object.keys(sessionStorage)) {
        if (!key.startsWith("LOB-")) sessionStorage.removeItem(key);
      }
      location.reload();
    } catch {
      setClearingCache(false);
      addApplicationNotification({ type: "error", message: "Clearing the cache failed", duration: 30_000 });
    }
  };

  return (
    <div class="settings-page">
      <h1>Settings</h1>

      <section>
        <h2>AniList</h2>
        <Show when={authUserData()?.data} fallback={
          <p class="muted">Sign in with AniList to edit your lists and see your account here.</p>
        }>{user => (
          <div class="account">
            <img src={user().avatar?.large} alt="" />
            <A scoped href={`/user/${user().name}`} class="name">{user().name}</A>
            <Button onClick={() => logoutUser()}>Log out</Button>
          </div>
        )}</Show>
        <div class="anilist-settings">
          <p class="muted">Title language, score format, list sections and notifications are saved on AniList.</p>
          <ul>
            <For each={ANILIST_SETTINGS_LINKS}>{link => (
              <li>
                <a href={link.href} target="_blank" rel="noreferrer">
                  {link.label}
                  <ExternalLinkIcon scoped />
                </a>
              </li>
            )}</For>
          </ul>
        </div>
      </section>

      <section>
        <h2>Card style</h2>
        <div class="filters">
          <FilterSelect radio autoClose param="searchCardStyle" noEscapeCancel tooltip="Card style on the search, character, staff and studio pages" each={CARD_STYLE_OPTIONS} value={[searchPageCardStyle()]} onPick={setSearchPageCardStyle} icon={<LayoutGridIcon />} button="Search Pages" />
          <FilterSelect radio autoClose param="userListCardStyle" noEscapeCancel tooltip="Card style on the anime and manga lists of users" each={CARD_STYLE_OPTIONS} value={[userMediaListCardStyle()]} onPick={setUserMediaListCardStyle} icon={<LayoutGridIcon />} button="User Lists" />
          <FilterSelect radio autoClose param="currentListCardStyle" noEscapeCancel tooltip="Card style of your current anime and manga on the home page" each={CARD_STYLE_OPTIONS} value={[currentMediaListCardStyle()]} onPick={setCurrentMediaListCardStyle} icon={<LayoutGridIcon />} button="Home Lists" />
          <FilterSelect radio autoClose param="compareCardStyle" noEscapeCancel tooltip="Card style on the compare page" each={COMPARE_CARD_STYLE_OPTIONS} value={[comparePageCardStyle()]} onPick={setComparePageCardStyle} icon={<LayoutGridIcon />} button="Compare Page" />
        </div>
      </section>

      <section>
        <h2>Search grouping</h2>
        <div class="filters">
          <GroupBySelect param="groupBy" tooltip="Split the search results into sections" value={searchPageGroupBy()} onChange={setSearchPageGroupBy} icon={<GroupIcon />} button="Search" />
          <GroupBySelect param="groupSeasonalBy" tooltip="Split the results on the seasonal anime pages into sections" value={searchPageGroupSeasonalBy()} onChange={setSearchPageGroupSeasonalBy} icon={<SeasonIcon />} button="Seasonal" />
          <GroupBySelect param="groupTBABy" tooltip="Split the media without a release season into sections" value={searchPageGroupTBABy()} onChange={setSearchPageGroupTBABy} icon={<StartDateIcon />} button="TBA" />
        </div>
      </section>

      <section>
        <h2>Lists and media</h2>
        <div class="filters">
          <ToggleButton checked={userMediaListAutoSave()} icon={<EditIcon />} label="Auto save" tooltip="Save the changes in the media list edit mode right away" onChange={() => setUserMediaListAutoSave(!userMediaListAutoSave())} />
          <FilterSelect radio autoClose localValue param="language" noEscapeCancel tooltip="Language of the voice actors shown on the character cards. Hold Ctrl to add a language to the selection" each={voiceActorLanguageOptions()} value={voiceActorLanguages() || []} setSearchParams={({ language }) => setVoiceActorLanguages(language)} icon={<LanguageIcon />} button="Voice Actors" />
          <FilterSelect radio autoClose param="themePlayerSize" noEscapeCancel tooltip="Size of the player for anime openings and endings" each={THEME_PLAYER_SIZE_OPTIONS} value={[themePlayerSize()]} onPick={setThemePlayerSize} icon={<PlayerMediumIcon />} button="Theme Player" />
        </div>
      </section>

      <section>
        <h2>User profiles</h2>
        <div class="filters">
          <ToggleButton checked={profileSwitcherPinned()} icon={<PinIcon />} label="Pin quick switch" tooltip="Keep the profile quick switch button visible while scrolling" onChange={() => setProfileSwitcherPinned(!profileSwitcherPinned())} />
          <FilterSelect radio autoClose param="favouritesType" noEscapeCancel tooltip="Tab that opens on the favourites page of a user. Opening a favourites tab changes it" each={FAVOURITE_TYPES} value={[userFavouritesType()]} onPick={setUserFavouritesType} icon={<HeartOutlineIcon />} button="Favourites" />
          <FilterSelect radio autoClose param="statsType" noEscapeCancel tooltip="Media type that opens on the stats page of a user. Opening a stats page changes it" each={MEDIA_TYPES} value={[userStatsType()]} onPick={pickStatsType} icon={<TvOutlineIcon />} button="Stats Type" />
          <FilterSelect radio autoClose param="statsPage" noEscapeCancel tooltip="Page that opens on the stats page of a user. Voice actors and studios change the type to anime. Opening a stats page changes it" each={STATS_PAGES} value={[userStatsPage()]} onPick={pickStatsPage} icon={<ChartIcon />} button="Stats Page" />
        </div>
      </section>

      <section>
        <h2>User stats</h2>
        <div class="filters">
          <FilterSelect radio autoClose param="statsSort" noEscapeCancel tooltip="Order of genres, tags, studios, staff and voice actors" each={STATS_SORT_OPTIONS} value={[userStatsSort()]} onPick={setUserStatsSort} icon={<SortIcon />} button="Sort" />
          <FilterSelect radio autoClose param="voiceActorView" noEscapeCancel tooltip="Show characters or media under each voice actor" each={VOICE_ACTOR_VIEW_OPTIONS} value={[userStatsVoiceActorView()]} onPick={setUserStatsVoiceActorView} icon={<LayoutGridIcon />} button="Voice Actor Cards" />
          <FilterSelect radio autoClose param="scoreMetric" noEscapeCancel tooltip="What the score chart counts" each={SCORE_METRIC_OPTIONS} value={[userStatsScoreMetric()]} onPick={setUserStatsScoreMetric} icon={<ChartIcon />} button="Score Chart" />
          <FilterSelect radio autoClose param="lengthMetric" noEscapeCancel tooltip="What the episode and chapter count chart counts" each={CHART_METRIC_OPTIONS} value={[userStatsLengthMetric()]} onPick={setUserStatsLengthMetric} icon={<ChartIcon />} button="Length Chart" />
          <FilterSelect radio autoClose param="releaseYearMetric" noEscapeCancel tooltip="What the release year chart counts" each={CHART_METRIC_OPTIONS} value={[userStatsReleaseYearMetric()]} onPick={setUserStatsReleaseYearMetric} icon={<ChartIcon />} button="Release Year Chart" />
          <FilterSelect radio autoClose param="startYearMetric" noEscapeCancel tooltip="What the watch and read year chart counts" each={CHART_METRIC_OPTIONS} value={[userStatsStartYearMetric()]} onPick={setUserStatsStartYearMetric} icon={<ChartIcon />} button="Watch Year Chart" />
          <FilterSelect radio autoClose param="seasonMetric" noEscapeCancel tooltip="What the release season chart counts" each={CHART_METRIC_OPTIONS} value={[userStatsSeasonMetric()]} onPick={setUserStatsSeasonMetric} icon={<ChartIcon />} button="Release Season Chart" />
          <FilterSelect radio autoClose param="mangaUnit" noEscapeCancel tooltip="Count the manga progress in chapters or volumes" each={MANGA_UNIT_OPTIONS} value={[userStatsMangaUnit()]} onPick={setUserStatsMangaUnit} icon={<ProgressIcon />} button="Manga Progress" />
          <ToggleButton checked={userStatsIncludeRepeats()} icon={<RepeatOutlineIcon />} label="Count repeats" tooltip="Count rewatches and rereads in the watch time, chapters and volumes" onChange={() => setUserStatsIncludeRepeats(!userStatsIncludeRepeats())} />
        </div>
      </section>

      <section>
        <h2>Data</h2>
        <div class="setting">
          <div class="text">
            <h3>Saved users</h3>
            <p>Users from the user filter and the compare page: <strong>{savedUserCount()}</strong></p>
          </div>
          <Button disabled={!savedUserCount()} onClick={() => setCachedUserInfos({})}>Clear</Button>
        </div>
        <div class="setting">
          <div class="text">
            <h3>Cache</h3>
            <p>
              Saved API responses. Clearing the cache reloads the page.
              <Show when={storageUsage() != null}>
                {" "}Storage used: <strong>{formatStorageSize(storageUsage())}</strong>
              </Show>
            </p>
          </div>
          <Button disabled={clearingCache()} onClick={clearCache}>Clear cache</Button>
        </div>
      </section>

      <section>
        <h2>Developer</h2>
        <div class="filters">
          <ToggleButton checked={settingsShowDevBranch()} icon={<GitBranchIcon />} label="Dev branches" tooltip="Show the branch switcher in the footer" onChange={() => setSettingsShowDevBranch(!settingsShowDevBranch())} />
        </div>
      </section>
    </div>
  );
}

function GroupBySelect(props) {
  const handlePick = id => props.onChange(id === props.value ? "none" : id);

  return (
    <FilterSelect radio autoClose param={props.param} noEscapeCancel tooltip={props.tooltip} each={GROUP_BY_OPTIONS} value={props.value === "none" ? [] : [props.value]} onPick={handlePick} onClear={() => props.onChange("none")} icon={props.icon} button={props.button} />
  );
}

function formatStorageSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
