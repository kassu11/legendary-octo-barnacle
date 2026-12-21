import { A } from "@solidjs/router";
import { createSignal, Match, Switch } from "solid-js";
import { formatTitleToUrl } from "@/utils/formatUtils.js";
import { PersonHoverCard } from "@/components/media/PersonHoverCard.scoped";
import { MediaCard } from "@/components/media/MediaCard.scoped.jsx";
import { StudioCard } from "@/components/StudioCard.scoped.jsx";
import { useFavourites } from "@/state/providers.js";
import { DeleteFavourite } from "./DeleteFavourite.scoped.jsx";
import "./FavouritePageItem.scoped.css";

export function FavouritePageItemScoped(props) {
  const [hidden, setHidden] = createSignal(false);
  const { setAllEdges, type, reorder } = useFavourites();
  const removeEdge = () => setAllEdges(edges => edges.filter(edge => edge.node.id !== props.edge.node.id));
  const mostPopularStaffMedia = node => {
    const staffMedia = node.staffMedia.nodes[0];
    const characterMedia = node.characterMedia.nodes[0];
    if (!staffMedia || !characterMedia) return staffMedia || characterMedia;
    return staffMedia.popularity >= characterMedia.popularity ? staffMedia : characterMedia;
  };

  return (
    <li class="favourite-item" classList={{ hidden: hidden(), reorder: reorder() }} attr:data-id={props.edge.node.id}>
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
            <PersonHoverCard name={props.edge.node.name.userPreferred} image={props.edge.node.image.large} kind="Character" media={props.edge.node.media.nodes[0]} />
          </A>
        </Match>
        <Match when={type === "staff"}>
          <A scoped class="person" href={"/ani/staff/" + props.edge.node.id + "/" + formatTitleToUrl(props.edge.node.name.userPreferred)}>
            <img src={props.edge.node.image.large} alt={props.edge.node.name.userPreferred} />
            <PersonHoverCard name={props.edge.node.name.userPreferred} image={props.edge.node.image.large} kind="Staff" media={mostPopularStaffMedia(props.edge.node)} />
          </A>
        </Match>
        <Match when={type === "studios"}>
          <StudioCard studio={props.edge.node} />
        </Match>
      </Switch>
    </li>
  );
}
