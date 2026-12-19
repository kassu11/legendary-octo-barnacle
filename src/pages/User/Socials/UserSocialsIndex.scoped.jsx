import { A, useParams } from "@solidjs/router";
import { createEffect, For, on, Show } from "solid-js";
import { useUser } from "@/state/providers.js";
import { signals } from "@/utils/utils.js";
import { modes } from "@/constants/constants.js";
import { SocialUserList } from "./SocialUserList.scoped.jsx";
import "./UserSocialsIndex.scoped.css";

const SOCIAL_TYPES = [
  { type: "following", label: "Following" },
  { type: "followers", label: "Followers" },
];

export function Socials() {
  const params = useParams();
  const { user } = useUser();
  const [isDebug, setIsDebug] = signals.debug();
  createEffect(on(user, u => {
    document.title = `${u.name} socials - LOB`;
  }));

  const selected = () => SOCIAL_TYPES.find(social => social.type === params.socialType) || SOCIAL_TYPES[0];

  return (
    <div class="user-profile-socials">
      <div class="header">
        <nav class="social-types" aria-label="Social types">
          <ul>
            <For each={SOCIAL_TYPES}>{social => (
              <li>
                <A
                  scoped
                  class="type-link"
                  noScroll
                  classList={{ selected: selected().type === social.type }}
                  href={"/user/" + user().name + "/socials/" + social.type}
                >
                  {social.label}
                </A>
              </li>
            )}</For>
          </ul>
        </nav>
        <Show when={modes.debug}>
          <button class="debug-toggle" classList={{ off: isDebug() }} aria-pressed={!isDebug()} onClick={() => setIsDebug(s => !s)}>
            Page fetches: {isDebug() ? "off" : "on"}
          </button>
        </Show>
      </div>
      <Show when={selected().type + user().id} keyed>
        <SocialUserList type={selected().type} userId={user().id} fetchesDisabled={isDebug()} />
      </Show>
    </div>
  );
}
