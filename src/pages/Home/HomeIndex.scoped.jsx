import { Navigate } from "@solidjs/router";
import { Show } from "solid-js";
import "./HomeIndex.scoped.css";
import { useAuthentication } from "@/state/providers.js";
import { CurrentWatchingMediaScoped } from "./CurrentWatchingMedia.scoped.jsx";
import { Activity } from "./Activity.scoped.jsx";
import { setPageTitle } from "@/utils/setPageTitle";

export function Home() {
  const { accessToken, authUserData } = useAuthentication();

  setPageTitle("Home - LOB");

  return (
    <Show when={accessToken()} fallback={<Navigate href="/ani/browse/media" />}>
      <Show when={authUserData()}>
        <div class="pg-home">
          <CurrentWatchingMediaScoped token={accessToken()} userId={authUserData().data.id} />
          <Activity token={accessToken()} />
        </div>
      </Show>
    </Show>
  )
}


