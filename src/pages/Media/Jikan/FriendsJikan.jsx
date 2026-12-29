import { Show } from "solid-js";
import { MediaInfoFriends } from "@/pages/Media/Anilist/Friends.scoped.jsx";
import { useMediaInfo } from "@/state/providers.js";

// The friends page would use the MyAnimeList id of the url as an AniList id, so it is shown only when the AniList media has loaded
export function MediaInfoFriendsJikan() {
  const { anilistData } = useMediaInfo();

  return (
    <Show when={anilistData()}>
      <MediaInfoFriends />
    </Show>
  );
}
