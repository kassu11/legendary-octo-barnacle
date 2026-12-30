import { useParams, useSearchParams } from "@solidjs/router";
import { createEffect, createMemo, createRenderEffect, createSignal, ErrorBoundary, For, Match, Show, Switch } from "solid-js";
import { queries } from "@/api/api.js";
import { createAnilistFetcher, createAnimeThemesFetcher, sendAnilistFetcher, sendAnimeThemesFetcher } from "@/api/fetcherUtils.js";
import { SORT_REVERSE_SUFFIX } from "@/components/filters/FilterSelect.scoped.jsx";
import { MediaCard } from "@/components/media/MediaCard.scoped";
import { MediaRowCard } from "@/components/media/MediaRowCard.scoped";
import { MediaStatusIcon } from "@/components/media/MediaStatusIcon.scoped";
import { MediaStatusProgress } from "@/components/media/MediaStatusProgress.scoped";
import { ThemeCard } from "@/components/media/ThemeCard.scoped.jsx";
import { CardStyleToggle } from "@/components/search/CardStyleToggle.scoped";
import { BulletList } from "@/components/ui/BulletList.scoped.jsx";
import { Link } from "@/components/ui/Link.scoped.jsx";
import { VirtualGrid } from "@/components/VirtualGrid.scoped";
import { VirtualList } from "@/components/VirtualList.scoped";
import { artistPageCardStyle, mediaEditNewerThan, setArtistPageCardStyle, setThemePlayerTrack, themePlayerTrack, token2 } from "@/state/globalState.js";
import { createPageLoading } from "@/state/pageHeight";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { wrapToArray } from "@/utils/arrayUtils.js";
import { capitalize, formatMediaFormat, formatTitleToUrl } from "@/utils/formatUtils.js";
import { fuse } from "@/utils/stringUtils.js";
import { ArtistSearchControls } from "./ArtistSearchControls.scoped.jsx";
import "./ArtistIndex.scoped.css";
import { PageMessage } from "@/components/PageMessage.scoped.jsx";
import { setPageTitle } from "@/utils/setPageTitle";

const SEASON_ORDER = { WINTER: 0, SPRING: 1, SUMMER: 2, FALL: 3 };
const THEME_TYPE_ORDER = { OP: 0, ED: 1, IN: 2 };

const externalIdOf = (resources, site) => resources.find(resource => resource.site === site && resource.externalId)?.externalId;

const releaseDate = anime => anime.year ? anime.year * 10 + (SEASON_ORDER[anime.season] ?? 0) : undefined;

const compareNumbers = (a, b, reversed) => {
  if (a == null || b == null) return (a == null) - (b == null);
  return reversed ? a - b : b - a;
};

const parseTokens = tokens => {
  const included = new Set();
  const excluded = new Set();
  for (const token of tokens) {
    if (token[0] === "-") excluded.add(token.slice(1));
    else included.add(token);
  }
  return { included, excluded };
};
const passes = (value, { included, excluded }) => (!included.size || included.has(value)) && !excluded.has(value);
const passesToggle = (value, toggle) => (toggle !== "true" || value) && (toggle !== "false" || !value);

const addCount = (counts, value) => {
  if (value != null) counts[value] = (counts[value] || 0) + 1;
};

