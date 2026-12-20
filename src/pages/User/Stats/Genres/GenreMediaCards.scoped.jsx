import { For } from "solid-js";
import { MediaCard } from "@/components/media/MediaCard.scoped.jsx";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";
import "./GenreMediaCards.scoped.css";

export function GenreMediaCards(props) {
  return (
    <div data-scope-root class="genre-media-cards">
      <GridReelAutoFill scoped class="grid-reel-auto-fill">
        <For each={props.media}>{media => (
          <MediaCard media={media} coverFadeIn showAdult showHaltedStatus hideTitle hoverCard />
        )}</For>
      </GridReelAutoFill>
    </div>
  );
}
