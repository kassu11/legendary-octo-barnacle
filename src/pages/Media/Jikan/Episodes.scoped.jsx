import { useParams } from "@solidjs/router";
import { batch, createEffect, createMemo, createSignal, ErrorBoundary, For, Show } from "solid-js";
import { queries } from "@/api/api.js";
import { createJsonGetFetcher, sendFetcher } from "@/api/fetcherUtils.js";
import { ExternalLinkIcon, LinkIcon, StarIcon } from "@/assets/icons.jsx";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";
import { SectionHeader } from "@/components/ui/SectionHeader.scoped.jsx";
import { Intersection } from "@/components/utils/Intersection.scoped.jsx";
import { createPageLoading } from "@/state/pageHeight";
import { useMediaInfo } from "@/state/providers.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { formatTimeToDate } from "@/utils/formatUtils.js";
import "./Episodes.scoped.css";
import { PageMessage } from "@/components/PageMessage.scoped.jsx";

const PREVIEW_COUNT = 12;
const LOADERS = Array(PREVIEW_COUNT).fill(0);

/**
 * @param {Object} props
 * @param {number} props.id MyAnimeList id of the anime
 * @param {boolean} [props.loaders] Shows empty episodes while loading. For anime that are known to have episodes
 * @param {string} props.href
 */
export function EpisodesPreview(props) {
  const id = createMemo(() => props.id);
  const [episodesData, setEpisodesData] = createSignal();
  const [episodesLoading, setEpisodesLoading] = createSignal(false);
  createPageLoading(() => episodesLoading() && !episodesData());

  const controller = createCleanUpAbortController();
  let fetcher;
  createEffect(() => {
    const signal = controller.abortAndRenew();
    const current = fetcher = createJsonGetFetcher(queries.myAnimeListAnimeEpisodesById, { id: id(), page: 1 }, signal);
    setEpisodesData(undefined);
    sendFetcher(fetcher, {
      name: "Tenrai episodes",
      sessionCache: false,
      onFetch: () => controller.disable(),
      onStart: () => setEpisodesLoading(true),
      onStop: () => {
        if (current === fetcher) setEpisodesLoading(false);
      },
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === fetcher.cacheKey) setEpisodesData(res.data.data.slice(0, PREVIEW_COUNT));
      },
    });
  });

  return (
    <Show when={episodesData() ? episodesData().length : props.loaders && episodesLoading()}>
      <section class="episodes-preview">
        <SectionHeader scoped class="section-header" subNavigation href={props.href} title="Episodes" />
        <GridReelAutoFill scoped class="grid-reel-auto-fill">
          <For each={episodesData()} fallback={<For each={LOADERS}>{() => <EpisodeLoader />}</For>}>{episode => (
            <Episode episode={episode} />
          )}</For>
        </GridReelAutoFill>
      </section>
    </Show>
  );
}

export function MediaInfoEpisodesJikan() {
  const params = useParams();
  const { jikanData } = useMediaInfo();
  const [requested, setRequested] = createSignal({ id: params.id, page: 1 });
  const [episodesData, setEpisodesData] = createSignal([], { equals: false });
  const [hasNextPage, setHasNextPage] = createSignal(false);
  const [episodesLoading, setEpisodesLoading] = createSignal(false);
  createPageLoading(() => episodesLoading() && !episodesData().length);

  createEffect(() => {
    const id = params.id;
    if (id === requested().id) return;
    batch(() => {
      setEpisodesData([]);
      setHasNextPage(false);
      setRequested({ id, page: 1 });
    });
  });

  const controller = createCleanUpAbortController();
  createEffect(() => {
    const signal = controller.abortAndRenew();
    const request = requested();
    sendFetcher(createJsonGetFetcher(queries.myAnimeListAnimeEpisodesById, request, signal), {
      name: "Tenrai episodes",
      sessionCache: false,
      onFetch: () => controller.disable(),
      onStart: () => setEpisodesLoading(true),
      onStop: () => setEpisodesLoading(false),
      setValue: res => {
        if (request.id !== requested().id) return;
        batch(() => {
          setEpisodesData(pages => {
            pages[request.page - 1] = res.data.data;
            return pages;
          });
          if (request === requested()) setHasNextPage(res.data.pagination.has_next_page);
        });
      },
    });
  });

  return (
    <ErrorBoundary fallback={<PageMessage>Episodes page error</PageMessage>}>
      <div class="episodes-page">
        <Show when={jikanData()?.data.data.streaming?.length}>
          <section class="services">
            <h2>Where to watch</h2>
            <ul>
              <For each={jikanData().data.data.streaming}>{link => (
                <li>
                  <a href={link.url} target="_blank" rel="noreferrer">
                    <span class="icon"><LinkIcon scoped /></span>
                    <span>{link.name}</span>
                    <ExternalLinkIcon scoped class="external-icon" />
                  </a>
                </li>
              )}</For>
            </ul>
          </section>
        </Show>
        <section class="episodes">
          <h2>Episodes</h2>
          <Show when={episodesData()[0]?.length} fallback={
            <p class="empty">
              <Show when={episodesLoading()} fallback="No episodes.">Loading episodes</Show>
            </p>
          }>
            <ol>
              <For each={episodesData()}>{page => (
                <For each={page}>{episode => (
                  <li>
                    <Episode episode={episode} />
                  </li>
                )}</For>
              )}</For>
            </ol>
          </Show>
          <Show when={hasNextPage() && episodesData().length === requested().page}>
            <Intersection onIntersection={() => setRequested(({ id, page }) => ({ id, page: page + 1 }))}>
              <p class="empty">Loading more episodes</p>
            </Intersection>
          </Show>
        </section>
      </div>
    </ErrorBoundary>
  );
}

function EpisodeLoader() {
  return (
    <div class="episode">
      <span class="thumbnail" />
      <span class="title loader" />
      <span class="aired">&nbsp;</span>
    </div>
  );
}

function Episode(props) {
  return (
    <a class="episode" href={props.episode.url} target="_blank" rel="noreferrer">
      <span class="thumbnail">
        <Show when={props.episode.images?.jpg?.image_url} fallback={<span class="number">{props.episode.mal_id}</span>}>
          <img src={props.episode.images.jpg.image_url} alt="" loading="lazy" />
        </Show>
        <Show when={props.episode.filler || props.episode.recap}>
          <span class="label">
            <Show when={props.episode.filler} fallback="Recap">Filler</Show>
          </span>
        </Show>
        <Show when={props.episode.score}>
          <span class="score">
            <StarIcon scoped class="icon" />
            {props.episode.score}
          </span>
        </Show>
      </span>
      <span class="title line-clamp">{props.episode.mal_id}. {props.episode.title}</span>
      <Show when={props.episode.aired}>
        <span class="aired">{formatTimeToDate(props.episode.aired)}</span>
      </Show>
    </a>
  );
}