function Artist() {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const [artistData, setArtistData] = createSignal(undefined, { equals: false });
  const [artistLoading, setArtistLoading] = createSignal(false);
  const [mediaData, setMediaData] = createSignal(undefined);
  const [mediaLoading, setMediaLoading] = createSignal(false);
  const [themeList, setThemeList] = createSignal();
  createPageLoading(() => artistLoading() && artistData() === undefined);

  createEffect(() => {
    setPageTitle(`${artistData()?.name.main || "Artist"} - LOB`);
  });

  const artistController = createCleanUpAbortController();
  let artistFetcher;
  createEffect(() => {
    const signal = artistController.abortAndRenew();
    const fetcher = artistFetcher = createAnimeThemesFetcher(queries.animeThemesArtistBySlug, { slug: params.name }, signal);
    setArtistData(undefined);
    setMediaData(undefined);

    sendAnimeThemesFetcher(fetcher, {
      name: "AnimeThemes artist",
      sessionCache: false,
      onFetch: () => artistController.disable(),
      onStart: () => setArtistLoading(true),
      onStop: () => {
        if (fetcher === artistFetcher) setArtistLoading(false);
      },
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === artistFetcher.cacheKey) setArtistData(res.data.data.artist);
      },
    });
  });

  // The artist can have multiple credits in the same song, and the same anime can have many songs from the artist
  const animes = createMemo(() => {
    const creditsBySong = new Map();
    const animesBySlug = new Map();

    for (const { song, ...credit } of artistData()?.songStaff || []) {
      if (creditsBySong.has(song.id)) {
        creditsBySong.get(song.id).push(credit);
        continue;
      }

      const credits = [credit];
      creditsBySong.set(song.id, credits);

      for (const theme of song.themes) {
        const { anime } = theme;
        if (!animesBySlug.has(anime.slug)) {
          animesBySlug.set(anime.slug, { ...anime, anilistId: externalIdOf(anime.resources.nodes, "ANILIST"), malId: externalIdOf(anime.resources.nodes, "MAL"), themes: [] });
        }
        animesBySlug.get(anime.slug).themes.push({ theme, credits });
      }
    }

    for (const { themes } of animesBySlug.values()) {
      themes.sort((a, b) =>
        (THEME_TYPE_ORDER[a.theme.type] ?? 3) - (THEME_TYPE_ORDER[b.theme.type] ?? 3) ||
        (a.theme.sequence ?? 1) - (b.theme.sequence ?? 1)
      );
    }

    return [...animesBySlug.values()];
  });

  const mediaController = createCleanUpAbortController();
  let mediaFetcher;
  createEffect(() => {
    const signal = mediaController.abortAndRenew();
    const uniqueIds = new Set();
    for (const anime of animes()) if (anime.anilistId) uniqueIds.add(anime.anilistId);
    const ids = [...uniqueIds].sort((a, b) => a - b);
    mediaFetcher = undefined;
    setMediaLoading(false);
    if (!ids.length) return;

    const fetcher = mediaFetcher = createAnilistFetcher(queries.anilistGetMediasWithIds(ids.length), { id_in: ids }, signal);
    sendAnilistFetcher(fetcher, {
      name: "Anilist artist media",
      sessionCache: false,
      onFetch: () => mediaController.disable(),
      onStart: () => setMediaLoading(true),
      onStop: () => {
        if (fetcher === mediaFetcher) setMediaLoading(false);
      },
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== mediaFetcher?.cacheKey) return;
        const byId = new Map();
        for (const page of Object.values(res.data.data)) {
          for (const media of page.media) byId.set(media.id, media);
        }
        setMediaData({ byId, modified: res.modified });
      },
    });
  });

  const mediaOf = anime => mediaData()?.byId.get(anime.anilistId);
  const listEntryOf = anime => {
    const edit = mediaEditNewerThan(anime.anilistId, mediaData()?.modified);
    return edit === undefined ? mediaOf(anime)?.mediaListEntry : edit;
  };
  const titleOf = anime => mediaOf(anime)?.title.userPreferred || anime.title.romaji;
  const mediaUrlOf = anime => {
    if (anime.anilistId) return "/ani/anime/" + anime.anilistId + "/" + formatTitleToUrl(anime.title.romaji);
    if (anime.malId) return "/mal/anime/" + anime.malId + "/" + formatTitleToUrl(anime.title.romaji);
  };

  const filters = createMemo(() => ({
    q: decodeURIComponent(wrapToArray(searchParams.q).at(-1) || "").trim(),
    sort: searchParams.sort ? wrapToArray(searchParams.sort) : ["releaseDate"],
    theme: wrapToArray(searchParams.theme),
    resolution: wrapToArray(searchParams.resolution),
    format: wrapToArray(searchParams.format),
    season: wrapToArray(searchParams.season),
    year: wrapToArray(searchParams.year),
    genre: wrapToArray(searchParams.genre),
    onList: token2() ? wrapToArray(searchParams.onList).at(-1) : undefined,
    nsfw: wrapToArray(searchParams.nsfw).at(-1),
  }));

  const [visibleAnimes, setVisibleAnimes] = createSignal([]);
  const [visibleThemes, setVisibleThemes] = createSignal(new Map());
  const [themeCounts, setThemeCounts] = createSignal({ total: 0, visible: 0 });
  const [filterCounts, setFilterCounts] = createSignal({ theme: {}, resolution: {}, format: {}, season: {}, year: {}, genre: {} });
  const [statusCounts, setStatusCounts] = createSignal({ listed: 0, total: 0 });
  const [activeYears, setActiveYears] = createSignal("");

  createRenderEffect(() => {
    const { q, sort, onList, nsfw, ...values } = filters();
    const searchRegex = fuse(q);
    const themeFilter = parseTokens(values.theme);
    const resolutionFilter = parseTokens(values.resolution);
    const formatFilter = parseTokens(values.format);
    const seasonFilter = parseTokens(values.season);
    const yearFilter = parseTokens(values.year);
    const genreFilter = parseTokens(values.genre);

    const shownAnimes = [];
    const shownThemes = new Map();
    const totals = { total: 0, visible: 0 };
    const counts = { theme: {}, resolution: {}, format: {}, season: {}, year: {}, genre: {} };
    const statuses = { listed: 0, total: 0 };
    let firstYear = Infinity, lastYear = -Infinity;

    for (const anime of animes()) {
      const media = mediaOf(anime);
      const genres = media?.genres || [];
      const status = listEntryOf(anime)?.status;

      statuses.total++;
      if (status) {
        statuses.listed++;
        addCount(statuses, status);
      }
      if (anime.year) {
        firstYear = Math.min(firstYear, anime.year);
        lastYear = Math.max(lastYear, anime.year);
      }

      const animePasses = passesToggle(!!status, onList)
        && passes(anime.format, formatFilter)
        && passes(anime.season, seasonFilter)
        && passes(String(anime.year), yearFilter)
        && [...genreFilter.included].every(genre => genres.includes(genre))
        && !genres.some(genre => genreFilter.excluded.has(genre));
      const themes = [];

      for (const item of anime.themes) {
        const { theme, credits } = item;
        const resolutions = new Set();
        let isNsfw = false;
        for (const entry of theme.entries) {
          if (entry.nsfw) isNsfw = true;
          for (const video of entry.videos.nodes) if (video.resolution) resolutions.add(String(video.resolution));
        }

        totals.total++;
        addCount(counts.theme, theme.type);
        addCount(counts.format, anime.format);
        addCount(counts.season, anime.season);
        addCount(counts.year, anime.year);
        for (const genre of genres) addCount(counts.genre, genre);
        for (const resolution of resolutions) addCount(counts.resolution, resolution);

        if (!animePasses || !passesToggle(isNsfw, nsfw) || !passes(theme.type, themeFilter)) continue;
        if (values.resolution.length && ![...resolutions].some(resolution => passes(resolution, resolutionFilter))) continue;
        if (searchRegex) {
          const texts = [theme.song?.title.romaji, anime.title.romaji, anime.title.english, media?.title.userPreferred];
          for (const staff of theme.song?.staff || []) texts.push(staff.artist.name.main);
          for (const credit of credits) texts.push(credit.as, credit.alias);
          if (!searchRegex.test(texts.filter(Boolean).join(" "))) continue;
        }
        themes.push(item);
      }

      if (!themes.length) continue;
      totals.visible += themes.length;
      shownAnimes.push(anime);
      shownThemes.set(anime, themes);
    }

    shownAnimes.sort((a, b) => {
      for (const token of sort) {
        const reversed = token.endsWith(SORT_REVERSE_SUFFIX);
        const field = reversed ? token.slice(0, -SORT_REVERSE_SUFFIX.length) : token;
        let order = 0;
        if (field === "releaseDate") order = compareNumbers(releaseDate(a), releaseDate(b), reversed);
        else if (field === "averageScore") order = compareNumbers(mediaOf(a)?.averageScore, mediaOf(b)?.averageScore, reversed);
        else if (field === "title") order = titleOf(a).localeCompare(titleOf(b)) * (reversed ? -1 : 1);
        if (order) return order;
      }
      return compareNumbers(releaseDate(a), releaseDate(b)) || titleOf(a).localeCompare(titleOf(b));
    });

    setVisibleThemes(shownThemes);
    setVisibleAnimes(shownAnimes);
    setThemeCounts(totals);
    setFilterCounts(counts);
    setStatusCounts(statuses);
    setActiveYears(lastYear < firstYear ? "" : firstYear === lastYear ? String(firstYear) : `${firstYear}-${lastYear}`);
  });

  const mediaAnimes = createMemo(() => {
    const shown = [];
    const shownIds = new Set();
    let missing = 0;
    for (const anime of visibleAnimes()) {
      if (!mediaOf(anime) && !(anime.anilistId && mediaLoading())) missing++;
      else if (!shownIds.has(anime.anilistId)) {
        shownIds.add(anime.anilistId);
        shown.push(anime);
      }
    }
    return { shown, missing };
  });

  const play = (theme, video) => {
    const queue = [];
    let playedHref;
    for (const anime of visibleAnimes()) {
      const url = mediaUrlOf(anime);
      for (const item of visibleThemes().get(anime)) {
        const href = url ? url + "/themes#" + encodeURIComponent(item.theme.slug) : "/artist/" + params.name;
        queue.push({ theme: item.theme, href });
        if (item.theme === theme) playedHref = href;
      }
    }
    setThemePlayerTrack({ theme, video, queue, href: playedHref });
  };

  return (
    <ErrorBoundary fallback={<PageMessage>Artist page has crashed</PageMessage>}>
      <div class="artist-page">
        <ArtistSearchControls filters={filters()} counts={filterCounts()} mediaLoading={mediaLoading()} scrollTarget={themeList()} />
        <div class="body">
          <Switch>
            <Match when={artistData()}>
              <ArtistHeader artist={artistData()} themeCount={themeCounts().total} animeCount={animes().length} activeYears={activeYears()} />
              <MediaStatusProgress counts={statusCounts()} type="anime" />
              <section class="themes" ref={setThemeList}>
                <div class="themes-header">
                  <Show when={artistPageCardStyle() === "themes"} fallback={<h2>Anime <span class="count">{mediaAnimes().shown.length}</span></h2>}>
                    <h2>Themes <span class="count">{themeCounts().visible}</span></h2>
                  </Show>
                  <div class="toolbar">
                    <CardStyleToggle themes cardStyle={artistPageCardStyle()} setCardStyle={setArtistPageCardStyle} />
                  </div>
                </div>
                <Show when={visibleAnimes().length} fallback={
                  <p class="empty">
                    <Switch fallback="No themes match the filters.">
                      <Match when={!themeCounts().total}>No themes found.</Match>
                      <Match when={mediaLoading() && !mediaData()}>Loading anime</Match>
                    </Switch>
                  </p>
                }>
                  <Switch>
                    <Match when={artistPageCardStyle() === "themes"}>
                      <ol class="animes">
                        <For each={visibleAnimes()}>{anime => (
                          <li>
                            <div class="cover">
                              <Switch fallback={<AnimeThemesCover anime={anime} />}>
                                <Match when={mediaOf(anime)}>
                                  <MediaCard media={mediaOf(anime)} modified={mediaData().modified} hideTitle coverFadeIn showAdult showScore quickActions fetchListEntry hoverCard />
                                </Match>
                                <Match when={anime.anilistId && mediaLoading()}>
                                  <div class="placeholder" />
                                </Match>
                              </Switch>
                            </div>
                            <div class="content">
                              <div class="anime-info">
                                <h3>
                                  <Show when={listEntryOf(anime)?.status}>
                                    <span class="status">
                                      <MediaStatusIcon status={listEntryOf(anime).status} />
                                    </span>
                                  </Show>
                                  <Show when={mediaUrlOf(anime)} fallback={titleOf(anime)}>
                                    <Link href={mediaUrlOf(anime)}>{titleOf(anime)}</Link>
                                  </Show>
                                </h3>
                                <BulletList>
                                  <li>{formatMediaFormat(anime.format)}</li>
                                  <li>{[capitalize(anime.season), anime.year].filter(Boolean).join(" ")}</li>
                                </BulletList>
                              </div>
                              <For each={visibleThemes().get(anime)}>{({ theme, credits }) => (
                                <ThemeCard
                                  theme={theme}
                                  href={"https://animethemes.moe/anime/" + anime.slug + "/" + theme.slug}
                                  mainArtist={artistData()?.slug}
                                  credits={credits}
                                  playingLink={themePlayerTrack()?.video.link}
                                  onPlay={video => play(theme, video)}
                                />
                              )}</For>
                            </div>
                          </li>
                        )}</For>
                      </ol>
                    </Match>
                    <Match when={artistPageCardStyle() === "cards"}>
                      <VirtualGrid each={mediaAnimes().shown}>{anime => (
                        <MediaCard media={mediaOf(anime)} modified={mediaData()?.modified} coverFadeIn showScore showStatus showHaltedStatus showAdult quickActions fetchListEntry hoverCard />
                      )}</VirtualGrid>
                    </Match>
                    <Match when={artistPageCardStyle() === "rows"}>
                      <VirtualList cacheKey={`artist-${params.name}`} each={mediaAnimes().shown}>{anime => (
                        <MediaRowCard fetchListEntry media={mediaOf(anime)} modified={mediaData()?.modified} showStatus showType />
                      )}</VirtualList>
                    </Match>
                  </Switch>
                  <Show when={artistPageCardStyle() !== "themes" && mediaAnimes().missing}>
                    <p class="empty">{mediaAnimes().missing} anime could not be found on AniList. Use the themes style to see {mediaAnimes().missing === 1 ? "it" : "them"}.</p>
                  </Show>
                </Show>
              </section>
            </Match>
            <Match when={artistLoading()}>
              <p class="empty">Loading artist</p>
            </Match>
            <Match when={artistData() === null}>
              <p class="empty">Artist not found.</p>
            </Match>
          </Switch>
        </div>
      </div>
    </ErrorBoundary>
  );
}

