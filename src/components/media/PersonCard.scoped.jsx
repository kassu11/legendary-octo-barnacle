import { A } from "@solidjs/router";
import { Show, splitProps } from "solid-js";
import { CharacterHoverCard } from "@/components/media/CharacterHoverCard.jsx";
import { StaffHoverCard } from "@/components/media/StaffHoverCard.jsx";
import { formatTitleToUrl } from "@/utils/formatUtils.js";
import "./PersonCard.scoped.css";

/**
 * Image link of a character or a staff member with a hover card
 *
 * @param {Object} props
 * @param {"character" | "staff"} props.type
 * @param {Object} props.person Anilist character or staff with the fields of its hover card
 */
export function PersonCard(props) {
  const [local, scoping] = splitProps(props, ["type", "person", "class"]);

  return (
    <A
      {...scoping}
      scoped
      data-scope-root
      classList={{ "person-card": !local.class, [local.class]: !!local.class }}
      href={"/ani/" + local.type + "/" + local.person.id + "/" + formatTitleToUrl(local.person.name.userPreferred)}
    >
      <img src={local.person.image.large} alt={local.person.name.userPreferred} />
      <Show when={local.type === "character"} fallback={<StaffHoverCard staff={local.person} />}>
        <CharacterHoverCard character={local.person} />
      </Show>
    </A>
  );
}
