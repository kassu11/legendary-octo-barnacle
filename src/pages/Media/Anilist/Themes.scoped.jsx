import { A, useLocation, useNavigate, useParams, useSearchParams } from "@solidjs/router";
import { createEffect, createMemo, createSignal, ErrorBoundary, For, Match, on, Show, Switch } from "solid-js";
import { queries } from "@/api/api.js";
import { createAnimeThemesFetcher, sendAnimeThemesFetcher } from "@/api/fetcherUtils.js";
import { Link } from "@/components/ui/Link.scoped.jsx";
import { ExternalLinkIcon, PlayIcon } from "@/assets/icons.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";
import { SectionHeader } from "@/components/ui/SectionHeader.scoped.jsx";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { historyNavigation, setThemePlayerTrack, themePlayerTrack } from "@/state/globalState.js";
import "./Themes.scoped.css";
import { createPageLoading } from "@/state/pageHeight";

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
          <SectionHeader subNavigation href={props.href} title="Themes" />
          <GridReelAutoFill scoped class="grid-reel-auto-fill">
            <For each={themeData().themes}>{theme => (
              <A scoped class="theme-card" href={props.href + "?theme=" + encodeURIComponent(theme.slug) + "#" + encodeURIComponent(theme.slug)}>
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
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [themeData, setThemeData] = createSignal(undefined, { equals: false });
  const [themeLoading, setThemeLoading] = createSignal(false);
  createPageLoading(() => themeLoading() && themeData() === undefined);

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

  createEffect(() => {
    const slug = searchParams.theme;
    const themes = themeData()?.themes;
    if (!slug || !themes) return;
    const theme = themes.find(t => t.slug === slug);
    const video = theme?.entries[0]?.videos.nodes[0];
    if (video) play(theme, video);
    const search = new URLSearchParams(location.search);
    search.delete("theme");
    const query = search.toString();
    // setSearchParams loses the path when only a hash is left, so the url is built here
    navigate(location.pathname + (query ? "?" + query : "") + location.hash, { replace: true, scroll: false, resolve: false });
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

  const hasThemes = createMemo(() => groups().length > 0);
  createEffect(on([() => location.hash, hasThemes], ([hash, themesShown]) => {
    if (themesShown && hash.length > 1 && !historyNavigation()) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ behavior: "smooth" });
  }));

  const play = (theme, video) => {
    const href = "/" + params.api + "/" + params.type + "/" + params.id + (params.name ? "/" + params.name : "") + "/themes" + (searchParams.isMalId != null ? "?isMalId=" + searchParams.isMalId : "");
    setThemePlayerTrack({ theme, video, queue: groups().flatMap(group => group.themes), href });
  };

  return (
    <ErrorBoundary fallback="Themes page error">
      <div class="themes-page">
        <Switch>
          <Match when={groups().length}>
            <For each={groups()}>{group => (
              <section class="group">
                <h2>{group.title}</h2>
                <ol>
                  <For each={group.themes}>{theme => (
                    <li id={theme.slug}>
                      <Theme theme={theme} href={"https://animethemes.moe/anime/" + themeData().slug + "/" + theme.slug} playingLink={themePlayerTrack()?.video.link} onPlay={video => play(theme, video)} />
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
