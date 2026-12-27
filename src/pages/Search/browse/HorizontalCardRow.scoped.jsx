import { For } from "solid-js";
import "./HorizontalCardRow.scoped.css";
import { asserts } from "@/utils/utils.js";
import { SectionHeader } from "@/components/ui/SectionHeader.scoped.jsx";
import { MediaCard } from "@/components/media/MediaCard.scoped.jsx";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";

export function HorizontalCardRowScoped(props) {
  asserts.assertTruthy("href" in props, "Link is missing");

  return (
    <section>
      <SectionHeader scoped class="section-header" href={props.href} title={props.title} />
      <GridReelAutoFill scoped class="grid-reel-auto-fill">
        <For each={props.data || Array(7).fill(null)}>{media => (
          <MediaCard scoped class="media-card" media={media} modified={props.modified} loading={props.loading} cardZoomIn coverFadeIn showScore showStatus showHaltedStatus quickActions fetchListEntry hoverCard />
        )}</For>
      </GridReelAutoFill>
    </section>
  );
}
