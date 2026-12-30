import { Button, ButtonGroup } from "@/components/ui/Button.scoped.jsx";
import "./Activity.scoped.css";
import { batch, createEffect, createSignal, Show } from "solid-js";
import { queries } from "@/api/api.js";
import { ActivityEditor } from "@/components/ActivityEditor.scoped.jsx";
import { ActivityFeed } from "@/components/ActivityFeed.scoped.jsx";
import { createLocalStorageBooleanSignal, createLocalStorageJsonSignal, createLocalStorageSignal } from "@/utils/localStorageUtils.js";

export function Activity() {
  const [activityType, setActivityType] = createLocalStorageSignal("LOB_ACTIVITY_TYPE", undefined);
  const [isFollowing, setIsFollowing] = createLocalStorageBooleanSignal("LOB_ACTIVITY_IS_FOLLOWING", true);
  const [hasReplies, setHasReplies] = createLocalStorageBooleanSignal("LOB_ACTIVITY_HAS_REPLIES", undefined);
  const [variables, setVariables] = createLocalStorageJsonSignal("LOB_ACTIVITY_QUERY", {
    "isFollowing": true,
  });

  const [publishedActivityId, setPublishedActivityId] = createSignal();

  createEffect(() => {
    setVariables(current => {
      const base = {
        ...current,
        activityType: activityType(),
        isFollowing: isFollowing(),
        hasReplies: hasReplies(),
      };

      for (const key of Object.keys(base)) {
        if (base[key] !== current[key]) {
          return base;
        }
      }

      return current;
    });
  });

  return (
    <section class="feed">
      <header>
        <h2>Activity</h2>
        <ButtonGroup label="Feed source">
          <Button choice aria-pressed={isFollowing()} onClick={() => batch(() => {
            setIsFollowing(true);
            setHasReplies(undefined);
          })}>Following</Button>
          <Button choice aria-pressed={!isFollowing()} onClick={() => batch(() => {
            setIsFollowing(false);
            setHasReplies(true);
          })}>Global</Button>
        </ButtonGroup>
        <ButtonGroup fillOnMobile label="Activity type">
          <Button choice aria-pressed={!activityType()} onClick={() => setActivityType(undefined)}>All</Button>
          <Button choice aria-pressed={activityType() === "TEXT"} onClick={() => setActivityType("TEXT")}>Text status</Button>
          <Button choice aria-pressed={activityType() === "MEDIA_LIST"} onClick={() => setActivityType("MEDIA_LIST")}>List progress</Button>
        </ButtonGroup>
      </header>
      <ActivityEditor label="Write a status" onPublish={activity => setPublishedActivityId(activity.id)} />
      <Show when={variables()} keyed>
        <ActivityFeed query={queries.anilistActivity} variables={variables()} publishedActivityId={publishedActivityId()} />
      </Show>
    </section>
  );
}
