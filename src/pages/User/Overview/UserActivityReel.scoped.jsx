import { createSignal, Show } from "solid-js";
import "./UserActivityReel.scoped.css";
import { queries } from "@/api/api.js";
import { Button, ButtonGroup } from "@/components/ui/Button.scoped.jsx";
import { ActivityEditor } from "@/components/ActivityEditor.scoped.jsx";
import { ActivityFeed } from "@/components/ActivityFeed.scoped.jsx";
import { authedUserId } from "@/state/globalState.js";
import { createLocalStorageSignal } from "@/utils/localStorageUtils.js";

export function UserActivityReel(props) {
  const [activityType, setActivityType] = createLocalStorageSignal("LOB_PROFILE_ACTIVITY_TYPE", undefined);
  const [publishedActivityId, setPublishedActivityId] = createSignal();

  return (
    <section data-scope-root class="user-activity-reel">
      <header>
        <h2>Activity</h2>
        <ButtonGroup label="Activity type">
          <Button choice aria-pressed={!activityType()} onClick={() => setActivityType(undefined)}>All</Button>
          <Button choice aria-pressed={activityType() === "TEXT"} onClick={() => setActivityType("TEXT")}>Status</Button>
          <Button choice aria-pressed={activityType() === "ANIME_LIST"} onClick={() => setActivityType("ANIME_LIST")}>Anime</Button>
          <Button choice aria-pressed={activityType() === "MANGA_LIST"} onClick={() => setActivityType("MANGA_LIST")}>Manga</Button>
          <Button choice aria-pressed={activityType() === "MESSAGE"} onClick={() => setActivityType("MESSAGE")}>Messages</Button>
        </ButtonGroup>
      </header>
      <Show when={props.userId === authedUserId()}>
        <ActivityEditor label="Write a status" onPublish={activity => setPublishedActivityId(activity.id)} />
      </Show>
      <Show when={{ id: props.userId, type: activityType() }} keyed>{variables => (
        <ActivityFeed query={queries.profileActivity} variables={variables} publishedActivityId={publishedActivityId()} hideProfile />
      )}</Show>
    </section>
  );
}
