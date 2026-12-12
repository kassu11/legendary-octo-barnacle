import { A, useParams, useSearchParams } from "@solidjs/router";
import { createEffect, createMemo, createSignal, ErrorBoundary, For, Match, on, onCleanup, Show, Switch } from "solid-js";
import { queries } from "@/api/api.js";
import { createAnimeThemesFetcher, sendAnimeThemesFetcher } from "@/api/fetcherUtils.js";
import { Link } from "@/components/ui/Link.scoped.jsx";
import { CloseIcon, ExternalLinkIcon, FullscreenIcon, PlayerMediumIcon, PlayerSmallIcon, PlayIcon } from "@/assets/icons.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";
import { SectionHeader } from "@/components/ui/SectionHeader.scoped.jsx";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import "./Themes.scoped.css";

const groupTitles = { OP: "Openings", ED: "Endings", IN: "Insert songs" };

const performers = theme => theme.song?.staff.filter(staff => staff.role === "Performance").map(staff => staff.artist) || [];

export function ThemesPreview(props) {
  const [themeData, setThemeData] = createSignal(undefined, { equals: false });

  const controller = createCleanUpAbortController();
  let fetcher;
  createEffect(() => {
    const signal = controller.abortAndRenew();
    fetcher = createAnimeThemesFetcher(queries.animeThemesByExternalSite, { site: "ANILIST", id: [props.mediaId] }, signal);
    sendAnimeThemesFetcher(fetcher, {
      name: "Themes preview",
      onFetch: () => controller.disable(),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === fetcher.cacheKey) setThemeData(res.data.data.filterAnimeByExternalSite[0] ?? null);
      },
    });
  });

  return (
    <ErrorBoundary fallback="Themes preview error">
      <Show when={themeData()?.themes.length}>
        <section class="themes-preview">
          <SectionHeader href={props.href} title="Themes" />
          <GridReelAutoFill scoped class="grid-reel-auto-fill">
            <For each={themeData().themes}>{theme => (
              <A scoped class="theme-card" href={props.href + "?theme=" + encodeURIComponent(theme.slug)}>
                <span class="slug">{theme.slug}</span>
                <span class="song">{theme.song?.title.romaji || "Unknown song"}</span>
                <Show when={performers(theme).length}>
                  <span class="artists">{performers(theme).map(artist => artist.name.main).join(", ")}</span>
                </Show>
              </A>
            )}</For>
          </GridReelAutoFill>
        </section>
      </Show>
    </ErrorBoundary>
  );
}

