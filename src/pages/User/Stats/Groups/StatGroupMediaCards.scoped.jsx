import { For } from "solid-js";
import { MediaCard } from "@/components/media/MediaCard.scoped.jsx";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";
import "./StatGroupMediaCards.scoped.css";

export function StatGroupMediaCards(props) {
  return (
    <div data-scope-root class="group-media-cards">
      <GridReelAutoFill scoped class="grid-reel-auto-fill">
        <For each={props.media}>{media => (
          <MediaCard media={media} modified={props.modified} showAdult showHaltedStatus hideTitle hoverCard />
        )}</For>
      </GridReelAutoFill>
    </div>
  );
}
