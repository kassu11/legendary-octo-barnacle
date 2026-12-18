import { SectionHeader } from "@/components/ui/SectionHeader.scoped.jsx";
import { A } from "@solidjs/router";
import { For } from "solid-js";
import "./FavouritesReel.scoped.css";
import { capitalize, formatTitleToUrl } from "@/utils/formatUtils.js";
import { PersonHoverCard } from "@/components/media/PersonHoverCard.scoped";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";

export function FavouritesReel(props) {
  const nodeHref = node => "/ani/" + props.type + "/" + node.id + "/" + formatTitleToUrl(node.name.userPreferred);
  const mostPopularMedia = node => {
    if (props.type === "character") return node.media.nodes[0];
    const staffMedia = node.staffMedia.nodes[0];
    const characterMedia = node.characterMedia.nodes[0];
    if (!staffMedia || !characterMedia) return staffMedia || characterMedia;
    return staffMedia.popularity >= characterMedia.popularity ? staffMedia : characterMedia;
  };

  return (
    <div data-scope-root class="favourites-reel">
      <SectionHeader noScroll href={props.href} title={props.title} />
      <GridReelAutoFill scoped class="grid-reel-auto-fill">
        <For each={props.edges}>{edge => (
          <div class="item">
            <A href={nodeHref(edge.node)}>
              <img src={edge.node.image.large} alt="Cover" />
            </A>
            <PersonHoverCard name={edge.node.name.userPreferred} image={edge.node.image.large} kind={capitalize(props.type)} media={mostPopularMedia(edge.node)} />
          </div>
        )}</For>
      </GridReelAutoFill>
    </div>
  );
}
