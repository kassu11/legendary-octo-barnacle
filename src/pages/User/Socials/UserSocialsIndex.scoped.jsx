import { A, useParams } from "@solidjs/router";
import { createEffect, For, on, Show } from "solid-js";
import { useUser } from "@/state/providers.js";
import { signals } from "@/utils/utils.js";
import { modes } from "@/constants/constants.js";
import { SocialUserList } from "./SocialUserList.scoped.jsx";
import { SOCIAL_TYPES } from "@/constants/pageTypes.js";
import "./UserSocialsIndex.scoped.css";

export function Socials() {
  const params = useParams();
  const { user } = useUser();
  const [isDebug, setIsDebug] = signals.debug();
  createEffect(on(user, u => {
    document.title = `${u.name} socials - LOB`;
  }));

  const selected = () => SOCIAL_TYPES.find(social => social.id === params.socialType) || SOCIAL_TYPES[0];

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
                  classList={{ selected: selected().id === social.id }}
                  href={"/user/" + user().name + "/socials/" + social.id}
                >
                  {social.description}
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
      <Show when={selected().id + user().id} keyed>
        <SocialUserList type={selected().id} userId={user().id} fetchesDisabled={isDebug()} />
      </Show>
    </div>
  );
}
