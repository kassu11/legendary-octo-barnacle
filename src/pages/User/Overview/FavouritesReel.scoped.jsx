import { SectionHeader } from "@/components/ui/SectionHeader.scoped.jsx";
import { A } from "@solidjs/router";
import { For, Show } from "solid-js";
import "./FavouritesReel.scoped.css";
import { formatTitleToUrl } from "@/utils/formatUtils.js";
import { CharacterHoverCard } from "@/components/media/CharacterHoverCard.jsx";
import { StaffHoverCard } from "@/components/media/StaffHoverCard.jsx";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";

export function FavouritesReel(props) {
  const nodeHref = node => "/ani/" + props.type + "/" + node.id + "/" + formatTitleToUrl(node.name.userPreferred);

  return (
    <div data-scope-root class="favourites-reel">
      <SectionHeader scoped class="section-header" subNavigation href={props.href} title={props.title} />
      <GridReelAutoFill scoped class="grid-reel-auto-fill">
        <For each={props.edges}>{edge => (
          <div class="item">
            <A href={nodeHref(edge.node)}>
              <img src={edge.node.image.large} alt="Cover" />
            </A>
            <Show when={props.type === "character"} fallback={<StaffHoverCard staff={edge.node} />}>
              <CharacterHoverCard character={edge.node} />
            </Show>
          </div>
        )}</For>
      </GridReelAutoFill>
    </div>
  );
}
