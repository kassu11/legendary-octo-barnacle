import { render } from "solid-js/web"
import { Router, Route, Navigate } from "@solidjs/router";
import "./index.css"
import App from "./app/App.scoped.jsx"
import { registerServiceWorker } from "./app/registerServiceWorker.js";
import { Home } from "./pages/Home/HomeIndex.scoped.jsx"
import { CurrentMediaList } from "./pages/Home/CurrentMediaListIndex.scoped.jsx";
import Authentication from "./pages/Authentication/AuthenticationIndex.jsx";
import { AuthenticationProvider } from "./state/AuthenticationContext.jsx";
import { ResponsiveProvider } from "./state/ResponsiveContext";
import { User } from "./pages/User/UserIndex.scoped.jsx";
import { StatsMediaOverview } from "./pages/User/Stats/Overview/UserStatsOverviewIndex.scoped.jsx";
import { StatsMediaGenres } from "./pages/User/Stats/Genres/UserStatsGenresIndex.jsx";
import { StatsMediaTags } from "./pages/User/Stats/Tags/UserStatsTagsIndex.jsx";
import { StatsAnimeStudios } from "./pages/User/Stats/Studios/UserStatsStudiosIndex.jsx";
import { StatsAnimeVoiceActors } from "./pages/User/Stats/VoiceActors/UserStatsVoiceActorsIndex.jsx";
import { StatsMediaStaff } from "./pages/User/Stats/Staff/UserStatsStaffIndex.jsx";
import Artist from "./pages/Artist/ArtistIndex.scoped.jsx";
import Notifications from "./pages/Notifications/NotificationsIndex.scoped.jsx";
import { MangaCharacters, AnimeCharacters, MangaStaff, AnimeStaff } from "./pages/Entities/EntitiesIndex.scoped.jsx";
import { Staff as AnilistStaff } from "./pages/Staff/StaffIndex.scoped.jsx";
import { Character as AnilistCharacter } from "./pages/Character/CharacterIndex.scoped.jsx";
import { Studio as AnilistStudio } from "./pages/Studio/StudioIndex.scoped.jsx";
import { ActivityPage } from "./pages/Activity/ActivityIndex.scoped.jsx";
import ComparePage from "./pages/Compare/CompareIndex.scoped.jsx";
import { MediaInfoHomeJikan, MediaInfoWrapperJikan } from "./pages/Media/Jikan/MediaJikanIndex.scoped.jsx";
import { MediaInfoCharactersJikan, MediaInfoStaffJikan } from "./pages/Media/Jikan/Entities.scoped.jsx";
import { MediaInfoRelationsJikan } from "./pages/Media/Jikan/Relations.scoped.jsx";
import { MediaInfoRecommendationsJikan } from "./pages/Media/Jikan/Recommendations.scoped.jsx";
import { MediaInfoEpisodesJikan } from "./pages/Media/Jikan/Episodes.scoped.jsx";
import { MediaInfoThemesJikan } from "./pages/Media/Jikan/Themes.scoped.jsx";
import { MediaInfoFriendsJikan } from "./pages/Media/Jikan/FriendsJikan.jsx";
import { CharacterJikan } from "./pages/EntityJikan/CharacterJikan.jsx";
import { StaffJikan } from "./pages/EntityJikan/StaffJikan.jsx";
import { StudioJikan } from "./pages/EntityJikan/StudioJikan.jsx";
import { Overview } from "./pages/User/Overview/UserOverviewIndex.scoped.jsx";
import { UserMediaList } from "./pages/User/MediaList/UserMediaListIndex.scoped.jsx";
import { IndexFavouriteScoped } from "./pages/User/Favourites/UserFavouritesIndex.scoped.jsx";
import { Stats, StatsDefaultPage } from "./pages/User/Stats/UserStatsIndex.scoped.jsx";
import { MediaInfoContent, MediaInfoHome, MediaPageRedirect } from "./pages/Media/Anilist/MediaAnilistIndex.scoped.jsx";
import { MediaInfoRecommendations } from "./pages/Media/Anilist/Recommendations.scoped.jsx";
import { MediaInfoRelations } from "./pages/Media/Anilist/Relations.scoped.jsx";
import { MediaInfoFriends } from "./pages/Media/Anilist/Friends.scoped.jsx";
import { MediaInfoWatch } from "./pages/Media/Anilist/Watch.scoped.jsx";
import { MediaInfoThemes } from "./pages/Media/Anilist/Themes.scoped.jsx";
import { Socials } from "./pages/User/Socials/UserSocialsIndex.scoped.jsx";
import { SettingsPage } from "./pages/Settings/SettingsIndex.scoped";
import { SearchPage } from "./pages/Search/SearchIndex.scoped";
import { UserSequels } from "./pages/User/Sequels/UserSequelsIndex.scoped";
import { UserAdaptations } from "./pages/User/Adaptations/UserAdaptationsIndex.scoped.jsx";
import { PageMessage } from "./components/PageMessage.scoped.jsx";
import { isSearchHeaderForType } from "./utils/searchHeaderUtils";
import { setPageTitle } from "./utils/setPageTitle";

