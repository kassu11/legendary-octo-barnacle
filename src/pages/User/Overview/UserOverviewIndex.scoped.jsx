import { useParams } from "@solidjs/router";
import { createEffect, createMemo, Show } from "solid-js";
import "./UserOverviewIndex.scoped.css";
import { useUser } from "@/state/providers.js";
import { ActivityHistoryScoped } from "./ActivityHistory.scoped.jsx";
import { FavouritesReel } from "./FavouritesReel.scoped.jsx";
import { FavouriteMediaReel } from "./FavouriteMediaReel.scoped.jsx";
import { FavouriteStudios } from "./FavouriteStudios.scoped.jsx";
import { MediaStatistics } from "./MediaStatistics.scoped.jsx";
import { GenreOverview } from "./GenreOverview.scoped.jsx";
import { UserActivityReel } from "./UserActivityReel.scoped.jsx";
import { UserAbout } from "./UserAbout.scoped.jsx";
import { setPageTitle } from "@/utils/setPageTitle";

export function Overview() {
  const params = useParams();
  const { user, userModified } = useUser();
  const userId = createMemo(() => user().id);
  const favouritesUrl = () => "/user/" + user().name + "/favourites";

  createEffect(() => {
    setPageTitle(`${user().name} profile - LOB`);
  });

  return (
    <div class="user-profile-overview-body" classList={{ outdated: user().name.toLowerCase() !== params.name.toLowerCase() }}>
      <div class="user-info-container">
        <div class="summary">
          <ActivityHistoryScoped history={user().stats?.activityHistory || []} />
          <Show when={user().about}>
            <UserAbout text={user().about} />
          </Show>
        </div>
        <div class="favourites">
          <Show when={user().favourites.anime.edges.length}>
            <FavouriteMediaReel title="Favourite anime" href={favouritesUrl() + "/anime"} edges={user().favourites.anime.edges} modified={userModified()} />
          </Show>
          <Show when={user().favourites.manga.edges.length}>
            <FavouriteMediaReel title="Favourite manga" href={favouritesUrl() + "/manga"} edges={user().favourites.manga.edges} modified={userModified()} />
          </Show>
          <Show when={user().favourites.characters.edges.length}>
            <FavouritesReel title="Favourite characters" href={favouritesUrl() + "/characters"} type="character" edges={user().favourites.characters.edges} />
          </Show>
          <Show when={user().favourites.staff.edges.length}>
            <FavouritesReel title="Favourite staff" href={favouritesUrl() + "/staff"} type="staff" edges={user().favourites.staff.edges} />
          </Show>
          <Show when={user().favourites.studios.edges.length}>
            <FavouriteStudios href={favouritesUrl() + "/studios"} edges={user().favourites.studios.edges} />
          </Show>
        </div>
      </div>
      <div class="user-activity-container">
        <div class="user-profile-progress">
          <Show when={user().statistics.anime.count}>
            <MediaStatistics type="anime" statistics={user().statistics.anime} />
          </Show>
          <Show when={user().statistics.manga.count}>
            <MediaStatistics type="manga" statistics={user().statistics.manga} />
          </Show>
        </div>
        <div class="user-profile-genres">
          <Show when={user().statistics.anime.genrePreview.length}>
            <GenreOverview title="Anime genres" type="anime" userName={user().name} genres={user().statistics.anime.genrePreview} total={user().statistics.anime.count} />
          </Show>
          <Show when={user().statistics.manga.genrePreview.length}>
            <GenreOverview title="Manga genres" type="manga" userName={user().name} genres={user().statistics.manga.genrePreview} total={user().statistics.manga.count} />
          </Show>
        </div>
        <div class="activity-feed">
          <Show when={userId()} keyed>
            <UserActivityReel userId={userId()} />
          </Show>
        </div>
      </div>
    </div>
  );
}
