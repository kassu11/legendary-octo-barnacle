import { asserts } from "@/utils/utils";
import { queries } from "@/api/api";
import "./Recommendations.scoped.css";
import { batch, createEffect, createSignal, For, Match, on, Show, Switch, untrack } from "solid-js";
import { MediaCard } from "@/components/media/MediaCard.scoped";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils";
import { Intersection } from "@/components/utils/Intersection.scoped";
import { setFetcherValueToStorage } from "@/utils/storageUtils";
import { createCleanUpAbortController } from "@/utils/abortUtils";

export function Recommendations(props) {
  const [showMore, setShowMore] = createSignal(false);
  const [id, setId] = createSignal();

  createEffect(on(() => props.mediaId, id => {
    setShowMore(false);
    setId(id);
  }));

  return (
    <Show when={props.recommendations?.nodes.length > 0}>
      <div class="recommendations">
        <div class="flex-space-between">
          <h2>Recommendations</h2>
          <div>
            <Show when={props.recommendations.pageInfo.total > props.recommendations.nodes.length}>
              <button onClick={() => setShowMore(state => !state)}>
                Show
                <Show when={showMore()} fallback=" more"> less</Show>
              </button>
            </Show>
          </div>
        </div>
        <ol class="cards">
          <Switch>
            <Match when={!showMore()}>
              <RecommendationCards mediaId={id()} nodes={props.recommendations.nodes} mutateCache={props.mutateCache} />
            </Match>
            <Match when={showMore()}>
              <RecommendationsPage id={id()} page={1} mutateOldCardsCache={props.mutateCache} oldCards={props.recommendations.nodes} />
            </Match>
          </Switch>
        </ol>
      </div>
    </Show>
  );
};


function RecommendationsPage(props) {
  const [id, setId] = createSignal(undefined)
  const [anilistRecommendationsLoading, setAnilistRecommendationsLoading] = createSignal(false);
  const [anilistRecommendationsData, setAnilistRecommendationsData] = createSignal(undefined, { equals: false });
  const anilistRecommendationsController = createCleanUpAbortController();
  let anilistRecommendationsFetcher;
  createEffect(() => {
    const signal = anilistRecommendationsController.abortAndRenew();

    const i = id();
    if (!i) return;

    anilistRecommendationsFetcher = createAnilistFetcher(queries.anilistRecommendationsById, { id: i, page: props.page }, signal);

    sendAnilistFetcher(anilistRecommendationsFetcher, {
      name: "Anilist recommendations",
      onFetch: () => anilistRecommendationsController.disable(),
      onStart: () => setAnilistRecommendationsLoading(true),
      onStop: () => setAnilistRecommendationsLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === anilistRecommendationsFetcher.cacheKey) setAnilistRecommendationsData(res);
      }
    });
  });

  const mutateCache = (i, node) => {
    const res = untrack(anilistRecommendationsData);
    res.data.data.Media.recommendations.nodes[i] = node;
    setFetcherValueToStorage(res);
  }

  return (
    <>
      <Intersection onIntersection={() => setId(props.id)}>
        <Show when={anilistRecommendationsData()?.data?.data.Media.recommendations.nodes} fallback={<RecommendationCards mediaId={props.id} nodes={props.oldCards || []} mutateCache={props.mutateCache} />}>
          <RecommendationCards mediaId={props.id} nodes={anilistRecommendationsData().data.data.Media.recommendations.nodes} mutateCache={mutateCache} mutateOldCardsCache={props.mutateOldCardsCache} oldCards={props.oldCards} />
        </Show>
      </Intersection>
      <Show when={!anilistRecommendationsLoading() && anilistRecommendationsData()?.data?.data.Media.recommendations.pageInfo.hasNextPage}>
        <RecommendationsPage id={id()} page={props.page + 1} />
      </Show>
    </>
  );
}

function RecommendationCards(props)  {
  asserts.assertTruthy(!props.oldCards === !props.mutateOldCardsCache, "These two props needs to be used together");

  return (
    <For each={props.nodes}>{(node, i) => (
      <Show when={node.mediaRecommendation}>
        <li>
          <MediaCard
            media={node.mediaRecommendation}
            coverFadeIn
            showScore
            showStatus
            showHaltedStatus
            quickActions
            hoverCard
            recommendation={node}
            recommendationMediaId={props.mediaId}
            afterRecommendationRating={savedRecommendation => {
              const updatedNode = { ...node, rating: savedRecommendation.rating, userRating: savedRecommendation.userRating };
              batch(() => {
                if (i() < props.oldCards?.length) {
                  props.mutateOldCardsCache(i(), updatedNode);
                }
                props.mutateCache?.(i(), updatedNode);
              });
            }}
          />
        </li>
      </Show>
    )}</For>
  );
}
