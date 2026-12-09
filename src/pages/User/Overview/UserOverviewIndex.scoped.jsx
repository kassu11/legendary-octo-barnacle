import { createMemo, Match, Show, Switch } from "solid-js";
import "./UserOverviewIndex.scoped.css";
import { useUser } from "@/state/providers.js";
import { ActivityHistoryScoped } from "./ActivityHistory.scoped.jsx";
import { FavouritesReel } from "./FavouritesReel.scoped.jsx";
import { FavouriteMediaReel } from "./FavouriteMediaReel.scoped.jsx";
import { FavouriteStudios } from "./FavouriteStudios.scoped.jsx";
import { MediaStatistics } from "./MediaStatistics.scoped.jsx";
import { GenreOverview } from "./GenreOverview.scoped.jsx";
import { UserActivityReel } from "./UserActivityReel.scoped.jsx";

export function Overview() {
  const { user } = useUser();
  const userId = createMemo(() => user().id);

  return (
    <div class="user-profile-overview-body">
      <div class="user-info-container">
        <Switch>
          <Match when={user().donatorTier === 1}>
            <p class="donator-badge">{user().donatorBadge}</p>
          </Match>
          <Match when={user().donatorTier === 2}>
            <p class="donator-badge">{user().donatorBadge} (fancy)</p>
          </Match>
          <Match when={user().donatorTier === 3}>
            <p class="donator-badge">{user().donatorBadge} (extra fancy)</p>
          </Match>
        </Switch>
        <ActivityHistoryScoped history={user().stats?.activityHistory || []} />
        <Show when={user().favourites.anime.edges.length}>
          <FavouriteMediaReel title="Favourite animes" edges={user().favourites.anime.edges} />
        </Show>
        <Show when={user().favourites.manga.edges.length}>
          <FavouriteMediaReel title="Favourite manga" edges={user().favourites.manga.edges} />
        </Show>
        <Show when={user().favourites.characters.edges.length}>
          <FavouritesReel title="Favourite characters" type="character" edges={user().favourites.characters.edges} />
        </Show>
        <Show when={user().favourites.staff.edges.length}>
          <FavouritesReel title="Favourite staff" type="staff" edges={user().favourites.staff.edges} />
        </Show>
        <Show when={user().favourites.studios.edges.length}>
          <FavouriteStudios edges={user().favourites.studios.edges} />
        </Show>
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
          <Show when={user().statistics.anime.count}>
            <GenreOverview title="Anime genre overview" type="anime" userName={user().name} genres={user().statistics.anime.genrePreview} total={user().statistics.anime.count} />
          </Show>
          <Show when={user().statistics.manga.count}>
            <GenreOverview title="Manga genre overview" type="manga" userName={user().name} genres={user().statistics.manga.genrePreview} total={user().statistics.manga.count} />
          </Show>
        </div>
        <Show when={userId()} keyed>
          <UserActivityReel userId={userId()} />
        </Show>
      </div>
    </div>
  );
}
