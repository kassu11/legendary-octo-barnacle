import { A, useLocation, useNavigate, useParams, useSearchParams } from "@solidjs/router";
import { createEffect, createMemo, createSignal, ErrorBoundary, For, Match, on, Show, Switch } from "solid-js";
import { queries } from "@/api/api.js";
import { createAnimeThemesFetcher, sendAnimeThemesFetcher } from "@/api/fetcherUtils.js";
import { Link } from "@/components/ui/Link.scoped.jsx";
import { ThemeCard } from "@/components/media/ThemeCard.scoped.jsx";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";
import { SectionHeader } from "@/components/ui/SectionHeader.scoped.jsx";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { historyNavigation, setThemePlayerTrack, themePlayerTrack } from "@/state/globalState.js";
import { createPageLoading } from "@/state/pageHeight";
import { useMediaInfo } from "@/state/providers.js";
import "./Themes.scoped.css";
import { PageMessage } from "@/components/PageMessage.scoped.jsx";

const PREVIEW_LOADERS = Array(6).fill(0);
const groupTitles = { OP: "Openings", ED: "Endings", IN: "Insert songs" };

// Groups are credited once for each of their members
const performerNames = theme => {
  const names = new Set();
  for (const { role, artist } of theme.song?.staff || []) if (role === "Performance") names.add(artist.name.main);
  return [...names].join(", ");
};

/**
 * @param {Object} props
 * @param {number} props.id MyAnimeList id of the anime
 * @param {boolean} [props.loaders] Shows empty themes while loading. For anime that are known to have themes
 * @param {string} props.href
 */
export function ThemesPreviewJikan(props) {
  const id = createMemo(() => props.id);
  const [themeData, setThemeData] = createSignal(undefined, { equals: false });
  const [themeLoading, setThemeLoading] = createSignal(false);
  createPageLoading(() => themeLoading() && themeData() === undefined);

  const controller = createCleanUpAbortController();
  let fetcher;
  createEffect(() => {
    const signal = controller.abortAndRenew();
    fetcher = createAnimeThemesFetcher(queries.animeThemesByExternalSite, { site: "MAL", id: [id()] }, signal);
    const current = fetcher;
    setThemeData(undefined);
    sendAnimeThemesFetcher(fetcher, {
      name: "Themes preview",
      onFetch: () => controller.disable(),
      onStart: () => setThemeLoading(true),
      onStop: () => {
        if (current === fetcher) setThemeLoading(false);
      },
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === fetcher.cacheKey) setThemeData(res.data.data.filterAnimeByExternalSite[0] ?? null);
      },
    });
  });

  return (
    <ErrorBoundary fallback={<PageMessage>Themes preview error</PageMessage>}>
      <Show when={themeData() === undefined ? props.loaders && themeLoading() : themeData()?.themes.length}>
        <section class="themes-preview">
          <SectionHeader scoped class="section-header" subNavigation href={props.href} title="Themes" />
          <GridReelAutoFill scoped class="grid-reel-auto-fill">
            <For each={themeData()?.themes} fallback={<For each={PREVIEW_LOADERS}>{() => <div class="theme-card loader" />}</For>}>{theme => (
              <A scoped class="theme-card" href={props.href + "?theme=" + encodeURIComponent(theme.slug) + "#" + encodeURIComponent(theme.slug)}>
                <span class="slug">{theme.slug}</span>
                <span class="song">{theme.song?.title.romaji || "Unknown song"}</span>
                <Show when={performerNames(theme)}>
                  <span class="artists">{performerNames(theme)}</span>
                </Show>
              </A>
            )}</For>
          </GridReelAutoFill>
        </section>
      </Show>
    </ErrorBoundary>
  );
}

export function MediaInfoThemesJikan() {
  const params = useParams();
  const { jikanData } = useMediaInfo();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [themeData, setThemeData] = createSignal(undefined, { equals: false });
  const [themeLoading, setThemeLoading] = createSignal(false);
  createPageLoading(() => themeLoading() && themeData() === undefined);

  const controller = createCleanUpAbortController();
  let fetcher;
  createEffect(() => {
    const signal = controller.abortAndRenew();
    fetcher = createAnimeThemesFetcher(queries.animeThemesByExternalSite, { site: "MAL", id: [Number(params.id)] }, signal);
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

  // MyAnimeList has only the names of the songs, so they are shown when AnimeThemes doesn't have the anime
  const themeTexts = createMemo(() => {
    const { openings, endings } = jikanData()?.data.data.theme || {};
    return [
      { title: "Openings", themes: openings || [] },
      { title: "Endings", themes: endings || [] },
    ].filter(group => group.themes.length);
  });

  const hasThemes = createMemo(() => groups().length > 0);
  createEffect(on([() => location.hash, hasThemes], ([hash, themesShown]) => {
    if (themesShown && hash.length > 1 && !historyNavigation()) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ behavior: "smooth" });
  }));

  const play = (theme, video) => {
    const href = "/mal/" + params.type + "/" + params.id + (params.name ? "/" + params.name : "") + "/themes";
    const queue = [];
    for (const group of groups()) {
      for (const theme of group.themes) queue.push({ theme, href: href + "#" + encodeURIComponent(theme.slug) });
    }
    setThemePlayerTrack({ theme, video, queue, href: href + "#" + encodeURIComponent(theme.slug) });
  };

  return (
    <ErrorBoundary fallback={<PageMessage>Themes page error</PageMessage>}>
      <div class="themes-page">
        <Switch>
          <Match when={groups().length}>
            <For each={groups()}>{group => (
              <section class="group">
                <h2>{group.title}</h2>
                <ol>
                  <For each={group.themes}>{theme => (
                    <li id={theme.slug}>
                      <ThemeCard theme={theme} href={"https://animethemes.moe/anime/" + themeData().slug + "/" + theme.slug} playingLink={themePlayerTrack()?.video.link} onPlay={video => play(theme, video)} />
                    </li>
                  )}</For>
                </ol>
              </section>
            )}</For>
            <p class="source">Themes from <Link external href={"https://animethemes.moe/anime/" + themeData().slug}>AnimeThemes</Link></p>
          </Match>
          <Match when={!themeLoading() && themeTexts().length}>
            <For each={themeTexts()}>{group => (
              <section class="group">
                <h2>{group.title}</h2>
                <ul class="theme-texts">
                  <For each={group.themes}>{theme => <li>{theme}</li>}</For>
                </ul>
              </section>
            )}</For>
            <p class="source">Song names from MyAnimeList</p>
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
