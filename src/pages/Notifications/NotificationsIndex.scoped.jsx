import { createSignal, Show } from "solid-js";
import "./NotificationsIndex.scoped.css";
import { signals } from "@/utils/utils.js";
import { modes } from "@/constants/constants.js";
import { NotificationsFeed } from "./NotificationsFeed.scoped.jsx";

export default function Notifications() {
  const [type, setType] = createSignal("all");
  const [isDebug, setIsDebug] = signals.debug();

  document.title = "Notifications - LOB";

  return (
    <div class="notification-page">
      <ol class="flex-space-between">
        <li><button onClick={() => setType("all")}>All</button></li>
        <li><button onClick={() => setType("airing")}>Airing</button></li>
        <li><button onClick={() => setType("activity")}>Activity</button></li>
        <li><button onClick={() => setType("forum")}>Forum</button></li>
        <li><button onClick={() => setType("follows")}>Follows</button></li>
        <li><button onClick={() => setType("media")}>Media</button></li>
      </ol>
      <Show when={modes.debug}>
        <button onClick={() => setIsDebug(s => !s)}>Page fetches: {isDebug() ? "off" : "on"}</button>
      </Show>
      <NotificationsFeed type={type()} fetchesDisabled={isDebug()} />
    </div>
  );
}
