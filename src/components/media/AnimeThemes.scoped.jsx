import { Link } from "@/components/ui/Link.scoped.jsx";
import { Button } from "@/components/ui/Button.scoped.jsx";
import "./AnimeThemes.scoped.css";
import { asserts } from "@/utils/utils.js";
import { ErrorBoundary, For, Match, Show, Switch } from "solid-js";

export function AnimeTheme(props) {
  asserts.assertTruthy(props.video, "Missing video element for playback");
  asserts.assertTruthy(props.theme, "Theme data is missing");
  let artistAndCharacter = false;
  const artists = () => props.theme.song?.staff.filter(staff => staff.role === "Performance").map(staff => staff.artist);

  return (
    <ErrorBoundary fallback="AnimeThemes row error">
      <div class="theme-container">
        <div class="header">
          <p>{props.theme.slug}</p>
          <Show when={props.theme.song}>
            <p>{props.theme.song.title.romaji}
              <Switch>
                <Match when={props.mainArtist}>
                  <Show when={artists().length > 1}> feat </Show>
                </Match>
                <Match when={artists().length}> by </Match>
              </Switch>
              <For each={artists()}>{artist => (
                <Show when={!props.mainArtist || artist.slug !== props.mainArtist}>
                  <Show when={artistAndCharacter} fallback={artistAndCharacter = true}> & </Show>
                  <Link href={"/artist/" + artist.slug}>{artist.name.main}</Link>
                </Show>
              )}</For>
            </p>
          </Show>
          {props.children}
        </div>
        <For each={props.theme.entries}>{row => (
          <div class="details">
            <p>v{row.version || 1}</p>
            <p>Ep: {row.episodes || "-"}</p>
            <Show when={row.spoiler}><p class="spoiler">Spoilers</p></Show>
            <div class="play-button-container">
              <For each={row.videos.nodes}>{video => (
                <div class="play-button">
                  <Button onClick={() => props.video.src = video.link}>Play</Button>
                  <Link external href={props.href + (row.version > 1 ? "v" + row.version : "") + (video.tags ? "-" + video.tags : "")}>Open</Link>
                  <span>{video.resolution}</span>
                  <span>{video.source}</span>
                  <span>{video.nc && "NC"}</span>
                </div>
              )}</For>
            </div>
          </div>
        )}</For>
      </div>
    </ErrorBoundary>
  );
}

