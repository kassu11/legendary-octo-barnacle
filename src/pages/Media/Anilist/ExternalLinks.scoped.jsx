import { createMemo, ErrorBoundary, For, Match, Show, Switch } from "solid-js";
import { ExternalLinkIcon, LinkIcon } from "@/assets/icons.jsx";
import "./ExternalLinks.scoped.css";

const LINK_GROUPS = [
  { type: "STREAMING", title: "Streaming" },
  { type: "INFO", title: "Info" },
  { type: "SOCIAL", title: "Social" },
];

export function ExternalLinks(props) {
  const linksByType = createMemo(() => {
    const groups = { STREAMING: [], INFO: [], SOCIAL: [] };
    for (const link of props.externalLinks || []) {
      if (link.isDisabled) continue;
      (groups[link.type] || groups.INFO).push(link);
    }
    return groups;
  });

  return (
    <ErrorBoundary fallback="External links error">
      <Show when={props.hashtag || props.externalLinks?.length}>
        <section class="external-links">
          <h2>Links</h2>
          <For each={LINK_GROUPS}>{group => (
            <Show when={linksByType()[group.type].length}>
              <h3>{group.title}</h3>
              <ul>
                <For each={linksByType()[group.type]}>{link => (
                  <li>
                    <a href={link.url} target="_blank" rel="noreferrer">
                      <span class="icon" style={{ "background-color": link.color }}>
                        <Show when={link.icon} fallback={<LinkIcon scoped />}>
                          <img src={link.icon} alt="" />
                        </Show>
                      </span>
                      <span class="name">{link.site}</span>
                      <Show when={link.language}>
                        <span class="language">
                          <Switch fallback={link.language}>
                            <Match when={link.language === "Japanese"}>JP</Match>
                            <Match when={link.language === "English"}>EN</Match>
                          </Switch>
                        </span>
                      </Show>
                      <ExternalLinkIcon scoped class="external-icon" />
                    </a>
                    <Show when={link.notes}>
                      <p class="notes">{link.notes}</p>
                    </Show>
                  </li>
                )}</For>
              </ul>
            </Show>
          )}</For>
          <Show when={props.hashtag}>
            <h3>Hashtag</h3>
            <p class="hashtag">{props.hashtag}</p>
          </Show>
        </section>
      </Show>
    </ErrorBoundary>
  );
}
