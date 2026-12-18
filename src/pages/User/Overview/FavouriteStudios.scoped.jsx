import { SectionHeader } from "@/components/ui/SectionHeader.scoped.jsx";
import { A } from "@solidjs/router";
import { For } from "solid-js";
import "./FavouriteStudios.scoped.css";
import { formatTitleToUrl } from "@/utils/formatUtils.js";

export function FavouriteStudios(props) {
  return (
    <div data-scope-root class="favourite-studios">
      <SectionHeader noScroll href={props.href} title="Favourite studios" />
      <ol>
        <For each={props.edges}>{studio => (
          <li class="item">
            <A scoped class="link" href={"/ani/studio/" + studio.node.id + "/" + formatTitleToUrl(studio.node.name)}>
              {studio.node.name}
            </A>
          </li>
        )}</For>
      </ol>
    </div>
  );
}
