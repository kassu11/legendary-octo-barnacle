import { For, Show } from "solid-js";
import { A } from "@solidjs/router";
import { Button, ButtonGroup } from "@/components/ui/Button.scoped.jsx";
import { Checkbox } from "@/components/ui/Checkbox.scoped.jsx";
import { CardStyleToggle } from "@/components/search/CardStyleToggle.scoped.jsx";
import { ExternalLinkIcon } from "@/assets/icons.jsx";
import { useAuthentication } from "@/state/providers";
import {
  cachedUserInfos,
  currentMediaListCardStyle,
  searchPageCardStyle,
  searchPageGroupBy,
  searchPageGroupSeasonalBy,
  searchPageGroupTBABy,
  setCachedUserInfos,
  setCurrentMediaListCardStyle,
  setSearchPageCardStyle,
  setSearchPageGroupBy,
  setSearchPageGroupSeasonalBy,
  setSearchPageGroupTBABy,
  setSettingsShowDevBranch,
  setThemePlayerSize,
  setUserMediaListAutoSave,
  setUserMediaListCardStyle,
  setVoiceActorLanguages,
  settingsShowDevBranch,
  themePlayerSize,
  userMediaListAutoSave,
  userMediaListCardStyle,
  voiceActorLanguages,
} from "@/state/globalState";
import "./SettingsIndex.scoped.css";

const GROUP_BY_OPTIONS = [
  { id: "none", label: "None" },
  { id: "format", label: "Format" },
  { id: "season", label: "Season" },
  { id: "year", label: "Release year" },
];

const THEME_PLAYER_SIZE_OPTIONS = [
  { id: "small", label: "Small" },
  { id: "medium", label: "Medium" },
  { id: "full", label: "Full screen" },
];

const ANILIST_SETTINGS_LINKS = [
  { href: "https://anilist.co/settings", label: "Profile" },
  { href: "https://anilist.co/settings/account", label: "Account" },
  { href: "https://anilist.co/settings/media", label: "Anime & Manga" },
  { href: "https://anilist.co/settings/lists", label: "Lists" },
  { href: "https://anilist.co/settings/notifications", label: "Notifications" },
];

const DEFAULT_VOICE_ACTOR_LANGUAGES = ["Japanese"];

