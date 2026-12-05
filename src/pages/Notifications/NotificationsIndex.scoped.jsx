import { createSignal, For, Show } from "solid-js";
import "./NotificationsIndex.scoped.css";
import { signals } from "@/utils/utils.js";
import { modes } from "@/constants/constants.js";
import { NotificationsFeed } from "./NotificationsFeed.scoped.jsx";

const tabs = [
  { type: "all", label: "All" },
  { type: "airing", label: "Airing" },
  { type: "activity", label: "Activity" },
  { type: "forum", label: "Forum" },
  { type: "follows", label: "Follows" },
  { type: "media", label: "Media" },
];

export default function Notifications() {
  const [type, setType] = createSignal("all");
  const [isDebug, setIsDebug] = signals.debug();

  document.title = "Notifications - LOB";

  return (
    <div class="notification-page">
      <div class="header">
        <h1>Notifications</h1>
        <Show when={modes.debug}>
          <button class="debug-toggle" classList={{ off: isDebug() }} aria-pressed={!isDebug()} onClick={() => setIsDebug(s => !s)}>
            Page fetches: {isDebug() ? "off" : "on"}
          </button>
        </Show>
      </div>
      <ol class="type-tabs" aria-label="Notification type">
        <For each={tabs}>{tab => (
          <li>
            <button classList={{ selected: type() === tab.type }} aria-pressed={type() === tab.type} onClick={() => setType(tab.type)}>{tab.label}</button>
          </li>
        )}</For>
      </ol>
      <NotificationsFeed type={type()} fetchesDisabled={isDebug()} />
    </div>
  );
}
