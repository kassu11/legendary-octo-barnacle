import { For, Show } from "solid-js";
import { A, useParams } from "@solidjs/router";
import "./NotificationsIndex.scoped.css";
import { signals } from "@/utils/utils.js";
import { modes } from "@/constants/constants.js";
import { LoginRequired } from "@/components/LoginRequired.scoped.jsx";
import { token2 } from "@/state/globalState.js";
import { NotificationsFeed } from "./NotificationsFeed.scoped.jsx";
import { setPageTitle } from "@/utils/setPageTitle";

const tabs = [
  { href: "/notifications", label: "All" },
  { href: "/notifications/airing", label: "Airing" },
  { href: "/notifications/activity", label: "Activity" },
  { href: "/notifications/forum", label: "Forum" },
  { href: "/notifications/follows", label: "Follows" },
  { href: "/notifications/media", label: "Media" },
];

export default function Notifications() {
  const params = useParams();
  const [isDebug, setIsDebug] = signals.debug();

  setPageTitle("Notifications - LOB");

  return (
    <div class="notification-page">
      <div class="header">
        <h1>Notifications</h1>
        <Show when={modes.debug && token2()}>
          <button class="debug-toggle" classList={{ off: isDebug() }} aria-pressed={!isDebug()} onClick={() => setIsDebug(s => !s)}>
            Page fetches: {isDebug() ? "off" : "on"}
          </button>
        </Show>
      </div>
      <Show when={token2()} fallback={<div class="content"><LoginRequired message="Log in with AniList to see your notifications." /></div>}>
        <div class="type-tabs-scroller">
          <ol class="type-tabs" aria-label="Notification type">
            <For each={tabs}>{tab => (
              <li>
                <A scoped class="tab" href={tab.href} end>{tab.label}</A>
              </li>
            )}</For>
          </ol>
        </div>
        <div class="content">
          <NotificationsFeed type={params.type ?? "all"} fetchesDisabled={isDebug()} />
        </div>
      </Show>
    </div>
  );
}
