import { SectionHeader } from "@/components/ui/SectionHeader.scoped.jsx";
import { StudioCard } from "@/components/StudioCard.scoped.jsx";
import { For } from "solid-js";
import "./FavouriteStudios.scoped.css";

export function FavouriteStudios(props) {
  return (
    <div data-scope-root class="favourite-studios">
      <SectionHeader subNavigation href={props.href} title="Favourite studios" />
      <ol>
        <For each={props.edges}>{studio => (
          <li>
            <StudioCard studio={studio.node} />
          </li>
        )}</For>
      </ol>
    </div>
  );
}
