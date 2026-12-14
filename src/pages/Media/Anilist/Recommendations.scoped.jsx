import { useParams } from "@solidjs/router";
import { queries } from "@/api/api";
import { batch, createEffect, createMemo, createSignal, on, onMount, Show, untrack } from "solid-js";
import { MediaCard } from "@/components/media/MediaCard.scoped";
import { VirtualGrid } from "@/components/VirtualGrid.scoped";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils";
import { setFetcherValueToStorage } from "@/utils/storageUtils";
import { createCleanUpAbortController } from "@/utils/abortUtils";
import { useMediaInfo } from "@/state/providers";
import "./Recommendations.scoped.css";

const LOADER_COUNT = 4;

export function MediaInfoRecommendations() {
  const params = useParams();
  const { anilistData, mutateBothAnilistData } = useMediaInfo();
  const mediaId = () => Number(params.id);
  const [requestedPage, setRequestedPage] = createSignal(0);
  const [recommendationsData, setRecommendationsData] = createSignal([], { equals: false });
  const recommendationsController = createCleanUpAbortController();

  // The media page data is shown until the first page has loaded, but it can still belong to the previous media
  const previewRecommendations = () => {
    const media = anilistData()?.data.data.Media;
    return media?.id === mediaId() ? media.recommendations : undefined;
  };

  createEffect(on(mediaId, () => {
    recommendationsController.abortAndRenew();
    batch(() => {
      setRequestedPage(0);
      setRecommendationsData([]);
    });
  }));

  createEffect(on(requestedPage, page => {
    if (page === 0) return;

    const id = mediaId();
    const signal = recommendationsController.abortAndRenew();
    const fetcher = createAnilistFetcher(queries.anilistRecommendationsById, { id, page }, signal);
    sendAnilistFetcher(fetcher, {
      name: "Anilist recommendations",
      onFetch: () => recommendationsController.disable(),
      setValue: res => {
        if (untrack(mediaId) !== id) return;

        setRecommendationsData(responses => {
          responses[page - 1] = res;
          return responses;
        });
      },
    });
  }));

  // Loader entries are new objects for every page, so their cards mount again and request the next page
  const entries = createMemo(() => {
    const responses = recommendationsData();
    const pages = responses.length ? responses.map(res => res.data.data.Media.recommendations) : [previewRecommendations() || { nodes: [] }];
    const list = [];
    for (const page of pages) {
      for (const node of page.nodes) {
        if (node.mediaRecommendation) list.push(node);
      }
    }

    if (responses.length === 0 || pages.at(-1).pageInfo.hasNextPage) {
      for (let i = 0; i < LOADER_COUNT; i++) list.push({ loadPage: responses.length + 1 });
    }

    return list;
  });

  const updateRecommendation = (node, savedRecommendation) => {
    const updatedNode = { ...node, rating: savedRecommendation.rating, userRating: savedRecommendation.userRating };
    for (const res of untrack(recommendationsData)) {
      const nodes = res.data.data.Media.recommendations.nodes;
      const index = nodes.findIndex(n => n.id === node.id);
      if (index !== -1) {
        nodes[index] = updatedNode;
        setFetcherValueToStorage(res);
      }
    }

    const index = previewRecommendations()?.nodes.findIndex(n => n.id === node.id) ?? -1;
    if (index !== -1) {
      mutateBothAnilistData(api => {
        api.data.data.Media.recommendations.nodes[index] = updatedNode;
        return api;
      });
    }
  };

  return (
    <section class="recommendations-page">
      <h2>Recommendations</h2>
      <Show when={entries().length} fallback={<p class="empty">No recommendations.</p>}>
        <VirtualGrid scoped class="recommendation-grid" each={entries()}>{entry => {
          if (entry.loadPage) {
            onMount(() => setRequestedPage(page => Math.max(page, entry.loadPage)));
            return <MediaCard />;
          }

          return (
            <MediaCard
              media={entry.mediaRecommendation}
              coverFadeIn
              showScore
              showStatus
              showHaltedStatus
              quickActions
              hoverCard
              recommendation={entry}
              recommendationMediaId={mediaId()}
              afterRecommendationRating={savedRecommendation => updateRecommendation(entry, savedRecommendation)}
            />
          );
        }}</VirtualGrid>
      </Show>
    </section>
  );
};
