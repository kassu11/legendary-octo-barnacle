import { A } from "@solidjs/router";
import { Match, Switch } from "solid-js";
import { ExternalLinkIcon, UserSearchIcon, WarningIcon } from "@/assets/icons.jsx";
import "./UserUnavailable.scoped.css";

export function UserUnavailable(props) {
  return (
    <div data-scope-root class="user-unavailable">
      <div class="card">
        <Switch>
          <Match when={props.reason === "not-found"}>
            <UserSearchIcon scoped class="icon" />
            <h1>User not found</h1>
            <p>No public AniList profile has the name <strong>{props.userName}</strong>. The name can be wrong, the user can have changed their name, or the profile can be private.</p>
          </Match>
          <Match when={true}>
            <WarningIcon scoped class="icon" />
            <h1>Could not load the profile</h1>
            <p>AniList did not send the profile of <strong>{props.userName}</strong>.</p>
            <p class="error-message">{props.message}</p>
          </Match>
        </Switch>
        <div class="actions">
          <A scoped class="action" href="/">Go to home page</A>
          <a class="action" href={"https://anilist.co/user/" + encodeURIComponent(props.userName)} target="_blank" rel="noreferrer">
            Open on AniList
            <ExternalLinkIcon scoped class="action-icon" />
          </a>
        </div>
      </div>
    </div>
  );
}
