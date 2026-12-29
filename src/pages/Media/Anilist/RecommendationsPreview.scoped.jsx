import { For, Show } from "solid-js";
import "./RecommendationsPreview.scoped.css";
import { MediaCard } from "@/components/media/MediaCard.scoped";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";
import { SectionHeader } from "@/components/ui/SectionHeader.scoped.jsx";

export function RecommendationsPreview(props) {
  return (
    <Show when={props.recommendations?.nodes.length > 0}>
      <section class="recommendations-preview">
        <SectionHeader scoped class="section-header" subNavigation href={props.href} title="Recommendations" />
        <GridReelAutoFill scoped class="grid-reel-auto-fill">
          <For each={props.recommendations.nodes}>{(node, i) => (
            <Show when={node.mediaRecommendation}>
              <MediaCard
                media={node.mediaRecommendation}
                modified={props.modified}
                coverFadeIn
                showScore
                showStatus
                showHaltedStatus
                quickActions
                fetchListEntry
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
