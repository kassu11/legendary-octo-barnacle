import { A } from "@solidjs/router";
import { For, Show } from "solid-js";
import "./RecommendationsPreview.scoped.css";
import { MediaCard } from "@/components/media/MediaCard.scoped";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";
import { ArrowRightIcon } from "@/assets/icons.jsx";

export function RecommendationsPreview(props) {
  return (
    <Show when={props.recommendations?.nodes.length > 0}>
      <section class="recommendations-preview">
        <div class="header">
          <h2>
            <A href={props.href} class="link">Recommendations</A>
          </h2>
          <A scoped href={props.href} class="view-all">
            <span>View all</span>
            <ArrowRightIcon scoped />
          </A>
        </div>
        <GridReelAutoFill scoped class="grid-reel-auto-fill">
          <For each={props.recommendations.nodes}>{(node, i) => (
            <Show when={node.mediaRecommendation}>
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
                  props.mutateCache(i(), { ...node, rating: savedRecommendation.rating, userRating: savedRecommendation.userRating });
                }}
              />
            </Show>
          )}</For>
        </GridReelAutoFill>
      </section>
    </Show>
  );
}
