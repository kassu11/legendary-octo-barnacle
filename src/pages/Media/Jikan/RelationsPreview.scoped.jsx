import { createMemo, ErrorBoundary, For, Show } from "solid-js";
import { MediaCard } from "@/components/media/MediaCard.scoped";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";
import { SectionHeader } from "@/components/ui/SectionHeader.scoped.jsx";
import { sortRelations } from "./Relations.scoped.jsx";
import "./RelationsPreview.scoped.css";
import { PageMessage } from "@/components/PageMessage.scoped.jsx";

const PREVIEW_COUNT = 12;
const LOADERS = Array(PREVIEW_COUNT).fill(0);

/**
 * @param {Object} props
 * @param {{ key: string, relationType: string }[]} props.relations
 * @param {Map<string, { media: Object, modified: number }>} props.relationMedia Media by the relation key
 * @param {boolean} [props.loading] Shows empty cards when there are no relations yet
 * @param {string} props.href
 */
export function RelationsPreviewJikan(props) {
  const relations = createMemo(() => sortRelations([...props.relations], props.relationMedia).slice(0, PREVIEW_COUNT));

  return (
    <ErrorBoundary fallback={<PageMessage>Relations preview error</PageMessage>}>
      <Show when={relations().length || props.loading}>
        <section class="relations-preview">
          <SectionHeader scoped class="section-header" subNavigation href={props.href} title="Relations" />
          <GridReelAutoFill scoped class="grid-reel-auto-fill">
            <For each={relations()} fallback={<For each={LOADERS}>{() => <MediaCard />}</For>}>{relation => (
              <MediaCard
                malLinks
                media={props.relationMedia.get(relation.key)?.media}
                modified={props.relationMedia.get(relation.key)?.modified}
                relationType={relation.relationType}
                coverFadeIn
                showStatus
                showHaltedStatus
                quickActions={!!props.relationMedia.get(relation.key)?.media.id}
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
