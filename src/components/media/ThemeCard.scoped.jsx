import { createMemo, For, Show } from "solid-js";
import { Link } from "@/components/ui/Link.scoped.jsx";
import { ExternalLinkIcon, PlayIcon } from "@/assets/icons.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import "./ThemeCard.scoped.css";

/**
 * Opening, ending or insert song with play buttons for its videos
 *
 * @param {Object} props
 * @param {Object} props.theme AnimeThemes theme
 * @param {string} props.href AnimeThemes page of the theme
 * @param {string} [props.playingLink] Link of the video that is playing, highlights its button
 * @param {(video: Object) => void} props.onPlay
 * @param {string} [props.mainArtist] Slug of the artist whose page the card is on. The other performers are shown as featured artists
 * @param {{ role: string, as?: string, alias?: string }[]} [props.credits] Credits of the main artist, shown when they tell more than that the artist performs the song
 */
export function ThemeCard(props) {
  // Groups are credited once for each of their members
  const artists = createMemo(() => {
    const artistsBySlug = new Map();
    for (const { role, artist } of props.theme.song?.staff || []) {
      if (role === "Performance" && artist.slug !== props.mainArtist && !artistsBySlug.has(artist.slug)) artistsBySlug.set(artist.slug, artist);
    }
    return [...artistsBySlug.values()];
  });

  const credits = () => {
    const texts = [];
    for (const credit of props.credits || []) {
      const text = [
        credit.role !== "Performance" && credit.role,
        credit.as && "as " + credit.as,
        credit.alias && "credited as " + credit.alias,
      ].filter(Boolean).join(" ");
      if (text && !texts.includes(text)) texts.push(text);
    }
    return texts.join(", ");
  };

  return (
    <article class="theme-card" data-scope-root>
      <div class="header">
        <div class="song">
          <h3>{props.theme.song?.title.romaji || "Unknown song"}</h3>
          <Show when={artists().length}>
            <p class="artists">
              <Show when={props.mainArtist}>feat. </Show>
              <For each={artists()}>{(artist, i) => (
                <>
                  <Show when={i() > 0}>{i() === artists().length - 1 ? " & " : ", "}</Show>
                  <Link href={"/artist/" + artist.slug}>{artist.name.main}</Link>
                </>
              )}</For>
            </p>
          </Show>
          <Show when={credits()}>
            <p class="credits">{credits()}</p>
          </Show>
        </div>
        <span class="slug">{props.theme.slug}</span>
      </div>
      <ul class="entries">
        <For each={props.theme.entries}>{entry => (
          <li>
            <div class="entry-info">
              <Show when={props.theme.entries.length > 1}>
                <span class="version">v{entry.version || 1}</span>
              </Show>
              <span class="episodes">{entry.episodes ? "Episodes " + entry.episodes : "No episodes"}</span>
              <Show when={entry.spoiler}>
                <span class="spoiler">Spoiler</span>
              </Show>
              <Show when={entry.nsfw}>
                <span class="nsfw">NSFW</span>
              </Show>
            </div>
            <ul class="videos">
              <For each={entry.videos.nodes}>{video => (
                <li classList={{ selected: props.playingLink === video.link }}>
                  <button class="play" onClick={() => props.onPlay(video)}>
                    <PlayIcon scoped class="icon" />
                    <span>{video.resolution}p</span>
                    <Show when={video.source}>
                      <span class="tag">{video.source}</span>
                    </Show>
                    <Show when={video.nc}>
                      <span class="tag">NC</span>
                      <Tooltip placements={["bottom", "top"]}>No credits</Tooltip>
                    </Show>
                  </button>
                  <a class="open" href={props.href + (entry.version > 1 ? "v" + entry.version : "") + (video.tags ? "-" + video.tags : "")} target="_blank" rel="noreferrer" aria-label="Open in AnimeThemes">
                    <ExternalLinkIcon scoped class="icon" />
                    <Tooltip placements={["bottom", "top"]}>Open in AnimeThemes</Tooltip>
                  </a>
                </li>
              )}</For>
            </ul>
          </li>
        )}</For>
      </ul>
    </article>
  );
}