function ArtistHeader(props) {
  const image = () => {
    const images = props.artist.images.nodes;
    return (images.find(image => image.facet === "LARGE_COVER") ?? images[0])?.link || "https://s4.anilist.co/file/anilistcdn/staff/large/default.jpg";
  };
  const staffId = () => externalIdOf(props.artist.resources.nodes, "ANILIST");

  return (
    <div class="page-header">
      <img src={image()} class="cover" alt="Artist" />
      <div class="details">
        <div class="names">
          <h1>{props.artist.name.main}</h1>
          <Show when={props.artist.name.native && props.artist.name.native !== props.artist.name.main}>
            <p class="native-name">{props.artist.name.native}</p>
          </Show>
        </div>
        <ul class="info">
          <li><strong>Themes:</strong> {props.themeCount}</li>
          <li><strong>Anime:</strong> {props.animeCount}</li>
          <Show when={props.activeYears}>
            <li><strong>Anime years:</strong> {props.activeYears}</li>
          </Show>
          <Show when={props.artist.groups.nodes.length}>
            <li><strong>Member of:</strong> <ArtistLinks artists={props.artist.groups.nodes} /></li>
          </Show>
          <Show when={props.artist.members.nodes.length}>
            <li><strong>Members:</strong> <ArtistLinks artists={props.artist.members.nodes} /></li>
          </Show>
        </ul>
        <ul class="links" aria-label="Links">
          <Show when={staffId()}>
            <li><Link href={"/ani/staff/" + staffId() + "/" + formatTitleToUrl(props.artist.name.main)}>Staff page</Link></li>
          </Show>
          <li><Link external href={props.artist.siteUrl}>AnimeThemes</Link></li>
          <For each={props.artist.resources.nodes}>{resource => (
            <li><Link external href={resource.link}>{resource.siteLocalized}</Link></li>
          )}</For>
        </ul>
      </div>
    </div>
  );
}

function ArtistLinks(props) {
  return (
    <For each={props.artists}>{(artist, i) => (
      <>
        <Show when={i() > 0}>, </Show>
        <Link href={"/artist/" + artist.slug}>{artist.name.main}</Link>
      </>
    )}</For>
  );
}

// Shown when the anime is not on AniList, or AniList could not be reached
function AnimeThemesCover(props) {
  const image = () => {
    const images = props.anime.images.nodes;
    return (images.find(image => image.facet === "LARGE_COVER") ?? images[0])?.link || "https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/default.jpg";
  };

  return <img src={image()} alt={props.anime.title.romaji} loading="lazy" />;
}

export default Artist;