export function SettingsPage() {
  const { authUserData, logoutUser } = useAuthentication();
  const savedUserCount = () => Object.keys(cachedUserInfos() || {}).length;
  const isDefaultVoiceActorLanguages = () => voiceActorLanguages()?.join() === DEFAULT_VOICE_ACTOR_LANGUAGES.join();

  return (
    <div class="settings-page">
      <h1>Settings</h1>

      <section>
        <h2>AniList account</h2>
        <Show when={authUserData()?.data} fallback={
          <p class="muted">Sign in with AniList to edit your lists and see your account here.</p>
        }>{user => (
          <div class="account">
            <img src={user().avatar?.large} alt="" />
            <A scoped href={`/user/${user().name}`} class="name">{user().name}</A>
            <Button onClick={() => logoutUser()}>Log out</Button>
          </div>
        )}</Show>
        <div class="setting">
          <div class="text">
            <h3>AniList settings</h3>
            <p>Title language, score format, list sections and notifications are saved on AniList. Change them there.</p>
          </div>
          <ul class="anilist-links">
            <For each={ANILIST_SETTINGS_LINKS}>{link => (
              <li>
                <a href={link.href} target="_blank" rel="noreferrer">
                  {link.label}
                  <ExternalLinkIcon />
                </a>
              </li>
            )}</For>
          </ul>
        </div>
      </section>

      <section>
        <h2>Card style</h2>
        <div class="setting">
          <div class="text">
            <h3>Search pages</h3>
            <p>Search, character, staff and studio pages.</p>
          </div>
          <CardStyleToggle cardStyle={searchPageCardStyle()} setCardStyle={setSearchPageCardStyle} />
        </div>
        <div class="setting">
          <div class="text">
            <h3>User media lists</h3>
            <p>Anime and manga lists on user pages.</p>
          </div>
          <CardStyleToggle cardStyle={userMediaListCardStyle()} setCardStyle={setUserMediaListCardStyle} />
        </div>
        <div class="setting">
          <div class="text">
            <h3>Currently watching</h3>
            <p>Your current anime and manga on the home page.</p>
          </div>
          <CardStyleToggle cardStyle={currentMediaListCardStyle()} setCardStyle={setCurrentMediaListCardStyle} />
        </div>
      </section>

      <section>
        <h2>Search grouping</h2>
        <div class="setting">
          <div class="text">
            <h3>Search results</h3>
            <p>Splits the search results into sections.</p>
          </div>
          <ChoiceGroup label="Search results grouping" options={GROUP_BY_OPTIONS} value={searchPageGroupBy()} onChange={setSearchPageGroupBy} />
        </div>
        <div class="setting">
          <div class="text">
            <h3>Seasonal pages</h3>
            <p>Grouping on the seasonal anime pages.</p>
          </div>
          <ChoiceGroup label="Seasonal pages grouping" options={GROUP_BY_OPTIONS} value={searchPageGroupSeasonalBy()} onChange={setSearchPageGroupSeasonalBy} />
        </div>
        <div class="setting">
          <div class="text">
            <h3>TBA page</h3>
            <p>Grouping for media without a release season.</p>
          </div>
          <ChoiceGroup label="TBA page grouping" options={GROUP_BY_OPTIONS} value={searchPageGroupTBABy()} onChange={setSearchPageGroupTBABy} />
        </div>
      </section>

      <section>
        <h2>Lists and media</h2>
        <label class="setting">
          <div class="text">
            <h3>Auto save list edits</h3>
            <p>Saves changes in the media list edit mode right away.</p>
          </div>
          <input type="checkbox" class="visually-hidden" checked={userMediaListAutoSave()} onChange={e => setUserMediaListAutoSave(e.target.checked)} />
          <Checkbox checked={userMediaListAutoSave()} />
        </label>
        <div class="setting">
          <div class="text">
            <h3>Voice actor languages</h3>
            <p>Shown on character cards: <strong>{voiceActorLanguages()?.join(", ") || "None"}</strong>. Change them with the language filter on a character page.</p>
          </div>
          <Button disabled={isDefaultVoiceActorLanguages()} onClick={() => setVoiceActorLanguages(DEFAULT_VOICE_ACTOR_LANGUAGES)}>Reset</Button>
        </div>
        <div class="setting">
          <div class="text">
            <h3>Theme player size</h3>
            <p>Size of the player for anime openings and endings.</p>
          </div>
          <ChoiceGroup label="Theme player size" options={THEME_PLAYER_SIZE_OPTIONS} value={themePlayerSize()} onChange={setThemePlayerSize} />
        </div>
      </section>

      <section>
        <h2>Data</h2>
        <div class="setting">
          <div class="text">
            <h3>Saved users</h3>
            <p>Users you searched in the user filter and on the compare page: <strong>{savedUserCount()}</strong>.</p>
          </div>
          <Button disabled={!savedUserCount()} onClick={() => setCachedUserInfos({})}>Clear</Button>
        </div>
      </section>

      <section>
        <h2>Developer</h2>
        <label class="setting">
          <div class="text">
            <h3>Dev branches</h3>
            <p>Shows the branch switcher in the footer.</p>
          </div>
          <input type="checkbox" class="visually-hidden" checked={settingsShowDevBranch()} onChange={e => setSettingsShowDevBranch(e.target.checked)} />
          <Checkbox checked={settingsShowDevBranch()} />
        </label>
      </section>
    </div>
  );
}

function ChoiceGroup(props) {
  return (
    <ButtonGroup label={props.label}>
      <For each={props.options}>{option => (
        <Button choice aria-pressed={props.value === option.id} onClick={() => props.onChange(option.id)}>{option.label}</Button>
      )}</For>
    </ButtonGroup>
  );
}