export function MediaInfoThemes() {
  const params = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [themeData, setThemeData] = createSignal(undefined, { equals: false });
  const [themeLoading, setThemeLoading] = createSignal(false);
  const [playing, setPlaying] = createSignal();
  const [playerSize, setPlayerSize] = createSignal("small");

  const controller = createCleanUpAbortController();
  let fetcher;
  createEffect(() => {
    const site = searchParams.isMalId != null ? "MAL" : "ANILIST";
    const signal = controller.abortAndRenew();
    fetcher = createAnimeThemesFetcher(queries.animeThemesByExternalSite, { site, id: [Number(params.id)] }, signal);
    sendAnimeThemesFetcher(fetcher, {
      name: "Themes",
      onFetch: () => controller.disable(),
      onStart: () => setThemeLoading(true),
      onStop: () => setThemeLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === fetcher.cacheKey) setThemeData(res.data.data.filterAnimeByExternalSite[0] ?? null);
      },
    });
  });

  createEffect(on(() => params.id, () => setPlaying(undefined)));

  createEffect(() => {
    const slug = searchParams.theme;
    const themes = themeData()?.themes;
    if (!slug || !themes) return;
    const theme = themes.find(t => t.slug === slug);
    const video = theme?.entries[0]?.videos.nodes[0];
    if (video) setPlaying({ theme, video });
    setSearchParams({ theme: undefined }, { replace: true });
  });

  createEffect(() => {
    if (!playing() || playerSize() !== "full") return;
    const exitFullOnEscape = event => {
      if (event.key === "Escape") setPlayerSize("medium");
    };
    window.addEventListener("keydown", exitFullOnEscape);
    onCleanup(() => window.removeEventListener("keydown", exitFullOnEscape));
  });

  const groups = createMemo(() => {
    const groupsByType = {};
    for (const theme of themeData()?.themes || []) {
      const type = theme.slug.replace(/\d+$/, "");
      const titleType = groupTitles[type] || "Alternatives";
      groupsByType[titleType ] ||= { type, title: titleType, themes: [] };
      groupsByType[titleType ].themes.push(theme);
    }
    return Object.values(groupsByType);
  });

  return (
    <ErrorBoundary fallback="Themes page error">
      <div class="themes-page">
        <Show when={playing()}>
          <section class="player" data-size={playerSize()}>
            <video src={playing().video.link} controls autoplay />
            <div class="now-playing">
              <span class="slug">{playing().theme.slug}</span>
              <span class="song">{playing().theme.song?.title.romaji || "Unknown song"}</span>
              <div class="controls">
                <button classList={{ active: playerSize() === "small" }} aria-pressed={playerSize() === "small"} aria-label="Small player" onClick={() => setPlayerSize("small")}>
                  <PlayerSmallIcon scoped class="icon" />
                  <Tooltip placements={["bottom", "top"]}>Small player</Tooltip>
                </button>
                <button classList={{ active: playerSize() === "medium" }} aria-pressed={playerSize() === "medium"} aria-label="Medium player" onClick={() => setPlayerSize("medium")}>
                  <PlayerMediumIcon scoped class="icon" />
                  <Tooltip placements={["bottom", "top"]}>Medium player</Tooltip>
                </button>
                <button classList={{ active: playerSize() === "full" }} aria-pressed={playerSize() === "full"} aria-label="Full screen player" onClick={() => setPlayerSize("full")}>
                  <FullscreenIcon scoped class="icon" />
                  <Tooltip placements={["bottom", "top"]}>Full screen player</Tooltip>
                </button>
                <button aria-label="Close player" onClick={() => setPlaying(undefined)}>
                  <CloseIcon scoped class="icon" />
                  <Tooltip placements={["bottom", "top"]}>Close player</Tooltip>
                </button>
              </div>
            </div>
          </section>
        </Show>
        <Switch>
          <Match when={groups().length}>
            <For each={groups()}>{group => (
              <section class="group">
                <h2>{group.title}</h2>
                <ol>
                  <For each={group.themes}>{theme => (
                    <li>
                      <Theme theme={theme} href={"https://animethemes.moe/anime/" + themeData().slug + "/" + theme.slug} playing={playing()} onPlay={video => setPlaying({ theme, video })} />
                    </li>
                  )}</For>
                </ol>
              </section>
            )}</For>
            <p class="source">Themes from <Link external href={"https://animethemes.moe/anime/" + themeData().slug}>AnimeThemes</Link></p>
          </Match>
          <Match when={themeLoading() || themeData() === undefined}>
            <p class="empty">Loading themes</p>
          </Match>
          <Match when={true}>
            <p class="empty">No themes found.</p>
          </Match>
        </Switch>
      </div>
    </ErrorBoundary>
  );
}

function Theme(props) {
  const artists = () => performers(props.theme);

  return (
    <article class="theme">
      <div class="header">
        <div class="song">
          <h3>{props.theme.song?.title.romaji || "Unknown song"}</h3>
          <Show when={artists().length}>
            <p class="artists">
              <For each={artists()}>{(artist, i) => (
                <>
                  <Show when={i() > 0}>{i() === artists().length - 1 ? " & " : ", "}</Show>
                  <Link href={"/artist/" + artist.slug}>{artist.name.main}</Link>
                </>
              )}</For>
            </p>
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
            </div>
            <ul class="videos">
              <For each={entry.videos.nodes}>{video => (
                <li classList={{ selected: props.playing?.video.link === video.link }}>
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
