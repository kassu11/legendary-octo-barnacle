import { SectionHeader } from "@/components/ui/SectionHeader.scoped.jsx";
import { For } from "solid-js";
import "./FavouriteMediaReel.scoped.css";
import { MediaCard } from "@/components/media/MediaCard.scoped.jsx";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";

export function FavouriteMediaReel(props) {
  return (
    <div data-scope-root class="favourite-media-reel">
      <SectionHeader scoped class="section-header" subNavigation href={props.href} title={props.title} />
      <GridReelAutoFill scoped class="grid-reel-auto-fill">
        <For each={props.edges}>{edge => (
          <MediaCard media={edge.node} modified={props.modified} coverFadeIn showHaltedStatus showAdult hideTitle hoverCard />
        )}</For>
      </GridReelAutoFill>
    </div>
  );
}
