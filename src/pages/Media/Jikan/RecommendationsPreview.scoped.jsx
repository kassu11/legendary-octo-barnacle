import { createEffect, createMemo, createSignal, ErrorBoundary, For, Show } from "solid-js";
import { queries } from "@/api/api.js";
import { createJsonGetFetcher, sendFetcher } from "@/api/fetcherUtils.js";
import { MediaCard } from "@/components/media/MediaCard.scoped";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";
import { SectionHeader } from "@/components/ui/SectionHeader.scoped.jsx";
import { createMalMedia } from "@/hooks/createMalMedia.js";
import { createPageLoading } from "@/state/pageHeight";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { malMediaKey } from "@/utils/malUtils.js";
import "./RecommendationsPreview.scoped.css";
import { PageMessage } from "@/components/PageMessage.scoped.jsx";

const PREVIEW_COUNT = 12;
const LOADERS = Array(PREVIEW_COUNT).fill(0);

/**
 * @param {Object} props
 * @param {number} props.id MyAnimeList id of the media
 * @param {"anime"|"manga"} props.type
 * @param {string} props.href
 */
export function RecommendationsPreviewJikan(props) {
  const id = createMemo(() => props.id);
  const mediaType = createMemo(() => props.type);
  const [recommendationsData, setRecommendationsData] = createSignal();
  const [recommendationsLoading, setRecommendationsLoading] = createSignal(false);
  createPageLoading(() => recommendationsLoading() && !recommendationsData());

  const controller = createCleanUpAbortController();
  let fetcher;
  createEffect(() => {
    const signal = controller.abortAndRenew();
    const type = mediaType();
    const current = fetcher = createJsonGetFetcher(queries.myAnimeListMediaRecommendationsById, { id: id(), type }, signal);
    setRecommendationsData(undefined);
    sendFetcher(fetcher, {
      name: "Tenrai recommendations",
      sessionCache: false,
      onFetch: () => controller.disable(),
      onStart: () => setRecommendationsLoading(true),
      onStop: () => {
        if (current === fetcher) setRecommendationsLoading(false);
      },
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === fetcher.cacheKey) setRecommendationsData({ type, recommendations: res.data.data });
      },
    });
  });

  const recommendations = createMemo(() => recommendationsData()?.recommendations.slice(0, PREVIEW_COUNT).map(({ entry, votes }) => ({
    key: malMediaKey(recommendationsData().type, entry.mal_id),
    type: recommendationsData().type,
    media: entry,
    rating: votes,
  })));
  const [recommendationMedia] = createMalMedia(recommendations);

  return (
    <ErrorBoundary fallback={<PageMessage>Recommendations preview error</PageMessage>}>
      <Show when={recommendations() ? recommendations().length : recommendationsLoading()}>
        <section class="recommendations-preview">
          <SectionHeader scoped class="section-header" subNavigation href={props.href} title="Recommendations" />
          <GridReelAutoFill scoped class="grid-reel-auto-fill">
            <For each={recommendations()} fallback={<For each={LOADERS}>{() => <MediaCard />}</For>}>{recommendation => (
              <MediaCard
                malLinks
                media={recommendationMedia().get(recommendation.key)?.media}
                modified={recommendationMedia().get(recommendation.key)?.modified}
                coverFadeIn
                showScore
                showStatus
                showHaltedStatus
                quickActions={!!recommendationMedia().get(recommendation.key)?.media.id}
                fetchListEntry
                hoverCard
                recommendation={recommendation}
              />
            )}</For>
          </GridReelAutoFill>
        </section>
      </Show>
    </ErrorBoundary>
  );
}
