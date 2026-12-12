import "./Activity.scoped.css";
import { batch, createEffect, Show } from "solid-js";
import { HomePageActivityReel } from "./ActivityReel.jsx";
import { createLocalStorageBooleanSignal, createLocalStorageJsonSignal, createLocalStorageSignal } from "@/utils/localStorageUtils.js";

export function Activity() {
  const [activityType, setActivityType] = createLocalStorageSignal("LOB_ACTIVITY_TYPE", undefined);
  const [isFollowing, setIsFollowing] = createLocalStorageBooleanSignal("LOB_ACTIVITY_IS_FOLLOWING", true);
  const [hasReplies, setHasReplies] = createLocalStorageBooleanSignal("LOB_ACTIVITY_HAS_REPLIES", undefined);
  const [variables, setVariables] = createLocalStorageJsonSignal("LOB_ACTIVITY_QUERY", {
    "isFollowing": true,
  });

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
        <div class="choice-group" role="group" aria-label="Activity type">
          <button aria-pressed={!activityType()} onClick={() => setActivityType(undefined)}>All</button>
          <button aria-pressed={activityType() === "TEXT"} onClick={() => setActivityType("TEXT")}>Text status</button>
          <button aria-pressed={activityType() === "MEDIA_LIST"} onClick={() => setActivityType("MEDIA_LIST")}>List progress</button>
        </div>
        <div class="choice-group" role="group" aria-label="Feed source">
          <button aria-pressed={isFollowing()} onClick={() => batch(() => {
            setIsFollowing(true);
            setHasReplies(undefined);
          })}>Following</button>
          <button aria-pressed={!isFollowing()} onClick={() => batch(() => {
            setIsFollowing(false);
            setHasReplies(true);
          })}>Global</button>
        </div>
      </header>
      <Show when={variables()} keyed>
        <HomePageActivityReel variables={variables()}/>
      </Show>
    </section>
  );
}
