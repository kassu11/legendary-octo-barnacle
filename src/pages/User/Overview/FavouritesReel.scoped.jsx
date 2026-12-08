import { A } from "@solidjs/router";
import { For } from "solid-js";
import "./FavouritesReel.scoped.css";
import { formatTitleToUrl, mediaUrl } from "@/utils/formatUtils.js";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";

export function FavouritesReel(props) {
  const href = node => props.type === "media"
    ? mediaUrl(node)
    : "/ani/" + props.type + "/" + node.id + "/" + formatTitleToUrl(node.name.userPreferred);
  const image = node => props.type === "media" ? node.coverImage.large : node.image.large;

  return (
    <div data-scope-root class="favourites-reel">
      <h3>{props.title}</h3>
      <GridReelAutoFill scoped class="grid-reel-auto-fill">
        <For each={props.edges}>{edge => (
          <div class="item">
            <A href={href(edge.node)}>
              <img src={image(edge.node)} alt="Cover" />
            </A>
          </div>
        )}</For>
      </GridReelAutoFill>
    </div>
  );
}
