import { Link } from "@/components/ui/Link.scoped.jsx";
import { ErrorBoundary, For, Match, Show, Switch } from "solid-js";
import "./ExternalLinksOld.scoped.css";
import { LinkIcon } from "@/assets/icons.jsx";

export function ExternalLinksOld(props) {
  return (
    <ErrorBoundary fallback="External links error">
      <Show when={props.hashtag || props.externalLinks?.length}>
        <div class="external">
          <h2>External links</h2>
          <ul>
            <Show when={props.hashtag}>
              <li>
                <Link external href={`https://nitter.net/search?q=${props.hashtag.replaceAll("#", "%23")}`}>{props.hashtag}</Link>
              </li>
            </Show>
            <For each={props.externalLinks}>{link => (
              <li class="cp-external-link">
                <div class="icon" style={{background: link.color}}>
                  <Show when={link.icon} fallback={
                    <LinkIcon scoped />
                  }>
                    <img src={link.icon} alt="Site favicon." />
                  </Show>
                </div>
                <span>
                  <Link external href={link.url}>{link.site || link.name}</Link>
                  <Show when={link.language}>
                    <sup>
                      <Switch fallback={link.language}>
                        <Match when={link.language === "Japanese"}>JP</Match>
                        <Match when={link.language === "English"}>EN</Match>
                      </Switch>
                    </sup>
                  </Show>
                  <Show when={link.notes}> ({link.notes})</Show>
                </span>
              </li>
            )}</For>
          </ul>
        </div>
      </Show>
    </ErrorBoundary>
  );
};
