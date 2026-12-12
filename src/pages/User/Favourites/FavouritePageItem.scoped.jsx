import { Link } from "@/components/ui/Link.scoped.jsx";
import { A } from "@solidjs/router";
import { createSignal, Match, Switch } from "solid-js";
import { formatTitleToUrl, mediaUrl } from "@/utils/formatUtils.js";
import { PersonHoverCard } from "@/components/media/PersonHoverCard.scoped";
import { useFavourites } from "@/state/providers.js";
import { DeleteFavourite } from "./DeleteFavourite.scoped.jsx";
import "./FavouritePageItem.scoped.css"

export function FavouritePageItemScoped(props) {
  const [hidden, setHidden] = createSignal(false);
  const { setAllEdges, type, reorder } = useFavourites();
  const removeEdgeId = (id) => setAllEdges(edges => edges.filter(edge => edge.node.id !== id));
  const mostPopularStaffMedia = node => {
    const staffMedia = node.staffMedia.nodes[0];
    const characterMedia = node.characterMedia.nodes[0];
    if (!staffMedia || !characterMedia) return staffMedia || characterMedia;
    return staffMedia.popularity >= characterMedia.popularity ? staffMedia : characterMedia;
  };

  return (
    <li class="favourite-item" classList={{hidden: hidden(), reorder: reorder(), studio: type === "studios"}} attr:data-id={props.edge.node.id}>
      <Switch>
        <Match when={type === "anime"}>
          <A scoped href={mediaUrl(props.edge.node)}>
            <DeleteFavourite scoped class="delete-favourite" animeId={props.edge.node.id} onClick={() => setHidden(true)} mutate={() => removeEdgeId(props.edge.node.id)} />
            <img src={props.edge.node.coverImage.large} alt="Cover" />
          </A>
        </Match>
        <Match when={type === "manga"}>
          <A scoped href={mediaUrl(props.edge.node)}>
            <DeleteFavourite scoped class="delete-favourite" mangaId={props.edge.node.id} onClick={() => setHidden(true)} mutate={() => removeEdgeId(props.edge.node.id)} />
            <img src={props.edge.node.coverImage.large} alt="Cover" />
          </A>
        </Match>
        <Match when={type === "characters"}>
          <A scoped href={"/ani/character/" + props.edge.node.id + "/" + formatTitleToUrl(props.edge.node.name.userPreferred)}>
            <DeleteFavourite scoped class="delete-favourite" characterId={props.edge.node.id} onClick={() => setHidden(true)} mutate={() => removeEdgeId(props.edge.node.id)} />
            <img src={props.edge.node.image.large} alt="Cover" />
            <PersonHoverCard name={props.edge.node.name.userPreferred} image={props.edge.node.image.large} kind="Character" media={props.edge.node.media.nodes[0]} />
          </A>
        </Match>
        <Match when={type === "staff"}>
          <A scoped href={"/ani/staff/" + props.edge.node.id + "/" + formatTitleToUrl(props.edge.node.name.userPreferred)}>
            <DeleteFavourite scoped class="delete-favourite" staffId={props.edge.node.id} onClick={() => setHidden(true)} mutate={() => removeEdgeId(props.edge.node.id)} />
            <img src={props.edge.node.image.large} alt="Cover" />
            <PersonHoverCard name={props.edge.node.name.userPreferred} image={props.edge.node.image.large} kind="Staff" media={mostPopularStaffMedia(props.edge.node)} />
          </A>
        </Match>
        <Match when={type === "studios"}>
          <DeleteFavourite scoped class="delete-favourite" studioId={props.edge.node.id} onClick={() => setHidden(true)} mutate={() => removeEdgeId(props.edge.node.id)} />
          <Link href={"/ani/studio/" + props.edge.node.id + "/" + formatTitleToUrl(props.edge.node.name)}>{props.edge.node.name}</Link>
        </Match>
      </Switch>
    </li>
  );
}
