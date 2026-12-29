import { createMemo, ErrorBoundary, For, Show } from "solid-js";
import { ExternalLinkIcon, LinkIcon, PlayIcon } from "@/assets/icons.jsx";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";
import { SectionHeader } from "@/components/ui/SectionHeader.scoped.jsx";
import { useMediaInfo } from "@/state/providers.js";
import "./Watch.scoped.css";
import { PageMessage } from "@/components/PageMessage.scoped.jsx";

export function WatchPreview(props) {
  return (
    <Show when={props.streamingEpisodes?.length}>
      <section class="watch-preview">
        <SectionHeader scoped class="section-header" subNavigation href={props.href} title="Episodes" />
        <GridReelAutoFill scoped class="grid-reel-auto-fill">
          <For each={props.streamingEpisodes}>{episode => (
            <Episode episode={episode} />
          )}</For>
        </GridReelAutoFill>
      </section>
    </Show>
  );
}

export function MediaInfoWatch() {
  const { anilistData } = useMediaInfo();
  const media = () => anilistData()?.data.data.Media;
  const streamingLinks = createMemo(() => media()?.externalLinks?.filter(link => link.type === "STREAMING" && !link.isDisabled) || []);

  return (
    <ErrorBoundary fallback={<PageMessage>Watch page error</PageMessage>}>
      <div class="watch-page">
        <Show when={streamingLinks().length}>
          <section class="services">
            <h2>Where to watch</h2>
            <ul>
              <For each={streamingLinks()}>{link => (
                <li>
                  <a href={link.url} target="_blank" rel="noreferrer">
                    <span class="icon" style={{ "background-color": link.color }}>
                      <Show when={link.icon} fallback={<LinkIcon scoped />}>
                        <img src={link.icon} alt="" />
                      </Show>
                    </span>
                    <span>{link.site}</span>
                    <Show when={link.language}>
                      <span class="language">{link.language}</span>
                    </Show>
                    <ExternalLinkIcon scoped class="external-icon" />
                  </a>
                </li>
              )}</For>
            </ul>
          </section>
        </Show>
        <section class="episodes">
          <h2>Episodes</h2>
          <Show when={media()?.streamingEpisodes?.length} fallback={<p class="empty">No episodes to watch.</p>}>
            <ol>
              <For each={media().streamingEpisodes}>{episode => (
                <li>
                  <Episode episode={episode} />
                </li>
              )}</For>
            </ol>
          </Show>
        </section>
      </div>
    </ErrorBoundary>
  );
}

function Episode(props) {
  return (
    <a class="episode" href={props.episode.url} target="_blank" rel="noreferrer">
      <span class="thumbnail">
        <img src={props.episode.thumbnail} alt="" loading="lazy" />
        <span class="play">
          <PlayIcon scoped class="icon" />
        </span>
      </span>
      <span class="title line-clamp">{props.episode.title}</span>
    </a>
  );
}
