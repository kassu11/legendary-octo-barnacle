import { PersonHoverCard } from "@/components/media/PersonHoverCard.scoped";
import { capitalize } from "@/utils/formatUtils.js";

/**
 * Hover card of a character for the parent element, with the most popular media of the character
 * @param {Object} props
 * @param {Object} props.character Anilist character with its most popular media edge
 */
export function CharacterHoverCard(props) {
  const edge = () => props.character.media.edges[0];
  const voiceActor = () => edge()?.voiceActors?.[0]?.name.userPreferred;

  return (
    <PersonHoverCard
      mediaCover
      name={props.character.name.userPreferred}
      image={props.character.image.large}
      favourites={props.character.favourites}
      kind={voiceActor() && "Voiced by " + voiceActor()}
      media={edge()?.node}
      mediaLabel="Most known from"
      note={edge()?.characterRole && capitalize(edge().characterRole) + " character"}
    />
  );
}
