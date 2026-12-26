import { A } from "@solidjs/router";
import { createEffect, createSignal, Match, Switch } from "solid-js";
import { formatTitleToUrl } from "@/utils/formatUtils.js";
import { CharacterHoverCard } from "@/components/media/CharacterHoverCard.jsx";
import { StaffHoverCard } from "@/components/media/StaffHoverCard.jsx";
import { MediaCard } from "@/components/media/MediaCard.scoped.jsx";
import { StudioCard } from "@/components/StudioCard.scoped.jsx";
import { useFavourites, useUser } from "@/state/providers.js";
import { authUserData } from "@/state/globalState.js";
import { createHover } from "@/hooks/createHover.jsx";
import { DeleteFavourite } from "./DeleteFavourite.scoped.jsx";
import "./FavouritePageItem.scoped.css";

export function FavouritePageItemScoped(props) {
  const [hidden, setHidden] = createSignal(false);
  const { setAllEdges, type, reorder } = useFavourites();
  const removeEdge = () => setAllEdges(edges => edges.filter(edge => edge.node.id !== props.edge.node.id));

  const { user } = useUser();
  const canDelete = () => !reorder() && user().id === authUserData()?.data.id;
  const hover = createHover({ keepOpenOnClick: true, ignoreStopPropagation: true });
  let item;
  // While reordering, a long press drags the item instead
  createEffect(() => hover.triggerRef(canDelete() ? item : undefined));

  return (
    <li ref={elem => item = elem} class="favourite-item" classList={{ hidden: hidden(), reorder: reorder(), "show-delete": hover.isActionsOpen() }} attr:data-id={props.edge.node.id}>
      <DeleteFavourite
        scoped
        class="delete-favourite"
        type={type}
        id={props.edge.node.id}
        onClick={() => setHidden(true)}
        onFail={() => setHidden(false)}
        mutate={removeEdge}
      />
      <Switch>
        <Match when={type === "anime" || type === "manga"}>
          <MediaCard media={props.edge.node} modified={props.modified} coverFadeIn showHaltedStatus showAdult hideTitle hoverCard />
        </Match>
        <Match when={type === "characters"}>
          <A scoped class="person" href={"/ani/character/" + props.edge.node.id + "/" + formatTitleToUrl(props.edge.node.name.userPreferred)}>
            <img src={props.edge.node.image.large} alt={props.edge.node.name.userPreferred} />
            <CharacterHoverCard character={props.edge.node} />
          </A>
        </Match>
        <Match when={type === "staff"}>
          <A scoped class="person" href={"/ani/staff/" + props.edge.node.id + "/" + formatTitleToUrl(props.edge.node.name.userPreferred)}>
            <img src={props.edge.node.image.large} alt={props.edge.node.name.userPreferred} />
            <StaffHoverCard staff={props.edge.node} />
          </A>
        </Match>
        <Match when={type === "studios"}>
          <StudioCard studio={props.edge.node} />
        </Match>
      </Switch>
    </li>
  );
}