const root = document.getElementById("root")

registerServiceWorker();

const idFilter = {
  id: /^\d+$/,
}
const searchFilter = type => ({
  type,
  header: header => isSearchHeaderForType(header, type),
});

function NotFound() {
  setPageTitle("Page not found - LOB");

  return <PageMessage>Page not found (404)</PageMessage>;
}

render(
  () => (
    <AuthenticationProvider>
      <ResponsiveProvider>
        <Router root={App} base={__BASE__}>
          <Route path="/" component={Home} />
          <Route path="/current/:type" matchFilters={{ type: ["anime", "manga"] }} component={CurrentMediaList} />
          <Route path="/authentication" component={Authentication} />
          <Route path="/notifications/:type?" matchFilters={{ type: ["airing", "activity", "forum", "follows", "media"] }} component={Notifications} />
          <Route path="/settings" component={SettingsPage} />
          <Route path="/activity/:id" matchFilters={idFilter} component={ActivityPage} />
          {/* <Route path="/compare/:type" matchFilters={{ type: ["anime", "manga"] }} component={ComparePage} /> */}
          <Route path="/compare">
            <Route path="/" component={() => <Navigate href="anime" />} />
            <Route path="/:type" matchFilters={{ type: ["anime", "manga"] }} component={ComparePage} />
            <Route path="*" component={() => <Navigate href="/compare" />} />
          </Route>
          <Route path="/:api/:mode/:type" matchFilters={{ api: ["ani", "mal"], mode: ["browse", "search"], type: ["anime", "manga", "media"] }} component={SearchPage}>
            <Route path="/:header?" matchFilters={searchFilter("anime")} />
            <Route path="/:header?" matchFilters={searchFilter("manga")} />
            <Route path="/:header?" matchFilters={searchFilter("media")} />
          </Route>
          <Route path="/artist/:name" component={Artist} />
          <Route path="/:api">
            <Route path="/:sub/:id/:name?" matchFilters={{ api: "ani" }}>
              <Route path="/" matchFilters={{ ...idFilter, sub: "character" }} component={AnilistCharacter} />
              <Route path="/" matchFilters={{ ...idFilter, sub: "staff" }} component={AnilistStaff} />
              <Route path="/" matchFilters={{ ...idFilter, sub: "studio" }} component={AnilistStudio} />
            </Route>
            <Route path="/:sub/:id/:name?" matchFilters={{ api: "mal" }}>
              <Route path="/" matchFilters={{ ...idFilter, sub: "character" }} component={CharacterJikan} />
              <Route path="/" matchFilters={{ ...idFilter, sub: "staff" }} component={StaffJikan} />
              <Route path="/" matchFilters={{ ...idFilter, sub: "studio" }} component={StudioJikan} />
            </Route>
          </Route>
          <Route path="/:type/:id/:name?" matchFilters={{ ...idFilter, type: ["anime", "manga"] }} component={MediaPageRedirect} />

          <Route path="/:api">
            <Route path="/:type/:id/:name?" matchFilters={{ ...idFilter, api: "ani" }} component={MediaInfoContent}>
              <Route path="/" matchFilters={{ type: ["anime", "manga"] }} component={MediaInfoHome} />
              <Route path="/:sub" matchFilters={{ sub: "characters" }}>
                <Route path="/" matchFilters={{ type: "anime" }} component={AnimeCharacters} />
                <Route path="/" matchFilters={{ type: "manga" }} component={MangaCharacters} />
              </Route>
              <Route path="/:sub" matchFilters={{ sub: "staff" }}>
                <Route path="/" matchFilters={{ type: "anime" }} component={AnimeStaff} />
                <Route path="/" matchFilters={{ type: "manga" }} component={MangaStaff} />
              </Route>
              <Route path="/:sub" matchFilters={{ sub: "recommendations", type: ["anime", "manga"] }} component={MediaInfoRecommendations} />
              <Route path="/:sub" matchFilters={{ sub: "relations", type: ["anime", "manga"] }} component={MediaInfoRelations} />
              <Route path="/:sub" matchFilters={{ sub: "friends", type: ["anime", "manga"] }} component={MediaInfoFriends} />
              <Route path="/:sub" matchFilters={{ sub: "episodes", type: "anime" }} component={MediaInfoWatch} />
              <Route path="/:sub" matchFilters={{ sub: "themes", type: "anime" }} component={MediaInfoThemes} />
            </Route>
            <Route path="/:type/:id/:name?" matchFilters={{ ...idFilter, api: "mal" }} component={MediaInfoWrapperJikan}>
              <Route path="/" matchFilters={{ type: ["anime", "manga"] }} component={MediaInfoHomeJikan} />
              <Route path="/:sub">
                <Route path="/" matchFilters={{ sub: "characters", type: ["anime", "manga"] }} component={MediaInfoCharactersJikan} />
                <Route path="/" matchFilters={{ sub: "staff", type: ["anime", "manga"] }} component={MediaInfoStaffJikan} />
                <Route path="/" matchFilters={{ sub: "relations", type: ["anime", "manga"] }} component={MediaInfoRelationsJikan} />
                <Route path="/" matchFilters={{ sub: "recommendations", type: ["anime", "manga"] }} component={MediaInfoRecommendationsJikan} />
                <Route path="/" matchFilters={{ sub: "friends", type: ["anime", "manga"] }} component={MediaInfoFriendsJikan} />
                <Route path="/" matchFilters={{ sub: "episodes", type: "anime" }} component={MediaInfoEpisodesJikan} />
                <Route path="/" matchFilters={{ sub: "themes", type: "anime" }} component={MediaInfoThemesJikan} />
              </Route>
            </Route>
          </Route>

          {/* User profile page */}
          <Route path="/user/:name" component={User}>
            {/* Default to user overview page */}
            <Route path="/" component={Overview} />

            {/* All pages that can change content based on media type */}
            <Route path="/:type" matchFilters={{ type: [ "anime", "manga" ] }}>

              {/* Default to list view */}
              <Route path="/" component={() => <Navigate href="list" />} />
              <Route path="/list/:list?" component={UserMediaList} />
              <Route path="/sequels" component={UserSequels} />
              <Route path="/adaptations" component={() => <UserAdaptations relationType="ADAPTATION" />} />
              <Route path="/sources" component={() => <UserAdaptations relationType="SOURCE" />} />

              {/* User stats page */}
              <Route path="/stats" component={Stats}>
                {/* Default to the last opened stats page */}
                <Route path="/" component={StatsDefaultPage} />

                <Route path="/overview" component={StatsMediaOverview} />
                <Route path="/genres" component={StatsMediaGenres} />
                <Route path="/tags" component={StatsMediaTags} />
                <Route path="/staff" component={StatsMediaStaff} />

                {/* Mangas don't have studios or voice actors */}
                <Route path="/studios" matchFilters={{ type: "anime" }} component={StatsAnimeStudios} />
                <Route path="/voice-actors" matchFilters={{ type: "anime" }} component={StatsAnimeVoiceActors} />

              </Route>

            </Route>
            <Route path="/favourites/:favouriteType?" component={IndexFavouriteScoped} />
            <Route path="/socials/:socialType?" component={Socials} />

          </Route>
          <Route path="*404" component={NotFound} />
        </Router>
      </ResponsiveProvider>
    </AuthenticationProvider>
  ),
  root
);
