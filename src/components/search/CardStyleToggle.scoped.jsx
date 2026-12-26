import { Show } from "solid-js";
import { LayoutGridIcon, LayoutListIcon, MusicIcon } from "@/assets/icons.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import "./CardStyleToggle.scoped.css";

/**
 * @param {object} props
 * @param {"cards" | "rows" | "themes"} props.cardStyle Current card style
 * @param {(style: "cards" | "rows" | "themes") => void} props.setCardStyle Setter for the card style
 * @param {boolean} [props.themes] Adds the themes style, which shows the opening and ending songs of the media
 */
export function CardStyleToggle(props) {
  return (
    <div class="card-style-toggle" role="group" aria-label="Card style">
      <Show when={props.themes}>
        <button classList={{ selected: props.cardStyle === "themes" }} aria-pressed={props.cardStyle === "themes"} aria-label="Themes" onClick={() => props.setCardStyle("themes")}>
          <MusicIcon scoped />
          <Tooltip placements={["bottom", "top"]}>Themes</Tooltip>
        </button>
      </Show>
      <button classList={{ selected: props.cardStyle === "cards" }} aria-pressed={props.cardStyle === "cards"} aria-label="Cards" onClick={() => props.setCardStyle("cards")}>
        <LayoutGridIcon scoped />
        <Tooltip placements={["bottom", "top"]}>Cards</Tooltip>
      </button>
      <button classList={{ selected: props.cardStyle === "rows" }} aria-pressed={props.cardStyle === "rows"} aria-label="Rows" onClick={() => props.setCardStyle("rows")}>
        <LayoutListIcon scoped />
        <Tooltip placements={["bottom", "top"]}>Rows</Tooltip>
      </button>
    </div>
  );
}
