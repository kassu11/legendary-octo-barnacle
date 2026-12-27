import { createMemo, ErrorBoundary, For, Show } from "solid-js";
import { MediaCard } from "@/components/media/MediaCard.scoped";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";
import { SectionHeader } from "@/components/ui/SectionHeader.scoped.jsx";
import { compareRelations } from "./Relations.scoped.jsx";
import "./RelationsPreview.scoped.css";

const PREVIEW_COUNT = 12;

export function RelationsPreview(props) {
  const edges = createMemo(() => props.relations?.edges.toSorted(compareRelations).slice(0, PREVIEW_COUNT) || []);

  return (
    <ErrorBoundary fallback="Relations preview error">
      <Show when={edges().length}>
        <section class="relations-preview">
          <SectionHeader subNavigation href={props.href} title="Relations" />
          <GridReelAutoFill scoped class="grid-reel-auto-fill">
            <For each={edges()}>{edge => (
              <MediaCard
                media={edge.node}
                modified={props.modified}
                relationType={edge.relationType}
                coverFadeIn
                showStatus
                showHaltedStatus
                quickActions
                fetchListEntry
                hoverCard
              />
            )}</For>
          </GridReelAutoFill>
        </section>
      </Show>
    </ErrorBoundary>
  );
}
